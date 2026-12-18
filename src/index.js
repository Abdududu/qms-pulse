// QMS Pulse — Block Rewards & Finality Observatory for QMS Testnet 2
// Live data: QMS explorer API (Blockscout) + public RPC. No keys, no tracking.
const EXPLORER = "https://testnet.qmsscan.io";
const RPC = "https://rpc.testnet.qms.finance";

async function jget(url) {
  const r = await fetch(url, { headers: { accept: "application/json" }, cf: { cacheTtl: 8 } });
  if (!r.ok) throw new Error(url + " -> " + r.status);
  return r.json();
}
const qms = (wei) => Number(BigInt(wei || "0")) / 1e18;

async function pulse() {
  const [stats, blocks] = await Promise.all([
    jget(EXPLORER + "/api/v2/stats"),
    jget(EXPLORER + "/api/v2/blocks?type=block"),
  ]);
  const items = (blocks.items || []).slice(0, 30).map((b) => ({
    height: b.height,
    timestamp: b.timestamp,
    finality: b.finality,
    difficulty: Number(b.difficulty || 0),
    txs: b.transactions_count,
    gasUsedPct: b.gas_used_percentage,
    burntFeesQms: qms(b.burnt_fees),
    reward: b.reward_breakdown
      ? {
          miner: qms(b.reward_breakdown.miner),
          proof: qms(b.reward_breakdown.finalization_proof),
          finalization: qms(b.reward_breakdown.finalization),
          burnt: qms(b.reward_breakdown.burnt),
        }
      : null,
    miner: b.miner?.hash,
    hash: b.hash,
  }));
  const proofBlock = items.find((b) => b.reward && b.reward.proof > 0) || items[0];
  return {
    network: "QMS Testnet 2",
    chainId: 19480,
    fetchedAt: new Date().toISOString(),
    height: Math.max(Number(stats.total_blocks), items[0]?.height || 0),
    finalizedHeight: stats.finalized_block_number,
    finalityLagBlocks:
      stats.finalized_block_number != null
        ? Math.max(0, Math.max(Number(stats.total_blocks), items[0]?.height || 0) - stats.finalized_block_number)
        : null,
    avgBlockTimeSec: stats.average_block_time / 1000,
    totalTransactions: Number(stats.total_transactions),
    transactionsToday: Number(stats.transactions_today),
    totalAddresses: Number(stats.total_addresses),
    networkUtilizationPct: stats.network_utilization_percentage,
    latestRewardSplit: proofBlock
      ? { height: proofBlock.height, ...proofBlock.reward }
      : null,
    blocks: items,
  };
}

async function decay() {
  const stats = await jget(EXPLORER + "/api/v2/stats");
  const tip = Number(stats.total_blocks);
  const heights = [];
  for (let i = 0; i <= 10; i++) heights.push(Math.max(1, Math.round((tip * i) / 10)));
  const pts = await Promise.all(
    heights.map(async (h) => {
      try {
        const b = await jget(EXPLORER + "/api/v2/blocks/" + h);
        return { height: h, minerReward: b.reward_breakdown ? qms(b.reward_breakdown.miner) : null };
      } catch { return { height: h, minerReward: null }; }
    })
  );
  return { tip, points: pts.filter((p) => p.minerReward != null) };
}

const HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>QMS Pulse — Block Rewards & Finality Observatory</title>
<meta name="description" content="Live observatory for QMS Testnet 2: block reward split, burnt finalization share, hybrid post-quantum finality lag, difficulty and reward decay.">
<style>
:root{--bg:#070a12;--card:#0d1322;--line:#1c2740;--tx:#e8edf7;--mut:#8fa0bd;--acc:#5eead4;--acc2:#a78bfa;--warn:#fbbf24;--bad:#fb7185}
*{box-sizing:border-box}body{margin:0;background:radial-gradient(1000px 500px at 80% -10%,#16264d,transparent),var(--bg);color:var(--tx);font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.wrap{max-width:1120px;margin:0 auto;padding:28px 20px 60px}
header{display:flex;flex-wrap:wrap;gap:14px;align-items:end;justify-content:space-between}
h1{font-size:clamp(30px,5vw,48px);margin:0;letter-spacing:-.02em}h1 span{color:var(--acc)}
.sub{color:var(--mut);max-width:680px;margin:8px 0 0}
.badge{display:inline-flex;gap:8px;align-items:center;border:1px solid var(--line);border-radius:999px;padding:6px 12px;color:var(--mut);font-size:13px}
.dot{width:9px;height:9px;border-radius:50%;background:var(--acc);box-shadow:0 0 12px var(--acc);animation:p 2s infinite}@keyframes p{50%{opacity:.35}}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:14px;margin:22px 0}
.card{background:linear-gradient(180deg,#101830,var(--card));border:1px solid var(--line);border-radius:16px;padding:18px}
.card h3{margin:0 0 6px;font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:var(--mut)}
.big{font-size:32px;font-weight:750;letter-spacing:-.02em}.note{color:var(--mut);font-size:13px;margin-top:4px}
h2{margin:34px 0 12px;font-size:22px}
.bar{display:flex;height:26px;border-radius:8px;overflow:hidden;border:1px solid var(--line);margin:12px 0}
.bar div{height:100%}.legend{display:flex;flex-wrap:wrap;gap:16px;color:var(--mut);font-size:14px}
.sw{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{padding:9px 8px;border-bottom:1px solid var(--line);text-align:right}th:first-child,td:first-child{text-align:left}
th{color:var(--mut);font-weight:600}.fin{color:var(--acc)}.unf{color:var(--warn)}
a{color:var(--acc)}code{background:#0a0f1e;border:1px solid var(--line);border-radius:6px;padding:2px 6px;font-size:13px}
canvas{width:100%;height:220px;display:block}
.cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px}
footer{color:var(--mut);font-size:13px;margin-top:40px;border-top:1px solid var(--line);padding-top:16px}
.err{color:var(--bad)}
</style></head><body><div class="wrap">
<header><div><h1>QMS <span>Pulse</span></h1>
<p class="sub">A live observatory for <b>QMS Testnet 2</b> — how every block mints, splits and burns its reward, and how hybrid post-quantum finality (ML-DSA-44 + Ed25519) locks the chain. Built from real explorer + RPC data, refreshed every 10 seconds.</p></div>
<div class="badge"><span class="dot"></span><span id="live">connecting…</span></div></header>

<section class="grid" id="stats"></section>

<h2>Where the minted reward goes</h2>
<div class="card"><div id="split-note" class="note">Loading latest proof block…</div>
<div class="bar" id="split-bar"></div><div class="legend" id="split-legend"></div>
<p class="note">Every QMS block mints new QMS split three ways: the miner who produced it, the miner who includes a finalization proof, and the finalizers. Finalization has no staking yet on Testnet 2, so the finalization share is <b>burned in full</b> — plus the EIP-1559 base fee of every transaction. Unlike Bitcoin halving, the mint tapers smoothly with every block.</p></div>

<h2>Reward decay — no halving, a smooth taper</h2>
<div class="card"><canvas id="decay" width="1000" height="220"></canvas>
<p class="note" id="decay-note">Sampling miner reward across chain history…</p></div>

<h2>Latest blocks</h2>
<div class="card" style="overflow-x:auto"><table><thead><tr><th>Block</th><th>Finality</th><th>Difficulty</th><th>Txs</th><th>Gas used</th><th>Miner reward</th><th>Burnt</th></tr></thead>
<tbody id="blocks"><tr><td colspan="7">Loading…</td></tr></tbody></table></div>

<h2>Why this exists</h2>
<div class="cols">
<div class="card"><h3>For miners & finalizers</h3><p>Watch the proof reward roll over between proof blocks, see exactly how much of each mint is burned today, and track difficulty (WTEMA, adjusted every block toward a 10s target).</p></div>
<div class="card"><h3>For builders</h3><p>Finality lag in blocks and seconds tells you when a transaction is irreversible under hybrid ML-DSA-44 + Ed25519 signatures — the number your confirmation logic should use.</p></div>
<div class="card"><h3>Open JSON API</h3><p><code>GET /api/pulse</code> — height, finalized height, lag, reward split, last 30 blocks.<br><code>GET /api/decay</code> — miner reward sampled across history.<br>Free, no key, CORS open.</p></div>
</div>

<footer>QMS Pulse · chain ID 19480 · RPC <code>rpc.testnet.qms.finance</code> · data from <a href="https://testnet.qmsscan.io">testnet.qmsscan.io</a> · Testnet reward amounts are placeholder parameters, not final tokenomics. Built by <a href="https://github.com/Abdududu">Abdududu</a> for the QMS Builder Program Cohort II.<br>On-chain: <b>QmsPulseRegistry</b> deployed on QMS Testnet 2 at <a href="https://testnet.qmsscan.io/address/0x6e0c41aCd805237caFc24D913526cfe59314ba89"><code>0x6e0c41aCd805237caFc24D913526cfe59314ba89</code></a> (block 159,151 · <a href="https://testnet.qmsscan.io/tx/0x6e15b1a029c4a95c57a0343067d75353e9b8910241a24f3f2258ab19ba576712">deploy tx</a>) — anchors observatory snapshots on-chain. Source: <a href="https://github.com/Abdududu/qms-pulse">github.com/Abdududu/qms-pulse</a>.</footer>
</div>
<script>
const fmt=n=>n==null?"—":Number(n).toLocaleString("en-US");
const q=n=>n==null?"—":Number(n).toFixed(3);
async function load(){
 try{
  const d=await (await fetch("/api/pulse")).json();
  document.getElementById("live").textContent="live · block "+fmt(d.height)+" · "+new Date(d.fetchedAt).toLocaleTimeString();
  const lagSec=d.finalityLagBlocks!=null?(d.finalityLagBlocks*d.avgBlockTimeSec).toFixed(0):"—";
  const cards=[
   ["Chain height",fmt(d.height),"target block time 10s · avg "+d.avgBlockTimeSec.toFixed(1)+"s"],
   ["Finalized height",fmt(d.finalizedHeight),"lag "+fmt(d.finalityLagBlocks)+" blocks ≈ "+lagSec+"s to irreversibility"],
   ["Transactions",fmt(d.totalTransactions),fmt(d.transactionsToday)+" today · utilization "+d.networkUtilizationPct.toFixed(1)+"%"],
   ["Addresses",fmt(d.totalAddresses),"unique addresses seen on Testnet 2"]];
  document.getElementById("stats").innerHTML=cards.map(c=>'<div class="card"><h3>'+c[0]+'</h3><div class="big">'+c[1]+'</div><div class="note">'+c[2]+'</div></div>').join("");
  const s=d.latestRewardSplit;
  if(s){const tot=s.miner+s.proof+s.finalization+s.burnt;
   const parts=[["Miner (block reward)",s.miner,"#5eead4"],["Proof reward",s.proof,"#a78bfa"],["Finalization",s.finalization,"#60a5fa"],["Burnt (finalization share)",s.burnt,"#fb7185"]];
   document.getElementById("split-note").textContent="Latest proof block #"+fmt(s.height)+" minted "+q(tot)+" QMS:";
   document.getElementById("split-bar").innerHTML=parts.map(p=>'<div style="width:'+(tot?p[1]/tot*100:0)+'%;background:'+p[2]+'"></div>').join("");
   document.getElementById("split-legend").innerHTML=parts.map(p=>'<span><span class="sw" style="background:'+p[2]+'"></span>'+p[0]+' <b style="color:var(--tx)">'+q(p[1])+' QMS</b> ('+(tot?(p[1]/tot*100).toFixed(1):0)+'%)</span>').join("");}
  document.getElementById("blocks").innerHTML=d.blocks.map(b=>'<tr><td><a href="https://testnet.qmsscan.io/block/'+b.height+'">#'+fmt(b.height)+'</a></td><td class="'+(b.finality==="finalized"?"fin":"unf")+'">'+b.finality+'</td><td>'+fmt(b.difficulty)+'</td><td>'+fmt(b.txs)+'</td><td>'+(b.gasUsedPct!=null?b.gasUsedPct.toFixed(2)+"%":"—")+'</td><td>'+(b.reward?q(b.reward.miner):"—")+'</td><td>'+(b.reward?q(b.reward.burnt):"—")+'</td></tr>').join("");
 }catch(e){document.getElementById("live").innerHTML='<span class="err">data source unreachable, retrying…</span>';}
}
async function decay(){
 try{const d=await (await fetch("/api/decay")).json();const pts=d.points;if(pts.length<2)return;
  const c=document.getElementById("decay"),x=c.getContext("2d");const W=c.width,H=c.height,P=46;
  const xs=pts.map(p=>p.height),ys=pts.map(p=>p.minerReward);
  const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys)*0.999,ymax=Math.max(...ys)*1.001;
  x.strokeStyle="#1c2740";x.fillStyle="#8fa0bd";x.font="13px system-ui";
  for(let i=0;i<=4;i++){const y=P+(H-2*P)*i/4;x.beginPath();x.moveTo(P,y);x.lineTo(W-P,y);x.stroke();
   x.fillText((ymax-(ymax-ymin)*i/4).toFixed(2),4,y+4);}
  x.strokeStyle="#5eead4";x.lineWidth=2.5;x.beginPath();
  pts.forEach((p,i)=>{const px=P+(W-2*P)*(p.height-xmin)/(xmax-xmin||1),py=P+(H-2*P)*(1-(p.minerReward-ymin)/(ymax-ymin||1));i?x.lineTo(px,py):x.moveTo(px,py);});
  x.stroke();x.fillStyle="#5eead4";
  pts.forEach(p=>{const px=P+(W-2*P)*(p.height-xmin)/(xmax-xmin||1),py=P+(H-2*P)*(1-(p.minerReward-ymin)/(ymax-ymin||1));x.beginPath();x.arc(px,py,3.5,0,7);x.fill();});
  x.fillStyle="#8fa0bd";x.fillText("block "+fmt(xmin),P,H-14);x.fillText("block "+fmt(xmax),W-P-90,H-14);
  document.getElementById("decay-note").textContent="Miner reward per block, sampled every ~"+fmt(Math.round(d.tip/10))+" blocks: "+q(ys[0])+" QMS early → "+q(ys[ys.length-1])+" QMS now. The mint shrinks a little with every block, so total issuance stays finite without a halving cliff.";
 }catch(e){}
}
load();decay();setInterval(load,10000);
</script></body></html>`;

export default {
  async fetch(req) {
    const url = new URL(req.url);
    const cors = { "access-control-allow-origin": "*" };
    try {
      if (url.pathname === "/api/pulse")
        return Response.json(await pulse(), { headers: cors });
      if (url.pathname === "/api/decay")
        return Response.json(await decay(), { headers: cors });
      if (url.pathname === "/api/health")
        return Response.json({ ok: true, network: "QMS Testnet 2", chainId: 19480 }, { headers: cors });
    } catch (e) {
      return Response.json({ error: String(e) }, { status: 502, headers: cors });
    }
    return new Response(HTML, { headers: { "content-type": "text/html; charset=utf-8" } });
  },
};
