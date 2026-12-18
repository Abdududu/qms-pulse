# QMS Pulse — Block Rewards & Finality Observatory

**Live:** https://qms-pulse.abdududu.workers.dev
**API:** [`/api/pulse`](https://qms-pulse.abdududu.workers.dev/api/pulse) · [`/api/decay`](https://qms-pulse.abdududu.workers.dev/api/decay) · [`/api/health`](https://qms-pulse.abdududu.workers.dev/api/health)

A live observatory for **QMS Testnet 2** (chain ID 19480), the EVM-compatible
Layer-1 with Proof-of-Useful-Work consensus and hybrid post-quantum finality
(ML-DSA-44 + Ed25519). It answers the questions miners, finalizers and builders
actually ask, from real chain data refreshed every 10 seconds:

- **Where does the minted reward go?** Every block mints QMS split three ways —
  miner, finalization-proof reward, finalizers. With no finalizer staking yet,
  the finalization share is burned in full. QMS Pulse shows the split of the
  latest proof block as it happens (e.g. block 155,407: 34.687 miner /
  2.478 proof / 12.388 burnt QMS).
- **How fast is finality?** Finalized height and lag in blocks and seconds —
  the number confirmation logic should use before treating a transaction as
  irreversible.
- **How does issuance decay?** No halving cliff: the mint tapers smoothly every
  block. Sampled across history, miner reward went 35.000 → 34.687 QMS over
  the first ~155k blocks; the chart shows the curve.
- **Difficulty & load:** WTEMA difficulty per block (adjusted every block
  toward a 10s target), gas used, transactions, addresses, utilization.

## Open JSON API

Free, no key, CORS open — built for other QMS builders to embed:

```bash
curl https://qms-pulse.abdududu.workers.dev/api/pulse
curl https://qms-pulse.abdududu.workers.dev/api/decay
```

`/api/pulse` returns height, finalized height, finality lag, average block
time, totals, the latest reward split, and the last 30 blocks with finality
status, difficulty, gas and reward breakdown. `/api/decay` returns miner
reward sampled across chain history.

## On-chain: QmsPulseRegistry

**Deployed on QMS Testnet 2 (chain ID 19480), 18 Dec 2026:**

- Contract: [`0x6e0c41aCd805237caFc24D913526cfe59314ba89`](https://testnet.qmsscan.io/address/0x6e0c41aCd805237caFc24D913526cfe59314ba89)
- Deploy tx: [`0x6e15b1a029c4a95c57a0343067d75353e9b8910241a24f3f2258ab19ba576712`](https://testnet.qmsscan.io/tx/0x6e15b1a029c4a95c57a0343067d75353e9b8910241a24f3f2258ab19ba576712) (block 159,151)
- Deployment record: `contracts/deployment.json`

`contracts/QmsPulseRegistry.sol` is a small public registry anyone can call to
anchor an observatory snapshot on QMS itself:
`recordSnapshot(blockNumber, finalizedBlock, burntTotal)` with validation
against the live head, a `SnapshotRecorded` event, and full history views.
Compiled with solc 0.8.39 (`prague`), deploy script in `scripts/deploy.mjs`.

## Stack

Single Cloudflare Worker (`src/index.js`, zero dependencies) proxying and
normalizing the QMS explorer API (Blockscout) so the page and the public API
share one cached data path. Data sources: `testnet.qmsscan.io`,
`rpc.testnet.qms.finance`.

## Roadmap (90 days)

1. **Weeks 1–4:** per-miner reward/burn leaderboards, proof-reward rollover
   tracker, finality-lag alerts (webhook/Telegram) for builders.
2. **Weeks 5–8:** QUBO problem viewer per block (instance hash, objective,
   winning solution, `.mtx.gz` download), difficulty/block-time charts.
3. **Weeks 9–12:** mainnet-ready deployment, snapshot anchoring via
   QmsPulseRegistry on a schedule, public status page for RPC/finality health.

## Run locally

```bash
npm install
npm run dev     # wrangler dev
npm run deploy  # wrangler deploy
```

Built by [Abdududu](https://github.com/Abdududu) for the QMS Builder Program
Cohort II. Testnet reward amounts are placeholder parameters, not final
tokenomics.
