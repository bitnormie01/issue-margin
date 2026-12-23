# Issue Margin: delivery verification plan

> **DO NOT DISPATCH AS A BUILD.** Retrospective verification-only task; the earlier plan was not re-executed. Current review/approval remains pending. Neither a gate pass nor this manifest supplies historical approval.

**Goal:** Inspect existing public Pages and media scope.
**Architecture:** Existing source stays unchanged. This is a retrospective read-only verification task, not a reconstructed earlier implementation dispatch.
**Tech Stack:** Node >=22.12, JavaScript ES modules, npm 11.21.3 observed, Stellar JS SDK 17.4.0 only for explicit example tooling.
**Source spec:** docs/superpowers/specs/2026-12-23-issue-margin-design.md

> RETROSPECTIVE 2026-12-23. Not an approved build plan or evidence that the original orchestrator accepted any task. No code mutation, key generation, signing or deployment; all gates are verification-only.

---

### Task 3: Inspect existing public Pages and media scope

**Files:**
- Test: `.github/workflows/pages.yml`
- Test: `.github/workflows/ci.yml`
- Test: `docs/demo/issue-margin-demo.mp4`
- Test: `README.md`

**Depends on:** Task 2
**Effort:** medium
**Model tier:** standard
**Provides:** `Existing Pages GET reachable and media metadata parseable`
**Requires:** `readCitations(citations, {getJson, signal, now}) -> Promise<items>`

Verified upstream interface/result contract: `readCitations(citations, {getJson, signal, now}) -> Promise<items>` (must be independently established first).

- [ ] **Step 1: Inspect the exact existing code and tests**
      Review the named tracked paths against the as-built design; no source generation or historical failing test is claimed.
- [ ] **Step 2: Run the existing verification gate**
      Run: `curl -fsS --max-time 20 https://bitnormie01.github.io/issue-margin/ >/dev/null && ffprobe -v error -show_entries format=duration docs/demo/issue-margin-demo.mp4 && printf 'PASS\n'`
      Expected: PASS
      Scope of this check: Public page reachable; committed demo file has decodable metadata. No deploy/signing action.
- [ ] **Step 3: Commit (kernel-performed — no agent runs this)**
      Verification-only, no source edit; allow an empty worktree. Record current output separately, never invent a historical implementation commit.
      Message: `test: revalidate issue-margin delivery boundary`
