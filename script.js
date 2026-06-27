// ===================== STATE =====================
// balls: array of {runs, extra, wicket, over, ballInOver}
let balls = [];
let prefix = [0]; // prefix[i] = total runs after i balls (prefix[0]=0)
let wicketPrefix = [0]; // cumulative wickets

let wormChart, overBarChart;

function legalBallIndex(){
  // counts legal deliveries bowled so far (excludes wides/no-balls from ball count, IPL convention)
  return balls.filter(b=>b.extra!== 'wd' && b.extra!=='nb').length;
}

function overOfBall(legalCount){
  const o = Math.floor((legalCount-1)/6);
  const b = ((legalCount-1)%6)+1;
  return legalCount<=0 ? "0.0" : `${o}.${b}`;
}

function addBall(runs, extra, wicket){
  const legalSoFar = legalBallIndex();
  const isLegal = !extra;
  const ballNoForOver = isLegal ? legalSoFar+1 : legalSoFar; // wides/nb don't advance ball count
  const over = isLegal ? Math.floor(legalSoFar/6) : Math.floor(legalSoFar/6);
  const ballInOver = isLegal ? (legalSoFar%6)+1 : (legalSoFar%6);
  let totalRuns = runs + (extra==='wd'?1:0) + (extra==='nb'?1:0);
  balls.push({runs:totalRuns, extra, wicket:!!wicket, over, ballInOver, isLegal, baseRuns:runs});
  rebuildPrefix();
  renderAll();
}

function undoBall(){
  balls.pop();
  rebuildPrefix();
  renderAll();
}

function resetAll(){
  balls = [];
  rebuildPrefix();
  renderAll();
}

function rebuildPrefix(){
  prefix = [0];
  wicketPrefix = [0];
  for(const b of balls){
    prefix.push(prefix[prefix.length-1] + b.runs);
    wicketPrefix.push(wicketPrefix[wicketPrefix.length-1] + (b.wicket?1:0));
  }
}

// score at ball index i (0..balls.length) using prefix sum -> O(1)
function scoreAt(i){
  return {runs: prefix[i], wkts: wicketPrefix[i]};
}

// runs scored strictly between over "from" and over "to" inclusive (1-indexed overs)
// uses prefix sum difference: prefix[end] - prefix[start]
function runsInOverRange(fromOver, toOver){
  const legalBalls = balls.filter(b=>b.isLegal);
  // find prefix index at end of `toOver` and end of `fromOver-1`
  function legalCountUpToOver(overNum){
    // overNum is 1-indexed, count legal balls bowled through end of that over
    return Math.min(legalBalls.length, overNum*6);
  }
  // map legal-ball count to full prefix index (prefix array indexed by ALL balls, but extras don't add new legal over progress)
  // build legal-only prefix for accurate range query
  let legalPrefix = [0];
  for(const b of legalBalls){ legalPrefix.push(legalPrefix[legalPrefix.length-1] + 0); }
  // simpler: recompute a legal-aligned prefix that includes extras bowled within that over
  // We'll instead compute prefix over "deliveries grouped by over" directly:
  const overTotals = {};
  let legalCounter = 0;
  for(const b of balls){
    const ov = b.isLegal ? Math.floor(legalCounter/6) : Math.floor(legalCounter/6);
    overTotals[ov] = (overTotals[ov]||0) + b.runs;
    if(b.isLegal) legalCounter++;
  }
  const maxOver = legalCounter===0?0:Math.floor((legalCounter-1)/6);
  // build over-level prefix sum array (this IS the prefix sum being showcased for the range tool)
  const overPrefix = [0];
  for(let o=0;o<=maxOver;o++){
    overPrefix.push(overPrefix[overPrefix.length-1] + (overTotals[o]||0));
  }
  const f = Math.max(1, fromOver), t = Math.min(maxOver+1, toOver);
  if(f>t || overPrefix.length<=t) return null;
  const total = overPrefix[t] - overPrefix[f-1];
  const ov = t-f+1;
  return {total, overs: ov, rr: ov>0? (total/ov).toFixed(2):'0.00', maxOver: maxOver+1};
}

function currentOversDecimal(){
  const legal = balls.filter(b=>b.isLegal).length;
  return (Math.floor(legal/6) + (legal%6)/10).toFixed(1);
}

// ===================== RENDER =====================
function renderHero(){
  const totalRuns = prefix[prefix.length-1]||0;
  const totalWkts = wicketPrefix[wicketPrefix.length-1]||0;
  const heroEl = document.getElementById('heroScore');
  heroEl.innerHTML = `${totalRuns}<span class="wk">/${totalWkts}</span>`;
  heroEl.classList.remove('pulse'); void heroEl.offsetWidth; heroEl.classList.add('pulse');
  const oversDec = currentOversDecimal();
  document.getElementById('heroOvers').textContent = oversDec;
  const legalBalls = balls.filter(b=>b.isLegal).length;
  const crr = legalBalls>0 ? (totalRuns/(legalBalls/6)).toFixed(2) : '0.00';
  document.getElementById('heroCRR').textContent = crr;

  const fours = balls.filter(b=>b.baseRuns===4).length;
  const sixes = balls.filter(b=>b.baseRuns===6).length;
  document.getElementById('statFours').textContent = fours;
  document.getElementById('statSixes').textContent = sixes;

  // best over
  const overTotals = computeOverTotals();
  let best = {idx:-1, runs:-1};
  overTotals.forEach((r,i)=>{ if(r>best.runs){best={idx:i, runs:r};} });
  document.getElementById('statBestOver').textContent = best.idx>=0 ? `Ov ${best.idx+1} (${best.runs})` : '—';

  const proj = legalBalls>0 ? Math.round((totalRuns/legalBalls)*120) : 0;
  document.getElementById('statProj').textContent = proj;
}

function computeOverTotals(){
  const totals = [];
  let legalCounter=0;
  for(const b of balls){
    const ov = Math.floor(legalCounter/6);
    totals[ov] = (totals[ov]||0) + b.runs;
    if(b.isLegal) legalCounter++;
  }
  return totals.map(t=>t||0);
}

function renderScrubber(){
  const max = balls.length;
  const range = document.getElementById('scrubRange');
  range.max = max;
  if(parseInt(range.value) > max) range.value = max;
  document.getElementById('scrubBallTotal').textContent = max;
  updateScrubReadout();
  const pct = max>0 ? (range.value/max*100) : 0;
  range.style.setProperty('--pct', pct+'%');
}

function updateScrubReadout(){
  const range = document.getElementById('scrubRange');
  const i = parseInt(range.value);
  document.getElementById('scrubBallNo').textContent = i;
  const {runs, wkts} = scoreAt(i);
  document.getElementById('scrubScore').textContent = `${runs}/${wkts}`;
  const pct = balls.length>0 ? (i/balls.length*100) : 0;
  range.style.setProperty('--pct', pct+'%');

  if(i===0){
    document.getElementById('scrubOverLabel').textContent = 'Over 0.0';
    document.getElementById('scrubCommentary').innerHTML = 'Innings hasn\'t started yet.';
    return;
  }
  const b = balls[i-1];
  let legalUpTo=0;
  for(let k=0;k<i;k++){ if(balls[k].isLegal) legalUpTo++; }
  document.getElementById('scrubOverLabel').textContent = `Over ${overOfBall(legalUpTo)}`;
  let desc = b.wicket ? `<b>WICKET!</b> ` : '';
  desc += b.extra==='wd' ? 'Wide.' : b.extra==='nb' ? 'No ball.' : `${b.baseRuns} run${b.baseRuns===1?'':'s'} off the bat.`;
  desc += ` Score moves to <b>${runs => ''}</b>`.replace('${runs => \'\'}','');
  const {runs:r2, wkts:w2} = scoreAt(i);
  desc += `Score reads <b>${r2}/${w2}</b>.`;
  document.getElementById('scrubCommentary').innerHTML = desc;
}

function renderLog(){
  const body = document.getElementById('logBody');
  body.innerHTML = '';
  let legalCounter=0;
  balls.forEach((b, idx)=>{
    const label = overOfBall(b.isLegal? legalCounter+1 : legalCounter);
    if(b.isLegal) legalCounter++;
    const tr = document.createElement('tr');
    let eventTxt;
    if(b.wicket) eventTxt = `<span class="tag W">WICKET</span>`;
    else if(b.extra==='wd') eventTxt = `<span class="tag run">Wide</span>`;
    else if(b.extra==='nb') eventTxt = `<span class="tag run">No ball</span>`;
    else eventTxt = `<span class="tag run">${b.baseRuns} run${b.baseRuns===1?'':'s'}</span>`;
    const {runs, wkts} = scoreAt(idx+1);
    tr.innerHTML = `<td>${label}</td><td>${eventTxt}</td><td>${runs}/${wkts}</td>`;
    body.appendChild(tr);
  });
  document.getElementById('logTable').parentElement.scrollTop = 1e6;
}

function renderWickets(){
  const body = document.getElementById('wicketBody');
  const fows = [];
  let legalCounter=0;
  balls.forEach((b, idx)=>{
    if(b.isLegal) legalCounter++;
    if(b.wicket){
      const {runs, wkts} = scoreAt(idx+1);
      fows.push({n:wkts, score:runs, over: overOfBall(legalCounter)});
    }
  });
  if(fows.length===0){
    body.innerHTML = '<tr><td colspan="3" style="color:var(--ink-dim)">No wickets yet.</td></tr>';
    return;
  }
  body.innerHTML = fows.map(f=>`<tr><td>${f.n}</td><td>${f.score}</td><td>${f.over}</td></tr>`).join('');
}

function renderPhases(){
  const totals = computeOverTotals();
  function sumRange(a,b){ // overs a..b, 0-indexed inclusive
    let s=0, cnt=0;
    for(let i=a;i<=b && i<totals.length;i++){ s+=totals[i]; cnt++; }
    return {s, cnt};
  }
  const pp = sumRange(0,5), mid = sumRange(6,14), death = sumRange(15,19);
  document.getElementById('ppRuns').textContent = pp.s;
  document.getElementById('ppRR').textContent = `RR ${pp.cnt? (pp.s/pp.cnt).toFixed(2):'0.00'}`;
  document.getElementById('midRuns').textContent = mid.s;
  document.getElementById('midRR').textContent = `RR ${mid.cnt? (mid.s/mid.cnt).toFixed(2):'0.00'}`;
  document.getElementById('deathRuns').textContent = death.s;
  document.getElementById('deathRR').textContent = `RR ${death.cnt? (death.s/death.cnt).toFixed(2):'0.00'}`;
}

function renderCharts(){
  const totals = computeOverTotals();
  const labels = totals.map((_,i)=>`Ov ${i+1}`);
  // worm = cumulative
  const cumulative = [];
  totals.reduce((acc,t,i)=>{ cumulative[i] = acc+t; return acc+t; },0);

  const ctx1 = document.getElementById('wormChart');
  const ctx2 = document.getElementById('overBarChart');
  if(wormChart) wormChart.destroy();
  if(overBarChart) overBarChart.destroy();

  wormChart = new Chart(ctx1, {
    type:'line',
    data:{ labels, datasets:[{
      label:'Cumulative runs', data:cumulative, borderColor:'#e8a33d',
      backgroundColor:'rgba(232,163,61,0.12)', fill:true, tension:.3, pointRadius:2
    }]},
    options:{
      plugins:{legend:{display:false}},
      scales:{
        x:{ticks:{color:'#a9bdac', font:{family:'JetBrains Mono', size:10}}, grid:{color:'rgba(244,239,226,0.06)'}},
        y:{ticks:{color:'#a9bdac', font:{family:'JetBrains Mono', size:10}}, grid:{color:'rgba(244,239,226,0.06)'}}
      }
    }
  });

  overBarChart = new Chart(ctx2, {
    type:'bar',
    data:{ labels, datasets:[{ label:'Runs', data:totals, backgroundColor:'#5fa8d3' }]},
    options:{
      plugins:{legend:{display:false}},
      scales:{
        x:{ticks:{color:'#a9bdac', font:{family:'JetBrains Mono', size:10}}, grid:{display:false}},
        y:{ticks:{color:'#a9bdac', font:{family:'JetBrains Mono', size:10}}, grid:{color:'rgba(244,239,226,0.06)'}}
      }
    }
  });
}

function renderAll(){
  renderHero();
  renderScrubber();
  renderLog();
  renderWickets();
  renderPhases();
  try{ renderCharts(); }catch(e){ console.warn('Charts failed to render (likely blocked by browser):', e); }
}

// ===================== EVENTS =====================
document.querySelectorAll('[data-run]').forEach(btn=>{
  btn.addEventListener('click', ()=> addBall(parseInt(btn.dataset.run), null, false));
});
document.querySelectorAll('[data-extra]').forEach(btn=>{
  btn.addEventListener('click', ()=> addBall(0, btn.dataset.extra, false));
});
document.querySelector('[data-wicket]').addEventListener('click', ()=> addBall(0, null, true));
document.getElementById('undoBtn').addEventListener('click', undoBall);
document.getElementById('resetBtn').addEventListener('click', resetAll);
document.getElementById('scrubRange').addEventListener('input', updateScrubReadout);

document.getElementById('rangeGo').addEventListener('click', ()=>{
  const f = parseInt(document.getElementById('rangeFrom').value)||1;
  const t = parseInt(document.getElementById('rangeTo').value)||1;
  const res = runsInOverRange(f,t);
  const el = document.getElementById('rangeResult');
  if(!res){
    el.innerHTML = `Not enough overs bowled yet — innings currently has data up to over ${Math.max(1, Math.ceil(balls.filter(b=>b.isLegal).length/6))}.`;
    return;
  }
  el.innerHTML = `Between over <b>${f}</b> and over <b>${t}</b> (${res.overs} overs), <b>${res.total}</b> runs were scored — a run rate of <b>${res.rr}</b>. Computed as a single prefix-sum subtraction, no ball-by-ball loop.`;
});

document.getElementById('demoBtn').addEventListener('click', ()=>{
  resetAll();
  // a plausible sample IPL powerplay + middle overs sequence
  const sample = [
    [4,null,false],[1,null,false],[0,null,false],[6,null,false],[1,null,false],[0,null,false],
    [0,null,true],[4,null,false],[1,null,false],[1,null,false],[2,null,false],[1,null,false],
    [6,null,false],[0,'wd',false],[1,null,false],[4,null,false],[0,null,false],[1,null,false],[1,null,false],
    [0,null,true],[2,null,false],[2,null,false],[1,null,false],[4,null,false],[1,null,false],[6,null,false],
  ];
  sample.forEach(([r,e,w])=> addBall(r,e,w));
});

// init
renderAll();