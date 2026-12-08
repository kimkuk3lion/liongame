import { readFileSync } from 'node:fs';
import { test, after } from 'node:test';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { ref, set, get } from 'firebase/database';
const env = await initializeTestEnvironment({ projectId: 'demo-liongame', database: { host: '127.0.0.1', port: 9000, rules: readFileSync('database.rules.json', 'utf8') } });
after(() => env.cleanup());
const db = uid => env.authenticatedContext(uid).database();
const host = db('host');
const room = 'rooms/ABC123';
const meta = { host: 'host', phase: 'lobby', order: [0,1,2,3], session: 'session' };
test('four members, least privilege, turn ownership and replay rejection', async () => {
  await env.clearDatabase();
  await assertFails(set(ref(env.unauthenticatedContext().database(), `${room}/meta`), meta));
  await assertSucceeds(set(ref(host, `${room}/meta`), meta));
  for (const [i, uid] of ['host','p1','p2','p3'].entries()) {
    await assertSucceeds(set(ref(db(uid), `${room}/slots/${i}`), {uid, name: uid}));
    await assertSucceeds(set(ref(db(uid), `${room}/presence/${uid}`), { online: true, at: Date.now() }));
  }
  await assertFails(get(ref(db('outsider'), 'rooms')));
  await assertFails(set(ref(db('outsider'), `${room}/slots/4`), { uid:'outsider', name:'fifth' }));
  await assertFails(set(ref(db('p1'), `${room}/slots/2/name`), 'stolen'));
  await assertFails(set(ref(db('p1'), `${room}/meta/phase`), 'playing'));
  await assertSucceeds(set(ref(host, `${room}/meta/phase`), 'playing'));
  const frame = {seq:1, token:1, turn:0, idle:true, payload:'{}', session:'session'};
  await assertFails(set(ref(db('p1'), `${room}/frame`), frame));
  await assertSucceeds(set(ref(host, `${room}/frame`), frame));
  const command = {uid:'host',token:1,angle:0,power:0.5};
  await assertFails(set(ref(db('p1'), `${room}/commands/1`), {...command, uid:'p1'}));
  await assertFails(set(ref(host, `${room}/commands/1`), {...command, power:2}));
  await assertSucceeds(set(ref(host, `${room}/commands/1`), command));
  await assertFails(set(ref(host, `${room}/commands/1`), command));
  await assertFails(set(ref(host, `${room}/frame`), frame));
  await assertFails(set(ref(host, `${room}/frame`), {...frame,seq:2,session:'stale'}));
  await assertFails(set(ref(db('p2'), `${room}/presence/p1`), {online:false,at:Date.now()}));
  await assertFails(set(ref(db('p1'), `${room}/slots/1/name`), 'after start'));
});
test('start requires four connected members; identity and order cannot be replaced', async () => {
  await env.clearDatabase();
  await set(ref(host, `${room}/meta`), meta);
  await set(ref(host, `${room}/slots/0`), {uid:'host',name:'host'});
  await assertFails(set(ref(host, `${room}/meta/phase`), 'playing'));
  await assertFails(set(ref(host, `${room}/meta/order`), [0,0,2,3]));
  await assertFails(set(ref(host, `${room}/meta/host`), 'p1'));
  await assertFails(set(ref(host, `${room}/slots/1`), {uid:'host',name:'duplicate'}));
});
