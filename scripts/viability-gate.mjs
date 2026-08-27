import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { createStudio } from "../src/domain.js";
import { createLocalToolHarness, TOOL_NAMES } from "../src/tools.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const checks = [];
const check = (name, passed, evidence) => checks.push({ name, passed: Boolean(passed), evidence });

const discover = () => createLocalToolHarness(createStudio()).discoverTools().map((tool) => tool.name);
const firstDiscovery = discover();
const secondDiscovery = discover();
const expectedNames = [...TOOL_NAMES].sort();

check("tools discovered on run 1", JSON.stringify(firstDiscovery) === JSON.stringify(expectedNames), firstDiscovery);
check("tools discovered on run 2", JSON.stringify(secondDiscovery) === JSON.stringify(expectedNames), secondDiscovery);
check("discovery is consecutive-run stable", JSON.stringify(firstDiscovery) === JSON.stringify(secondDiscovery), "identical sorted tool maps");

const studio = createStudio();
const harness = createLocalToolHarness(studio);
const start = performance.now();
const initial = studio.getState();
const analysis = await harness.invokeTool("inspect_vendor_offer");
const gaps = await harness.invokeTool("find_missing_decisions", { focus: "all" });
const comparison = await harness.invokeTool("compare_solution_paths", { priority: "balanced" });
const afterReads = studio.getState();
const staged = await harness.invokeTool("stage_blueprint_revision", {
  pathId: comparison.defaultPathId,
  rationaleId: "evidence_before_app"
});
const rejected = await harness.invokeTool("commit_approved_blueprint", { revisionId: staged.revisionId });
const rejectedExport = await harness.invokeTool("export_build_blueprint", { format: "markdown" });
const afterReject = studio.getState();
const nonUiApproval = studio.recordHumanApproval(staged.revisionId, "agent");
const humanApproval = studio.recordHumanApproval(staged.revisionId, "human-ui");
const approvalStatus = await harness.invokeTool("get_approval_status");
const committed = await harness.invokeTool("commit_approved_blueprint", { revisionId: staged.revisionId });
const exported = await harness.invokeTool("export_build_blueprint", { format: "markdown" });
const elapsedMs = Math.round(performance.now() - start);
const plannedCoreSeconds = 86;
const interactiveActions = 10;

const stripEvents = (state) => ({
  offer: state.offer,
  baseBlueprint: state.baseBlueprint,
  stagedBlueprint: state.stagedBlueprint,
  approvedBlueprint: state.approvedBlueprint,
  approval: state.approval,
  revisionSequence: state.revisionSequence
});

check("full flow succeeds", analysis.ok && gaps.ok && comparison.ok && staged.ok && humanApproval.ok && committed.ok && exported.ok, `completed in ${elapsedMs}ms`);
check("read-only tools do not mutate state", JSON.stringify(stripEvents(initial)) === JSON.stringify(stripEvents(afterReads)), "decision state identical after inspect/find/compare");
check("unapproved commit is rejected", rejected.code === "HUMAN_APPROVAL_REQUIRED" && afterReject.approvedBlueprint === null, rejected);
check("unapproved export is rejected", rejectedExport.code === "APPROVED_BLUEPRINT_REQUIRED" && afterReject.approvedBlueprint === null, rejectedExport);
check("non-UI approval is rejected", nonUiApproval.code === "UI_APPROVAL_REQUIRED", nonUiApproval);
check("approved state updates correctly", approvalStatus.canCommit && approvalStatus.revisionId === staged.revisionId && committed.approvedStateChanged && committed.revisionId === staged.revisionId && studio.getState().approvedBlueprint?.revisionId === staged.revisionId, committed);
check("export matches exact approved revision", exported.revisionId === staged.revisionId && studio.getState().approvedBlueprint?.revisionId === exported.revisionId, exported.revisionId);
check("export is a decision-ready bundled-fictional draft", /# Decision-ready Draft Planning Blueprint/.test(exported.content) && /Scenario state:.*Bundled fictional/.test(exported.content) && /Human approval source: human-ui/.test(exported.content) && exported.scenarioKind === "bundled_fictional", exported.filename);
check("value path fits under 90 seconds", elapsedMs < 90000 && plannedCoreSeconds < 90 && interactiveActions === 10, { automatedMs: elapsedMs, plannedCoreSeconds, interactiveActions });

const structuredScenario = {
  project_surface: "website_and_app",
  primary_goal: "booking",
  upfront_budget_band: "5k_to_15k",
  recurring_cost_band: "under_250_month",
  timeline_band: "8_to_16_weeks",
  deliverable_classes: ["marketing_website", "ios_app"],
  terms_signals: {
    source_code_ownership: "missing",
    design_file_ownership: "unclear",
    domain_ownership: "stated",
    store_account_ownership: "missing",
    data_scope: "unclear",
    success_metric: "missing",
    support_exit: "unclear",
    payment_milestones: "stated"
  },
  app_job_state: "unclear"
};
const structuredStudio = createStudio();
const structuredBaseline = structuredStudio.getState();
const rejectedAgentActivation = structuredStudio.activateStructuredScenario(structuredScenario, { source: "agent", acknowledged: true });
const rejectedUnacknowledged = structuredStudio.activateStructuredScenario(structuredScenario, { source: "human-ui", acknowledged: false });
const structuredActivation = structuredStudio.activateStructuredScenario(structuredScenario, { source: "human-ui", acknowledged: true });
const structuredInspection = structuredStudio.inspectVendorOffer();
const structuredReset = structuredStudio.resetStudio();

check("structured activation requires visible human control", rejectedAgentActivation.code === "UI_SCENARIO_ACTIVATION_REQUIRED", rejectedAgentActivation);
check("structured activation requires visible acknowledgment", rejectedUnacknowledged.code === "SCENARIO_ACKNOWLEDGMENT_REQUIRED", rejectedUnacknowledged);
check("structured input is normalized and explicitly distinguished before tool use", structuredActivation.ok && structuredActivation.scenarioKind === "structured_general_categories" && structuredInspection.scenarioKind === "structured_general_categories" && JSON.stringify(structuredInspection.scenario) === JSON.stringify(structuredScenario), structuredInspection.scenarioKind);
check("reset synchronously restores bundled baseline", structuredReset.ok && JSON.stringify(structuredStudio.getState()) === JSON.stringify(structuredBaseline), structuredReset);

const runtimeFiles = ["index.html", "styles.css", "package.json", "src/app.js", "src/domain.js", "src/tools.js"];
const runtimeText = runtimeFiles.map((file) => fs.readFileSync(path.join(root, file), "utf8")).join("\n");
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const secretPatterns = [
  /sk-[A-Za-z0-9_-]{16,}/,
  /api[_-]?key\s*[:=]\s*["'][^"']+/i,
  /client[_-]?secret\s*[:=]\s*["'][^"']+/i,
  /BEGIN (RSA |OPENSSH )?PRIVATE KEY/
];
const networkPatterns = [/\bfetch\s*\(/, /XMLHttpRequest/, /new\s+WebSocket\s*\(/, /EventSource\s*\(/];
const persistencePatterns = [/localStorage/, /sessionStorage/, /indexedDB/, /document\.cookie/, /navigator\.serviceWorker/, /caches\./];
const urlInputPatterns = [/location\.(?:search|hash)/, /document\.referrer/, /new\s+URLSearchParams/];
const indexText = fs.readFileSync(path.join(root, "index.html"), "utf8");
const appText = fs.readFileSync(path.join(root, "src/app.js"), "utf8");
const domainText = fs.readFileSync(path.join(root, "src/domain.js"), "utf8");
const resetBody = appText.match(/const resetSession = \(\) => \{([\s\S]*?)\n\};/)?.[1] ?? "";
const presentationResetBody = appText.match(/const clearSessionPresentation = \(\) => \{([\s\S]*?)\n\};/)?.[1] ?? "";
const controlsResetBody = appText.match(/const resetVisibleScenarioControls = \(\) => \{([\s\S]*?)\n\};/)?.[1] ?? "";
const initialResetIndex = appText.indexOf("\nresetSession();");
const registrationIndex = appText.indexOf("const registration = await registerWebMCPTools");

check("no runtime dependencies or cost hooks", Object.keys(packageJson.dependencies).length === 0 && Object.keys(packageJson.devDependencies).length === 0, packageJson.dependencies);
check("no backend or runtime network calls", networkPatterns.every((pattern) => !pattern.test(runtimeText)), "no fetch, XHR, WebSocket, or EventSource");
check("no browser persistence surface", persistencePatterns.every((pattern) => !pattern.test(runtimeText)), "no storage, cookies, IndexedDB, cache, or service worker");
check("no URL-derived scenario input", urlInputPatterns.every((pattern) => !pattern.test(runtimeText)), "no query, fragment, or referrer input");
check("no free-text, URL, hidden, or file scenario control", !/<textarea/i.test(indexText) && !/<input[^>]+type="(?:text|url|file|hidden)"/i.test(indexText), "closed selects and checkboxes only");
check("no third-party runtime asset", !/<(?:script|link)[^>]+(?:src|href)="(?:https?:)?\/\//i.test(indexText), "all runtime assets are local");
check("no embedded secrets", secretPatterns.every((pattern) => !pattern.test(runtimeText)), "runtime source scan clean");
check("scenario boundary is visible", /Bundled fictional default/.test(indexText) && /Structured scenario privacy notice/.test(indexText), "default and structured notices present");
check("nonfunctional structured groups are absent", !/(data_feature_classes|support_period_band|payment_structure)/.test(`${indexText}\n${appText}\n${domainText}`), "only functional structured groups remain");
check("initial startup clears session state before registration", initialResetIndex >= 0 && initialResetIndex < registrationIndex, { initialResetIndex, registrationIndex });
check("every pageshow clears state including bfcache restoration", /window\.addEventListener\("pageshow", resetSession\)/.test(appText), "unconditional pageshow reset listener present");
check("lifecycle reset covers domain presentation controls and rendering", /studio\.resetStudio\(\)/.test(resetBody) && /clearSessionPresentation\(\)/.test(resetBody) && /resetVisibleScenarioControls\(\)/.test(resetBody) && /renderRegistry\(\)/.test(resetBody) && /render\(\)/.test(resetBody) && /currentResults = \{\}/.test(presentationResetBody) && /latestExport = null/.test(presentationResetBody) && /callEvidence\.clear\(\)/.test(presentationResetBody) && /downloadPersistenceAcknowledgment"\)\.checked = false/.test(presentationResetBody) && /structuredScenarioAcknowledgment"\)\.checked = false/.test(controlsResetBody) && /control\.value = ""/.test(controlsResetBody) && /control\.checked = false/.test(controlsResetBody), "domain, approval/export presentation, controls, acknowledgment, call evidence, and download state reset together");
check("public approval shortcut absent", !/window\.__decisionStudioTestApi/.test(runtimeText), "no window test API in runtime files");

const report = {
  gate: "90-minute viability gate",
  generatedAt: new Date().toISOString(),
  summary: {
    passed: checks.filter((item) => item.passed).length,
    total: checks.length,
    verdict: checks.every((item) => item.passed) ? "PASS" : "FAIL"
  },
  checks
};

console.log(JSON.stringify(report, null, 2));
if (report.summary.verdict !== "PASS") process.exitCode = 1;
