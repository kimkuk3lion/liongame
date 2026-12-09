
import {
  GAME_HEIGHT,
  GAME_WIDTH,
  MOVE_DURATION,
  MOVE_RANDOM,
} from "./constants";

type Hole = {
  id: number;
  x: number;
  y: number;
};

type Marble = {
  id: number;
  x: number;
  y: number;
  lion: boolean;
  hole: number;
  alive: boolean;
  inHole: boolean;
  shield: boolean;
  power: boolean;
};

type Obstacle = {
  id: number;
  x: number;
  y: number;
  length: number;
  thickness: number;
  angle: number;
  speed: number;
};

type Item = {
  id: number;
  x: number;
  y: number;
  type: "shield" | "power";
  active: boolean;
};

const HOLES: Hole[] = [
  { id: 0, x: 300, y: 950 },
  { id: 1, x: 300, y: 700 },
  { id: 2, x: 300, y: 400 },
  { id: 3, x: 500, y: 400 },
  { id: 4, x: 100, y: 400 },
  { id: 5, x: 300, y: 150 },
];

type State = "대기 중" | "이동 중";

export type RenderArgs = {
  turn: number;
  marbles: Marble[];
  holes: Hole[];
  obstacles: Obstacle[];
  items: Item[];
  state: State;
};

type RenderFunction = (args: RenderArgs) => void;

const MARBLE_RADIUS = 25 / 2;
const HOLE_RADIUS = 35 / 2;
const ITEM_RADIUS = 17;
const RESPAWN_TIME = 10000;

const MAX_SHOT_SPEED = 24;
const SHOT_FRICTION = 0.94;
const MIN_SHOT_SPEED = 0.35;
const WALL_BOUNCE = 0.72;
const SHOT_FRAME_DURATION = 16;

const POWER_MULTIPLIER = 1.5;

const OBSTACLES: Obstacle[] = [
  {
    id: 0,
    x: 170,
    y: 800,
    length: 150,
    thickness: 12,
    angle: 0,
    speed: 0.045,
  },
  {
    id: 1,
    x: 430,
    y: 550,
    length: 150,
    thickness: 12,
    angle: 0.8,
    speed: -0.035,
  },
];

const ITEMS: Item[] = [
  { id: 0, x: 150, y: 850, type: "shield", active: true },
  { id: 1, x: 450, y: 650, type: "power", active: true },
  { id: 2, x: 150, y: 300, type: "shield", active: true },
  { id: 3, x: 450, y: 250, type: "power", active: true },
];

export class System {
  private turnIndex = 0;
  private disposed = false;
  private shot: { vx: number; vy: number; elapsed: number } | null = null;
  private respawns: Record<number, number> = {};
  snapshot() { return JSON.parse(JSON.stringify({ turnIndex: this.turnIndex, marbles: this.marbles, obstacles: this.obstacles, items: this.items, state: this.state, shot: this.shot, respawns: this.respawns })); }
  restore(value: ReturnType<System['snapshot']>) {
    this.turnIndex = value.turnIndex; this.marbles = value.marbles; this.obstacles = value.obstacles;
    this.items = value.items; this.state = value.state; this.shot = value.shot; this.respawns = value.respawns;
  }

  private timers = new Set<ReturnType<typeof setTimeout>>();
  private later(fn: () => void, ms: number) {
    const timer = setTimeout(() => { this.timers.delete(timer); if (!this.disposed) fn(); }, ms);
    this.timers.add(timer);
  }
  dispose() { this.disposed = true; this.timers.forEach(clearTimeout); this.timers.clear(); }
  applyRemote(snapshot: RenderArgs) { this.renderFunction(snapshot); }


  private get turn() {
    return this.turnOrder[this.turnIndex];
  }

  private marbles: Marble[];
  private holes: Hole[] = HOLES;

  private obstacles: Obstacle[] = OBSTACLES.map(
    (obstacle) => ({ ...obstacle })
  );

  private items: Item[] = ITEMS.map(
    (item) => ({ ...item })
  );

  private state: State = "대기 중";

  debugInfo: string;

  constructor(
    private readonly turnOrder: readonly number[],
    private renderFunction: RenderFunction,
    private readonly sound: (name: import("./game/sound").Cue) => void = () => {}
  ) {
    this.marbles = [];

    for (let i = 0; i < turnOrder.length; i += 1) {
      this.marbles.push({
        id: i,
        hole: 0,
        lion: false,
        x: 100 + i * 130,
        y: 1200,
        alive: true,
        inHole: true,
        shield: false,
        power: false,
      });
    }

    this.debugInfo = `r:${MOVE_RANDOM}`;
  }

  // 장애물은 게임이 진행되는 동안 계속 회전합니다.
  update(delta: number) {
    if (this.disposed || delta <= 0) return;

    const frameScale = delta / 16.666;

    for (const obstacle of this.obstacles) {
      obstacle.angle += obstacle.speed * frameScale;
    }

    for (const key of Object.keys(this.respawns)) {
      const id = Number(key); this.respawns[id] -= delta;
      if (this.respawns[id] <= 0) { this.items[id].active = true; delete this.respawns[id]; }
    }
    if (this.shot) {
      this.shot.elapsed += delta;
      while (this.shot && this.shot.elapsed >= SHOT_FRAME_DURATION) {
        this.shot.elapsed -= SHOT_FRAME_DURATION;
        const marble = this.marbles[this.turn];
        let { vx, vy } = this.shot;
        let x = marble.x + vx, y = marble.y + vy;
        if (x < MARBLE_RADIUS || x > GAME_WIDTH - MARBLE_RADIUS) { this.sound("bounce"); vx *= -WALL_BOUNCE; x = clamp(x, MARBLE_RADIUS, GAME_WIDTH - MARBLE_RADIUS); }
        if (y < MARBLE_RADIUS || y > GAME_HEIGHT - MARBLE_RADIUS) { this.sound("bounce"); vy *= -WALL_BOUNCE; y = clamp(y, MARBLE_RADIUS, GAME_HEIGHT - MARBLE_RADIUS); }
        marble.x = x; marble.y = y;
        const velocity = this.resolveObstacleCollisions(marble, vx, vy);
        this.shot.vx = velocity.vx * SHOT_FRICTION; this.shot.vy = velocity.vy * SHOT_FRICTION;
        this.collectItems(marble);
        if (this.checkCollision(marble) || Math.hypot(this.shot.vx, this.shot.vy) < MIN_SHOT_SPEED) {
          this.shot = null; this.state = "대기 중"; this.nextTurn();
        }
        this.render();
      }
    }
    this.render();
  }

  moveMarble(x: number, y: number) {
    if (this.state !== "대기 중") return;

    x = randomNumber(x - MOVE_RANDOM, x + MOVE_RANDOM);
    y = randomNumber(y - MOVE_RANDOM, y + MOVE_RANDOM);

    x = clamp(x, MARBLE_RADIUS, GAME_WIDTH - MARBLE_RADIUS);
    y = clamp(y, MARBLE_RADIUS, GAME_HEIGHT - MARBLE_RADIUS);

    let i = 0;
    const max = 30;
    let startX = 0;
    let startY = 0;

    let velocityX = 0;
    let velocityY = 0;

    this.moveWith((marble) => {
      if (i === 0) {
        startX = marble.x;
        startY = marble.y;
      }

      i += 1;

      const nextX = startX + ((x - startX) / max) * i;
      const nextY = startY + ((y - startY) / max) * i;

      velocityX = nextX - marble.x;
      velocityY = nextY - marble.y;

      marble.x = nextX;
      marble.y = nextY;

      const result = this.resolveObstacleCollisions(
        marble,
        velocityX,
        velocityY
      );

      velocityX = result.vx;
      velocityY = result.vy;

      return i < max;
    }, MOVE_DURATION / max);
  }

  shootMarble(angle: number, power: number) {
    if (!Number.isFinite(angle) || !Number.isFinite(power)) {
      throw new Error("Invalid shot angle or power");
    }

    const strength = clamp(power, 0, 1);

    if (strength === 0 || this.state !== "대기 중") {
      return;
    }

    const marble = this.marbles[this.turn];

    // 파워 아이템을 가지고 있으면 이번 발사에 적용합니다.
    this.sound("launch");
    const multiplier = marble.power ? POWER_MULTIPLIER : 1;

    if (marble.power) {
      this.sound("power");
      marble.power = false;
    }

    this.shot = { vx: Math.cos(angle) * MAX_SHOT_SPEED * strength * multiplier,
      vy: Math.sin(angle) * MAX_SHOT_SPEED * strength * multiplier, elapsed: 0 };
    this.state = "이동 중"; marble.inHole = false; this.render();
  }

  passTurn() {
    if (this.state !== "대기 중") {
      return;
    }

    this.nextTurn();
    this.render();
  }

  private moveWith(
    advance: (marble: Marble) => boolean,
    interval: number
  ) {
    if (this.state !== "대기 중") {
      return;
    }

    const marble = this.marbles[this.turn];

    if (!marble || !marble.alive) {
      return;
    }

    this.state = "이동 중";
    marble.inHole = false;

    let finished = false;

    const finishTurn = () => {
      if (finished) return;

      finished = true;
      this.state = "대기 중";

      this.nextTurn();
      this.render();
    };

    const step = () => {
      if (finished) return;

      const keepMoving = advance(marble);

      this.collectItems(marble);

      if (this.checkCollision(marble)) {
        finishTurn();
        return;
      }

      if (!keepMoving) {
        finishTurn();
        return;
      }

      this.render();
      this.later(step, interval);
    };

    step();
  }

  // 회전 장애물과 구슬의 충돌 및 튕김 처리
  private resolveObstacleCollisions(
    marble: Marble,
    vx: number,
    vy: number
  ): { vx: number; vy: number } {
    for (const obstacle of this.obstacles) {
      const halfLength = obstacle.length / 2;

      const cos = Math.cos(obstacle.angle);
      const sin = Math.sin(obstacle.angle);

      const x1 = obstacle.x - cos * halfLength;
      const y1 = obstacle.y - sin * halfLength;
      const x2 = obstacle.x + cos * halfLength;
      const y2 = obstacle.y + sin * halfLength;

      const closest = closestPointOnSegment(
        marble.x,
        marble.y,
        x1,
        y1,
        x2,
        y2
      );

      let dx = marble.x - closest.x;
      let dy = marble.y - closest.y;

      let distance = Math.hypot(dx, dy);

      const minDistance =
        MARBLE_RADIUS + obstacle.thickness / 2;

      if (distance >= minDistance) {
        continue;
      }

      let nx: number;
      let ny: number;

      if (distance > 0.001) {
        nx = dx / distance;
        ny = dy / distance;
      } else {
        nx = -sin;
        ny = cos;

        if (vx * nx + vy * ny > 0) {
          nx *= -1;
          ny *= -1;
        }

        distance = 0;
      }

      const dot = vx * nx + vy * ny;

      // 장애물 안쪽에 들어간 구슬을 바깥으로 밀어냅니다.
      const pushDistance = minDistance - distance + 0.5;

      marble.x += nx * pushDistance;
      marble.y += ny * pushDistance;

      // 장애물 쪽으로 움직일 때만 반사합니다.
      if (dot < 0) {
        this.sound("bounce");
        vx -= 2 * dot * nx;
        vy -= 2 * dot * ny;

        vx *= WALL_BOUNCE;
        vy *= WALL_BOUNCE;
      }
    }

    return { vx, vy };
  }

  // 아이템 획득 처리
  private collectItems(marble: Marble) {
    for (const item of this.items) {
      if (!item.active) continue;

      if (
        collision(
          item.x,
          item.y,
          marble.x,
          marble.y,
          ITEM_RADIUS,
          MARBLE_RADIUS
        )
      ) {
        if (item.type === "shield") {
          marble.shield = true;
        } else {
          marble.power = true;
        }

        this.sound("pickup");
        item.active = false;
        this.render();

        this.respawns[item.id] = RESPAWN_TIME;
      }
    }
  }

  private nextTurn() {
    if (this.marbles.every((marble) => !marble.alive)) {
      return;
    }

    for (let i = 0; i < this.turnOrder.length; i += 1) {
      this.turnIndex =
        (this.turnIndex + 1) % this.turnOrder.length;

      if (this.marbles[this.turn]?.alive) {
        return;
      }
    }
  }

  private checkCollision(marble: Marble): boolean {
    if (!marble.lion) {
      const targetHole = this.holes[marble.hole];

      if (
        targetHole &&
        collision(
          targetHole.x,
          targetHole.y,
          marble.x,
          marble.y,
          HOLE_RADIUS,
          MARBLE_RADIUS
        )
      ) {
        this.nextHole(marble);
        return true;
      }
    }

    for (const otherMarble of this.marbles) {
      if (
        otherMarble.id === marble.id ||
        otherMarble.inHole ||
        !otherMarble.alive
      ) {
        continue;
      }

      if (
        collision(
          otherMarble.x,
          otherMarble.y,
          marble.x,
          marble.y,
          MARBLE_RADIUS,
          MARBLE_RADIUS
        )
      ) {
        this.sound("ball");
        if (marble.lion) {
          // 사자가 보호막을 가진 구슬을 공격하면
          // 보호막만 사라집니다.
          if (otherMarble.shield) {
            this.sound("shield");
            otherMarble.shield = false;
          } else {
            otherMarble.alive = false;
          }

          return true;
        }

        if (otherMarble.lion) {
          // 보호막이 있으면 사자의 공격을 한 번 방어합니다.
          if (marble.shield) {
            this.sound("shield");
            marble.shield = false;
          } else {
            marble.alive = false;
          }

          return true;
        }

        this.nextHole(marble);
        return true;
      }
    }

    return false;
  }

  private nextHole(marble: Marble) {
    const targetHole = this.holes[marble.hole];

    if (!targetHole) return;

    marble.inHole = true;
    marble.x = targetHole.x;
    marble.y = targetHole.y;
    marble.hole += 1;

    if (marble.hole === this.holes.length) {
      marble.lion = true;
    }
  }

  render() {
    this.renderFunction({
      turn: this.turn,
      holes: this.holes,
      marbles: this.marbles,
      obstacles: this.obstacles,
      items: this.items,
      state: this.state,
    });
  }
}

function collision(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  d1: number,
  d2: number
) {
  const distance = Math.sqrt(
    Math.pow(x1 - x2, 2) +
    Math.pow(y1 - y2, 2)
  );

  return distance <= d1 + d2;
}

function closestPointOnSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
) {
  const dx = x2 - x1;
  const dy = y2 - y1;

  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return { x: x1, y: y1 };
  }

  const t = clamp(
    ((px - x1) * dx + (py - y1) * dy) / lengthSquared,
    0,
    1
  );

  return {
    x: x1 + t * dx,
    y: y1 + t * dy,
  };
}

function randomNumber(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function clamp(v: number, min: number, max: number) {
  if (v < min) return min;
  if (v > max) return max;
  return v;
}

