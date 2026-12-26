const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const assert = require("node:assert/strict");
const source = readFileSync(resolve(__dirname, "../../ui/js/gamepad.js"), "utf8");

function fixture() {
  let focused, pad, blocked = false, frame, time = 0;
  const events = new Map(), docEvents = new Map(), els = [], dialogs = [];
  function elem(id, top = 10) {
    const classes = new Set();
    const el = new EventTarget();
    Object.assign(el, {
      id, tagName: "BUTTON", type: "button", isConnected: true, tabIndex: 0, value: "", clicks: 0,
      classList: {
        add: n => classes.add(n), remove: n => classes.delete(n), contains: n => classes.has(n),
        toggle(n, v) { if (v) classes.add(n); else classes.delete(n); }
      },
      matches: s => s === ":disabled" && !!el.disabled,
      closest: s => s.includes("[hidden]") && el.hidden ? el : null,
      contains: child => child === el || el.children?.includes(child),
      getBoundingClientRect: () => ({ top, bottom: top + 30, left: 10, right: 110, width: 100, height: 30 }),
      focus() { focused = el; }, scrollIntoView() {}, click() { el.clicks++; },
      setAttribute() {}, getAttribute() { return null; },
      append() {}, hasAttribute() { return false; },
      querySelectorAll() { return el.children || []; }
    });
    return el;
  }
  const body = elem("body");
  focused = body;
  const state = { scrolls: 0, backs: 0 };
  const location = { pathname: "/ui/booking_board_v2.html", href: "booking_board_v2.html" };
  const nav = elem("nav");
  nav.href = "roster_momentum.html";
  const doc = {
    body, hidden: false,
    get activeElement() { return focused; },
    createElement: () => elem("hint"),
    contains: () => true,
    querySelectorAll(s) {
      if (s === "dialog[open]") return dialogs.filter(d => d.open);
      if (s === ".rm-nav a") return [nav];
      return els;
    },
    querySelector: () => null,
    getElementById: id => els.find(el => el.id === id) || null,
    addEventListener: (name, fn) => docEvents.set(name, fn)
  };
  const ctx = {
    window: {}, document: doc, location, history: {length: 2, back() { state.backs++; }},
    localStorage: {getItem: () => '{"tvMode":true}'}, getComputedStyle: () => ({visibility:"visible", display:"block"}),
    innerHeight: 500, Event, setTimeout: fn => fn(), scrollBy: () => state.scrolls++,
    addEventListener: (name, fn) => events.set(name, fn),
    navigator: {getGamepads() { if (blocked) throw Error("blocked"); return pad ? [pad] : []; }},
    requestAnimationFrame: fn => { frame = fn; return 1; }
  };
  vm.runInNewContext(source, ctx);
  return {
    api:ctx.window.RingmasterPad, location, doc, state, elem, els, dialogs,
    connect(held = []) { pad = {id:"test", index:0, connected:true, buttons:Array.from({length:16},(_,i)=>({pressed:held.includes(i),value:0})), axes:[0,0,0,0]}; events.get("gamepadconnected")(); return pad; },
    disconnect() { pad = null; events.get("gamepaddisconnected")?.(); },
    block() { blocked = true; },
    frame() { assert.ok(frame); const fn=frame; frame=null; fn(time+=16); },
    blur() { events.get("blur")?.(); }
  };
}

test("modal B respects cancellation and shoulder navigation cannot abandon it", () => {
  const f=fixture(), dialog=f.elem("viewer"), inside=f.elem("inside");
  dialog.open=true; dialog.children=[inside]; dialog.close=()=>{dialog.open=false};
  f.dialogs.push(dialog);
  inside.focus();
  let cancels=0;
  dialog.addEventListener("cancel", ev=>{if(++cancels===1) ev.preventDefault();});
  f.api.turnPage(1);
  assert.equal(f.location.href,"booking_board_v2.html");
  f.api.back();
  assert.equal(cancels,1);
  assert.equal(dialog.open,true,"an inner replay can consume Back");
  f.api.back();
  assert.equal(dialog.open,false,"next Back closes the viewer");
  assert.equal(f.state.backs,0);
});

test("disconnect/reconnect while A is held cannot click until released and pressed", () => {
  const f=fixture(), b=f.elem("go"); f.els.push(b); b.focus();
  let pad=f.connect(); f.frame();
  pad.buttons[0].pressed=true; f.frame();
  assert.equal(b.clicks,1);
  pad.buttons[0].pressed=false; f.frame();
  f.disconnect(); f.frame();
  pad=f.connect([0]); f.frame(); f.frame();
  assert.equal(b.clicks,1);
  pad.buttons[0].pressed=false; f.frame();
  pad.buttons[0].pressed=true; f.frame();
  assert.equal(b.clicks,2);
});

test("staged edit cancels on focus loss, blur, and disconnect without dispatching changes",()=>{
  const f=fixture(), number=f.elem("number"), other=f.elem("other",80);
  Object.assign(number,{tagName:"INPUT",type:"number",value:"1",stepUp(){this.value=String(Number(this.value)+1)}});
  const changes=[];
  number.addEventListener("change",()=>changes.push(number.value));
  f.els.push(number,other);
  number.focus(); f.api.activate(); f.api.move("down");
  assert.equal(number.value,"2");
  other.focus(); f.api.activate();
  assert.equal(number.value,"1"); assert.equal(other.clicks,1);
  number.focus(); f.api.activate(); f.api.move("down"); f.blur();
  assert.equal(number.value,"1"); assert.deepEqual(changes,[]);
  number.focus(); f.api.activate(); f.api.move("down"); f.api.activate();
  assert.equal(number.value,"2"); assert.deepEqual(changes,["2"]);
  const pad=f.connect(); f.frame();
  number.focus(); f.api.activate(); f.api.move("down"); f.disconnect(); f.frame();
  assert.equal(number.value,"2"); assert.deepEqual(changes,["2"]);
});

test("disabled, hidden and excluded tab stops are skipped; blocked gamepad is harmless",()=>{
  const f=fixture(), first=f.elem("first"), disabled=f.elem("disabled"), hidden=f.elem("hidden"), excluded=f.elem("excluded");
  disabled.disabled=true; hidden.hidden=true; excluded.tabIndex=-1;
  f.els.push(first,disabled,hidden,excluded);
  assert.deepEqual(Array.from(f.api.candidates(),e=>e.id),["first"]);
  first.focus(); f.connect(); f.block();
  assert.doesNotThrow(()=>f.frame());
  f.api.activate();
  assert.equal(first.clicks,1);
});
