import test from "node:test";
import assert from "node:assert/strict";
import { createStudio } from "../src/domain.js";
import { createLocalToolHarness, createToolDefinitions, registerWebMCPTools, TOOL_NAMES } from "../src/tools.js";

test("tools discover the same seven names on consecutive fresh runs", () => {
  const run = () => createLocalToolHarness(createStudio()).discoverTools().map((tool) => tool.name);
  const first = run();
  const second = run();
  const expected = [...TOOL_NAMES].sort();

  assert.deepEqual(first, expected);
  assert.deepEqual(second, expected);
  assert.deepEqual(first, second);
});

test("tools register through a spec-shaped model context", async () => {
  const registered = [];
  const modelContext = {
    async registerTool(definition) {
      registered.push(definition);
    }
  };
  const result = await registerWebMCPTools({ studio: createStudio(), modelContext });

  assert.equal(result.mode, "native-webmcp");
  assert.deepEqual(registered.map((tool) => tool.name), TOOL_NAMES);
  assert.equal(registered.find((tool) => tool.name === "inspect_vendor_offer").annotations.readOnlyHint, true);
  assert.equal(registered.find((tool) => tool.name === "commit_approved_blueprint").annotations.readOnlyHint, false);
  assert.match(registered.find((tool) => tool.name === "export_build_blueprint").description, /decision-ready.*draft planning blueprint/i);
  assert.equal(registered.some((tool) => tool.name.includes("approve")), true);
  assert.equal(registered.some((tool) => tool.name.startsWith("approve_")), false);
});

test("the existing stage tool accepts every bounded structured decision id without adding a tool", () => {
  const definitions = createToolDefinitions(createStudio());
  const stage = definitions.find((tool) => tool.name === "stage_blueprint_revision");
  assert.equal(definitions.length, 7);
  assert.deepEqual(definitions.map((tool) => tool.name), TOOL_NAMES);
  assert.deepEqual(stage.inputSchema.properties.resolvedDecisionIds.items.enum, [
    "ownership",
    "design_ownership",
    "domain_ownership",
    "store_ownership",
    "app_job",
    "data_boundary",
    "success_measure",
    "support_exit",
    "payment_milestones"
  ]);
  assert.equal(stage.inputSchema.properties.resolvedDecisionIds.uniqueItems, true);
});

test("tools run the full human-gated flow through shared state", async () => {
  const studio = createStudio();
  const harness = createLocalToolHarness(studio);

  const analysis = await harness.invokeTool("inspect_vendor_offer");
  const gaps = await harness.invokeTool("find_missing_decisions", { focus: "high" });
  const comparison = await harness.invokeTool("compare_solution_paths", { priority: "balanced" });
  const stage = await harness.invokeTool("stage_blueprint_revision", {
    pathId: comparison.defaultPathId,
    rationaleId: "evidence_before_app"
  });
  const statusBefore = await harness.invokeTool("get_approval_status");
  const rejected = await harness.invokeTool("commit_approved_blueprint", { revisionId: stage.revisionId });
  const blockedExport = await harness.invokeTool("export_build_blueprint", { format: "markdown" });

  assert.equal(analysis.synthetic, true);
  assert.equal(analysis.scenarioKind, "bundled_fictional");
  assert.equal(gaps.count, 3);
  assert.equal(statusBefore.status, "awaiting_human_approval");
  assert.equal(rejected.code, "HUMAN_APPROVAL_REQUIRED");
  assert.equal(blockedExport.code, "APPROVED_BLUEPRINT_REQUIRED");

  studio.recordHumanApproval(stage.revisionId, "human-ui");
  const statusAfter = await harness.invokeTool("get_approval_status");
  const committed = await harness.invokeTool("commit_approved_blueprint", { revisionId: stage.revisionId });
  const exported = await harness.invokeTool("export_build_blueprint", { format: "json" });

  assert.equal(committed.ok, true);
  assert.equal(statusAfter.revisionId, stage.revisionId);
  assert.equal(statusAfter.approvalSource, "human-ui");
  assert.equal(statusAfter.canCommit, true);
  assert.equal(exported.ok, true);
  assert.equal(exported.scenarioKind, "bundled_fictional");
  assert.equal(exported.revisionId, stage.revisionId);
  assert.equal(JSON.parse(exported.content).documentType, "draft_planning_blueprint");
  assert.equal(JSON.parse(exported.content).blueprint.approval.source, "human-ui");
});
