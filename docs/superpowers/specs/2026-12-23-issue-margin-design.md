# Issue Margin — as-built design and verification boundary
**RETROSPECTIVE 2026-12-23; not a historical design approval, build authorization or deployment approval.**
Source tree: `96e855fcbeb3fafed4d725a777c1d6197b48f528`. Event: Stellar Hacks: Full Orbit, developer tooling/open pool, dated deadline 2026-12-29 20:00 UTC. Reference: `docs/idea-forge/2026-12-22-issue-margin-brief.md`.
Archived design SHA-256 `9c33123c83dc0ed768bf57a3835dac47e57aac4d184dd2edac58e002b1b963bc`; original plan SHA-256 `7c9c4367b97d74012c616e8d02f14f20434c82163ce4d8d7cae1d70a84ec38c4`; original manifest SHA-256 `ebba78b4f674725984d83deec66598fe0a716a14cd9717f4fe747282ed55e461`. Originals preserved offline, not used as current execution instructions; changed scope requires fresh review.
## Problem / scope
Tutorial writers about to publish Stellar examples can mistake a plain payment or more complex operation for mint, transfer or burn; the operation type alone is not enough. Parse each document citation, read fixed Testnet records, compare each asset’s own issuer and the caption, then report supported, contradicted, unverifiable or no claim.
The historical two-row plain-payment worksheet evolved into a whole-document Markdown citation checker with browser and CLI surfaces. It supports additional classic-asset movements and explicit unknowns; no custom contract. Historical design/plan was approved locally but stopped before any implementation task. The later shipped source is materially different and has no recorded prospective approval for this changed scope.
## Architecture and acceptance
### Components and interfaces
- `web/lib/refs.js`: `findCitations(document)`, `parseReference(token)`, `detectClaim(text)` locate transaction hashes, raw operation IDs and explorer references, preserve exact decimal IDs as text, attach line number/sentence/asset hints and cap at 30. Several or no keyword claims are not silently read as one.
- `web/lib/horizon.js`: `createReader(fetchImpl)` is the fixed Testnet GET boundary. No credentials, redirects, arbitrary input URLs or caching; failures report why the record is unavailable.
- `web/lib/check.js`: `readCitations(citations, {getJson, signal, now})` first checks the public network passphrase, then binds an operation to a successful parent or fetches a complete transaction operation page. Effects are collected for relevant operation kinds; cache lives for one call only. Invalid hashes or wrong counts become unverifiable.
- `web/lib/verify.js`: `bindRecords(operation, transaction)`, `movementsOf(operation, effects)`, `judge(claim, {movements, unjudged}, assetHints)` classify each movement using its own issuer. Source issuer creates; destination issuer retires; neither moves. Clawback satisfies retirement; path sides and offer effects are evaluated separately; classic contract balance changes can be read. Ambiguous/unknown effects cannot justify contradiction.
- `web/lib/report.js`: `markdownReport(items)`, `tally(items)` give labeled results and export. `web/app.js` binds local text/edit controls and report; `cli.js` uses the same checker, returns 1 on contradiction (also unverifiable with --strict), 2 for invalid invocation/read. `server.js` loopback GET-only serves `web/`; static Pages publishes only that directory.
- `scripts/make-examples.mjs` is a distinct optional write-side Testnet sample tool, NOT run by runtime or this audit; it needs separately authorized disposable test capability. `scripts/verify-examples.mjs` independently verifies sample envelopes/events read-only, not necessary to run the app.

### Failure and trust boundary
Input is untrusted and local. No user document is sent remotely: only constructed read-only citation paths. A record that cannot be bound, a failed parent, missing operations, wrong network, timeout or unsupported asset/kind produces an explicit non-verdict. Horizon is a trusted data source, not a validator-signature proof. English one-line keyword matching does not understand negation; native XLM and specified nonclassic/unsupported flows remain unjudged. No real-world identity/backing/supply, no claim adoption, no mainnet, no new signed writes from checker.

### Acceptance checklist
A sample lesson has nine rows including one XLM unknown, and user can adjust labels and export Markdown; the four supported/four contradicted/one unverified tally is a seeded expected result, not a claim of a new browser run. Operation IDs above IEEE safe integer range retain all digits, assets are compared against separate issuers, unsupported transitions remain unknown. Cold start Node 22.12+, `npm start`, open 127.0.0.1:4173; `npm test` gates pure rules, transport binding and HTTP boundaries. Existing Pages reachability proves the hosted page is served, not every control or media QC.

### Design decisions
- Runtime? → Shared ESM rules with no runtime dependencies, existing browser/CLI code; SDK only explicit sample scripts.
- What is evidence? → Bound official Testnet records plus explicit source/date, not aggregate supply or ownership.
- What is still unknown? → Current changed-scope design approval, live protected-browser acceptance, full independent sample re-proof, organizer entry/rights and final media QC. No fabricated closure.

## Toolchain
Node >=22.12, JavaScript ES modules, npm 11.21.3 observed, Stellar JS SDK 17.4.0 only for explicit example tooling.
## Current verification
21/21 portable tests passed on Node 24.24.0 (npm test), including synthetic/saved Testnet bindings and loopback GET-only server checks.
GET public Pages returned HTTP 200; direct Horizon GET for 2648c86390009a18fdd4cd9788c3a27c6fbf14f47d40afee7badf5d979008d67 returned HTTP 200, successful, ledger 6391398 and close time 2026-12-22T23:04:07Z.
## Approval disposition
The historical archive records Step 0 independent idea approval and Step 1 design/spec/conformance approval, then Step 2 preflight stopped (dependency/browser environment), all 12 tasks pending. Later public code is not evidence of that plan's execution. This spec records the observable code and checks, not evidence of an earlier approval. Independent current conformance review is required; no historical state or source is rewritten.

## Additional current command evidence
21/21 portable tests; actual CLI live read matched seeded lesson: 4 supported, 4 contradicted, 1 unverifiable, exit 1 as designed.
