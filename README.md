<!-- readme-schema: R3-cli-tool v1 + event-overlay -->
# Issue Margin

**A fact-checker for Stellar token claims in docs: does the transaction you cite really create, move or retire tokens?**

## Demo

**Live page (Testnet, read only):** https://bitnormie01.github.io/issue-margin/

[![Watch the demo (about 90 seconds, narrated)](docs/demo/thumbnail.png)](docs/demo/issue-margin-demo.mp4)

## What it does

On Stellar, issuing an asset, passing it around and returning it to the issuer can all be the same operation: a
`payment`. Which one happened depends on whether the sender or receiver issues **that payment's own asset**. Path
payments, claimable balances, clawbacks and contract transfers add more ways to get the sentence wrong. A tutorial that
captions a transfer as "mints tokens" teaches the wrong model, and nothing fails when it does.

Issue Margin takes the whole document. Paste it (or open a file): every Testnet transaction hash, operation ID or
explorer link in it is read, the claim on that line is picked up from its words, and each is marked **supported**,
**contradicted**, **could not verify** or **no claim found**. The same check runs from the command line, so a docs
repository can fail its build on a wrong caption.

**Who it is for:** People who write or review Stellar teaching material: tutorial authors, documentation maintainers, course writers.

## Quickstart

You need **Node 22.12 or later**. No keys, wallet, account or environment variables, and nothing to install.

```sh
git clone https://github.com/bitnormie01/issue-margin
cd issue-margin
npm start
```

Open <http://127.0.0.1:4173> and click **Try the sample lesson** (set `PORT` if 4173 is taken). The lesson has nine
sentences, some wrong on purpose: you should see 4 supported, 4 contradicted and 1 could not be verified (an XLM
payment). Change the claim in any row and the verdict updates. **Download report** saves the result as Markdown.

## Built at Stellar Hacks: Full Orbit

Open pool, developer tooling. Team/entrant details are not independently verified here. The repository records work during the event and subsequent documentation repair; no claim of organizer acceptance or submitted entry. See [recovery runsheet](docs/guide/2026-12-23-stellar-hacks-full-orbit-runsheet.md) for exact historical/current boundaries, limitations and unresolved gates.

## Install

Node 22.12 or later. No runtime dependencies for the browser/CLI; npm ci installs pinned optional sample-script dependencies.

## Usage

From the command line:

```sh
node cli.js web/sample-lesson.md           # exit 1: some claims are contradicted
node cli.js --strict docs/*.md             # also fail on anything unverifiable
```

In another repository's GitHub Actions:

```yaml
- uses: actions/checkout@v4
  with: { repository: bitnormie01/issue-margin, path: issue-margin }
- run: node issue-margin/cli.js docs/lesson.md
```

## Commands / API reference

Each movement is compared with the issuer of its own asset.

| The record | Verdict word |
| --- | --- |
| The issuer is the source | Created |
| The issuer is the receiver | Retired |
| The issuer is on neither end | Moved |
| Clawback by the issuer | Clawed back (also satisfies "retired") |

- **Payments**, **clawbacks** and **claimable balance** creation and claims.
- **Path payments**: the sent and delivered sides are judged separately, and trade effects show when an issuer's own
  offer creates or retires units.
- **Contract transfers, mints and burns** of classic assets, from Horizon's `asset_balance_changes`.
- **A transaction hash** covers all its operations. If they differ, naming the asset on the line narrows it
  ("creates the 2 CLASS"); otherwise the answer is *could not verify*.
- Anything not understood (and possibly able to create or destroy units) never produces "contradicted".

The claim is read from keywords ("mints", "transfers", "burns", "claws back" …). A line with none or several gets
*no claim found*; you can pick one.

## How it works

### On Testnet
Made for this project with throwaway Friendbot accounts by `npm run examples`
([`web/sample-lesson.md`](web/sample-lesson.md) is the lesson built from them):

| What happened | Movements | Operation ID | Transaction |
| --- | --- | --- | --- |
| Issuer pays a holder CLASS | created CLASS | `27450845385736193` | [`2648c863…`](https://stellar.expert/explorer/testnet/tx/2648c86390009a18fdd4cd9788c3a27c6fbf14f47d40afee7badf5d979008d67) |
| Holder pays PTS to the CLASS issuer | moved PTS | `27450845385736194` | [`2648c863…`](https://stellar.expert/explorer/testnet/tx/2648c86390009a18fdd4cd9788c3a27c6fbf14f47d40afee7badf5d979008d67) |
| Holder pays another holder | moved PTS | `27450849680699393` | [`10bff06a…`](https://stellar.expert/explorer/testnet/tx/10bff06afd378b312a80bc231a06ccdc87965ca19aa38ac0af651e6bc00556b0) |
| Holder returns PTS to its issuer | retired PTS | `27450853975666689` | [`ba6f0097…`](https://stellar.expert/explorer/testnet/tx/ba6f009767ce418db53245e85628cc4b7903e63784833e446f68a9062e2cecd0) |
| Issuer claws back CLASS | clawedback CLASS | `27450862565613569` | [`cb4226ee…`](https://stellar.expert/explorer/testnet/tx/cb4226ee02b130dd510908d33cf5478744592f8765129dbd1f3a6837f6dbe2b7) |
| Issuer creates a claimable balance | created CLASS | `27450866860597249` | [`df943bf3…`](https://stellar.expert/explorer/testnet/tx/df943bf3ae6624473c3ea109b94ce7a0cd8cc92b1afc1fe541bfd193d223405e) |
| PTS issuer path-pays CLASS | created PTS + moved CLASS | `27450875450511361` | [`6d1725b1…`](https://stellar.expert/explorer/testnet/tx/6d1725b1772f815442bf93d362f293625f1c77d7fe5f49c33eeae76e4b15b600) |
| CLASS moved by its asset contract | moved CLASS | `27450884040503297` | [`37193e7a…`](https://stellar.expert/explorer/testnet/tx/37193e7aaab7deecdf3fd06ad9a814c0f8a084d9531764bc7d2cba994c8f24dc) |
| XLM payment (not judged) | not judged | `27450858270629889` | [`df94c1ae…`](https://stellar.expert/explorer/testnet/tx/df94c1ae3a9e27aa3a704fcbc6976e6ef6de7803dd8b1055ffb528be22615f40) |

There is no smart contract of our own. The one contract call uses the sample asset's built-in Stellar Asset Contract.

```sh
npm ci
npm run verify:examples   # second opinion that shares no code with the app
```

It re-hashes each signed envelope and works out the movements from the XDR. While public RPC still holds a transaction
(about a week) it also requires the network's `mint` / `transfer` / `burn` / `clawback` events to agree.

**After a Testnet reset** these records disappear: `npm run examples` makes new ones and rewrites the lesson.

### Why this, when the network already has asset events
The rule is documented: the [clawback guide](https://developers.stellar.org/docs/build/guides/transactions/clawbacks)
says sending an asset to its issuing account is equivalent to burning it, and
[CAP-67](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0067.md) makes the network emit `mint`,
`transfer` and `burn` events, noting that tracking asset movement had been complex
([blog](https://stellar.org/blog/developers/stellar-events-track-all-the-things)). Those are for programs reading
chain data. Public RPC keeps them for about a week, and nothing compares them with what a sentence says. Issue Margin
does that comparison, from Horizon records, for the transactions a document cites.

**Evidence of need:** we know of nobody who has asked for this tool, and we have done no user research. The case is
reasoned from how these operations look alike.

### Code
```
web/lib/verify.js   rules: operation record -> movements -> verdict (pure)
web/lib/refs.js     finds citations and claims in a document (pure)
web/lib/check.js    reads records and binds each operation to its transaction
web/lib/horizon.js  the only network code: read-only GETs to one host
web/lib/report.js   Markdown report, shared by page and CLI
web/app.js, cli.js  the two front ends
server.js           serves web/ on 127.0.0.1
scripts/            make and independently verify the Testnet samples
test/               offline tests (synthetic records and saved Horizon responses)
```

Plain ES modules, no runtime dependencies, no build step: `web/` can be served by any static host.
`@stellar/stellar-sdk` is used only by the two sample scripts. Run the tests with `npm test`.

## How to run

```sh
git clone https://github.com/bitnormie01/issue-margin.git
cd issue-margin
npm start
```
Open http://127.0.0.1:4173. No credentials or wallet needed by the read-only app. Run npm test to recheck offline code paths. Optional sample/marker write commands are not part of startup or ordinary checking; they require separate authorized Testnet-only use.

## Roadmap

- **Testnet only.** Mainnet links are reported as such and not read.
- **Horizon is trusted.** Responses are checked for consistency with each other, not against ledger signatures.
- **Keyword claim reading**, English only, one line at a time. It does not understand negation ("does not create").
- **Not judged:** XLM, liquidity pool deposits and withdrawals, offers that trade, claimable balance
  clawbacks, and contract tokens that are not classic assets.
- A verdict says nothing about total supply, who controls an account, or off-ledger redemption.
- At most 30 citations per document.

## License

[MIT](LICENSE)
