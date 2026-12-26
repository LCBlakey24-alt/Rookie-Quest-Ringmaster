const { test } = require("node:test");
const assert = require("node:assert/strict");
const range = require("../../ui/js/screen-page-range.js");

test("every brand appears once in its ranked order at 3 and 6 cards per page", () => {
  for (const size of [3, 6]) {
    const total=20, seen=[];
    for (let page=0;page<range(total,size,page).pages;page++) {
      const result=range(total,size,page);
      for(let index=result.start;index<result.end;index++)seen.push(index);
    }
    assert.deepEqual(seen,Array.from({length:total},(_,i)=>i));
  }
});
test("search, resizing and empty results clamp an out-of-range page",()=>{
  assert.deepEqual(range(1,3,7),{total:1,page:0,pages:1,start:0,end:1});
  assert.deepEqual(range(0,3,7),{total:0,page:0,pages:1,start:0,end:0});
  assert.deepEqual(range(20,6,7),{total:20,page:3,pages:4,start:18,end:20});
  assert.equal(range(20,3,-2).page,0);
});
test("ordinary document view includes every brand rather than hiding results",()=>{
  assert.deepEqual(range(20,20,0),{total:20,page:0,pages:1,start:0,end:20});
});
test("HQ provides a named navigation button for every pane and preserves campaign selectors",()=>{
  const {readFileSync}=require("node:fs"),{resolve}=require("node:path");
  const html=readFileSync(resolve(__dirname,"../../ui/campaign_dashboard.html"),"utf8");
  const tabs=[...html.matchAll(/data-screen-tab="([^"]+)"/g)].map(m=>m[1]);
  const panes=[...html.matchAll(/data-screen-pane="([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual([...new Set(panes)].sort(),[...tabs].sort());
  for(const id of ["metrics","nextChecklist","calendarRows","ownerPanel","lastReport","rosterList","storyList","inboxRows","worldRows","officeNotes"])
    assert.ok(html.includes('id="'+id+'"'),id);
});
