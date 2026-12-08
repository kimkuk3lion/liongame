import { test } from 'node:test';
import assert from 'node:assert/strict';
import { System } from '../src/system';
import { LocalNetworkAdapter, soloGameSetup } from '../src/game/network';
test('moving snapshot resumes identical physics and turn including rotating obstacles', () => {
  const a = new System([2,0,3,1], () => {});
  a.shootMarble(-1.3, 0.9);
  for(let i=0;i<12;i++) a.update(16);
  const b = new System([2,0,3,1], () => {}); b.restore(a.snapshot());
  for(let i=0;i<300;i++) { a.update(16); b.update(16); }
  assert.deepEqual(a.snapshot(), b.snapshot());
  assert.equal(a.snapshot().state, '대기 중');
  a.dispose(); b.dispose();
});
test('duplicate shoot while moving is ignored; local adapter and solo preserved', () => {
  const a = new System([0,1,2,3], () => {}); a.shootMarble(0,0.5);
  const before = a.snapshot(); a.shootMarble(3,1); assert.deepEqual(a.snapshot(), before);
  assert.throws(() => a.shootMarble(NaN,1));
  const local = new LocalNetworkAdapter(); const room = local.createRoom('one');
  assert.equal(local.joinRoom(room.code, 'two'), 1);
  assert.equal(soloGameSetup().localPlayer, -1);
  a.dispose();
});
test('host collision eliminates opponent and skips eliminated turns', () => {
  const system = new System([0,1,2,3], () => {});
  const state = system.snapshot();
  Object.assign(state.marbles[0], {x:100,y:200,lion:true,inHole:false});
  Object.assign(state.marbles[1], {x:124,y:200,inHole:false});
  system.restore(state); system.shootMarble(0,0.1); system.update(16);
  assert.equal(system.snapshot().marbles[1].alive,false);
  assert.equal(system.snapshot().turnIndex,2);
  system.dispose();
});
test('shield absorbs lion collision; item respawn clock survives recovery', () => {
  const system = new System([0,1,2,3], () => {});
  const state = system.snapshot();
  Object.assign(state.marbles[0], {x:100,y:200,lion:true,inHole:false});
  Object.assign(state.marbles[1], {x:124,y:200,inHole:false,shield:true});
  state.items[0].active=false; state.respawns={0:32};
  system.restore(state); system.shootMarble(0,0.1); system.update(16);
  assert.equal(system.snapshot().marbles[1].alive,true);
  assert.equal(system.snapshot().marbles[1].shield,false);
  system.update(16); assert.equal(system.snapshot().items[0].active,true);
  system.dispose();
});
