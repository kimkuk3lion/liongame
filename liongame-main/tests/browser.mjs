import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';

const browser = await chromium.launch({headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
const timeout = setTimeout(() => { console.error('test timed out'); void browser.close(); }, 300000);
const contexts = await Promise.all([0,1,2,3].map(() => browser.newContext()));
const pages = await Promise.all(contexts.map(c => c.newPage()));
const errors = [];
for (const p of pages) { await p.route('https://fonts.googleapis.com/**',r=>r.abort()); await p.route('https://fonts.gstatic.com/**',r=>r.abort()); p.on('console',m=>{if(m.type()==='error'||m.type()==='warning')console.log('browser',m.text())}); p.on('pageerror', e => { errors.push(String(e)); console.error('PAGE ERROR',String(e)); }); await p.goto('http://127.0.0.1:8080/', {waitUntil:'domcontentloaded',timeout:20000}); }
const call = (p, fn, arg) => p.evaluate(async ({fn,arg}) => {
  const {remote} = await import('/src/game/remote.ts');
  return await new Function('remote','arg',`return (${fn})(remote,arg)`)(remote,arg);
}, {fn:fn.toString(),arg});
async function waitFor(fn, message) { for(let i=0;i<100;i++) { if(await fn()) return; await new Promise(r=>setTimeout(r,100)); } throw new Error(message); }
try {
  console.log('creating room');
  const code = await call(pages[0], r=>r.createRoom('호스트'));
  console.log('joining',code);
  await Promise.all(pages.slice(1).map((p,i)=>call(p,(r,a)=>r.joinRoom(a.code,a.name),{code,name:`참가자${i+1}`})));
  await waitFor(async () => (await call(pages[0],r=>Object.values(r.snapshot?.presence ?? {}).filter(x=>x.online).length))===4,'four presence');
  console.log('starting room');
  await call(pages[0],r=>r.start());
  // Start the actual Phaser Game scene in every browser (network API drives setup only).
  console.log('launching scenes');
  for(const [index,p] of pages.entries()) { console.log('scene',index); await p.evaluate(async () => {
    const {remote} = await import('/src/game/remote.ts');
    const {game} = await import('/src/main.ts');
    game.scene.start('Game',remote.setup()); game.scene.stop('Start');
  }); }
  console.log('waiting frame');
  await pages[0].bringToFront();
  await waitFor(async()=>!!(await call(pages[0],r=>r.snapshot?.frame)), 'initial host frame');
  const initial = await call(pages[0],r=>r.snapshot.frame);
  const actor = await call(pages[0],r=>r.snapshot.slots[r.snapshot.frame.turn].uid);
  const uids=await Promise.all(pages.map(p=>call(p,r=>r.uid)));
  const player=pages[uids.indexOf(actor)];
  await call(player,r=>r.shoot(-1.2,0.9));
  await waitFor(async()=>{const f=await call(pages[0],r=>r.snapshot.frame);return f.token>initial.token && f.idle;},'shot finished');
  const frames = await Promise.all(pages.map(p=>call(p,r=>JSON.parse(r.snapshot.frame.payload))));
  assert.notDeepEqual(frames[0].render.marbles, JSON.parse(initial.payload).render.marbles);
  frames.forEach(f=>assert.deepEqual(f.render.marbles,frames[0].render.marbles));
  frames.forEach(f=>assert.deepEqual(f.scores,frames[0].scores));
  console.log('PASS: four distinct anonymous users; room join; common order; Phaser host physics; identical marbles and score');
  // Reload one guest, retaining anonymous identity and room code.
  await pages[2].reload({waitUntil:'domcontentloaded'});
  await call(pages[2],(r,c)=>r.joinRoom(c,'복귀'),code);
  assert.equal(await call(pages[2],r=>r.uid),uids[2]);
  await waitFor(async()=>!!(await call(pages[2],r=>r.snapshot?.frame)), 'guest resume');
  console.log('PASS: guest reload reconnect preserves identity and state');
  // Resume the guest's actual scene, then reload the host while a shot is in flight.
  const launchScene = p => p.evaluate(async () => {
    const {remote} = await import('/src/game/remote.ts');
    const {game} = await import('/src/main.ts');
    game.scene.start('Game',remote.setup()); game.scene.stop('Start');
  });
  await launchScene(pages[2]);
  const movingActor = await call(pages[0],r=>r.snapshot.slots[r.snapshot.frame.turn].uid);
  await call(pages[uids.indexOf(movingActor)],r=>r.shoot(-1.5,1));
  await waitFor(async()=>!(await call(pages[0],r=>r.snapshot.frame.idle)), 'moving frame');
  const movingToken = await call(pages[0],r=>r.snapshot.frame.token);
  await pages[0].reload({waitUntil:'domcontentloaded'});
  await call(pages[0],(r,c)=>r.joinRoom(c,'호스트 복귀'),code);
  await launchScene(pages[0]);
  await pages[0].bringToFront();
  await waitFor(async()=>{const f=await call(pages[0],r=>r.snapshot.frame);return f.idle && f.token>movingToken;},'host resumed moving physics');
  console.log('PASS: host reload restores in-flight physics and advances common turn');
  await pages[0].screenshot({path:'tests/four-player-host.png'});
  for (const p of pages) await call(p,r=>r.leave());
  for (const p of pages) await p.reload({waitUntil:'domcontentloaded'});
  const matchCodes=[];
  for (const [i,p] of pages.entries()) matchCodes.push(await call(p,(r,n)=>r.match(n),`매칭${i}`));
  assert.equal(new Set(matchCodes).size,1);
  console.log('PASS: four independent clients rendezvous through random matchmaking');
  for (const p of pages) await call(p,r=>r.leave());
  assert.deepEqual(errors,[]);
} finally { clearTimeout(timeout); await browser.close(); }
