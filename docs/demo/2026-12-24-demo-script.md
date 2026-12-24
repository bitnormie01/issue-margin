<!-- demo-script-schema: v2 -->
# Issue Margin — demo script

## 0 — Production card

| field | value |
|---|---|
| Project | Issue Margin |
| Event | Stellar Hacks: Full Orbit |
| Target length | 1:30 |
| Resolution / fps | 1920×1080 @ 30 |
| Voice | Kokoro ONNX · af_heart |
| Music | off |
| Wallet on camera | N/A · read-only |
| Upload target | Local review only |
| Layout | framed · 1360×765 |
| Assembly | compose |
| Schema | v2 |

## 1 — Story & time budget

Prove: The sample lesson mistakes a transfer of existing points for token creation.
Money shot: scene S2.

| criterion | weight | seconds |
|---|---|---|
| Working product | 30 | 27 |
| Innovation | 25 | 22.5 |
| Market fit | 25 | 22.5 |
| Code quality | 20 | 18 |

## 2 — Pre-flight — set up before recording

| # | item | how to verify | ✓ |
|---|---|---|---|
| 1 | App running | Hosted build, no local server. Open https://bitnormie01.github.io/issue-margin/ and https://github.com/bitnormie01/issue-margin and verify project headings. | ✓ |
| 2 | Demo data | Check the public Testnet example against the README. Confirm the ten point example identifies movement and the corrected claim agrees. | ✓ |
| 3 | Wallet state | N/A. Public examples only, no signing or funding. | ✓ |
| 4 | Browser hygiene | New headless context at 1360×765, no login, storage state or extensions. | ✓ |
| 5 | Desktop hygiene | No desktop capture. Check the viewport for private data and notifications. | ✓ |
| 6 | Capture toolchain | See the session card below. Require row 20 before capture. | ✓ |
| 7 | Assets | Text title “Issue Margin”, Full Orbit outro and QR for https://github.com/bitnormie01/issue-margin. No logo or music. | ✓ |

Session card · 2026-12-24 · Step 2.5. Rows 9, 11, 16 and 19 passed with Node 22.21, npm 10.9, Python 3.13, over 35 GiB free and FFmpeg 8.1.1 with libx264, AAC and subtitles. Rows 5, 6, 8, 10, 12 and 13 are inapplicable for local headless capture with Kokoro. Row 20 subsequently passed with Chromium 161.0.8219.4 and Playwright FFmpeg.

## 3 — Shot list

| id | title | seconds | visual (route/action/window) | narration cue | driver | wallet verbs | gate assertion | retakes | take |
|---|---|---|---|---|---|---|---|---|---|
| S0 | Issue Margin | 5.5 | showCard title | S0 A tutorial says… | recorder | — | Project and claim visible | 3 | 1 |
| S1 | Check the lesson | 18.6 | Open the checker and load Try the sample lesson | S1 Suppose you are… | recorder | — | School points example is loaded | 3 | 1 |
| S2 | Follow the issuer | 25.6 | Inspect the ten PTS claim and its verdict, then change the claim to moved | S2 Look at the… | recorder | — | the ten point example identifies movement and the corrected claim agrees | 3 | 1 |
| S3 | Three different outcomes | 19.1 | Compare the first sample payment, the classmate transfer and the two point return | S3 Now compare three… | recorder | — | Creation, movement and retirement distinctions visible | 3 | 1 |
| S4 | Review before publishing | 13.1 | Show the report download and sample Markdown in the repository | S4 Download the report… | recorder | — | Report action and original lesson visible | 3 | 1 |
| S5 | Try it yourself | 6.0 | showCard outro | S5 Scan the code… | recorder | — | Full Orbit and repository QR visible | 3 | 1 |

## 4 — Narration script

**S0** · words: 11 · planned: 4.6s @ ~2.4 w/s · tone: conversational · gloss: PTS → P T S
1. A tutorial says this payment created tokens, but who received them?

**S1** · words: 37 · planned: 15.4s @ ~2.4 w/s · tone: conversational · gloss: PTS → P T S
1. Suppose you are reviewing a lesson about school points on Stellar.
2. The author included a transaction link beside every example.
3. Those links help, but the word payment alone leaves something unresolved.
4. Did the supply of points change?

**S2** · words: 51 · planned: 21.2s @ ~2.4 w/s · tone: conversational · gloss: PTS → P T S
1. Look at the sentence about paying ten points to the school.
2. The author says this creates more points.
3. But the school did not issue this particular asset.
4. These ten points simply changed hands.
5. Change the claim to match the direction of the payment.
6. The verdict updates against the same underlying record.

**S3** · words: 38 · planned: 15.8s @ ~2.4 w/s · tone: conversational · gloss: PTS → P T S
1. Now compare three different payments in the lesson.
2. The school creates units of its own asset by paying a student.
3. A transfer between classmates moves existing points.
4. And here, returning two points to their actual issuer retires them.

**S4** · words: 26 · planned: 10.8s @ ~2.4 w/s · tone: conversational · gloss: PTS → P T S
1. Download the report and send the flagged sentences back to the author.
2. Keep the original links with the edits so another reviewer can check the reasoning.

**S5** · words: 12 · planned: 5.0s @ ~2.4 w/s · tone: conversational · gloss: PTS → P T S
1. Scan the code to try Issue Margin on the full sample lesson.

## 5 — Assembly plan

Cut directly from the title through S1, S2, S3 and S4 to the S5 repository card. Use compose with high-contrast sentence captions below the footage and a separate SRT. Music off. Normalize to −14 LUFS with finish.py and export 1080p H.264 to exports/demo-final.mp4 per references/demo-stack.md.

## 6 — QC record

| check | scene(s) | pass/fail | note |
|---|---|---|---|
| money shot visible | S2 | pass | Verified against the public sample or linked Testnet evidence |
| text legible at 1080p | S0–S5 | pass | Reviewed scene frames and browser screenshots |
| captions present + synced | S0–S5 | pass | Sentence clips and SRT checked against the script |
| no capture yellow border | S0–S5 | N/A | Browser capture only |
| no secret / no address that shouldn't be on screen | S0–S5 | pass | Public examples and public identifiers only |
| per-scene duration within budget | S0–S5 | pass | Actual seconds in order: 5.6, 18.7, 25.7, 19.2, 13.2, 6.1 |
| total duration within ±10% | S0–S5 | pass | 88.5 seconds |
| audio present, loudness sane | S0–S5 | pass | AAC 48 kHz, -14.7 LUFS |
| pointer visible at every click | S0–S5 | pass | Recorder pointer used for app interactions |
| title and captions clear of the product | S0–S5 | pass | Framed layout |
| narration matches the recorded result | S0–S5 | pass | Claims checked against the captured results |
| page errors reviewed (each listed with a verdict) | S0–S5 | pass | No page errors |

## 7 — Publish block

| field | value |
|---|---|
| Upload target + account | Local only, no upload authorized |
| Title | Issue Margin — Follow the issuer |
| Description | The sample lesson mistakes a transfer of existing points for token creation. Try it at https://bitnormie01.github.io/issue-margin/ Source https://github.com/bitnormie01/issue-margin · Public Stellar Testnet examples and prior results; synthetic voice Kokoro af_heart; no sped-up footage. Music attribution is inapplicable. |
| Tags | Stellar, Full Orbit, Testnet, Issue Margin |
| Disclosures | Public Stellar Testnet examples and prior results; synthetic voice Kokoro af_heart; no sped-up footage |
| Visibility | unlisted |
| URL | TBD |
| Verified logged-out | TBD |
| Resolves | submission-draft demo video URL |

## 8 — Status ledger

| date | event | by |
|---|---|---|
| 2026-12-24 | scripted | demo-studio |
| 2026-12-24 | approved | Project owner in chat, including Kokoro af_heart |
| 2026-12-24 | superseded-edit (correct S2 and S3 after checking the issuer of PTS) | Demo Studio |
| 2026-12-24 | approved | Project owner directed the recommended correction in chat |
| 2026-12-24 | pre-flight verified | Demo Studio, six headless scene checks passed |
| 2026-12-24 | narrated (kokoro-onnx full, af_heart) | Demo Studio |
| 2026-12-24 | recorded (6/6 scenes) | Demo Studio |
| 2026-12-24 | assembled | Demo Studio |
| 2026-12-24 | finished (I=-14.7 LUFS) | Demo Studio |
| 2026-12-24 | rehearsed (silent preview) | Demo Studio |
| 2026-12-24 | QC passed [residuals:  human watch and listening pending] | Demo Studio |
