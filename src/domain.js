const deepClone = (value) => JSON.parse(JSON.stringify(value));

const deepFreeze = (value) => {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

const enumField = (...values) => deepFreeze(values);

export const STRUCTURED_SCENARIO_SCHEMA = deepFreeze({
  project_surface: enumField("website", "mobile_app", "website_and_app", "undecided"),
  primary_goal: enumField("inform", "lead_generation", "booking", "commerce", "customer_portal", "internal_workflow", "undecided"),
  upfront_budget_band: enumField("not_stated", "under_5k", "5k_to_15k", "15k_to_30k", "over_30k"),
  recurring_cost_band: enumField("not_stated", "none", "under_250_month", "250_to_1000_month", "over_1000_month"),
  timeline_band: enumField("not_stated", "under_8_weeks", "8_to_16_weeks", "over_16_weeks"),
  deliverable_classes: enumField("marketing_website", "customer_account_area", "ios_app", "android_app", "analytics_dashboard", "content_migration", "maintenance_support", "unspecified_other"),
  terms_signals: deepFreeze({
    source_code_ownership: enumField("stated", "missing", "unclear"),
    design_file_ownership: enumField("stated", "missing", "unclear"),
    domain_ownership: enumField("stated", "missing", "unclear"),
    store_account_ownership: enumField("stated", "missing", "unclear"),
    data_scope: enumField("stated", "missing", "unclear"),
    success_metric: enumField("stated", "missing", "unclear"),
    support_exit: enumField("stated", "missing", "unclear"),
    payment_milestones: enumField("stated", "missing", "unclear")
  }),
  app_job_state: enumField("distinct_job_stated", "unclear", "not_stated", "not_applicable")
});

export const STRUCTURED_SCENARIO_ACKNOWLEDGMENT = "I will enter only general, nonidentifying business scenario categories. I will not enter personal data, customer information, confidential or regulated information, credentials, payment details, private code, production data, documents, URLs, or exact vendor terms. I understand that if I use WebMCP or an AI-enabled browser, that browser or AI provider may process the structured selections and tool results under its own terms and privacy settings.";

const STRUCTURED_SCENARIO_KEYS = Object.keys(STRUCTURED_SCENARIO_SCHEMA);
const TERM_SIGNAL_KEYS = Object.keys(STRUCTURED_SCENARIO_SCHEMA.terms_signals);

const assertExactKeys = (value, expected, label) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TypeError(`${label} must be an object.`);
  }
  const keys = Object.keys(value);
  if (keys.length !== expected.length || keys.some((key) => !expected.includes(key))) {
    throw new RangeError(`${label} contains a missing or unsupported field.`);
  }
};

const assertEnum = (value, allowed, label) => {
  if (!allowed.includes(value)) throw new RangeError(`${label} must use a supported category.`);
  return value;
};

const normalizeEnumArray = (value, allowed, limit, label) => {
  if (!Array.isArray(value)) throw new TypeError(`${label} must be an array.`);
  if (value.length > limit) throw new RangeError(`${label} exceeds its category limit.`);
  if (new Set(value).size !== value.length) throw new RangeError(`${label} cannot contain duplicates.`);
  value.forEach((item) => assertEnum(item, allowed, label));
  return [...value];
};

export const normalizeStructuredScenario = (input) => {
  assertExactKeys(input, STRUCTURED_SCENARIO_KEYS, "Structured scenario");
  assertExactKeys(input.terms_signals, TERM_SIGNAL_KEYS, "terms_signals");
  const normalized = {
    project_surface: assertEnum(input.project_surface, STRUCTURED_SCENARIO_SCHEMA.project_surface, "project_surface"),
    primary_goal: assertEnum(input.primary_goal, STRUCTURED_SCENARIO_SCHEMA.primary_goal, "primary_goal"),
    upfront_budget_band: assertEnum(input.upfront_budget_band, STRUCTURED_SCENARIO_SCHEMA.upfront_budget_band, "upfront_budget_band"),
    recurring_cost_band: assertEnum(input.recurring_cost_band, STRUCTURED_SCENARIO_SCHEMA.recurring_cost_band, "recurring_cost_band"),
    timeline_band: assertEnum(input.timeline_band, STRUCTURED_SCENARIO_SCHEMA.timeline_band, "timeline_band"),
    deliverable_classes: normalizeEnumArray(input.deliverable_classes, STRUCTURED_SCENARIO_SCHEMA.deliverable_classes, 8, "deliverable_classes"),
    terms_signals: Object.fromEntries(TERM_SIGNAL_KEYS.map((key) => [
      key,
      assertEnum(input.terms_signals[key], STRUCTURED_SCENARIO_SCHEMA.terms_signals[key], `terms_signals.${key}`)
    ])),
    app_job_state: assertEnum(input.app_job_state, STRUCTURED_SCENARIO_SCHEMA.app_job_state, "app_job_state")
  };
  return deepFreeze(normalized);
};

export const SYNTHETIC_OFFER = deepFreeze({
  id: "synthetic-northstar-growth-launch",
  synthetic: true,
  scenarioKind: "bundled_fictional",
  vendor: "Northstar Digital Studio (fictional)",
  title: "Growth Launch Website + App Package",
  disclaimer: "Bundled fictional scenario — not a real vendor, quote, customer, or measured result.",
  price: {
    upfrontUsd: 18500,
    recurringMonthlyUsd: 750,
    excluded: ["App-store fees", "Paid media", "Copywriting beyond five pages"]
  },
  timeline: "12–16 weeks after kickoff",
  promise: "Launch a modern website and companion mobile presence that turns more visitors into loyal customers.",
  deliverables: [
    "Responsive five-page marketing website",
    "Customer account area",
    "iOS and Android companion app",
    "Basic analytics dashboard",
    "Three months of post-launch support"
  ],
  statedTerms: [
    "50% deposit at kickoff",
    "Remaining project fee due before launch",
    "Monthly care plan begins at launch",
    "One consolidated revision round per phase"
  ],
  omissions: [
    "Who owns the source code, design files, accounts, and domain",
    "Whether the mobile app is native, cross-platform, or a wrapped website",
    "Which business job requires an app on day one",
    "What data the account area stores and how it is protected",
    "What success means and which analytics events prove it",
    "What happens after the three-month support window"
  ]
});

const MISSING_DECISIONS = deepFreeze([
  {
    id: "ownership",
    title: "Asset and account ownership",
    question: "Will the business own the repository, design files, domain, analytics, and store accounts?",
    sourceRef: "offer.omissions[0]",
    sourceEvidence: "Who owns the source code, design files, accounts, and domain",
    whyItMatters: "Without named ownership, switching vendors or maintaining the product can become difficult.",
    affects: "Governance and handoff",
    severity: "high"
  },
  {
    id: "app_job",
    title: "The app's unique job",
    question: "What recurring customer task is meaningfully better in an installed app than on a responsive website?",
    sourceRef: "offer.omissions[2]",
    sourceEvidence: "Which business job requires an app on day one",
    whyItMatters: "An app without a distinct job adds build and release overhead without a clear user benefit.",
    affects: "Platform path",
    severity: "high"
  },
  {
    id: "data_boundary",
    title: "Account data boundary",
    question: "What information will customer accounts store, and what is explicitly excluded?",
    sourceRef: "offer.omissions[3]",
    sourceEvidence: "What data the account area stores and how it is protected",
    whyItMatters: "Data scope changes security, privacy, support, and architecture requirements.",
    affects: "Technical scope",
    severity: "high"
  },
  {
    id: "success_measure",
    title: "Success measure",
    question: "Which observable customer action will show that the launch is useful?",
    sourceRef: "offer.omissions[4]",
    sourceEvidence: "What success means and which analytics events prove it",
    whyItMatters: "A broad growth promise cannot become testable acceptance criteria without a defined action.",
    affects: "Measurement",
    severity: "medium"
  },
  {
    id: "support_exit",
    title: "Support and exit plan",
    question: "What is included after month three, and how can the business transition to another maintainer?",
    sourceRef: "offer.omissions[5]",
    sourceEvidence: "What happens after the three-month support window",
    whyItMatters: "Recurring cost and operational dependency continue after the initial launch.",
    affects: "Operations",
    severity: "medium"
  }
]);

const SOLUTION_PATHS = deepFreeze([
  {
    id: "website_first",
    name: "Website first",
    label: "Fastest clarity",
    fit: "Fits when the core customer job can be completed in a responsive browser experience.",
    phases: ["Draft planning blueprint", "Responsive website", "Measure real behavior"],
    costShape: "Lowest initial surface area; app spending is deferred until evidence exists.",
    speed: "Fastest path to a testable launch.",
    risks: ["May defer an app feature customers truly need"],
    mustBeTrue: ["The website can support the first customer job", "Mobile browser use is acceptable"],
    score: 82
  },
  {
    id: "staged_platform",
    name: "Staged website → app",
    label: "Default fictional-scenario path",
    fit: "Fits this bundled scenario when the website is needed now and the app's unique job still needs evidence.",
    phases: ["Draft planning blueprint", "Website foundation", "Behavior checkpoint", "App only if trigger is met"],
    costShape: "Phased commitment with an explicit evidence gate before app development.",
    speed: "Website value arrives early; the app follows only after a defined trigger.",
    risks: ["Requires discipline to honor the checkpoint", "Two release moments instead of one"],
    mustBeTrue: ["The business can name an app trigger", "The website foundation can support later expansion"],
    score: 94
  },
  {
    id: "combined_launch",
    name: "Combined website + app",
    label: "Broadest launch",
    fit: "Fits only when the installed app has a proven, distinct day-one job.",
    phases: ["Draft planning blueprint", "Shared foundation", "Website and app build", "Coordinated launch"],
    costShape: "Highest simultaneous scope and coordination load.",
    speed: "Longest time to a complete launch; parallel work may compress parts of the schedule.",
    risks: ["More assumptions locked at once", "Greater testing and release complexity"],
    mustBeTrue: ["The app job is already validated", "The owner can support two launch surfaces"],
    score: 66
  }
]);

const STAGE_RATIONALES = deepFreeze({
  evidence_before_app: "Use a website foundation and an evidence checkpoint before any app work.",
  website_first_only: "Keep the fictional scenario website-only until the owner identifies a distinct app job.",
  combined_only_if_validated: "Use a combined launch only after the fictional app job and support capacity are validated."
});

const STRUCTURED_STAGE_RATIONALES = deepFreeze({
  evidence_before_app: "Use a website foundation and an evidence checkpoint before any app work.",
  website_first_only: "Use a website-first path while the selected general categories do not establish a distinct app job.",
  combined_only_if_validated: "Use a combined path only because the selected general categories state a distinct app job; independent review remains required."
});

const BASE_BLUEPRINT = deepFreeze({
  title: "Small-business digital foundation",
  problem: "The business needs a clear, testable digital path before committing to a website and app package.",
  audience: "A nontechnical small-business owner and the builder they may hire.",
  selectedPath: null,
  phases: ["Clarify business job", "Set ownership and data boundaries", "Choose a platform path"],
  includedScope: ["Decision brief", "Named assumptions", "Acceptance checks"],
  exclusions: ["Vendor selection", "Purchase authorization", "Guaranteed savings or growth"],
  unresolvedDecisions: MISSING_DECISIONS.map((decision) => decision.id),
  safeguards: ["Synthetic input only", "Human approval required before approved-state change"],
  acceptanceChecks: ["Every requirement has an owner-facing reason", "Staged and approved state stay distinct"],
  status: "baseline"
});

const CATEGORY_LABELS = deepFreeze({
  website: "Website",
  mobile_app: "Mobile app",
  website_and_app: "Website and app",
  undecided: "Undecided surface",
  inform: "Inform customers",
  lead_generation: "Lead generation",
  booking: "Booking",
  commerce: "Commerce",
  customer_portal: "Customer portal",
  internal_workflow: "Internal workflow",
  not_stated: "Not stated",
  under_5k: "Under $5k band",
  "5k_to_15k": "$5k–$15k band",
  "15k_to_30k": "$15k–$30k band",
  over_30k: "Over $30k band",
  none: "None",
  under_250_month: "Under $250/month band",
  "250_to_1000_month": "$250–$1,000/month band",
  over_1000_month: "Over $1,000/month band",
  under_8_weeks: "Under 8 weeks",
  "8_to_16_weeks": "8–16 weeks",
  over_16_weeks: "Over 16 weeks",
  marketing_website: "Marketing website",
  customer_account_area: "Customer account area",
  ios_app: "iOS app",
  android_app: "Android app",
  analytics_dashboard: "Analytics dashboard",
  content_migration: "Content migration",
  maintenance_support: "Maintenance support",
  unspecified_other: "Unspecified other deliverable",
  distinct_job_stated: "Distinct app job stated",
  unclear: "Unclear",
  not_applicable: "Not applicable"
});

const labelFor = (value) => CATEGORY_LABELS[value] ?? value.replaceAll("_", " ");

const TERM_DECISIONS = deepFreeze({
  source_code_ownership: ["ownership", "Source-code ownership", "Who will own the source code?", "Governance and handoff", "Ownership determines whether the business can maintain or move the work."],
  design_file_ownership: ["design_ownership", "Design-file ownership", "Who will own the editable design files?", "Governance and handoff", "Editable source files affect future maintenance and vendor independence."],
  domain_ownership: ["domain_ownership", "Domain ownership", "Who will own and control the domain?", "Governance and continuity", "Domain control is required to preserve access and change providers."],
  store_account_ownership: ["store_ownership", "Store-account ownership", "Who will own any applicable app-store accounts?", "Governance and release", "Store-account control affects releases and future maintainer access."],
  data_scope: ["data_boundary", "Data boundary", "Which data categories are in scope and explicitly excluded?", "Technical scope", "Data scope changes security, privacy, support, and architecture requirements."],
  success_metric: ["success_measure", "Success measure", "Which observable action will show that the project is useful?", "Measurement", "A goal category needs a measurable acceptance signal."],
  support_exit: ["support_exit", "Support and exit plan", "What support and transition path applies after launch?", "Operations", "Support duration and exit terms affect recurring dependency."],
  payment_milestones: ["payment_milestones", "Payment milestones", "Which accepted milestones control payment timing?", "Commercial clarity", "A payment structure needs objective acceptance checkpoints."]
});

const buildStructuredDecisions = (scenario) => {
  const decisions = TERM_SIGNAL_KEYS
    .filter((key) => scenario.terms_signals[key] !== "stated")
    .map((key) => {
      const [id, title, question, affects, whyItMatters] = TERM_DECISIONS[key];
      const signal = scenario.terms_signals[key];
      return {
        id,
        title,
        question,
        sourceRef: `scenario.terms_signals.${key}`,
        sourceEvidence: `${key.replaceAll("_", " ")} is ${signal}`,
        whyItMatters,
        affects,
        severity: ["source_code_ownership", "domain_ownership", "data_scope"].includes(key) ? "high" : "medium"
      };
    });
  if (["unclear", "not_stated"].includes(scenario.app_job_state)) {
    decisions.push({
      id: "app_job",
      title: "The app's unique job",
      question: "What recurring task is meaningfully better in an installed app than on a responsive website?",
      sourceRef: "scenario.app_job_state",
      sourceEvidence: `app job is ${scenario.app_job_state.replaceAll("_", " ")}`,
      whyItMatters: "An app without a distinct job adds build and release overhead without a clear user benefit.",
      affects: "Platform path",
      severity: "high"
    });
  }
  return decisions;
};

const buildStructuredOffer = (scenario) => ({
  id: "structured-session-scenario",
  synthetic: false,
  structured: true,
  scenarioKind: "structured_general_categories",
  vendor: "No vendor identity collected",
  title: `${labelFor(scenario.project_surface)} planning scenario`,
  disclaimer: "Structured general-category scenario selected in this browser tab; not a vendor quote, final specification, or professional advice.",
  price: {
    upfrontBand: scenario.upfront_budget_band,
    recurringBand: scenario.recurring_cost_band,
    excluded: []
  },
  timeline: labelFor(scenario.timeline_band),
  promise: `Primary goal category: ${labelFor(scenario.primary_goal)}.`,
  deliverables: scenario.deliverable_classes.map(labelFor),
  statedTerms: TERM_SIGNAL_KEYS
    .filter((key) => scenario.terms_signals[key] === "stated")
    .map((key) => `${key.replaceAll("_", " ")} stated`),
  omissions: TERM_SIGNAL_KEYS
    .filter((key) => scenario.terms_signals[key] !== "stated")
    .map((key) => `${key.replaceAll("_", " ")} ${scenario.terms_signals[key]}`)
});

const buildStructuredBlueprint = (scenario, decisions) => ({
  ...deepClone(BASE_BLUEPRINT),
  problem: `Clarify a ${labelFor(scenario.project_surface).toLowerCase()} path for the ${labelFor(scenario.primary_goal).toLowerCase()} goal before authorizing a build.`,
  includedScope: scenario.deliverable_classes.length
    ? scenario.deliverable_classes.map(labelFor)
    : ["Decision brief", "Named assumptions", "Acceptance checks"],
  unresolvedDecisions: decisions.map((decision) => decision.id),
  safeguards: [
    "General nonidentifying categories only",
    "Current browser-tab memory only",
    "Human approval required before approved-state change"
  ]
});

const createInitialState = () => ({
  scenarioMode: "bundled",
  scenarioKind: "bundled_fictional",
  structuredScenario: null,
  offer: deepClone(SYNTHETIC_OFFER),
  decisions: deepClone(MISSING_DECISIONS),
  baseBlueprint: deepClone(BASE_BLUEPRINT),
  stagedBlueprint: null,
  approvedBlueprint: null,
  approval: null,
  revisionSequence: 0,
  eventSequence: 0,
  events: []
});

const buildMarkdown = (blueprint, offer, decisions) => {
  const path = SOLUTION_PATHS.find((candidate) => candidate.id === blueprint.selectedPath);
  const unresolved = decisions.filter((decision) =>
    blueprint.unresolvedDecisions.includes(decision.id)
  );
  return [
    "# Decision-ready Draft Planning Blueprint",
    "",
    `> ${offer.disclaimer}`,
    "",
    `**Scenario state:** ${offer.synthetic ? "Bundled fictional" : "Structured general-category"}`,
    "**Document type:** Draft planning blueprint for independent review",
    `**Status:** ${blueprint.status}`,
    `**Revision:** ${blueprint.revisionId}`,
    `**Selected path:** ${path?.name ?? "Not selected"}`,
    "",
    "## Problem",
    blueprint.problem,
    "",
    "## Audience",
    blueprint.audience,
    "",
    "## Phases",
    ...blueprint.phases.map((item) => `- ${item}`),
    "",
    "## Included scope",
    ...blueprint.includedScope.map((item) => `- ${item}`),
    "",
    "## Exclusions",
    ...blueprint.exclusions.map((item) => `- ${item}`),
    "",
    "## Unresolved owner decisions",
    ...(unresolved.length
      ? unresolved.map((item) => `- ${item.title}: ${item.question}`)
      : [`- None in this ${offer.synthetic ? "synthetic demonstration" : "structured scenario"}.`]),
    "",
    "## Safeguards",
    ...blueprint.safeguards.map((item) => `- ${item}`),
    "",
    "## Acceptance checks",
    ...blueprint.acceptanceChecks.map((item) => `- ${item}`),
    "",
    "## Decision record",
    `- Human approval source: ${blueprint.approval.source}`,
    `- Approved revision: ${blueprint.approval.revisionId}`,
    `- Scenario rationale: ${blueprint.rationale}`
  ].join("\n");
};

export const createStudio = () => {
  let state = createInitialState();

  const addEvent = (type, status, message, revisionId = null) => {
    state.eventSequence += 1;
    state.events.push({ sequence: state.eventSequence, type, status, message, revisionId });
  };

  const getState = () => deepClone(state);

  const inspectVendorOffer = () => {
    if (state.scenarioMode === "structured") {
      return {
        ok: true,
        synthetic: false,
        scenarioMode: "structured",
        scenarioKind: state.scenarioKind,
        offerId: state.offer.id,
        headline: `${state.offer.title} uses the ${labelFor(state.structuredScenario.upfront_budget_band)} upfront and ${labelFor(state.structuredScenario.recurring_cost_band)} recurring categories.`,
        included: deepClone(state.offer.deliverables),
        costSignals: {
          upfrontBand: state.structuredScenario.upfront_budget_band,
          recurringBand: state.structuredScenario.recurring_cost_band,
          timelineBand: state.structuredScenario.timeline_band,
          exclusions: []
        },
        clarityRisks: state.decisions.map((decision) => decision.sourceEvidence),
        scenario: deepClone(state.structuredScenario),
        note: "Analysis of normalized, general scenario categories selected in this browser tab; not vendor advice or a measured claim."
      };
    }
    return {
      ok: true,
      synthetic: true,
      scenarioMode: "bundled",
      scenarioKind: state.scenarioKind,
      offerId: state.offer.id,
      headline: `${state.offer.title} asks for $${state.offer.price.upfrontUsd.toLocaleString()} upfront plus $${state.offer.price.recurringMonthlyUsd.toLocaleString()}/month.`,
      included: deepClone(state.offer.deliverables),
      costSignals: {
        upfrontUsd: state.offer.price.upfrontUsd,
        recurringMonthlyUsd: state.offer.price.recurringMonthlyUsd,
        firstYearVisibleUsd:
          state.offer.price.upfrontUsd + state.offer.price.recurringMonthlyUsd * 12,
        exclusions: deepClone(state.offer.price.excluded)
      },
      clarityRisks: [
        "Ownership is not stated.",
        "The app's unique customer job is not stated.",
        "Account data and protection boundaries are not stated.",
        "The growth promise has no named success event."
      ],
      note: "Structured analysis of bundled fictional content; not vendor advice or a measured claim."
    };
  };

  const findMissingDecisions = ({ focus = "all" } = {}) => {
    const allowed = new Set(["all", "high", "platform", "ownership", "operations"]);
    if (!allowed.has(focus)) throw new RangeError("Unsupported decision focus.");
    let decisions = state.decisions;
    if (focus === "high") decisions = decisions.filter((item) => item.severity === "high");
    if (focus === "platform") decisions = decisions.filter((item) => item.id === "app_job");
    if (focus === "ownership") decisions = decisions.filter((item) => item.id === "ownership");
    if (focus === "operations") decisions = decisions.filter((item) => item.id === "support_exit");
    return {
      ok: true,
      synthetic: state.scenarioMode === "bundled",
      scenarioMode: state.scenarioMode,
      scenarioKind: state.scenarioKind,
      count: decisions.length,
      decisions: deepClone(decisions)
    };
  };

  const compareSolutionPaths = ({ priority = "balanced" } = {}) => {
    const allowed = new Set(["balanced", "fastest", "lowest_commitment", "broadest"]);
    if (!allowed.has(priority)) throw new RangeError("Unsupported comparison priority.");
    const paths = deepClone(SOLUTION_PATHS).map((path) => ({
      ...path,
      score:
        priority === "fastest" && path.id === "website_first"
          ? 98
          : priority === "lowest_commitment" && path.id === "website_first"
            ? 96
            : priority === "broadest" && path.id === "combined_launch"
              ? 95
              : path.score
    }));
    let structuredDefault = null;
    if (state.scenarioMode === "structured") {
      structuredDefault = state.structuredScenario.project_surface === "website"
        ? "website_first"
        : state.structuredScenario.app_job_state === "distinct_job_stated" &&
            ["mobile_app", "website_and_app"].includes(state.structuredScenario.project_surface)
          ? "combined_launch"
          : "staged_platform";
      paths.forEach((path) => {
        path.score = path.id === structuredDefault ? 94 : path.score;
        if (path.id === "staged_platform") {
          path.label = "Phased evidence path";
          path.fit = "Fits when the selected categories do not yet establish a distinct installed-app job.";
        }
      });
    }
    paths.sort((a, b) => b.score - a.score);
    return {
      ok: true,
      synthetic: state.scenarioMode === "bundled",
      scenarioMode: state.scenarioMode,
      scenarioKind: state.scenarioKind,
      priority,
      defaultPathId: structuredDefault ?? paths[0].id,
      scenarioFitBasis: state.scenarioMode === "bundled"
        ? "Highest scenario-fit score for the stated priority in this bundled fictional example; not vendor selection or purchasing advice."
        : "Default path for the normalized surface and app-job categories selected in this browser tab; not vendor selection or purchasing advice.",
      paths
    };
  };

  const stageBlueprintRevision = ({
    pathId = "staged_platform",
    resolvedDecisionIds = [],
    rationaleId = "evidence_before_app"
  } = {}) => {
    const path = SOLUTION_PATHS.find((candidate) => candidate.id === pathId);
    if (!path) throw new RangeError("Unknown solution path.");
    if (!Array.isArray(resolvedDecisionIds)) throw new TypeError("resolvedDecisionIds must be an array.");
    if (new Set(resolvedDecisionIds).size !== resolvedDecisionIds.length) {
      throw new RangeError("resolvedDecisionIds cannot contain duplicates.");
    }
    const knownDecisionIds = new Set(state.decisions.map((decision) => decision.id));
    if (resolvedDecisionIds.some((id) => !knownDecisionIds.has(id))) {
      throw new RangeError("A resolved decision id is unknown.");
    }
    const rationale = (state.scenarioMode === "bundled" ? STAGE_RATIONALES : STRUCTURED_STAGE_RATIONALES)[rationaleId];
    if (!rationale) throw new RangeError("Unknown fixed scenario rationale.");
    state.revisionSequence += 1;
    const revisionId = `rev-${String(state.revisionSequence).padStart(3, "0")}-${path.id}`;
    state.stagedBlueprint = {
      ...deepClone(state.baseBlueprint),
      revisionId,
      selectedPath: path.id,
      phases: deepClone(path.phases),
      includedScope: state.scenarioMode === "bundled"
        ? [
            "Responsive website foundation",
            "Business-owned repository and core accounts",
            "Measurement checkpoint before app development",
            "App scope only after a named trigger is met"
          ]
        : [...deepClone(state.baseBlueprint.includedScope), "Decision checkpoint before build authorization"],
      unresolvedDecisions: state.decisions.map((decision) => decision.id).filter(
        (id) => !resolvedDecisionIds.includes(id)
      ),
      safeguards: [
        state.scenarioMode === "bundled" ? "Synthetic input only" : "General nonidentifying structured categories only",
        "Current browser-tab memory only",
        "Staging does not change approved draft state",
        "Human UI approval must match this exact revision",
        "No vendor selection or purchase authority"
      ],
      acceptanceChecks: state.scenarioMode === "bundled"
        ? [
            "Ownership is explicit before build kickoff",
            "The website works at narrow and wide viewports",
            "A named behavior checkpoint decides whether app work begins",
            "Every later app feature maps to a recurring customer job"
          ]
        : [
            "Every included class maps to the selected goal category",
            "Missing and unclear term signals remain visible",
            "A human approves the exact staged revision",
            "Independent review occurs before any external commitment"
          ],
      rationaleId,
      rationale,
      status: "staged"
    };
    state.approval = null;
    addEvent(
      "stage_blueprint_revision",
      "staged",
      `Agent staged ${revisionId}; approved state was not changed.`,
      revisionId
    );
    return {
      ok: true,
      revisionId,
      status: "staged",
      documentType: "draft_planning_blueprint",
      scenarioKind: state.scenarioKind,
      approvedStateChanged: false,
      selectedPath: path.name,
      humanApprovalRequired: true
    };
  };

  const getApprovalStatus = () => {
    const revisionId = state.stagedBlueprint?.revisionId ?? state.approvedBlueprint?.revisionId ?? null;
    const status = state.approvedBlueprint?.revisionId === revisionId
      ? "committed"
      : state.approval?.revisionId === revisionId
        ? "human_approved"
        : state.stagedBlueprint
          ? "awaiting_human_approval"
          : "nothing_staged";
    return {
      ok: true,
      status,
      documentType: "draft_planning_blueprint",
      scenarioKind: state.scenarioKind,
      revisionId,
      approvalSource: state.approval?.source ?? null,
      canCommit: status === "human_approved",
      approvedRevisionId: state.approvedBlueprint?.revisionId ?? null
    };
  };

  const recordHumanApproval = (revisionId, source) => {
    if (source !== "human-ui") {
      return { ok: false, code: "UI_APPROVAL_REQUIRED", message: "Approval can only originate from the visible human UI control." };
    }
    if (!state.stagedBlueprint || state.stagedBlueprint.revisionId !== revisionId) {
      return { ok: false, code: "REVISION_MISMATCH", message: "The staged revision does not match this approval request." };
    }
    state.approval = { revisionId, source: "human-ui", eventSequence: state.eventSequence + 1 };
    addEvent("human_approval", "approved", `Human approved ${revisionId} in the visible UI.`, revisionId);
    return { ok: true, status: "human_approved", documentType: "draft_planning_blueprint", scenarioKind: state.scenarioKind, revisionId, source: "human-ui" };
  };

  const commitApprovedBlueprint = ({ revisionId } = {}) => {
    const targetRevisionId = revisionId || state.stagedBlueprint?.revisionId;
    if (!state.stagedBlueprint || !targetRevisionId) {
      addEvent("commit_approved_blueprint", "rejected", "Commit rejected: nothing is staged.");
      return { ok: false, code: "NOTHING_STAGED", documentType: "draft_planning_blueprint", scenarioKind: state.scenarioKind, message: "Stage a revision before requesting a commit.", approvedStateChanged: false };
    }
    if (
      !state.approval ||
      state.approval.source !== "human-ui" ||
      state.approval.revisionId !== targetRevisionId ||
      state.stagedBlueprint.revisionId !== targetRevisionId
    ) {
      addEvent(
        "commit_approved_blueprint",
        "rejected",
        `Commit rejected for ${targetRevisionId}: matching human UI approval is required.`,
        targetRevisionId
      );
      return {
        ok: false,
        code: "HUMAN_APPROVAL_REQUIRED",
        documentType: "draft_planning_blueprint",
        scenarioKind: state.scenarioKind,
        message: "Matching approval from the visible human UI is required before approved state can change.",
        revisionId: targetRevisionId,
        approvedStateChanged: false
      };
    }
    state.approvedBlueprint = {
      ...deepClone(state.stagedBlueprint),
      status: "approved",
      approval: deepClone(state.approval)
    };
    addEvent(
      "commit_approved_blueprint",
      "committed",
      `Committed ${targetRevisionId} after matching human approval.`,
      targetRevisionId
    );
    return {
      ok: true,
      status: "committed",
      documentType: "draft_planning_blueprint",
      scenarioKind: state.scenarioKind,
      revisionId: targetRevisionId,
      approvedStateChanged: true,
      selectedPath: state.approvedBlueprint.selectedPath
    };
  };

  const exportBuildBlueprint = ({ format = "markdown" } = {}) => {
    if (!new Set(["markdown", "json"]).has(format)) throw new RangeError("Unsupported export format.");
    if (!state.approvedBlueprint) {
      return {
        ok: false,
        code: "APPROVED_BLUEPRINT_REQUIRED",
        documentType: "draft_planning_blueprint",
        scenarioKind: state.scenarioKind,
        message: "Draft export is unavailable until a matching human-approved revision is committed."
      };
    }
    const content = format === "json"
      ? JSON.stringify({
          documentType: "draft_planning_blueprint",
          scenarioKind: state.scenarioKind,
          synthetic: state.scenarioMode === "bundled",
          scenarioMode: state.scenarioMode,
          blueprint: state.approvedBlueprint
        }, null, 2)
      : buildMarkdown(state.approvedBlueprint, state.offer, state.decisions);
    return {
      ok: true,
      synthetic: state.scenarioMode === "bundled",
      scenarioMode: state.scenarioMode,
      scenarioKind: state.scenarioKind,
      documentType: "draft_planning_blueprint",
      format,
      filename: `decision-ready-draft-${state.approvedBlueprint.revisionId}.${format === "json" ? "json" : "md"}`,
      revisionId: state.approvedBlueprint.revisionId,
      content
    };
  };

  const activateStructuredScenario = (input, { source, acknowledged } = {}) => {
    if (source !== "human-ui") {
      return {
        ok: false,
        code: "UI_SCENARIO_ACTIVATION_REQUIRED",
        message: "A structured scenario can only be activated from the visible human controls."
      };
    }
    if (acknowledged !== true) {
      return {
        ok: false,
        code: "SCENARIO_ACKNOWLEDGMENT_REQUIRED",
        message: "The visible data-use acknowledgment is required before activation."
      };
    }
    const scenario = normalizeStructuredScenario(input);
    const decisions = buildStructuredDecisions(scenario);
    state = {
      ...createInitialState(),
      scenarioMode: "structured",
      scenarioKind: "structured_general_categories",
      structuredScenario: deepClone(scenario),
      offer: buildStructuredOffer(scenario),
      decisions: deepClone(decisions),
      baseBlueprint: buildStructuredBlueprint(scenario, decisions)
    };
    return {
      ok: true,
      scenarioMode: "structured",
      scenarioKind: "structured_general_categories",
      normalizedScenario: deepClone(scenario),
      approvedStateChanged: false
    };
  };

  const resetStudio = () => {
    state = createInitialState();
    return { ok: true, scenarioMode: "bundled", scenarioKind: "bundled_fictional" };
  };

  return {
    getState,
    inspectVendorOffer,
    findMissingDecisions,
    compareSolutionPaths,
    stageBlueprintRevision,
    getApprovalStatus,
    recordHumanApproval,
    commitApprovedBlueprint,
    exportBuildBlueprint,
    activateStructuredScenario,
    resetStudio
  };
};

export const fixture = {
  offer: deepClone(SYNTHETIC_OFFER),
  missingDecisions: deepClone(MISSING_DECISIONS),
  solutionPaths: deepClone(SOLUTION_PATHS),
  baseBlueprint: deepClone(BASE_BLUEPRINT),
  stageRationales: deepClone(STAGE_RATIONALES)
};
