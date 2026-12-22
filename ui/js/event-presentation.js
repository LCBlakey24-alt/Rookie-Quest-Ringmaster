function configureEventArt(firstSegment, profile, onChange) {
  const get = id => document.getElementById(id);
  const format = get("eventFormat");
  const venue = get("venueTier");
  const ppv = get("ppvEdition");
  const root = "../assets/world/";
  RingmasterWorld.arenas.forEach(a => venue.add(new Option(a.name,a.id)));
  RingmasterWorld.promotions.forEach(p => ppv.add(new Option(p.event+" · "+p.name,p.country)));
  venue.disabled=true;
  ppv.value=firstSegment?.ppvEdition || profile?.country || "US";
  if(ppv.selectedIndex<0)ppv.selectedIndex=0;
  function update(){
    const tier=RingmasterCalendar.dateFor(RingmasterState.getWeek()).venueTier;
    venue.value=tier;
    const arena=RingmasterWorld.arenas.find(a=>a.id===tier);
    const promotion=RingmasterWorld.promotions[ppv.selectedIndex];
    get("arenaArt").src=root+arena.image;
    get("arenaArt").alt=arena.name;
    get("ppvArt").src=root+promotion.poster;
    get("ppvArt").alt=promotion.event+" event poster";
    get("ppvOptions").hidden=format.value!=="Pay-per-view";
    return tier;
  }
  for(const input of [format,ppv]) input.onchange=()=>{update();onChange()};
  update();
  return ()=>({venueTier:update(),ppvEdition:format.value==="Pay-per-view"?ppv.value:null});
}
