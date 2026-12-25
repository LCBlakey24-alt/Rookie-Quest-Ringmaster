/* Optional single-screen running-order desk. Existing booking render, edits,
   warnings, finance, and settlement remain the only sources of state. */
(() => {
  const focusedButton=document.getElementById("focusOrder"),
    pages=document.getElementById("deskPages"), previous=document.getElementById("deskPrev"),
    next=document.getElementById("deskNext"), label=document.getElementById("deskPage"),
    overviewButton=document.getElementById("deskOverview"), details=document.getElementById("deskDetails"), edit=document.getElementById("deskEdit"),
    segments=document.getElementById("segments"), hint=document.getElementById("deskHint");
  if (!focusedButton || !segments) return;
  const landscape=matchMedia("(orientation:landscape) and (min-width:800px)");
  let requested=new URLSearchParams(location.search).get("desk")==="order";
  let page=0, overview=false, analysis=false, restoreAction=null;
  function refresh(){
    const active=requested&&landscape.matches;
    const cards=[...segments.querySelectorAll(":scope > article.card")];
    page=Math.max(0,Math.min(page,Math.max(0,cards.length-1)));
    document.body.classList.toggle("booking-card-desk",active);
    document.body.classList.toggle("booking-desk-overview",active&&overview);
    document.body.classList.toggle("booking-desk-analysis",active&&analysis&&!overview);
    document.body.classList.toggle("booking-desk-context",active&&analysis&&overview);
    details.setAttribute("aria-pressed",String(analysis));
    details.textContent=overview?(analysis?"Metrics":"Show context"):(analysis?"Segment details":"Analysis");
    details.disabled=!overview&&!cards.length;
    focusedButton.disabled=!landscape.matches;
    focusedButton.textContent=active?"Full booking board":"Focused order";
    focusedButton.setAttribute("aria-pressed",String(active));
    overviewButton.setAttribute("aria-pressed",String(overview));
    overviewButton.textContent=overview?"Running order":"Overview";
    pages.hidden=!active;hint.hidden=!active;
    cards.forEach((card,index)=>card.hidden=active&&(overview||index!==page));
    previous.disabled=overview||page===0;
    next.disabled=overview||page>=cards.length-1;
    label.textContent=overview?"Show overview":cards.length?"Segment "+(page+1)+" of "+cards.length:"No segments";
    const issues=document.getElementById("warnings").textContent.trim();
    hint.textContent=(issues?"Booking checks available. ":"")+"Focused order · Open the full board for complete checks, venue and detailed editing.";
    if(active&&restoreAction){
      const card=cards[page], action=card?.querySelector("[data-"+restoreAction+"]");
      restoreAction=null;
      (action||(!next.disabled?next:previous.disabled?overviewButton:previous)).focus({preventScroll:true});
    }
  }
  function toggle(active){requested=active;overview=false;analysis=false;refresh();}
  focusedButton.onclick=()=>toggle(!requested);
  previous.onclick=()=>{page--;analysis=false;refresh();if(previous.disabled)next.focus({preventScroll:true});};
  next.onclick=()=>{page++;analysis=false;refresh();if(next.disabled)previous.focus({preventScroll:true});};
  overviewButton.onclick=()=>{overview=!overview;analysis=false;refresh();};
  details.onclick=()=>{analysis=!analysis;refresh();};
  edit.onclick=()=>{toggle(false);document.getElementById("name").focus();};
  // Leave the established detailed editor in its existing workspace, not inside
  // a smaller clipped modal. Preserve its own listener and cancel semantics.
  segments.addEventListener("click",event=>{
    if(!requested||!landscape.matches)return;
    const button=event.target.closest("[data-edit],[data-up],[data-down],[data-del]");
    if(!button)return;
    if(button.hasAttribute("data-edit")){toggle(false);return;}
    if(button.hasAttribute("data-up")){page=Math.max(0,Number(button.dataset.up)-1);restoreAction="up";}
    if(button.hasAttribute("data-down")){page=Math.min(segments.children.length-1,Number(button.dataset.down)+1);restoreAction="down";}
    if(button.hasAttribute("data-del")){page=Number(button.dataset.del);restoreAction="del";}
  },true);
  const observer=new MutationObserver(refresh);
  observer.observe(segments,{childList:true});
  observer.observe(document.getElementById("warnings"),{childList:true});
  landscape.addEventListener("change",refresh);
  refresh();
})();
