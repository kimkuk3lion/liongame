export type PlayerKind = "human" | "bot";
export type GameMode = "solo" | "room" | "matchmaking";

export type GameSetup = {
  remote?: boolean;
  mode: GameMode;
  playerKinds: PlayerKind[];
  localPlayer: number;
  playerNames: string[];
  turnOrder: number[];
  roomCode?: string;
};

export type RoomSnapshot = {
  code: string;
  players: (string | null)[];
  nicknameReady: boolean[];
};

export type ShotAction = {
  playerIndex: number;
  angle: number;
  power: number;
};

type Room = RoomSnapshot & {
  turnOrder?: number[];
  listeners: Set<(room: RoomSnapshot) => void>;
};

export interface NetworkAdapter {
  createRoom(nickname?: string): RoomSnapshot;
  getRoom(code: string): RoomSnapshot | undefined;
  joinRoom(code: string, nickname?: string): number;
  setPlayerNickname(code: string, playerIndex: number, nickname: string): void;
  subscribeToRoom(code: string, listener: (room: RoomSnapshot) => void): () => void;
  leaveRoom(code: string, playerIndex: number): void;
  startRoom(code: string, playerIndex: number): GameSetup;
  startMatchmaking(listener: (playerCount: number) => void): () => void;
  subscribeToShots(code: string, listener: (action: ShotAction) => void): () => void;
  publishShot(code: string, action: ShotAction): void;
}

export class LocalNetworkAdapter implements NetworkAdapter {
  private readonly rooms = new Map<string, Room>();
  private readonly shotListeners = new Map<string, Set<(action: ShotAction) => void>>();

  createRoom(nickname?: string): RoomSnapshot {
    let code = "";
    do {
      code = Math.random().toString(36).slice(2, 8).toUpperCase();
    } while (code.length !== 6 || this.rooms.has(code));

    const room: Room = {
      code,
      players: [playerName(nickname, 0), null, null, null],
      nicknameReady: [nickname !== undefined, false, false, false],
      listeners: new Set(),
    };
    this.rooms.set(code, room);
    return this.snapshot(room);
  }

  getRoom(code: string): RoomSnapshot | undefined {
    const room = this.rooms.get(code.toUpperCase());
    return room ? this.snapshot(room) : undefined;
  }

  joinRoom(code: string, nickname?: string): number {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) {
      throw new Error("해당 방을 찾을 수 없습니다.");
    }

    const playerIndex = room.players.findIndex((player) => player === null);
    if (playerIndex < 0) {
      throw new Error("방 인원이 가득 찼습니다.");
    }

    room.players[playerIndex] = playerName(nickname, playerIndex);
    room.nicknameReady[playerIndex] = nickname !== undefined;
    this.notify(room);
    return playerIndex;
  }

  setPlayerNickname(code: string, playerIndex: number, nickname: string): void {
    const room = this.rooms.get(code.toUpperCase());
    if (!room || !Number.isInteger(playerIndex) || room.players[playerIndex] == null) {
      throw new Error("해당 참가자를 찾을 수 없습니다.");
    }
    room.players[playerIndex] = playerName(nickname.slice(0, 8), playerIndex);
    room.nicknameReady[playerIndex] = true;
    this.notify(room);
  }

  subscribeToRoom(code: string, listener: (room: RoomSnapshot) => void): () => void {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) {
      throw new Error("해당 방을 찾을 수 없습니다.");
    }
    room.listeners.add(listener);
    listener(this.snapshot(room));
    return () => room.listeners.delete(listener);
  }

  leaveRoom(code: string, playerIndex: number): void {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) {
      return;
    }
    if (playerIndex === 0) {
      this.rooms.delete(room.code);
      this.shotListeners.delete(room.code);
      return;
    }
    room.players[playerIndex] = null;
    room.nicknameReady[playerIndex] = false;
    this.notify(room);
  }

  startRoom(code: string, playerIndex: number): GameSetup {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) {
      throw new Error("해당 방을 찾을 수 없습니다.");
    }
    if (!Number.isInteger(playerIndex) || room.players[playerIndex] == null) {
      throw new Error("해당 참가자를 찾을 수 없습니다.");
    }
    if (room.players.some((name, index) => name !== null && !room.nicknameReady[index])) {
      throw new Error("모든 참가자가 닉네임 설정을 완료해야 합니다.");
    }
    room.turnOrder ??= shuffledOrder(room.players.length);
    return {
      mode: "room",
      turnOrder: [...room.turnOrder],
      playerNames: room.players.map((name, i) => name ?? `봇 ${i + 1}`),
      roomCode: room.code,
      localPlayer: playerIndex,
      playerKinds: room.players.map((player) => (player ? "human" : "bot")),
    };
  }

  startMatchmaking(listener: (playerCount: number) => void): () => void {
    listener(1);
    return () => undefined;
  }

  subscribeToShots(code: string, listener: (action: ShotAction) => void): () => void {
    const roomCode = code.toUpperCase();
    if (!this.rooms.has(roomCode)) {
      throw new Error("해당 방을 찾을 수 없습니다.");
    }
    let listeners = this.shotListeners.get(roomCode);
    if (!listeners) {
      listeners = new Set();
      this.shotListeners.set(roomCode, listeners);
    }
    listeners.add(listener);
    return () => listeners?.delete(listener);
  }

  publishShot(code: string, action: ShotAction): void {
    const roomCode = code.toUpperCase();
    if (!this.rooms.has(roomCode)) {
      throw new Error("해당 방을 찾을 수 없습니다.");
    }
    const listeners = this.shotListeners.get(roomCode);
    listeners?.forEach((listener) => listener(action));
  }

  private snapshot(room: Room): RoomSnapshot {
    return { code: room.code, players: [...room.players], nicknameReady: [...room.nicknameReady] };
  }

  private notify(room: Room): void {
    const snapshot = this.snapshot(room);
    room.listeners.forEach((listener) => listener(snapshot));
  }
}

export const network: NetworkAdapter = new LocalNetworkAdapter();

function playerName(name: string | undefined, index: number) {
  return name?.trim() || `플레이어 ${index + 1}`;
}

function shuffledOrder(count: number): number[] {
  const order = Array.from({ length: count }, (_, index) => index);
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

export function soloGameSetup(names: string[] = []): GameSetup {
  return {
    mode: "solo",
    playerNames: Array.from({ length: 4 }, (_, i) => playerName(names[i], i)),
    turnOrder: shuffledOrder(4),
    playerKinds: ["human", "human", "human", "human"],
    localPlayer: -1,
  };
}

export function matchmakingGameSetup(playerCount = 1, nickname = ""): GameSetup {
  const humanCount = Math.max(1, Math.min(4, playerCount));
  return {
    mode: "matchmaking",
    turnOrder: shuffledOrder(4),
    playerNames: Array.from({ length: 4 }, (_, i) =>
      i < humanCount ? playerName(i === 0 ? nickname : undefined, i) : `봇 ${i + 1}`
    ),
    playerKinds: Array.from({ length: 4 }, (_, index) =>
      index < humanCount ? "human" : "bot"
    ),
    localPlayer: 0,
  };
}
