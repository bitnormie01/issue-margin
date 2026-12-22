# Issue Margin

**Check which Stellar payments actually created tokens, before you caption them.**

[![Watch the demo: two payments captioned "created tokens", one of them wrong](docs/demo/thumbnail.png)](docs/demo/issue-margin-demo.mp4)

On Stellar, issuing an asset, passing it around and returning it to the issuer are all the same operation: a
`payment`. Which one happened depends on whether the sender or the receiver is the issuer of **that payment's own
asset**. It is easy to get wrong, especially when a payment goes to an account that issues a *different* asset.

Issue Margin is a small worksheet for that check. Enter operation IDs, pick the caption you intend to publish
(*created*, *moved* or *retired*), and click once. It reads the records from Stellar Testnet and marks each caption
**supported**, **contradicted**, or **could not verify**.

## Who it is for

People who write or review teaching material about Stellar assets (tutorials, docs, course slides, explainers) and
want each example transaction labelled correctly. A block explorer shows the sender, receiver and issuer; this does
the comparison, tests your wording against it, and says plainly when it cannot tell.

## How to run

You need **Node 22.12 or later**. There are no environment variables, keys, wallets or accounts, and nothing to
install to run the app.

```sh
git clone https://github.com/bitnormie01/issue-margin
cd issue-margin
npm start
```

Open <http://127.0.0.1:4173>, click **Load the lesson pair**, then **Check captions**. (If the port is taken, set
`PORT` to another number.)

You should see two payments from one transaction, both captioned *created*:

| Row | What the payment is | Result |
| --- | --- | --- |
| 1 | The CLASS issuer pays 25 CLASS to a holder | ✓ supported: created |
| 2 | That holder pays 10 PTS to the CLASS issuer, who does **not** issue PTS | ✕ contradicted: moved |

Change row 2's caption to *Moved existing tokens*, check again, and it is supported. **Load all samples** adds a
holder-to-holder transfer, a retirement and an XLM payment that the app declines to judge. You can also type the ID
of any recent Testnet operation.

## On Testnet

Made for this project with throwaway Friendbot accounts
([`web/examples.json`](web/examples.json) has the full list):

| Payment | Operation ID | Transaction |
| --- | --- | --- |
| Created | `27433476538048513` | [`d13e4579…ecb74e`](https://stellar.expert/explorer/testnet/tx/d13e45793194e2e67df9aa491b0baac80cbbbb798d5ddb7c016b1e17afecb74e) |
| Moved (pays another asset's issuer) | `27433476538048514` | same transaction |
| Moved | `27433480832987137` | [`2e06005b…55e893`](https://stellar.expert/explorer/testnet/tx/2e06005b5e935846350d2fbf71a35d7ce69bad403ac5297c7a9cf07d4555e893) |
| Retired | `27433485127933953` | [`3baf8e55…4dce6ad`](https://stellar.expert/explorer/testnet/tx/3baf8e5524b582a053dde92ea66a7d1dbd4984b3c7a5aeb42b99cb9524dce6ad) |
| XLM, not judged | `27433489422880769` | [`25098c05…09e6d7`](https://stellar.expert/explorer/testnet/tx/25098c059645aacbf58b481a6e929ee425dcfec7bb00d6bd92439aa9b409e6d7) |

There is no smart contract: the project is about classic asset payments, and the app only reads.

### Check them yourself

```sh
npm ci
npm run verify:examples
```

This shares no code with the app. It decodes each signed transaction envelope, re-hashes it, and works out the
payment kind from the XDR. While public RPC still has the transaction (about a week), it also compares with the
`mint`, `transfer` or `burn` event the network itself recorded.

### Make your own (for example after a Testnet reset)

```sh
npm ci
npm run examples
```

This funds four new accounts with Friendbot, issues two demo assets, submits one payment of each kind and rewrites
`web/examples.json`. The secret keys exist only in memory while the script runs.

## How a verdict is reached

For each row, on every click, the browser reads from `https://horizon-testnet.stellar.org` and nowhere else:

1. `GET /` must identify itself as Testnet.
2. `GET /operations/{id}` and `GET /transactions/{hash}` must be the records asked for. The operation ID encodes its
   ledger and position, so it has to sit inside that transaction; both must have succeeded at the same time.
3. Only a plain classic payment between two different, non-muxed accounts is classified:

| On the same payment | Result |
| --- | --- |
| Sender is the asset's issuer | Created |
| Receiver is the asset's issuer | Retired |
| Neither is | Moved |

Anything else (XLM, path payments, contract calls, muxed addresses, failed or missing records, timeouts, unreadable
responses) is **could not verify**, never "your caption is wrong". Editing a row removes its verdict, and an answer
that arrives for an older draft is dropped.

Operation IDs are larger than JavaScript can hold exactly as numbers, so they are kept as strings and `BigInt`.

## Code

```
web/lib/verify.js      the rules (pure functions)
web/lib/horizon.js     the only network code: read-only GETs to one host
web/lib/check.js       one click: read, bind, classify
web/lib/worksheet.js   row state; drops stale answers
web/app.js             draws the page, inserting data as text only
server.js              serves web/ on 127.0.0.1
scripts/               make and independently verify the Testnet samples
test/                  unit tests
```

The app is plain HTML, CSS and ES modules with no runtime dependencies and no build step. `web/` can be served by any
static host. The only dependency, `@stellar/stellar-sdk`, is used by the two sample scripts.

```sh
npm test
```

The tests run offline on synthetic records (invented accounts) and on a saved copy of the Horizon responses for the
samples above. The app never loads either: every verdict it shows comes from a fresh read.

## Limits

- **Testnet only.** There is no mainnet option.
- **Plain classic payments only.** Asset Contract transfers, path payments, clawbacks and claimable balances can also
  create, move or remove units; here they show as *could not verify*.
- **One operation at a time.** A verdict says nothing about total supply, who controls an account, or off-ledger
  redemption.
- **Horizon is trusted.** The page checks that the responses are consistent with each other, not against ledger
  signatures.
- **You need the operation ID.** A transaction hash or explorer link is not accepted yet.
- Nothing is saved or exported, and there is no hosted copy.
- The need is reasoned from how these payments look, not from user research.

## License

[MIT](LICENSE)
