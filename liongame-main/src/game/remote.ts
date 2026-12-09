import { ref, get, set, onValue, onDisconnect, runTransaction, serverTimestamp, type Database } from 'firebase/database';
import { firebaseConnection } from './firebase';
import type { GameSetup } from './network';
import type { RenderArgs } from '../system';

export type Member = { uid: string; name: string };
export type Frame = { seq: number; token: number; turn: number; idle: boolean; payload: string; session: string };
export type Payload = { sounds?: {id: number; name: import('./sound').Cue}[]; render: RenderArgs; scores: number[]; result: string; remaining: number; simulation: unknown };
export type RemoteRoom = { meta: { host: string; phase: 'lobby' | 'playing' | 'closed'; order: number[]; session: string }; slots?: Record<string, Member>; presence?: Record<string, { online: boolean; at: number }>; frame?: Frame };
export type Command = { uid: string; token: number; angle: number; power: number };

export class FirebaseNetworkAdapter {
  private connection?: Promise<{ db: Database; uid: string }>;
  private room?: RemoteRoom;
  private code = '';
  private unsubscribers: (() => void)[] = [];
  private heartbeat?: ReturnType<typeof setInterval>;
  private listeners = new Set<(room: RemoteRoom) => void>();
  uid = '';
  connected = false;
  session = crypto.randomUUID();
  error = '';
  private async ready() { const c = await (this.connection ??= firebaseConnection()); this.uid = c.uid; return c; }
  get snapshot() { return this.room; }
  get isHost() { return this.room?.meta.host === this.uid; }
  get healthy() {
    const host = this.room?.presence?.[this.room.meta.host];
    return this.connected && !!host?.online && Date.now() - host.at < 12000;
  }
  private fail = (e: unknown) => { this.error = e instanceof Error ? e.message : String(e); };
  async createRoom(name: string, code = Array.from(crypto.getRandomValues(new Uint8Array(6)), n => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'[n % 36]).join('')) {
    const { db, uid } = await this.ready();
    const order = [0, 1, 2, 3];
    for (let i = 3; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    const result = await runTransaction(ref(db, `rooms/${code}/meta`), old => old ? undefined : { host: uid, phase: 'lobby', order, session: this.session }, { applyLocally: false });
    if (!result.committed) throw new Error('이미 사용 중인 방입니다. 다시 시도하세요.');
    await set(ref(db, `rooms/${code}/slots/0`), { uid, name: this.name(name) });
    await this.attach(code);
    return code;
  }
  private name(name: string) { const n = name.trim() || '플레이어'; if (!n || n.length > 20) throw new Error('닉네임은 1~20자로 입력하세요.'); return n; }
  async joinRoom(raw: string, name: string) {
    const code = raw.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error('6자리 방 코드를 확인하세요.');
    const { db, uid } = await this.ready();
    const room = (await get(ref(db, `rooms/${code}`))).val() as RemoteRoom | null;
    if (!room || room.meta.phase === 'closed') throw new Error('종료되었거나 없는 방입니다.');
    if (Object.values(room.slots ?? {}).some(m => m.uid === uid)) { await this.attach(code); return code; }
    if (room.meta.phase !== 'lobby') throw new Error('이미 시작한 방입니다.');
    for (let i = 1; i < 4; i++) {
      try {
        const result = await runTransaction(ref(db, `rooms/${code}/slots/${i}`), old => old ? undefined : { uid, name: this.name(name) }, { applyLocally: false });
        if (result.committed) { await this.attach(code); return code; }
      } catch (e) { if (i === 3) throw e; }
    }
    throw new Error('방 인원이 가득 찼습니다.');
  }
  async match(name: string) {
    const { db } = await this.ready();
    // A single well-known lobby is an atomic rendezvous, not a world-readable room list.
    for (let attempt = 0; attempt < 6; attempt++) {
      const index = ref(db, 'match/current');
      const current = (await get(index)).val() as string | null;
      if (current) {
        try { return await this.joinRoom(current, name); } catch { /* full/stale: compare-and-swap below */ }
      }
      const code = await this.createRoom(name);
      const claim = await runTransaction(index, old => old === current ? code : undefined, { applyLocally: false });
      if (claim.committed) return code;
      await this.leave();
    }
    throw new Error('매칭이 혼잡합니다. 다시 시도하세요.');
  }
  async attach(code: string) {
    this.detach(); this.room = undefined; this.code = code;
    const { db, uid } = await this.ready();
    sessionStorage.setItem('lion-room', code);
    const presence = ref(db, `rooms/${code}/presence/${uid}`);
    let initialResolve!: () => void;
    let initialReject!: (e: unknown) => void;
    const initial = new Promise<void>((resolve, reject) => { initialResolve = resolve; initialReject = reject; });
    this.unsubscribers.push(onValue(ref(db, `rooms/${code}`), snap => {
      this.room = snap.val(); initialResolve();
      if (this.room) this.listeners.forEach(fn => fn(this.room!));
    }, e => { this.fail(e); initialReject(e); }));
    this.unsubscribers.push(onValue(ref(db, '.info/connected'), async snap => {
      this.connected = snap.val() === true;
      if (!this.connected) return;
      try {
        await onDisconnect(presence).set({ online: false, at: serverTimestamp() });
        await set(presence, { online: true, at: serverTimestamp() });
      } catch (e) { this.fail(e); }
    }));
    await initial;
    this.heartbeat = setInterval(() => { if (this.connected) void set(presence, { online: true, at: serverTimestamp() }).catch(this.fail); }, 3000);
  }
  subscribe(fn: (room: RemoteRoom) => void) { this.listeners.add(fn); if (this.room) fn(this.room); return () => { this.listeners.delete(fn); }; }
  setup(room = this.room!): GameSetup {
    const members = [0, 1, 2, 3].map(i => room.slots?.[i]);
    return { mode: 'room', roomCode: this.code, remote: true, localPlayer: members.findIndex(m => m?.uid === this.uid), playerKinds: ['human', 'human', 'human', 'human'], playerNames: members.map(m => m?.name ?? '대기 중'), turnOrder: room.meta.order };
  }
  async start() {
    const { db } = await this.ready();
    const result = await runTransaction(ref(db, `rooms/${this.code}/meta`), meta => meta?.phase === 'lobby' ? { ...meta, phase: 'playing' } : undefined, { applyLocally: false });
    if (!result.committed) throw new Error('게임을 시작할 수 없습니다.');
  }
  async claimHost() {
    const { db } = await this.ready();
    await set(ref(db, `rooms/${this.code}/meta/session`), this.session);
  }
  async publish(frame: Frame) { const { db } = await this.ready(); await set(ref(db, `rooms/${this.code}/frame`), frame); }
  async shoot(angle: number, power: number) {
    if (!this.healthy || !this.room?.frame?.idle) throw new Error('연결 또는 턴 상태를 확인하세요.');
    const { db, uid } = await this.ready();
    const token = this.room.frame.token;
    await set(ref(db, `rooms/${this.code}/commands/${token}`), { uid, token, angle, power });
  }
  async commands(fn: (command: Command) => void) {
    const { db } = await this.ready();
    const off = onValue(ref(db, `rooms/${this.code}/commands`), snap => {
      const value = snap.val() as Record<string, Command> | null;
      Object.values(value ?? {}).forEach(fn);
    }, this.fail);
    this.unsubscribers.push(off);
  }
  async rename(name: string) {
    const { db } = await this.ready();
    await set(ref(db, `rooms/${this.code}/slots/${this.setup().localPlayer}/name`), this.name(name));
  }
  async leave() {
    const { db, uid } = await this.ready();
    if (this.code) {
      await onDisconnect(ref(db, `rooms/${this.code}/presence/${uid}`)).cancel();
      await set(ref(db, `rooms/${this.code}/presence/${uid}`), { online: false, at: serverTimestamp() });
      if (this.isHost) await set(ref(db, `rooms/${this.code}/meta/phase`), 'closed');
      else if (this.room?.meta.phase === 'lobby') await set(ref(db, `rooms/${this.code}/slots/${this.setup().localPlayer}`), null);
    }
    sessionStorage.removeItem('lion-room'); this.detach(); this.room = undefined;
  }
  detach() { this.unsubscribers.forEach(fn => fn()); this.unsubscribers = []; clearInterval(this.heartbeat); this.connected = false; }
}
export const remote = new FirebaseNetworkAdapter();
