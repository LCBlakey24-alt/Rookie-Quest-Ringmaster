/* Read-only finance projections and responsive record pages.
   All transactions stay in the existing RingmasterFinance/TV handlers. */
(() => {
  const State=window.RingmasterState,F=window.RingmasterFinance,e=State.escapeHtml,m=F.money;
  if(!State.hasCampaign()) return;
  const tabs=document.getElementById("financeTabs"),pages=document.getElementById("financePages"),
    previous=document.getElementById("financePrev"),next=document.getElementById("financeNext"),
    pageLabel=document.getElementById("financePage");
  const landscape=matchMedia("(orientation:landscape) and (min-width:800px)");
  const panes=[...document.querySelectorAll("[data-finance-pane]")];
  const tabButtons=[...tabs.querySelectorAll("[data-finance-tab]")];
  const allowed=new Set(tabButtons.map(b=>b.dataset.financeTab));
  const initial=new URLSearchParams(location.search).get("section");
  let selected=allowed.has(initial)?initial:"overview",page=0,restoreAction=null;
  const selectors={ledger:"#financeLedger [data-finance-record]",sponsors:"#sponsorPanel [data-sponsor-id]",owner:"#financeOwner [data-owner-objective]",release:"#releasePanel [data-release-row]",tv:"#tvPanel .finance-tv-row"};
  const small=()=>innerHeight<=480;
  function capacity(){
    if(!landscape.matches)return Infinity;
    if(small())return selected==="sponsors"||selected==="tv"?2:1;
    return selected==="release"?(innerHeight>=920?4:3):selected==="owner"?3:selected==="sponsors"?6:innerHeight>=920?6:4;
  }
  // Only settled records with a genuine itemised ledger may be called income or cost.
  function showLedger(){
    const latest=[...State.getShowHistory()].filter(s=>Number.isFinite(Number(s.week))).sort((a,b)=>Number(b.week)-Number(a.week))[0];
    const income=document.getElementById("financeIncome"),ledger=document.getElementById("financeLedger");
    if(!latest){
      income.innerHTML='<h2>Last settled show</h2><p class="small">No completed show yet. Book your first show to see the recorded gate, merchandise, sponsor and operating results.</p>';
      ledger.innerHTML='<h2>Income &amp; costs</h2><p>No settled show is available.</p>';return;
    }
    const recordedNet=Number.isFinite(latest.fallout?.cash)?latest.fallout.cash:null;
    const rows=Array.isArray(latest.ledger)&&latest.ledger.length&&latest.ledger.every(r=>typeof r.label==="string"&&typeof r.id==="string"&&Number.isFinite(r.amount))?latest.ledger:null;
    if(!rows){
      income.innerHTML='<h2>Last settled show · Week '+e(latest.week)+'</h2><p>Recorded cash result: '+(recordedNet===null?'Not recorded':e(m(recordedNet)))+'. No itemised ledger was saved; income and costs cannot be separated.</p>';
      ledger.innerHTML='<h2>Income &amp; costs · Week '+e(latest.week)+'</h2><p>No itemised ledger recorded for this legacy show.</p>';return;
    }
    const incoming=rows.reduce((n,r)=>n+Math.max(0,r.amount),0),outgoing=rows.reduce((n,r)=>n+Math.max(0,-r.amount),0),net=incoming-outgoing;
    const balanced=recordedNet!==null&&recordedNet===net;
    income.innerHTML='<h2>Last settled show · Week '+e(latest.week)+'</h2><div class="finance-totals"><div><span>Recorded inflows</span><b data-finance-inflows="'+incoming+'">'+e(m(incoming))+'</b></div><div><span>Recorded outflows</span><b data-finance-outflows="'+outgoing+'">'+e(m(outgoing))+'</b></div><div><span>Ledger cash net</span><b data-finance-net="'+net+'">'+e(m(net))+'</b></div></div><p class="small">'+(balanced?'Settled cash flow, not lifetime profit.':'Ledger total and recorded cash result have not been reconciled; the figures are kept separate.')+'</p>';
    ledger.innerHTML='<h2>Income &amp; costs · Week '+e(latest.week)+'</h2><p class="small">Recorded entries, one show only. '+(balanced?'Net '+e(m(net))+'.':'Ledger net '+e(m(net))+'; recorded cash result '+(recordedNet===null?'not recorded':e(m(recordedNet)))+'.')+'</p><div class="finance-ledger-list">'+rows.map((r,index)=>'<div class="ledger-row '+(r.amount<0?'out':'in')+'" data-finance-record="'+index+'" data-ledger-id="'+e(r.id)+'" data-ledger-amount="'+r.amount+'"><span>'+e(r.label)+(r.sub?'<small>'+e(r.sub)+'</small>':'')+'</span><b>'+e(m(r.amount))+'</b></div>').join("")+'</div>';
  }
  function showOwner(){
    const panel=document.getElementById("financeOwner"),owner=window.RingmasterOwner.progress();
    if(!owner){panel.innerHTML='<h2>Owner</h2><p>You are the promoter and own the company. Owner objectives apply to General Manager careers only.</p>';return;}
    panel.innerHTML='<h2>Owner · Season '+e(owner.season)+'</h2><p class="finance-confidence" data-owner-confidence="'+owner.confidence+'">Confidence <b>'+e(owner.confidence)+' / 100</b> · '+e(owner.status.label)+'</p><div class="owner-objectives">'+owner.objectives.map(o=>'<div class="ledger-row" data-owner-objective="'+e(o.id)+'"><span>'+e(o.label)+'<small>'+e(o.note)+'</small></span><b>'+(o.actual===null?'Awaiting results':e(o.id==='money'?m(o.actual):String(o.actual)))+'</b></div>').join("")+'</div><p class="small"><a href="campaign_dashboard.html#ownerPanel">Full season objectives and verdicts</a></p>';
  }
  function render(){
    const bounded=landscape.matches;
    document.body.classList.toggle("finance-bounded",bounded);
    tabs.hidden=!bounded;
    panes.forEach(p=>p.hidden=bounded&&p.dataset.financePane!==selected);
    tabButtons.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.financeTab===selected)));
    for(const selector of Object.values(selectors))document.querySelectorAll(selector).forEach(row=>row.hidden=false);
    const rows=Array.from(document.querySelectorAll(selectors[selected]||".no-finance-records"));
    const size=capacity(),total=Math.max(1,Math.ceil(rows.length/size));page=Math.max(0,Math.min(page,total-1));
    if(bounded&&Number.isFinite(size))rows.forEach((row,i)=>row.hidden=i<page*size||i>=(page+1)*size);
    pages.hidden=!bounded||rows.length<=size;
    previous.disabled=page===0;next.disabled=page>=total-1;
    pageLabel.textContent="Page "+(page+1)+" of "+total+" · "+rows.length+" records";
    if(restoreAction){
      const target=restoreAction.startsWith("release:")?Array.from(document.querySelectorAll("[data-release]")).find(b=>b.dataset.release===restoreAction.slice(8)):document.getElementById(restoreAction);
      restoreAction=null;
      (target&&!target.disabled&&target.getClientRects().length?target:tabButtons.find(b=>b.dataset.financeTab===selected))?.focus({preventScroll:true});
    }
  }
  tabs.addEventListener("click",event=>{
    const b=event.target.closest("[data-finance-tab]");if(!b)return;
    selected=b.dataset.financeTab;page=0;render();
  });
  previous.onclick=()=>{page--;render();if(previous.disabled)next.focus({preventScroll:true});};
  next.onclick=()=>{page++;render();if(next.disabled)previous.focus({preventScroll:true});};
  // Remember the existing action that gets replaced by the established render.
  document.querySelector(".office").addEventListener("click",event=>{
    const b=event.target.closest("#takeLoan,#cutWages,#acceptTv,[data-release]");
    if(b&&!b.disabled)restoreAction=b.dataset.release?"release:"+b.dataset.release:b.id;
  },true);
  // Existing finance render runs after every approved transaction.
  const observer=new MutationObserver(()=>{showLedger();showOwner();render();});
  observer.observe(document.getElementById("strip"),{childList:true});
  landscape.addEventListener("change",render);window.addEventListener("resize",render);
  showLedger();showOwner();render();
})();
