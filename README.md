# Know Before Yes

**Positioning/tagline:** Build Before You Buy.

Before committing to a website or app build, turn a fictional vendor offer into a decision-ready draft—and keep every approved-state change behind a visible human action.

This repository contains the dependency-free static release candidate for a nontechnical small-business Website & App Decision Studio. Its default judge path uses a bundled fictional offer. A secondary, human-activated lane accepts only closed, general, nonidentifying scenario categories—never free text, documents, URLs, exact vendor terms, or customer, provider, personal, confidential, or sensitive data.

## What the prototype proves

**Agent analyzes. Human decides. The app exports the approved decision-ready draft.**

The page defines seven focused tool contracts and conditionally registers them when document.modelContext is available.

1. `inspect_vendor_offer`
2. `find_missing_decisions`
3. `compare_solution_paths`
4. `stage_blueprint_revision`
5. `get_approval_status`
6. `commit_approved_blueprint`
7. `export_build_blueprint`

The agent can inspect, compare, and stage. Both commit and export reject before visible human approval without changing approved state. Approval is bound to the exact staged revision, a new stage invalidates it, and `get_approval_status` visibly proves the gate state before the exact revision is committed and exported.

## Two bounded scenario modes

- **Bundled fictional state:** the unchanged Northstar offer powers the reset state and 86-second target path.
- **Structured general-category state:** the secondary visible action `Use a structured scenario` opens an initially empty set of functional closed-enum controls. The human must make every selection and accept the visible data-use acknowledgment before activation. An agent, URL, or stored value cannot select or populate the lane.

Structured selections remain in volatile page memory only. Domain state, presentation, controls, acknowledgment, approval, export, and download state are cleared synchronously on initial startup, Reset, and every `pageshow` event—including restoration from the browser back-forward cache—and naturally disappear on reload/close. The runtime does not read them from or write them to URLs, storage, cookies, caches, service workers, analytics, logs, a backend, or a network endpoint. WebMCP tools may receive only the normalized enum object and bounded derived results. This is not a claim that an AI-enabled browser processes nothing: its provider may process selections and tool results under its own terms and privacy settings.

## Run locally

Requirement: a current Node.js installation. The included static server adds the origin-isolation and `tools` permissions headers expected by the current WebMCP implementation; it has no data endpoint or application backend.

```sh
npm test
npm run gate
npm run p0:product
npm run serve
```

Open `http://localhost:4173`.

Native WebMCP discovery and invocation require a supporting client/origin. When `document.modelContext` is unavailable, the UI says **Preview adapter** and invokes the same tool definitions locally. The prototype does not claim native proof from that rehearsal path.

## 86-second proof path

1. Inspect the bundled fictional offer.
2. Find its missing decisions.
3. Compare the three named paths.
4. Stage the default path for the bundled fictional scenario.
5. Attempt commit and export; show both structured preapproval rejections.
6. Approve the exact revision with the visible human control.
7. Invoke `get_approval_status` and show the matching revision and `human-ui` source.
8. Commit and export; show that staged, approved, and exported revision ids match.

## Boundaries

- No backend, database, accounts, API keys, payments, OCR, uploads, analytics, or telemetry
- No external runtime calls or dependencies
- No free-text scenario input, URL ingestion, file input, hidden metadata, autonomous scenario activation, or eighth tool
- No autonomous vendor selection or hiring, purchase/payment, external write, guaranteed outcome, real quote, customer evidence, or real-world recommendation
- The visible fictional default is scenario-fit language only; free-text rationale is intentionally unavailable
- Startup, Reset, and every page restoration clear structured selections, staging, approval, approved state, event trail, pending draft export, and download state; download remains an explicit human action with a device-persistence warning
- The application does not register for, acknowledge terms for, create or update, or submit a hackathon project
- Repository publication, deployment, video, and challenge submission are separate release steps and are not performed by the application

## Privacy

Use only general business scenario categories. Do not enter personal data, customer information, confidential or regulated information, credentials, payment details, private code, production data, documents, URLs, or exact vendor terms. Your selections are kept in this browser tab for the current session and are cleared when you reset, reload, or close the tab. Know Before Yes does not send scenario content to an SHG application server or save it in an SHG account. If you use WebMCP or an AI-enabled browser, the browser or AI provider may process the structured selections and tool results under its own terms and privacy settings. Ordinary hosting systems may process connection metadata such as IP address, timestamp, requested path, and user-agent. Downloads are created only when you choose Download and may remain on your device until you delete them.

Know Before Yes offers a bundled fictional scenario and an optional fixed-field scenario. The optional fields accept only general, nonidentifying categories and are processed in the current browser session. SHG does not provide an application account or application backend for scenario content and does not intentionally store that content after the session. The tool does not use scenario-content analytics, advertising, or tracking. If you invoke WebMCP features or use an AI-enabled browser, the browser or AI provider may process the structured selections and tool results under that provider's terms, settings, and privacy practices. Our hosting and security providers may process ordinary connection metadata needed to deliver and protect the public page, such as IP address, timestamp, requested path, user-agent, routing, and security-event information. The public page is delivered as static assets through Cloudflare Pages. Cloudflare may process IP addresses, request paths, routing and system-configuration data, traffic and security-event data, and service or network metrics to deliver, secure, and operate the page. For covered personal data under Cloudflare's Data Processing Addendum, SHG is the controller and Cloudflare is the processor; Cloudflare may use its listed group affiliates and Developer Platform subprocessors, currently Google LLC and Oracle America, Inc., in the listed global locations subject to its contractual transfer safeguards. Cloudflare documents that customer HTTP request logs are not retained for Logpull by default and that Logpull is unavailable on the Free plan, but Cloudflare may retain provider Network Data and administrative records under its terms and contract-based retention criteria. SHG does not enable Web Analytics, Pages Functions, plugins, bindings, Logpush, Logpull, customer request-log retention, or a scenario-content endpoint for Know Before Yes. Cloudflare's static cache may keep superseded assets at a data center for up to one week after a deployment change. A blueprint download is created only at your request and remains under your control on your device. Resetting, reloading, or closing the page clears the tool's in-session state; it does not delete a file you already downloaded or information independently processed by your browser, AI provider, or hosting provider.

## Terms and disclaimer

Know Before Yes is a free educational planning aid. It does not select or rank a vendor; negotiate, purchase, authorize payment, sign, or accept a contract; make an external-system change; or provide legal, financial, accounting, security, procurement, or other professional advice. Its output is a draft planning blueprint based on a fictional scenario or the general categories you select. SHG does not guarantee completeness, accuracy, compatibility, availability, approval, timing, security, savings, revenue, growth, or any other outcome. You remain responsible for your decisions, source materials, independent review, and professional advice when appropriate. Use only information you have the right and authority to use, and do not enter prohibited or third-party confidential data. Human approval inside the tool is an in-session workflow control; it is not identity verification, legal authorization, a signature, consent for another person, or acceptance of any external terms.

## Support

For general product support, visit [Know Before Yes Support](https://sykesholdinggroup.com/tools/know-before-yes/support/) or email [knowbeforeyes-support@sykesholdinggroup.com](mailto:knowbeforeyes-support@sykesholdinggroup.com). Do not send scenario content, confidential information, credentials, customer data, private code, or a downloaded blueprint with your support request. Support is state-free: this tool never prefills, attaches, or transmits the current scenario, a blueprint, or any other tool state to either support destination.

## License and source

The source and documentation in this repository are licensed under the [Apache License 2.0](./LICENSE); see [NOTICE](./NOTICE). That license does not grant permission to use Sykes Holding Group LLC names, logos, trademarks, service marks, trade dress, or other brand assets except as separately authorized. The approved public source destination is [github.com/miksyx-centax/know-before-yes](https://github.com/miksyx-centax/know-before-yes).

## Verification

`npm test` verifies the domain and tool contracts. `npm run gate` verifies stable two-run discovery, the complete flow, rejection of unapproved writes and non-UI approval, approved state, export, runtime boundaries, and the sub-90-second core path.

`npm run p0:product` runs focused product acceptance checks against the bundled scenario.

This package is self-contained for local execution and verification. Deployment, video, native-client proof, and challenge submission remain separately verified release steps.
