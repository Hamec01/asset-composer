import {it,expect} from 'vitest';
// @ts-expect-error Browser-native module intentionally has no build dependency.
import {advanceDoor,doorRequested,classifyActor,stepWalker,REVIEW_PATH} from '../public/asset-packs/forestry-buildings-v1/interaction.js';

it('opens and closes without overshoot and clamps delayed frames',()=>{
  let d={progress:0,phase:'closed'};
  d=advanceDoor(d,10,true);expect(d.progress).toBeLessThan(.2);
  for(let i=0;i<40;i++)d=advanceDoor(d,.05,true);
  expect(d).toEqual({progress:1,phase:'open'});
  for(let i=0;i<40;i++)d=advanceDoor(d,.05,false);
  expect(d).toEqual({progress:0,phase:'closed'});
});
it('keeps door open while ANY actor occupies the threshold',()=>{
  expect(doorRequested([{x:887,y:786},{x:0,y:0}])).toBe(true);
  expect(doorRequested([{x:0,y:0}])).toBe(false);
});
it('completes entrance, exit and back passage without crossing a closed door',()=>{
  let w={...REVIEW_PATH[0],next:1,facing:-1,moving:false},d={progress:0,phase:'closed'};
  const zones=new Set();let waited=false,looped=false;
  for(let i=0;i<7000;i++){
    d=advanceDoor(d,1/60,doorRequested([w]));
    const previous=w;w=stepWalker(w,d,1/60);zones.add(classifyActor(w));
    if(Math.hypot(previous.x-887,previous.y-786)<110&&d.progress<.92){expect(w.x).toBe(previous.x);expect(w.y).toBe(previous.y);waited=true;}
    if(w.next===0)looped=true;
  }
  expect([...zones].sort()).toEqual(['behind','front','inside']);expect(looped).toBe(true);
  // This route opens the door early enough that waiting may not be needed.
  const stopped=stepWalker({x:890,y:790,next:3}, {progress:0},.1);
  expect(stopped.moving).toBe(false);
});
