# Issue Margin: integration verification plan

> **DO NOT DISPATCH AS A BUILD.** Retrospective verification-only task; the earlier plan was not re-executed. Current review/approval remains pending. Neither a gate pass nor this manifest supplies historical approval.

**Goal:** Revalidate the bound Testnet reader and local entry point.
**Architecture:** Existing source stays unchanged. This is a retrospective read-only verification task, not a reconstructed earlier implementation dispatch.
**Tech Stack:** Node >=22.12, JavaScript ES modules, npm 11.21.3 observed, Stellar JS SDK 17.4.0 only for explicit example tooling.
**Source spec:** docs/superpowers/specs/2026-12-23-issue-margin-design.md

> RETROSPECTIVE 2026-12-23. Not an approved build plan or evidence that the original orchestrator accepted any task. No code mutation, key generation, signing or deployment; all gates are verification-only.

---

### Task 2: Revalidate the bound Testnet reader and local entry point

**Files:**
- Test: `web/lib/check.js`
- Test: `web/lib/horizon.js`
- Test: `web/lib/report.js`
- Test: `web/app.js`
- Test: `cli.js`
- Test: `server.js`
- Test: `web/index.html`
- Test: `test/check.test.js`
- Test: `test/server.test.js`
- Test: `test/fixtures/testnet-recorded.json`

**Depends on:** Task 1
**Effort:** medium
**Model tier:** standard
**Provides:** `readCitations(citations, {getJson, signal, now}) -> Promise<items>`
**Requires:** `findCitations(document) -> citations; judge(claim, {movements, unjudged}, assetHints) -> verdict`

Verified upstream interface/result contract: `findCitations(document) -> citations; judge(claim, {movements, unjudged}, assetHints) -> verdict` (must be independently established first).

- [ ] **Step 1: Inspect the exact existing code and tests**
      Review the named tracked paths against the as-built design; no source generation or historical failing test is claimed.
- [ ] **Step 2: Run the existing verification gate**
      Run: `npm test && printf 'PASS\n'`
      Expected: PASS
      Scope of this check: All repository tests pass; synthetic and dated recorded inputs remain labeled.
- [ ] **Step 3: Commit (kernel-performed — no agent runs this)**
      Verification-only, no source edit; allow an empty worktree. Record current output separately, never invent a historical implementation commit.
      Message: `test: revalidate issue-margin integration boundary`
