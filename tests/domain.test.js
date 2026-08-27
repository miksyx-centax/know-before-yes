import test from "node:test";
import assert from "node:assert/strict";
import {
  createStudio,
  normalizeStructuredScenario,
  STRUCTURED_SCENARIO_SCHEMA
} from "../src/domain.js";

const validStructuredScenario = () => ({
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
});

test("domain read-only analysis never changes decision state", () => {
  const studio = createStudio();
  const before = studio.getState();
  const analysis = studio.inspectVendorOffer();
  const gaps = studio.findMissingDecisions({ focus: "all" });
  const comparison = studio.compareSolutionPaths({ priority: "balanced" });
  const after = studio.getState();

  assert.equal(analysis.synthetic, true);
  assert.equal(gaps.count, 5);
  assert.equal(comparison.defaultPathId, "staged_platform");
  assert.match(comparison.scenarioFitBasis, /bundled fictional example/i);
  assert.deepEqual(after, before);
});

test("domain rejects an unapproved commit without mutating approved state", () => {
  const studio = createStudio();
  const staged = studio.stageBlueprintRevision({ pathId: "staged_platform", rationaleId: "evidence_before_app" });
  const rejected = studio.commitApprovedBlueprint({ revisionId: staged.revisionId });
  const state = studio.getState();

  assert.equal(rejected.ok, false);
  assert.equal(rejected.code, "HUMAN_APPROVAL_REQUIRED");
  assert.equal(rejected.approvedStateChanged, false);
  assert.equal(state.approvedBlueprint, null);
  assert.equal(state.events.at(-1).status, "rejected");
});

test("domain requires visible human source and exact revision", () => {
  const studio = createStudio();
  const first = studio.stageBlueprintRevision({ pathId: "website_first", rationaleId: "website_first_only" });

  assert.equal(studio.recordHumanApproval(first.revisionId, "agent").code, "UI_APPROVAL_REQUIRED");
  assert.equal(studio.recordHumanApproval("rev-wrong", "human-ui").code, "REVISION_MISMATCH");
  assert.equal(studio.getApprovalStatus().canCommit, false);

  const approval = studio.recordHumanApproval(first.revisionId, "human-ui");
  assert.equal(approval.ok, true);
  assert.equal(studio.getApprovalStatus().canCommit, true);
});

test("domain approved commit updates state and enables a decision-ready draft export", () => {
  const studio = createStudio();
  const staged = studio.stageBlueprintRevision({ pathId: "staged_platform", rationaleId: "evidence_before_app" });
  studio.recordHumanApproval(staged.revisionId, "human-ui");
  const committed = studio.commitApprovedBlueprint({ revisionId: staged.revisionId });
  const exported = studio.exportBuildBlueprint({ format: "markdown" });
  const state = studio.getState();

  assert.equal(committed.ok, true);
  assert.equal(committed.approvedStateChanged, true);
  assert.equal(state.approvedBlueprint.revisionId, staged.revisionId);
  assert.equal(exported.ok, true);
  assert.match(exported.content, /# Decision-ready Draft Planning Blueprint/);
  assert.match(exported.content, /Human approval source: human-ui/);
  assert.match(exported.content, /Bundled fictional scenario/);
  assert.equal(exported.scenarioKind, "bundled_fictional");
});

test("domain staging a new revision invalidates stale approval", () => {
  const studio = createStudio();
  const first = studio.stageBlueprintRevision({ pathId: "website_first", rationaleId: "website_first_only" });
  studio.recordHumanApproval(first.revisionId, "human-ui");
  const second = studio.stageBlueprintRevision({ pathId: "staged_platform", rationaleId: "evidence_before_app" });

  assert.equal(studio.getApprovalStatus().status, "awaiting_human_approval");
  const result = studio.commitApprovedBlueprint({ revisionId: second.revisionId });
  assert.equal(result.code, "HUMAN_APPROVAL_REQUIRED");
});

test("domain accepts only fixed synthetic rationale choices", () => {
  const studio = createStudio();
  assert.throws(
    () => studio.stageBlueprintRevision({ pathId: "staged_platform", rationaleId: "owner-free-text" }),
    /Unknown fixed scenario rationale/
  );
  const staged = studio.stageBlueprintRevision({ pathId: "staged_platform", rationaleId: "evidence_before_app" });
  assert.equal(studio.getState().stagedBlueprint.rationaleId, "evidence_before_app");
  assert.equal(staged.ok, true);
});

test("structured scenario normalizes only the exact closed schema", () => {
  const input = validStructuredScenario();
  const normalized = normalizeStructuredScenario(input);
  assert.deepEqual(normalized, input);
  assert.deepEqual(Object.keys(normalized), Object.keys(STRUCTURED_SCENARIO_SCHEMA));
  assert.equal(Object.isFrozen(normalized), true);

  assert.throws(() => normalizeStructuredScenario({ ...input, free_text: "anything" }), /unsupported field/);
  assert.throws(() => normalizeStructuredScenario({ ...input, project_surface: "microsite" }), /supported category/);
  assert.throws(() => normalizeStructuredScenario({ ...input, deliverable_classes: ["ios_app", "ios_app"] }), /duplicates/);
  assert.throws(() => normalizeStructuredScenario({ ...input, data_feature_classes: ["accounts"] }), /unsupported field/);
  assert.throws(() => normalizeStructuredScenario({ ...input, support_period_band: "none" }), /unsupported field/);
  assert.throws(() => normalizeStructuredScenario({ ...input, payment_structure: "milestones" }), /unsupported field/);
  assert.throws(() => normalizeStructuredScenario({
    ...input,
    terms_signals: { ...input.terms_signals, contract_url: "missing" }
  }), /unsupported field/);
});

test("structured scenario activation requires the visible human source and acknowledgment", () => {
  const studio = createStudio();
  const input = validStructuredScenario();
  assert.equal(studio.activateStructuredScenario(input, { source: "agent", acknowledged: true }).code, "UI_SCENARIO_ACTIVATION_REQUIRED");
  assert.equal(studio.activateStructuredScenario(input, { source: "human-ui", acknowledged: false }).code, "SCENARIO_ACKNOWLEDGMENT_REQUIRED");
  assert.equal(studio.getState().scenarioMode, "bundled");

  const activated = studio.activateStructuredScenario(input, { source: "human-ui", acknowledged: true });
  assert.equal(activated.ok, true);
  assert.equal(activated.approvedStateChanged, false);
  assert.equal(activated.scenarioKind, "structured_general_categories");
  assert.deepEqual(activated.normalizedScenario, input);
  assert.equal(studio.getState().scenarioMode, "structured");
  assert.equal(studio.getState().scenarioKind, "structured_general_categories");
  assert.equal(studio.getState().approvedBlueprint, null);
  assert.deepEqual(studio.getState().events, []);
});

test("structured scenario uses the seven-tool state machine and reset restores the exact bundled baseline", () => {
  const baseline = createStudio().getState();
  const studio = createStudio();
  studio.activateStructuredScenario(validStructuredScenario(), { source: "human-ui", acknowledged: true });
  const analysis = studio.inspectVendorOffer();
  const gaps = studio.findMissingDecisions({ focus: "all" });
  const comparison = studio.compareSolutionPaths({ priority: "balanced" });
  const staged = studio.stageBlueprintRevision({
    pathId: comparison.defaultPathId,
    rationaleId: "evidence_before_app"
  });
  assert.equal(analysis.scenarioMode, "structured");
  assert.equal(analysis.scenarioKind, "structured_general_categories");
  assert.deepEqual(analysis.scenario, validStructuredScenario());
  assert.ok(gaps.decisions.every((decision) => decision.sourceRef.startsWith("scenario.")));
  assert.equal(studio.commitApprovedBlueprint({ revisionId: staged.revisionId }).code, "HUMAN_APPROVAL_REQUIRED");
  assert.equal(studio.exportBuildBlueprint({ format: "markdown" }).code, "APPROVED_BLUEPRINT_REQUIRED");
  studio.recordHumanApproval(staged.revisionId, "human-ui");
  assert.equal(studio.commitApprovedBlueprint({ revisionId: staged.revisionId }).ok, true);
  assert.equal(studio.exportBuildBlueprint({ format: "markdown" }).revisionId, staged.revisionId);

  assert.deepEqual(studio.resetStudio(), { ok: true, scenarioMode: "bundled", scenarioKind: "bundled_fictional" });
  assert.deepEqual(studio.getState(), baseline);
});
