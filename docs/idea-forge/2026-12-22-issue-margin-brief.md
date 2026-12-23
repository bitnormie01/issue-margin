# Issue Margin: Check which payments actually created tokens

> **Historical brief recovered; public-safe derivative dated 2026-12-23.** Original archived file SHA-256 `215992dc7fd4ae95224190668a829b2010eb1513d642f93546213b5fc4da2912`. It records the initial idea, not the later changed implementation's approval. Internal coordination phrasing omitted/generalized. The historical archive records Step 0 independent idea approval and Step 1 design/spec/conformance approval, then Step 2 preflight stopped (dependency/browser environment), all 12 tasks pending. Later public code is not evidence of that plan's execution. Current scope: The historical two-row plain-payment worksheet evolved into a whole-document Markdown citation checker with browser and CLI surfaces. It supports additional classic-asset movements and explicit unknowns; no custom contract. Historical design/plan was approved locally but stopped before any implementation task. The later shipped source is materially different and has no recorded prospective approval for this changed scope. See [current design](../superpowers/specs/2026-12-23-issue-margin-design.md) and the recovery runsheet.

## Problem

A tutorial editor is about to publish two sample Stellar payments as examples of creating tokens. Both operations say “payment,” but one only moved existing tokens; a wrong caption teaches readers to repeat the wrong step.

## Solution

Tutorial editors check a payment’s sender and receiver against its token issuer before labeling it created, moved, or retired.

## Must-have demo features

1. An editor can enter a public Stellar Testnet operation ID as text and choose their own draft caption (created, moved, or retired). They can check at least two rows together, change a caption, and recheck it. This is a worksheet for editors’ own examples, not a fixed explorer view.
2. On one click, read fresh public records from the fixed official Testnet source. For each supported, successful, plain non-self classic credit payment, compare its sender and receiver to **that operation’s full asset issuer**. Show supported or contradicted alongside the exact code, full account comparisons, operation ID, parent transaction hash/link, observed-at time and Testnet label. When source=issuer the payment created units; destination=issuer retired units; neither moved existing units. Preserve both the current caption and the original source. Do not claim anything about aggregate supply or external settlement.
3. Make “could not verify” visibly different from “caption contradicted.” Misbound IDs/parents, unavailable history, failed/malformed responses, missing fields, equal endpoints, muxed, native, path and contract operations do NOT get a supply-direction verdict. Every API response is checked against the requested operation, successful parent and fixed network. An adjacent operation ID and a changed issuer are explicit negative controls for independent replay. Keep mocked/offline fixtures marked and separate from all live receipts.

## Target sponsor track(s)

Stellar Hacks: Full Orbit, single open pool, the published “developer tooling” category. No separate sponsor bounty.

## Judging criteria (published)

Working product 30 · Innovation 25 · Market fit 25 · Code quality 20. Ties favor Working product; unverifiable work counts as not done. Dated event pack: `docs/resources/2026-12-16-stellar-hacks-full-orbit/event.md`. One documented cold-start command and the editor’s own live check are essential; no users, adoption, acceptance or public delivery is claimed.

## Why it wins

[Stellar Asset Sandbox](https://stellar.org/blog/developers/app-for-issuing-tokens-assets-on-stellar-testnet) selects mint, burn or transfer before signing; [Stellar Lab](https://github.com/stellar/laboratory) and [protocol events](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0067.md) expose historical facts. The proposed innovation is an editorial check: enter two plausible “created” captions for one historical transaction and see exactly which caption the evidence contradicts, without signing or changing anything on-chain.

## Demo money shot

- **Before, 0–4s:** An editor’s worksheet shows two payments in one transaction, both captioned “created tokens.”
- **One action, 4–7s:** The editor clicks **Check captions** once; the screen requests the public Testnet records live.
- **After, 7–15s:** USDMMF stays “created”; USDC reads “moved, not created.” Each row shows its own issuer comparison and source link. This is a live read and an actual correction to a worksheet verdict, not a new on-chain operation. If the network fails, report unavailable; do not run a timer or load a canned success to meet the target.

## Out of scope (explicit)

No transaction creation/signing/submission, certificates of issuer identity, wallets, faucet, secrets, mainnet, supply/price/origin/real-world backing estimates, generic transaction explorer, lesson publishing account, external issuer websites, exchange, or contract deployment. A payment to an issuer is **not** evidence of off-chain redemption. Do not attach a label if the issuer, account type, eligibility or operation is unsupported. No product-market fit or time-savings claim: the public issuance tutorial establishes a teaching use case, not measured demand. No names or real-world identity inference, no third-party telemetry. Project-authored proof must be a real reproducible browser-run read/interpretation receipt; these third-party transaction hashes are its **inputs**, never project transactions.

## Feasibility notes for the architect (primitives, not design)

- Exact extracted pack constants: `https://horizon-testnet.stellar.org`; `Test SDF Network ; September 2015`. The pack’s December 16 sponsor snapshot lists “JavaScript SDK 17.4.0 (Node 22.12 or later).” Recheck before using an SDK; a public REST read does not need one. No separate contract/package address, key or faucet. Node and local browser suffice only if actual later stack/browser checks pass.
- Day-one dependency: live unauthenticated HTTPS **GET** to SDF Testnet only; [single operation](https://developers.stellar.org/docs/data/apis/horizon/api-reference/retrieve-an-operation) `GET /operations/{id}`; parent `GET /transactions/{hash}`; root network passphrase. Keep long decimal IDs as strings throughout. [SDF classic asset definition and issuer/payment semantics](https://developers.stellar.org/docs/learn/fundamentals/stellar-data-structures/assets). Display comparisons using the payment’s `from`, `to`, `asset_type`, `asset_code`, `asset_issuer`, `transaction_successful`, `id` and `transaction_hash` plus parent confirmation; use witness fields, never similarity or the transaction-level source. Do not follow arbitrary URLs supplied by an input or response.
- **Observed example inputs, not project evidence:** at 00:46:32 UTC Dec 22 the two linked operations [27381906865664002](https://horizon-testnet.stellar.org/operations/27381906865664002) and [27381906865664001](https://horizon-testnet.stellar.org/operations/27381906865664001) share [parent b2a3…7afa0](https://horizon-testnet.stellar.org/transactions/b2a3f35d114b20c870976afffedaa347cdd634d5b811884ca48c41fd2ad7afa0). First: USDMMF sender is that asset’s issuer. Second: USDC receiver is the first row’s issuer but **not the USDC issuer**; neither endpoint is the issuer of that USDC. Additional independently observed examples: [USDMMF issuance, different issuer](https://horizon-testnet.stellar.org/operations/27381898275721218) in [4568…98aa](https://horizon-testnet.stellar.org/transactions/4568fb28139a1069a436baaa1b1c3a53dd74df740e6396571c85ec1f2ab098aa) and [NSGJPY transfer](https://horizon-testnet.stellar.org/operations/27381902570704897) in [1160…8aea2](https://horizon-testnet.stellar.org/transactions/1160b6895c035d4b101ab4e75b7efbdfa76b30faabd3ecf527af076c97a8aea2). No claim of a live retirement example. Use labeled synthetic negatives and a retirement fixture for isolated tests, not evidence of public testnet activity. Retention can expire; unavailable means unavailable.
- Details capture asks for “your contract IDs or a few transaction hashes”; Rules §§4–5 require original work, verifiable chain references, and prohibit fake or borrowed evidence. They do not explicitly say the product must author a write, nor explicitly accept receipts of an observational workflow. Before any public entry, independently verify admissibility of this precise read-only form: if project-authored on-chain writes are required or unresolved, **leave unsubmitted**. Never present the sample hashes as ours. No identity, rights or entry-count clearance.

## Assumptions (autonomous run)

- assumed: team / build capacity = autonomous architect → executor → reviewer pipeline plus builder; independent review was used.
- assumed: builder skill set = TypeScript/JavaScript ESM, browser UI and public Stellar HTTP APIs, not private evidence of the entrant’s experience.
- assumed: target track = open pool/developer tooling, no named bounty; asset interpretation follows the supplied focus.
- assumed: risk appetite = safe-feasible, in light of a working-product-first event and local zero-budget constraints.
