import { createStudio, fixture } from "./domain.js";
import { createLocalToolHarness, registerWebMCPTools, TOOL_NAMES } from "./tools.js";

const studio = createStudio();
let latestExport = null;
let currentResults = {};
let runtimeMode = "checking";
const callEvidence = new Map();

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

const categoryLabels = {
  not_stated: "Not stated",
  under_5k: "Under $5k",
  "5k_to_15k": "$5k–$15k",
  "15k_to_30k": "$15k–$30k",
  over_30k: "Over $30k",
  none: "None",
  under_250_month: "Under $250/month",
  "250_to_1000_month": "$250–$1,000/month",
  over_1000_month: "Over $1,000/month"
};

const categoryLabel = (value) => categoryLabels[value] ?? String(value).replaceAll("_", " ");

const escapeHtml = (value) => String(value)
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#039;");

const pathName = (id) => fixture.solutionPaths.find((path) => path.id === id)?.name ?? "Not selected";

const setStep = (step, complete = true) => {
  const node = document.querySelector(`[data-step="${step}"]`);
  if (node) node.classList.toggle("complete", complete);
};

const renderToolCallProof = (name, result, surface) => {
  const surfaceLabel = surface === "native-agent" ? "Native agent call" : "Local rehearsal call";
  const outcome = result?.ok === false
    ? `Structured rejection: ${result.code ?? "REQUEST_REJECTED"}`
    : "Structured result returned";
  $("#toolCallProof").innerHTML = `
    <span>${surfaceLabel}</span>
    <code>${escapeHtml(name)}</code>
    <strong>${escapeHtml(outcome)}</strong>`;
};

const renderRegistry = (mode = runtimeMode) => {
  runtimeMode = mode;
  const nativeApiDetected = mode === "native-webmcp";
  $("#webmcpMode").textContent = nativeApiDetected ? "Native API detected" : "Preview adapter";
  $("#webmcpMode").className = `status-pill ${nativeApiDetected ? "safe" : "neutral"}`;
  $("#webmcpExplanation").textContent = nativeApiDetected
    ? "The browser exposed document.modelContext and accepted all seven registrations. Registration is conditional evidence—not proof of a native call; each call badge identifies its actual surface."
    : "This browser/origin did not expose document.modelContext. The local rehearsal adapter uses the same seven definitions; native discovery and invocation remain unproven.";
  $("#toolRegistry").innerHTML = TOOL_NAMES.map((name, index) => {
    const evidence = callEvidence.get(name);
    const state = evidence ? (evidence.ok ? "called" : "rejected") : "waiting";
    const label = evidence
      ? `${evidence.surface === "native-agent" ? "native" : "rehearsal"} · ${evidence.ok ? "returned" : evidence.code}`
      : "not called";
    return `<li class="${state}" data-tool-name="${name}"><span>${String(index + 1).padStart(2, "0")}</span><code>${name}</code><em>${escapeHtml(label)}</em></li>`;
  }).join("");
};

const renderOffer = () => {
  const state = studio.getState();
  const structured = state.scenarioKind === "structured_general_categories";
  $("#offerInputLabel").textContent = structured ? "Structured general-category input" : "Bundled fictional input";
  $("#offerTitle").textContent = state.offer.title;
  $("#offerTypeBadge").textContent = structured ? "General categories" : "Fictional offer";
  $("#offerTypeBadge").className = `status-pill ${structured ? "safe" : "synthetic"}`;
  $("#offerPromise").textContent = structured ? state.offer.promise : `“${state.offer.promise}”`;
  $("#offerUpfront").textContent = structured
    ? categoryLabel(state.offer.price.upfrontBand)
    : `$${state.offer.price.upfrontUsd.toLocaleString()}`;
  $("#offerRecurring").textContent = structured
    ? categoryLabel(state.offer.price.recurringBand)
    : `$${state.offer.price.recurringMonthlyUsd.toLocaleString()}`;
  $("#offerTimeline").textContent = state.offer.timeline;
  $("#offerDeliverables").innerHTML = state.offer.deliverables.length
    ? state.offer.deliverables.map((item) => `<li>${escapeHtml(item)}</li>`).join("")
    : "<li>No deliverable class selected.</li>";
  const stageButton = $('[data-tool="stage_blueprint_revision"]');
  if (stageButton) stageButton.textContent = structured
    ? "Stage default structured-scenario path"
    : "Stage default fictional-scenario path";
};

const recordToolEvidence = (name, result, surface) => {
  callEvidence.set(name, {
    ok: result?.ok !== false,
    code: result?.code ?? "OK",
    surface
  });
  renderToolCallProof(name, result, surface);
  renderRegistry();
};

const localHarness = createLocalToolHarness(studio, ({ name, result }) => {
  if (name === "stage_blueprint_revision") {
    delete currentResults.get_approval_status;
    delete currentResults.commit_approved_blueprint;
    delete currentResults.export_build_blueprint;
    latestExport = null;
  }
  currentResults[name] = result;
  recordToolEvidence(name, result, "local-rehearsal");
  render();
});

const renderAnalysis = () => {
  const result = currentResults.inspect_vendor_offer;
  if (!result) return;
  const [primaryRisk, ...additionalRisks] = result.clarityRisks;
  const costValue = result.scenarioKind === "structured_general_categories"
    ? `${categoryLabel(result.costSignals.upfrontBand)} + ${categoryLabel(result.costSignals.recurringBand)}`
    : `$${result.costSignals.firstYearVisibleUsd.toLocaleString()}`;
  $("#analysisOutput").className = "analysis-result";
  $("#analysisOutput").innerHTML = `
    <div class="analysis-headline"><span>${result.scenarioKind === "structured_general_categories" ? "Selected cost bands" : "Visible first-year cost"}</span><strong>${escapeHtml(costValue)}</strong></div>
    <p>${escapeHtml(result.headline)}</p>
    <div class="spotlight-line"><span>${primaryRisk ? "One material gap" : "Gap result"}</span><strong>${escapeHtml(primaryRisk ?? "No missing or unclear term signal was selected.")}</strong></div>
    <details class="compact-evidence"><summary>${additionalRisks.length} additional clarity risks preserved</summary><ul>${additionalRisks.map((risk) => `<li>${escapeHtml(risk)}</li>`).join("")}</ul></details>
    <small>${escapeHtml(result.note)}</small>`;
  setStep("offer");
};

const decisionCard = (decision, featured = false) => `
  <article class="decision-card ${featured ? "featured-gap" : ""}">
    <span class="severity ${decision.severity}">${decision.severity}</span>
    <h3>${escapeHtml(decision.title)}</h3>
    <p>${escapeHtml(decision.question)}</p>
    <div class="source-evidence"><strong>Exact source gap</strong><code>${escapeHtml(decision.sourceRef)}</code><span>${escapeHtml(decision.sourceEvidence)}</span></div>
    <small>${escapeHtml(decision.affects)} · ${escapeHtml(decision.whyItMatters)}</small>
  </article>`;

const renderDecisions = () => {
  const result = currentResults.find_missing_decisions;
  if (!result) return;
  const [primary, ...additional] = result.decisions;
  if (!primary) {
    $("#decisionOutput").innerHTML = '<div class="empty-state"><p>No missing or unclear decision category was selected.</p></div>';
    setStep("gaps");
    return;
  }
  $("#decisionOutput").innerHTML = `
    ${decisionCard(primary, true)}
    <details class="evidence-drawer"><summary>Inspect ${additional.length} additional missing decisions</summary><div class="decision-grid compact-grid">${additional.map((decision) => decisionCard(decision)).join("")}</div></details>`;
  setStep("gaps");
};

const pathCard = (path, featured = false) => `
  <article class="path-card ${featured ? "featured" : ""}">
    <span class="path-label">${escapeHtml(path.label)}</span>
    <h3>${escapeHtml(path.name)}</h3>
    <p>${escapeHtml(path.fit)}</p>
    <dl>
      <div><dt>One tradeoff</dt><dd>${escapeHtml(path.costShape)}</dd></div>
      <div><dt>Timing</dt><dd>${escapeHtml(path.speed)}</dd></div>
    </dl>
    <small>Must be true: ${path.mustBeTrue.map(escapeHtml).join(" · ")}</small>
  </article>`;

const renderComparison = () => {
  const result = currentResults.compare_solution_paths;
  if (!result) return;
  const defaultPath = result.paths.find((path) => path.id === result.defaultPathId);
  const alternatives = result.paths.filter((path) => path.id !== result.defaultPathId);
  $("#comparisonOutput").innerHTML = `
    ${pathCard(defaultPath, true)}
    <p class="scenario-fit-note">${escapeHtml(result.scenarioFitBasis)}</p>
    <details class="evidence-drawer"><summary>Inspect the other ${alternatives.length} named paths</summary><div class="path-grid compact-grid">${alternatives.map((path) => pathCard(path)).join("")}</div></details>`;
  setStep("paths");
};

const renderApprovalStatus = () => {
  const result = currentResults.get_approval_status;
  if (!result) {
    $("#approvalStatusProof").className = "approval-status-proof waiting";
    $("#approvalStatusProof").textContent = "Invoke get_approval_status after the visible approval to prove the exact revision is ready.";
    return;
  }
  $("#approvalStatusProof").className = `approval-status-proof ${result.canCommit ? "approved" : "waiting"}`;
  $("#approvalStatusProof").innerHTML = `<code>get_approval_status</code><strong>${escapeHtml(result.status)}</strong><span>${escapeHtml(result.revisionId ?? "no revision")} · source ${escapeHtml(result.approvalSource ?? "none")} · canCommit ${String(result.canCommit)}</span>`;
};

const renderState = () => {
  const state = studio.getState();
  const staged = state.stagedBlueprint;
  const approved = state.approvedBlueprint;
  const approval = state.approval;

  $("#stagedPath").textContent = staged ? pathName(staged.selectedPath) : "Nothing staged";
  $("#stagedSummary").textContent = staged
    ? `${staged.revisionId} is pending. Approved state remains ${approved ? approved.revisionId : "the baseline"}.`
    : "A proposed change will appear here without altering approved state.";
  $("#approvedPath").textContent = approved ? pathName(approved.selectedPath) : "No platform path approved";
  $("#approvedSummary").textContent = approved
    ? `${approved.revisionId} crossed the in-session gate after matching visible approval.`
    : "The starting brief stays untouched while the agent prepares a proposal.";

  $("#blueprintStatus").textContent = approved ? "Approved in session" : staged ? "Staged" : "Baseline";
  $("#blueprintStatus").className = `status-pill ${approved ? "safe" : staged ? "waiting" : "neutral"}`;
  $("#commitButton").disabled = !staged;
  $("#approvalStatusButton").disabled = !staged;
  $("#exportButton").disabled = !staged;
  $("#approveButton").disabled = !staged || approval?.revisionId === staged.revisionId;
  $("#approvalRevision").textContent = staged
    ? approval?.revisionId === staged.revisionId
      ? `${staged.revisionId} · visibly approved · status check required`
      : `${staged.revisionId} · awaiting visible approval`
    : "No revision awaiting approval";

  if (staged) setStep("stage");
  if (approved) setStep("gate");

  const commit = currentResults.commit_approved_blueprint;
  if (commit?.ok === false) {
    $("#gateMessage").className = "gate-message rejected";
    $("#gateMessage").innerHTML = `<strong>Commit rejected — approved state unchanged.</strong><span><code>${escapeHtml(commit.code)}</code> · ${escapeHtml(commit.message)}</span>`;
    setStep("gate");
  } else if (commit?.ok) {
    $("#gateMessage").className = "gate-message approved";
    $("#gateMessage").innerHTML = `<strong>Exact approved revision committed in session.</strong><span>${escapeHtml(commit.revisionId)} matches the visible approval; no external system was written.</span>`;
  } else if (approval && staged) {
    $("#gateMessage").className = "gate-message approved";
    $("#gateMessage").innerHTML = `<strong>Visible approval recorded.</strong><span>Invoke get_approval_status, then request commit for this exact revision.</span>`;
  } else {
    $("#gateMessage").className = "gate-message waiting";
    $("#gateMessage").innerHTML = `<strong>In-session gate is armed.</strong><span>Stage a revision, then prove that commit and export both reject before approval.</span>`;
  }

  renderApprovalStatus();
  $("#eventTrail").innerHTML = state.events.length
    ? [...state.events].reverse().map((event) => `
      <li class="event ${event.status}">
        <span>${String(event.sequence).padStart(2, "0")}</span>
        <div><strong>${escapeHtml(event.status.replaceAll("_", " "))}</strong><p>${escapeHtml(event.message)}</p></div>
      </li>`).join("")
    : '<li class="empty-event">No state-changing event yet.</li>';
};

const renderExport = () => {
  const result = currentResults.export_build_blueprint;
  const state = studio.getState();
  if (!result) {
    latestExport = null;
    $("#downloadButton").disabled = true;
    $("#exportStatus").textContent = state.stagedBlueprint ? "Test denial" : "Stage first";
    $("#exportStatus").className = "status-pill waiting";
    $("#exportSummary").className = "export-summary waiting";
    $("#exportSummary").innerHTML = state.stagedBlueprint
      ? `<strong>Preapproval proof required</strong><span>Attempt export now; the tool must return APPROVED_BLUEPRINT_REQUIRED without changing state.</span>`
      : `<strong>No export requested</strong><span>Stage the fictional default path first.</span>`;
    $("#exportPreview").textContent = "No approved draft yet.";
    return;
  }
  if (!result.ok) {
    latestExport = null;
    $("#downloadButton").disabled = true;
    $("#exportStatus").textContent = "Rejected before approval";
    $("#exportStatus").className = "status-pill synthetic";
    $("#exportSummary").className = "export-summary rejected";
    $("#exportSummary").innerHTML = `<strong>Export rejected — approved state unchanged.</strong><span><code>${escapeHtml(result.code)}</code> · ${escapeHtml(result.message)}</span>`;
    $("#exportPreview").textContent = `${result.code}\n${result.message}`;
    setStep("gate");
    return;
  }
  latestExport = result;
  const approved = state.approvedBlueprint;
  const identityMatches = approved?.revisionId === result.revisionId;
  $("#exportStatus").textContent = identityMatches ? "Exact match" : "Mismatch";
  $("#exportStatus").className = `status-pill ${identityMatches ? "safe" : "synthetic"}`;
  $("#downloadButton").disabled = !identityMatches || !$("#downloadPersistenceAcknowledgment").checked;
  $("#exportSummary").className = `export-summary ${identityMatches ? "approved" : "rejected"}`;
  $("#exportSummary").innerHTML = `
    <div><span>Before</span><strong>${state.scenarioKind === "structured_general_categories" ? "Structured general categories without an approved draft path" : "One bundled fictional package assumed website + app"}</strong></div>
    <div><span>After</span><strong>${escapeHtml(pathName(approved.selectedPath))} · ${approved.unresolvedDecisions.length} decisions preserved</strong></div>
    <p><code>approved ${escapeHtml(approved.revisionId)}</code><code>exported ${escapeHtml(result.revisionId)}</code><strong>${identityMatches ? "Exact revision match" : "Revision mismatch"}</strong></p>`;
  $("#exportPreview").textContent = result.content;
  setStep("export");
};

function render() {
  renderOffer();
  renderAnalysis();
  renderDecisions();
  renderComparison();
  renderState();
  renderExport();
}

const runTool = async (name) => {
  const state = studio.getState();
  const inputs = {
    inspect_vendor_offer: {},
    find_missing_decisions: { focus: "all" },
    compare_solution_paths: { priority: "balanced" },
    stage_blueprint_revision: {
      pathId: currentResults.compare_solution_paths?.defaultPathId ?? "staged_platform",
      resolvedDecisionIds: [],
      rationaleId: currentResults.compare_solution_paths?.defaultPathId === "website_first"
        ? "website_first_only"
        : currentResults.compare_solution_paths?.defaultPathId === "combined_launch"
          ? "combined_only_if_validated"
          : "evidence_before_app"
    },
    get_approval_status: {},
    commit_approved_blueprint: { revisionId: state.stagedBlueprint?.revisionId },
    export_build_blueprint: { format: "markdown" }
  };
  const button = document.querySelector(`[data-tool="${name}"]`);
  if (button) {
    button.disabled = true;
    button.dataset.originalLabel ||= button.textContent;
    button.textContent = `Calling ${name}…`;
  }
  try {
    await localHarness.invokeTool(name, inputs[name]);
  } catch (error) {
    $("#gateMessage").className = "gate-message rejected";
    $("#gateMessage").innerHTML = `<strong>Tool input rejected.</strong><span>${escapeHtml(error.message)}</span>`;
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = button.dataset.originalLabel;
    }
    render();
  }
};

$$('.tool-action').forEach((button) => {
  button.addEventListener("click", () => runTool(button.dataset.tool));
});

$("#approveButton").addEventListener("click", () => {
  const revisionId = studio.getState().stagedBlueprint?.revisionId;
  if (!revisionId) return;
  const result = studio.recordHumanApproval(revisionId, "human-ui");
  delete currentResults.get_approval_status;
  delete currentResults.commit_approved_blueprint;
  delete currentResults.export_build_blueprint;
  latestExport = null;
  if (!result.ok) {
    $("#gateMessage").className = "gate-message rejected";
    $("#gateMessage").innerHTML = `<strong>Approval rejected.</strong><span>${escapeHtml(result.message)}</span>`;
  }
  render();
});

$("#downloadButton").addEventListener("click", () => {
  if (!latestExport || !$("#downloadPersistenceAcknowledgment").checked) return;
  const blob = new Blob([latestExport.content], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = latestExport.filename;
  link.click();
  URL.revokeObjectURL(url);
});

$("#downloadPersistenceAcknowledgment").addEventListener("change", renderExport);

const resetVisibleScenarioControls = () => {
  $("#structuredScenarioAcknowledgment").checked = false;
  $$("#structuredScenarioPanel select").forEach((control) => { control.value = ""; });
  $$('#structuredScenarioPanel input[type="checkbox"]:not(#structuredScenarioAcknowledgment)').forEach((control) => { control.checked = false; });
  $("#structuredScenarioPanel").hidden = true;
  $("#showStructuredScenarioButton").setAttribute("aria-expanded", "false");
  $("#structuredScenarioStatus").className = "";
  $("#structuredScenarioStatus").textContent = "Nothing entered or activated.";
};

const clearSessionPresentation = () => {
  currentResults = {};
  latestExport = null;
  callEvidence.clear();
  $("#downloadPersistenceAcknowledgment").checked = false;
  $("#toolCallProof").innerHTML = '<span>Capability event</span><code>No tool invoked yet</code><strong>Waiting for the first structured call</strong>';
  $$(".journey-list li").forEach((node) => node.classList.remove("complete"));
  $("#analysisOutput").className = "empty-state";
  $("#analysisOutput").innerHTML = '<span aria-hidden="true">⌁</span><p>Run the offer inspection. Structured cost signals and clarity risks will appear here.</p>';
  $("#decisionOutput").innerHTML = "";
  $("#comparisonOutput").innerHTML = '<div class="path-grid"><div class="path-placeholder">Website first</div><div class="path-placeholder featured">Staged website → app</div><div class="path-placeholder">Combined launch</div></div>';
};

$("#showStructuredScenarioButton").addEventListener("click", () => {
  const panel = $("#structuredScenarioPanel");
  panel.hidden = !panel.hidden;
  $("#showStructuredScenarioButton").setAttribute("aria-expanded", String(!panel.hidden));
});

const selectedValues = (name) => $$(`#structuredScenarioPanel input[name="${name}"]:checked`).map((control) => control.value);
const selectedValue = (name) => $(`#structuredScenarioPanel select[name="${name}"]`).value;

$("#activateStructuredScenarioButton").addEventListener("click", () => {
  const scenario = {
    project_surface: selectedValue("project_surface"),
    primary_goal: selectedValue("primary_goal"),
    upfront_budget_band: selectedValue("upfront_budget_band"),
    recurring_cost_band: selectedValue("recurring_cost_band"),
    timeline_band: selectedValue("timeline_band"),
    deliverable_classes: selectedValues("deliverable_classes"),
    terms_signals: {
      source_code_ownership: selectedValue("source_code_ownership"),
      design_file_ownership: selectedValue("design_file_ownership"),
      domain_ownership: selectedValue("domain_ownership"),
      store_account_ownership: selectedValue("store_account_ownership"),
      data_scope: selectedValue("data_scope"),
      success_metric: selectedValue("success_metric"),
      support_exit: selectedValue("support_exit"),
      payment_milestones: selectedValue("payment_milestones")
    },
    app_job_state: selectedValue("app_job_state")
  };
  try {
    const result = studio.activateStructuredScenario(scenario, {
      source: "human-ui",
      acknowledged: $("#structuredScenarioAcknowledgment").checked
    });
    if (!result.ok) {
      $("#structuredScenarioStatus").className = "rejected";
      $("#structuredScenarioStatus").textContent = `${result.code}: ${result.message}`;
      return;
    }
    clearSessionPresentation();
    $("#structuredScenarioStatus").className = "approved";
    $("#structuredScenarioStatus").textContent = "Structured scenario active in this browser tab. No approved state was changed.";
    renderRegistry();
    render();
  } catch (error) {
    $("#structuredScenarioStatus").className = "rejected";
    $("#structuredScenarioStatus").textContent = error.message;
  }
});

const resetSession = () => {
  studio.resetStudio();
  clearSessionPresentation();
  resetVisibleScenarioControls();
  renderRegistry();
  render();
};

$("#resetButton").addEventListener("click", resetSession);
window.addEventListener("pageshow", resetSession);

resetSession();

const registration = await registerWebMCPTools({
  studio,
  modelContext: document.modelContext,
  onAfterExecution: ({ name, result }) => {
    currentResults[name] = result;
    recordToolEvidence(name, result, "native-agent");
    render();
  }
});

renderRegistry(registration.mode);
render();
