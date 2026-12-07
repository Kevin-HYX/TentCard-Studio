import {placement} from "@/components/studio/StudioTour";
import test from "node:test";
import assert from "node:assert/strict";
import { startTour, leaveTour, observeTour, TOUR_STORAGE_KEY, tourAnchors, type TourStep } from "@/lib/state/studio-tour";
import { MESSAGES } from "@/config/copy";

test("tour starts, resumes after the first card, and honors completion across sessions", () => {
  assert.equal(TOUR_STORAGE_KEY,"tentcard-studio:tour-state");
  for (const size of [0,6]) {
    assert.equal(startTour(null,size),"1a");
    assert.equal(startTour("done",size),null);
  }
  assert.equal(startTour("stage1-done",0),null);
  assert.equal(startTour("stage1-done",1),"3a");
  assert.equal(startTour(leaveTour("2c",true).memory!,6),"3a");
  assert.equal(startTour(leaveTour("final",false).memory!,6),null);
  assert.equal(startTour("done",6,true),"1a");
  for (const copy of Object.values(MESSAGES)) assert.deepEqual(Object.keys(copy.tour),Object.keys(tourAnchors));
});
test("actions wait for actual studio state and closing a business dialog early advances", () => {
  const observe = (s:TourStep,d?:string,grid=false,mode=0,n=6,menu=false) => observeTour(s,d,grid,mode,n,menu);
  assert.equal(observe("1a"),"1a"); assert.equal(observe("1a","spec"),"1b");
  assert.equal(observe("1b","spec"),"1b"); assert.equal(observe("1b"),"2a"); assert.equal(observe("1c"),"2a");
  for (const d of ["roster","import"]) {
    assert.equal(observe("2a",d),"2b"); assert.equal(observe("2b",d),"2b");
  }
  assert.equal(observe("2b"),"3a"); assert.equal(observe("2b",undefined,false,0,0),"2c");
  assert.equal(observe("2c",undefined,false,0,0),"2c"); assert.equal(observe("2c"),"3a");
  assert.equal(observe("3a",undefined,true),"3b"); assert.equal(observe("3b"),"3c");
  assert.equal(observe("3c"),"3c"); assert.equal(observe("3c",undefined,false,2),"3d"); assert.equal(observe("3d"),"4a");
  assert.equal(observe("5a","print"),"5b"); assert.equal(observe("5b"),"6a");
  assert.equal(observe("6a",undefined,false,0,6,true),"6b"); assert.equal(observe("6b"),"final");
  for (const step of Object.keys(tourAnchors) as TourStep[]) {
    if (step!=="final") assert.deepEqual(leaveTour(step,false),{next:"final"});
  }
  assert.deepEqual(leaveTour("final",false),{next:null,memory:"done"});
});

test("tour panel clears the full modal header and both stacked font sections", () => {
  for(const step of ["1b","1c","2b","5b"] as const) assert.ok(tourAnchors[step].includes(".studio-modal-header"));
  const boxes=[{x:55,y:42,w:1160,h:58},{x:79,y:138,w:558,h:202},{x:79,y:351,w:558,h:184}];
  for(const [width,height] of [[1280,720],[1440,900]]) {
    const {left,top}=placement(boxes,320,160,width,height);
    for(const b of boxes) assert.ok(left+320<=b.x || left>=b.x+b.w || top+160<=b.y || top>=b.y+b.h);
    assert.ok(left>=12 && left+320<=width-12 && top>=12 && top+160<=height-12);
  }
});
