const NO_INPUT_SCHEMA = { type: "object", properties: {}, additionalProperties: false };

export const TOOL_NAMES = Object.freeze([
  "inspect_vendor_offer",
  "find_missing_decisions",
  "compare_solution_paths",
  "stage_blueprint_revision",
  "get_approval_status",
  "commit_approved_blueprint",
  "export_build_blueprint"
]);

const withUpdate = (name, execute, onAfterExecution) => async (input = {}) => {
  const result = await execute(input);
  onAfterExecution({ name, input, result });
  return result;
};

export const createToolDefinitions = (studio, onAfterExecution = () => {}) => [
  {
    name: "inspect_vendor_offer",
    title: "Inspect the active offer scenario",
    description: "Read the bundled fictional offer or human-activated normalized scenario as structured scope, cost signals, omissions, and clarity risks. Does not change decision state.",
    inputSchema: NO_INPUT_SCHEMA,
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: withUpdate("inspect_vendor_offer", () => studio.inspectVendorOffer(), onAfterExecution)
  },
  {
    name: "find_missing_decisions",
    title: "Find missing owner decisions",
    description: "Return unresolved owner decisions with plain-language questions and exact sources from the bundled offer or normalized scenario categories.",
    inputSchema: {
      type: "object",
      properties: {
        focus: {
          type: "string",
          enum: ["all", "high", "platform", "ownership", "operations"],
          description: "Optional decision area to narrow the result."
        }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: withUpdate("find_missing_decisions", (input) => studio.findMissingDecisions(input), onAfterExecution)
  },
  {
    name: "compare_solution_paths",
    title: "Compare website and app paths",
    description: "Compare three named solution paths for the active scenario by fit, speed, cost shape, risks, and required assumptions.",
    inputSchema: {
      type: "object",
      properties: {
        priority: {
          type: "string",
          enum: ["balanced", "fastest", "lowest_commitment", "broadest"],
          description: "The owner's comparison priority."
        }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, untrustedContentHint: true },
    execute: withUpdate("compare_solution_paths", (input) => studio.compareSolutionPaths(input), onAfterExecution)
  },
  {
    name: "stage_blueprint_revision",
    title: "Stage a draft planning revision",
    description: "Prepare a reversible draft planning blueprint revision for human review. Staging never changes approved draft state and invalidates earlier approval.",
    inputSchema: {
      type: "object",
      properties: {
        pathId: {
          type: "string",
          enum: ["website_first", "staged_platform", "combined_launch"],
          description: "The named solution path to stage."
        },
        resolvedDecisionIds: {
          type: "array",
          items: { type: "string", enum: ["ownership", "design_ownership", "domain_ownership", "store_ownership", "app_job", "data_boundary", "success_measure", "support_exit", "payment_milestones"] },
          maxItems: 9,
          uniqueItems: true,
          description: "Decisions the owner has already settled."
        },
        rationaleId: {
          type: "string",
          enum: ["evidence_before_app", "website_first_only", "combined_only_if_validated"],
          description: "Fixed scenario rationale; free text is intentionally unavailable."
        }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    execute: withUpdate("stage_blueprint_revision", (input) => studio.stageBlueprintRevision(input), onAfterExecution)
  },
  {
    name: "get_approval_status",
    title: "Get approval status",
    description: "Read whether a draft revision is staged, human-approved, or committed, including the exact revision id and whether commit is allowed.",
    inputSchema: NO_INPUT_SCHEMA,
    annotations: { readOnlyHint: true, untrustedContentHint: false },
    execute: withUpdate("get_approval_status", () => studio.getApprovalStatus(), onAfterExecution)
  },
  {
    name: "commit_approved_blueprint",
    title: "Commit an approved draft",
    description: "Move the exact staged draft revision into approved in-session state only after matching approval from the visible human UI. Does not finalize a specification, write to an external system, or bypass rejection.",
    inputSchema: {
      type: "object",
      properties: {
        revisionId: { type: "string", maxLength: 80, description: "The exact staged revision id." }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: false, untrustedContentHint: false },
    execute: withUpdate("commit_approved_blueprint", (input) => studio.commitApprovedBlueprint(input), onAfterExecution)
  },
  {
    name: "export_build_blueprint",
    title: "Export the approved planning draft",
    description: "Return a decision-ready Markdown or JSON draft planning blueprint derived only from committed, human-approved in-session state. Rejects export before approval and remains subject to independent review.",
    inputSchema: {
      type: "object",
      properties: {
        format: { type: "string", enum: ["markdown", "json"], description: "Local export format." }
      },
      additionalProperties: false
    },
    annotations: { readOnlyHint: true, untrustedContentHint: false },
    execute: withUpdate("export_build_blueprint", (input) => studio.exportBuildBlueprint(input), onAfterExecution)
  }
];

export const createLocalToolHarness = (studio, onAfterExecution = () => {}) => {
  const definitions = createToolDefinitions(studio, onAfterExecution);
  const byName = new Map(definitions.map((definition) => [definition.name, definition]));
  return {
    mode: "preview-adapter",
    discoverTools: () => definitions.map(({ execute, ...definition }) => ({ ...definition })).sort((a, b) => a.name.localeCompare(b.name)),
    invokeTool: async (name, input = {}) => {
      const tool = byName.get(name);
      if (!tool) throw new RangeError(`Unknown tool: ${name}`);
      return tool.execute(input);
    }
  };
};

export const registerWebMCPTools = async ({ studio, modelContext, onAfterExecution = () => {} }) => {
  const definitions = createToolDefinitions(studio, onAfterExecution);
  if (!modelContext || typeof modelContext.registerTool !== "function") {
    return { mode: "preview-adapter", registered: [], definitions };
  }
  for (const definition of definitions) {
    await modelContext.registerTool(definition);
  }
  return { mode: "native-webmcp", registered: definitions.map((tool) => tool.name), definitions };
};
