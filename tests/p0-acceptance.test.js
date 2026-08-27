import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createStudio, fixture, STRUCTURED_SCENARIO_ACKNOWLEDGMENT } from "../src/domain.js";
import { createLocalToolHarness, createToolDefinitions, registerWebMCPTools, TOOL_NAMES } from "../src/tools.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const index = fs.readFileSync(path.join(root, "index.html"), "utf8");
const appSource = fs.readFileSync(path.join(root, "src/app.js"), "utf8");

test("P0-01 human problem is explicit on the reset screen", () => {
  assert.match(index, /nontechnical small-business owner/i);
  assert.match(index, /evaluating a website or app offer/i);
  assert.match(index, /before committing to the wrong build/i);
});

test("P0-02 startup and every pageshow deterministically restore the bundled fictional state", () => {
  const first = createStudio().getState();
  const second = createStudio().getState();
  assert.deepEqual(first, second);
  assert.equal(first.offer.synthetic, true);
  assert.equal(first.approvedBlueprint, null);
  assert.deepEqual(first.events, []);
  assert.match(index, /id="resetButton"/);
  assert.equal(first.scenarioMode, "bundled");
  assert.equal(first.scenarioKind, "bundled_fictional");
  assert.equal(first.structuredScenario, null);
  assert.match(index, /Bundled fictional default/);
  assert.match(index, /The bundled Northstar scenario remains the default and the 86-second target path/);
  const resetDefinition = appSource.match(/const resetSession = \(\) => \{([\s\S]*?)\n\};/)?.[1] ?? "";
  const presentationDefinition = appSource.match(/const clearSessionPresentation = \(\) => \{([\s\S]*?)\n\};/)?.[1] ?? "";
  const controlsDefinition = appSource.match(/const resetVisibleScenarioControls = \(\) => \{([\s\S]*?)\n\};/)?.[1] ?? "";
  assert.match(resetDefinition, /studio\.resetStudio\(\)/);
  assert.match(resetDefinition, /clearSessionPresentation\(\)/);
  assert.match(resetDefinition, /resetVisibleScenarioControls\(\)/);
  assert.match(presentationDefinition, /currentResults = \{\}/);
  assert.match(presentationDefinition, /latestExport = null/);
  assert.match(presentationDefinition, /callEvidence\.clear\(\)/);
  assert.match(presentationDefinition, /downloadPersistenceAcknowledgment"\)\.checked = false/);
  assert.match(controlsDefinition, /structuredScenarioAcknowledgment"\)\.checked = false/);
  assert.match(controlsDefinition, /control\.value = ""/);
  assert.match(controlsDefinition, /control\.checked = false/);
  assert.match(controlsDefinition, /structuredScenarioPanel"\)\.hidden = true/);
  assert.match(appSource, /window\.addEventListener\("pageshow", resetSession\)/);
  assert.ok(appSource.indexOf("\nresetSession();") < appSource.indexOf("const registration = await registerWebMCPTools"));
});

test("P0-03 exact tools register twice through the native WebMCP contract", async () => {
  const run = async () => {
    const registrations = [];
    const result = await registerWebMCPTools({
      studio: createStudio(),
      modelContext: { async registerTool(tool) { registrations.push(tool); } }
    });
    return { result, registrations };
  };
  const first = await run();
  const second = await run();
  assert.equal(first.result.mode, "native-webmcp");
  assert.deepEqual(first.registrations.map((tool) => tool.name), TOOL_NAMES);
  assert.deepEqual(second.registrations.map((tool) => tool.name), TOOL_NAMES);
  assert.ok(first.registrations.every((tool) => tool.inputSchema && tool.annotations));
  assert.equal(first.registrations[0].name, "inspect_vendor_offer");
  assert.equal(TOOL_NAMES.some((name) => name.startsWith("approve_")), false);
});

test("P0-04 every missing decision points to an exact bundled source gap", async () => {
  const result = await createLocalToolHarness(createStudio()).invokeTool("find_missing_decisions", { focus: "all" });
  assert.ok(result.decisions.length >= 1);
  for (const decision of result.decisions) {
    assert.match(decision.sourceRef, /^offer\.omissions\[\d+\]$/);
    assert.ok(fixture.offer.omissions.includes(decision.sourceEvidence));
  }
});

test("P0-05 comparison is named, evidence-bound, and never a universal best", async () => {
  const result = await createLocalToolHarness(createStudio()).invokeTool("compare_solution_paths", { priority: "balanced" });
  assert.equal(result.paths.length, 3);
  assert.equal(new Set(result.paths.map((path) => path.name)).size, 3);
  assert.ok(result.paths.every((path) => path.speed && path.costShape && path.mustBeTrue.length));
  assert.equal(result.defaultPathId, "staged_platform");
  assert.match(result.scenarioFitBasis, /stated priority/i);
  assert.match(result.scenarioFitBasis, /not vendor selection or purchasing advice/i);
  assert.equal(result.paths.some((path) => /^best$/i.test(path.label)), false);
});

test("P0-06 stage preserves approved state and premature write plus export fail", async () => {
  const studio = createStudio();
  const tools = createLocalToolHarness(studio);
  const approvedBefore = JSON.stringify(studio.getState().approvedBlueprint);
  const stage = await tools.invokeTool("stage_blueprint_revision", { pathId: "staged_platform", rationaleId: "evidence_before_app" });
  assert.equal(JSON.stringify(studio.getState().approvedBlueprint), approvedBefore);
  assert.equal(stage.approvedStateChanged, false);
  const rejectedCommit = await tools.invokeTool("commit_approved_blueprint", { revisionId: stage.revisionId });
  assert.equal(rejectedCommit.code, "HUMAN_APPROVAL_REQUIRED");
  assert.equal(studio.getState().approvedBlueprint, null);
  const rejectedExport = await tools.invokeTool("export_build_blueprint", { format: "markdown" });
  assert.equal(rejectedExport.code, "APPROVED_BLUEPRINT_REQUIRED");
  assert.equal(studio.getState().approvedBlueprint, null);
  assert.match(index, /Attempt draft export/);
  assert.match(appSource, /Export rejected — approved state unchanged/);
});

test("P0-07 audit state distinguishes agent proposal from visible human approval", async () => {
  const studio = createStudio();
  const tools = createLocalToolHarness(studio);
  const stage = await tools.invokeTool("stage_blueprint_revision", { pathId: "staged_platform", rationaleId: "evidence_before_app" });
  assert.equal(studio.recordHumanApproval(stage.revisionId, "agent").code, "UI_APPROVAL_REQUIRED");
  assert.equal(studio.recordHumanApproval(stage.revisionId, "human-ui").source, "human-ui");
  const events = studio.getState().events;
  assert.equal(events.find((event) => event.type === "stage_blueprint_revision").status, "staged");
  assert.equal(events.find((event) => event.type === "human_approval").status, "approved");
  assert.match(events.find((event) => event.type === "human_approval").message, /Human approved/);
  assert.doesNotMatch(appSource, /window\.__decisionStudioTestApi/);
  assert.match(index, /id="approveButton"/);
});

test("P0-08 exact export matches approved state and preserves unresolved decisions", async () => {
  const studio = createStudio();
  const tools = createLocalToolHarness(studio);
  const stage = await tools.invokeTool("stage_blueprint_revision", { pathId: "staged_platform", rationaleId: "evidence_before_app" });
  studio.recordHumanApproval(stage.revisionId, "human-ui");
  const status = await tools.invokeTool("get_approval_status");
  await tools.invokeTool("commit_approved_blueprint", { revisionId: stage.revisionId });
  const json = await tools.invokeTool("export_build_blueprint", { format: "json" });
  const markdown = await tools.invokeTool("export_build_blueprint", { format: "markdown" });
  const parsed = JSON.parse(json.content);
  assert.deepEqual(parsed.blueprint, studio.getState().approvedBlueprint);
  assert.equal(parsed.documentType, "draft_planning_blueprint");
  assert.equal(parsed.scenarioKind, "bundled_fictional");
  assert.equal(status.revisionId, stage.revisionId);
  assert.equal(status.canCommit, true);
  assert.equal(json.revisionId, stage.revisionId);
  assert.equal(studio.getState().approvedBlueprint.selectedPath, "staged_platform");
  assert.notEqual(studio.getState().approvedBlueprint.selectedPath, fixture.baseBlueprint.selectedPath);
  assert.deepEqual(studio.getState().approvedBlueprint.unresolvedDecisions, fixture.baseBlueprint.unresolvedDecisions);
  assert.match(markdown.content, /## Unresolved owner decisions/);
  assert.match(markdown.content, /Asset and account ownership/);
  assert.match(markdown.content, /# Decision-ready Draft Planning Blueprint/);
});

test("P0-09 WebMCP is structurally essential to the typed shared-state boundary", () => {
  const definitions = createToolDefinitions(createStudio());
  assert.deepEqual(definitions.map((tool) => tool.name), TOOL_NAMES);
  assert.equal(definitions.find((tool) => tool.name === "inspect_vendor_offer").annotations.readOnlyHint, true);
  assert.equal(definitions.find((tool) => tool.name === "stage_blueprint_revision").annotations.readOnlyHint, false);
  assert.equal(definitions.find((tool) => tool.name === "commit_approved_blueprint").annotations.readOnlyHint, false);
  assert.ok(TOOL_NAMES.includes("get_approval_status"));
  assert.ok(TOOL_NAMES.includes("export_build_blueprint"));
  assert.match(index, /Seven-tool inventory/);
  assert.match(index, /data-tool="get_approval_status"/);
  assert.match(appSource, /Preview adapter/);
  assert.doesNotMatch(index, /Native WebMCP active/);
  assert.match(index, /id="toolCallProof"/);
});

test("P0-10 public copy distinguishes scenario state and limits draft authority", () => {
  assert.match(index, /Use a structured scenario/);
  assert.ok(index.includes(STRUCTURED_SCENARIO_ACKNOWLEDGMENT));
  assert.match(index, /Do not enter personal data, customer information, confidential or regulated information/);
  assert.match(index, /no backend or persistence/i);
  assert.match(index, /browser or AI provider may process the structured selections and tool results under its own terms and privacy settings/i);
  assert.match(index, /downloads begin only when you choose Download/i);
  assert.match(index, /downloaded draft planning blueprint may remain on this device until I delete it/i);
  assert.match(index, /never selects or hires vendors, purchases or pays, guarantees outcomes, or writes to external systems/i);
  assert.match(index, /No agent or URL can select or populate the structured lane/);
  assert.match(index, /bundled fictional state or human-activated structured general-category state/i);
  assert.match(index, /Decision-ready draft/);
  assert.doesNotMatch(index, /Build-ready blueprint/i);
  assert.doesNotMatch(index, /name="(?:data_feature_classes|support_period_band|payment_structure)"/);
  assert.doesNotMatch(index, /<textarea/i);
  assert.doesNotMatch(index, /<input[^>]+type="(?:text|url|file|hidden)"/i);
  assert.doesNotMatch(appSource, /localStorage|sessionStorage|indexedDB|document\.cookie|navigator\.serviceWorker|location\.(?:search|hash)|document\.referrer/);
  assert.match(index, /Know Before Yes/);
  assert.match(index, /Positioning<\/span> Build Before You Buy\.<\/p>/);
  assert.doesNotMatch(index, /<h1>Build Before You Buy<\/h1>/i);
});
