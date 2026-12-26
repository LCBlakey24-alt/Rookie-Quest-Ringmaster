// Disposable full browser careers. Start the static server before running.
// Verify that the actual Season Review and GM owner goal reconcile the bank.
const assert=require("node:assert/strict");
const {chromium}=require("playwright");
const base=process.env.RINGMASTER_URL||"http://127.0.0.1:3000/ui/";
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||"/usr/bin/chromium",headless:true,args:["--no-sandbox","--disable-webgl"]});
  try {
    for(const mode of ["booker","gm"]){
      const p=await browser.newPage({reducedMotion:"reduce"});
      const errs=[];
      let preShowExpenses=0, finalInboxEffect=0;
      p.on("pageerror",x=>errs.push(x.message));
      p.on("dialog",d=>d.accept());
      await p.route(/\.(webp|jpg|png|woff2)(\?.*)?$/,r=>r.abort());
      p.setDefaultTimeout(18000);
      const go=x=>p.goto(base+x);
      await go("booking_board_v2.html");
      // Confirm the first deposit straight from a newly created career,
      // before the dashboard or report can take its first snapshot.
      await p.evaluate(mode=>{
        RingmasterState.startCampaign({brand_name:"Balance sponsored",mode,starting_cash:150000});
        RingmasterCalendar.confirmSpecial(4);
      },mode);
      for(let week=1;week<=12;week++){
        await go("campaign_dashboard.html");
        if(week===5 || week===9){
          if(await p.locator("#hqTabs").isVisible())await p.locator('[data-screen-tab="calendar"]').click();
          await p.locator('[data-special="'+(week+3)+'"]').click();
          // Confirming reloads the page, so the first polls can meet a
          // document whose scripts have not run yet.
          await p.waitForFunction(w=>typeof RingmasterCalendar!=="undefined"&&RingmasterCalendar.dateFor(w).special,week+3);
        }
        await go("booking_board_v2.html");
        const costs=await p.evaluate(()=>{
          const S=RingmasterState,R=RingmasterRoster,before=S.getCampaignState().cash;
          for(const w of R.load())if(w.contract.weeksLeft<=2){try{R.renew(w.name)}catch{}}
          return before-S.getCampaignState().cash;
        });
        preShowExpenses+=costs;
        await p.reload();
        await p.click("#resetDefault");
        await p.evaluate(week=>{
          const S=RingmasterState,R=RingmasterRoster,M=RingmasterSim,roster=R.load(),card=S.getBookingCard(),used=new Set();
          for(const seg of card){
            const names=M.splitParticipants(seg.participants),swapped=names.map(n=>{
              const w=roster.find(x=>x.name===n);
              if(w&&(seg.type==="Match"?R.status(w).canWrestle:R.status(w).canAppear)){used.add(n);return n}
              const spare=roster.filter(x=>R.status(x).canWrestle&&!used.has(x.name)&&!card.some(s=>M.splitParticipants(s.participants).includes(x.name))).sort((a,b)=>a.fatigue-b.fatigue)[0];
              if(!spare)return n;
              used.add(spare.name);
              if(seg.winner===n)seg.winner=spare.name;
              if(seg.goalTarget===n)seg.goalTarget=spare.name;
              return spare.name;
            });
            seg.participants=names.length>1?swapped.join(" vs. "):swapped[0]||seg.participants;
            if(seg.titleMatch&&!names.every((n,i)=>n===swapped[i])){seg.titleMatch=false;seg.titleId="";seg.titleName=""}
            if(seg.storylineId&&!names.every((n,i)=>n===swapped[i])){seg.storylineId="";seg.storylineName="";seg.goal=seg.goal==="end"?"":seg.goal}
            if(seg.goal&&seg.goalTarget&&!M.splitParticipants(seg.participants).includes(seg.goalTarget))seg.goal="";
          }
          const sponsors=RingmasterSponsors.available();
          card.filter(s=>s.type==="Match").slice(0,2).forEach((s,i)=>s.sponsorId=sponsors[i]?.id||"");
          if(sponsors[2])RingmasterSponsors.setRing(week,sponsors[2].id);
          S.setBookingCard(card);
          if(RingmasterTv.offer().available)RingmasterTv.accept();
          // A final GM-season budget adjustment happens outside the night
          // ledger and must be part of the season closing cash.
          if(week===12&&S.getCareerMode()==="gm"){
            const messages=RingmasterInbox.read();
            messages.unshift({id:"season-cash-fixture",type:"plan",week:11,status:"open",from:"Owner",subject:"Budget review",body:"Reply before the finale.",record:[]});
            S.writeJson(S.STORAGE_KEYS.inbox,{messages});
          }
        },week);
        await p.reload();
        const before=await p.evaluate(()=>RingmasterState.getCampaignState().cash);
        assert.equal(await p.isDisabled("#runShow"),false);
        await p.click("#runShow");
        await p.waitForURL("**/post_show_report_v2.html");
        assert.equal(await p.evaluate(()=>RingmasterState.getCampaignState().cash),before,"preview never charges");
        if(week===12){await p.reload();assert.equal(await p.evaluate(()=>RingmasterState.getCampaignState().cash),before);}
        await p.click("#advanceWeek");
        await p.waitForURL(/campaign_dashboard|season_review|career_over/);
        const settled=await p.evaluate(()=>{
          const S=RingmasterState,h=S.getShowHistory()[0];
          return {cash:S.getCampaignState().cash,net:h.fallout.cash,ledger:h.ledger.reduce((a,r)=>a+r.amount,0)};
        });
        assert.equal(settled.ledger,settled.net,"night ledger remains unchanged");
        if(week===12&&mode==="gm"){
          finalInboxEffect=settled.cash-before-settled.net;
          assert.equal(finalInboxEffect,-2000,"last-show ignored owner message debits bank before season closes");
        }else{
          assert.equal(settled.cash,before+settled.net);
        }
      }
      await go("season_review.html?season=1");
      const result=await p.evaluate(()=>{
        const S=RingmasterState,r=RingmasterSeasons.reviewFor(1);
        return {review:r,bank:S.getCampaignState().cash,history:S.getShowHistory().filter(s=>s.week<=12),saved:S.exportPrototypeSave().keys,owner:RingmasterOwner.verdict(1),next:RingmasterSeasons.current()};
      });
      const f=result.review.finances;
      assert.equal(result.review.shows,12);
      assert.equal(f.openingCash,150000);
      assert.equal(f.exactOpening,true);
      assert.equal(f.deposits,30000,"three paid deposits counted once");
      assert.equal(f.showNet,result.history.reduce((n,h)=>n+h.fallout.cash,0));
      assert.equal(f.closingCash,result.bank);
      assert.equal(f.cashChange,result.bank-150000);
      assert.equal(f.loanAdvances,0);
      assert.equal(f.otherCashMovement,-preShowExpenses+finalInboxEffect);
      assert.equal(f.cashChange,f.showNet-f.deposits+f.otherCashMovement+f.loanAdvances);
      assert.equal(result.review.net,f.cashChange);
      assert.equal(result.next.cash,result.bank,"next opening includes finale inbox adjustment");
      assert.match(await p.textContent("#financeBasis"),/cash change excluding new loan advances/);
      assert.match(await p.locator('[data-season-finance="deposits"]').textContent(),/30,000/);
      assert.match(await p.locator('[data-season-finance="result"]').textContent(),new RegExp(String(f.result).replace(/(\d)(?=(\d{3})+$)/g,"$1,")));
      if(mode==="gm"){
        assert.equal(result.owner.objectives.find(o=>o.id==="money").actual,f.result);
        assert.match(await p.locator('[data-verdict="money"]').textContent(),/cash change excluding new loan advances/);
      }
      await p.reload();
      assert.deepEqual(await p.evaluate(()=>RingmasterState.exportPrototypeSave().keys),result.saved);
      assert.deepEqual(errs,[]);
      console.log("PASS",mode,JSON.stringify({showLedger:f.showNet,deposits:f.deposits,otherCashMovement:f.otherCashMovement,bankGrowth:f.cashChange,closingCash:f.closingCash,result:f.result}));
      await p.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
