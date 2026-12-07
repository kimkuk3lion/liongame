export type PlayerKind = "human" | "bot";
export type GameMode = "solo" | "room" | "matchmaking";

export type GameSetup = {
  mode: GameMode;
  playerKinds: PlayerKind[];
  localPlayer: number;
  roomCode?: string;
};

export type RoomSnapshot = {
  code: string;
  players: (string | null)[];
};

export type ShotAction = {
  playerIndex: number;
  angle: number;
  power: number;
};

type Room = RoomSnapshot & {
  listeners: Set<(room: RoomSnapshot) => void>;
};

export interface NetworkAdapter {
  createRoom(): RoomSnapshot;
  getRoom(code: string): RoomSnapshot | undefined;
  joinRoom(code: string): number;
  subscribeToRoom(code: string, listener: (room: RoomSnapshot) => void): () => void;
  leaveRoom(code: string, playerIndex: number): void;
  startRoom(code: string, playerIndex: number): GameSetup;
  startMatchmaking(listener: (playerCount: number) => void): () => void;
  subscribeToShots(code: string, listener: (action: ShotAction) => void): () => void;
  publishShot(code: string, action: ShotAction): void;
}

class LocalNetworkAdapter implements NetworkAdapter {
  private readonly rooms = new Map<string, Room>();
  private readonly shotListeners = new Map<string, Set<(action: ShotAction) => void>>();

  createRoom(): RoomSnapshot {
    let code = "";
    do {
      code = Math.random().toString(36).slice(2, 8).toUpperCase();
    } while (code.length !== 6 || this.rooms.has(code));

    const room: Room = {
      code,
      players: ["플레이어 1", null, null, null],
      listeners: new Set(),
    };
    this.rooms.set(code, room);
    return this.snapshot(room);
  }

  getRoom(code: string): RoomSnapshot | undefined {
    const room = this.rooms.get(code.toUpperCase());
    return room ? this.snapshot(room) : undefined;
  }

  joinRoom(code: string): number {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) {
      throw new Error("해당 방을 찾을 수 없습니다.");
    }

    const playerIndex = room.players.findIndex((player) => player === null);
    if (playerIndex < 0) {
      throw new Error("방 인원이 가득 찼습니다.");
    }

    room.players[playerIndex] = `플레이어 ${playerIndex + 1}`;
    this.notify(room);
    return playerIndex;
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
    this.notify(room);
  }

  startRoom(code: string, playerIndex: number): GameSetup {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) {
      throw new Error("해당 방을 찾을 수 없습니다.");
    }
    return {
      mode: "room",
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
    return { code: room.code, players: [...room.players] };
  }

  private notify(room: Room): void {
    const snapshot = this.snapshot(room);
    room.listeners.forEach((listener) => listener(snapshot));
  }
}

export const network: NetworkAdapter = new LocalNetworkAdapter();

export function soloGameSetup(): GameSetup {
  return {
    mode: "solo",
    playerKinds: ["human", "human", "human", "human"],
    localPlayer: -1,
  };
}

export function matchmakingGameSetup(playerCount = 1): GameSetup {
  const humanCount = Math.max(1, Math.min(4, playerCount));
  return {
    mode: "matchmaking",
    playerKinds: Array.from({ length: 4 }, (_, index) =>
      index < humanCount ? "human" : "bot"
    ),
    localPlayer: 0,
  };
}
