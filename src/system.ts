
import { GAME_HEIGHT, GAME_WIDTH, MOVE_DURATION, MOVE_RANDOM } from "./constants";

type Hole = {
  id: number;
  x: number;
  y: number;
};

type ItemType = "shield" | "power";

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
  type: ItemType;
  active: boolean;
};

type RenderArgs = {
  turn: number;
  marbles: Marble[];
  holes: Hole[];
  obstacles: Obstacle[];
  items: Item[];
  state: State;
};

type RenderFunction = (args: RenderArgs) => void;
type State = "wait_move" | "moving";

const MARBLE_RADIUS = 25 / 2;
const HOLE_RADIUS = 35 / 2;
const ITEM_RADIUS = 17;
const RESPAWN_TIME = 10000;

const HOLES: Hole[] = [
  { id: 0, x: 300, y: 950 },
  { id: 1, x: 300, y: 700 },
  { id: 2, x: 300, y: 400 },
  { id: 3, x: 500, y: 400 },
  { id: 4, x: 100, y: 400 },
  { id: 5, x: 300, y: 150 },
];

export class System {
  private turn = 0;
  private marbles: Marble[] = [];
  private holes: Hole[] = HOLES;
  private state: State = "wait_move";

  private obstacles: Obstacle[] = [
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

  private items: Item[] = [
    { id: 0, x: 150, y: 850, type: "shield", active: true },
    { id: 1, x: 450, y: 650, type: "power", active: true },
    { id: 2, x: 150, y: 300, type: "shield", active: true },
    { id: 3, x: 450, y: 250, type: "power", active: true },
  ];

  debugInfo: string;

  constructor(
    private marbleCount: number,
    private renderFunction: RenderFunction
  ) {
    for (let i = 0; i < marbleCount; i += 1) {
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

  moveMarble(x: number, y: number) {
    if (this.state !== "wait_move") {
      return;
    }

    x = randomNumber(x - MOVE_RANDOM, x + MOVE_RANDOM);
    y = randomNumber(y - MOVE_RANDOM, y + MOVE_RANDOM);

    x = clamp(x, 10, GAME_WIDTH - 10);
    y = clamp(y, 10, GAME_HEIGHT - 10);

    const marble = this.marbles[this.turn];

    if (!marble || !marble.alive) {
      return;
    }

    this.state = "moving";
    marble.inHole = false;

    const startX = marble.x;
    const startY = marble.y;

    const powerMultiplier = marble.power ? 1.6 : 1;
    marble.power = false;

    let vx = ((x - startX) / 30) * powerMultiplier;
    let vy = ((y - startY) / 30) * powerMultiplier;

    const max = 30;
    let i = 0;

    const f = () => {
      i += 1;

      // 장애물 회전
      this.obstacles.forEach((obstacle) => {
        obstacle.angle += obstacle.speed;
      });

      marble.x += vx;
      marble.y += vy;

      // 경기장 경계에서 튕김
      if (marble.x < MARBLE_RADIUS || marble.x > GAME_WIDTH - MARBLE_RADIUS) {
        vx *= -1;
        marble.x = clamp(marble.x, MARBLE_RADIUS, GAME_WIDTH - MARBLE_RADIUS);
      }

      if (marble.y < MARBLE_RADIUS || marble.y > GAME_HEIGHT - MARBLE_RADIUS) {
        vy *= -1;
        marble.y = clamp(marble.y, MARBLE_RADIUS, GAME_HEIGHT - MARBLE_RADIUS);
      }

      // 회전 장애물 충돌
      this.obstacles.forEach((obstacle) => {
        if (this.hitObstacle(marble, obstacle)) {
          const nx = -Math.sin(obstacle.angle);
          const ny = Math.cos(obstacle.angle);

          const dot = vx * nx + vy * ny;
          vx -= 2 * dot * nx;
          vy -= 2 * dot * ny;

          // 장애물 안에 계속 겹치지 않도록 위치 보정
          marble.x += nx * 3;
          marble.y += ny * 3;
        }
      });

      // 아이템 획득
      this.collectItems(marble);

      // 구멍 또는 다른 구슬 충돌
      if (this.checkCollision(marble)) {
        this.finishMove();
        return;
      }

      if (i < max) {
        this.render();
        setTimeout(f, MOVE_DURATION / max);
      } else {
        this.finishMove();
      }
    };

    f();
  }

  private finishMove() {
    this.state = "wait_move";
    this.nextTurn();
    this.render();
  }

  private hitObstacle(marble: Marble, obstacle: Obstacle): boolean {
    const cos = Math.cos(obstacle.angle);
    const sin = Math.sin(obstacle.angle);

    const halfLength = obstacle.length / 2;

    const x1 = obstacle.x - cos * halfLength;
    const y1 = obstacle.y - sin * halfLength;
    const x2 = obstacle.x + cos * halfLength;
    const y2 = obstacle.y + sin * halfLength;

    const distance = distanceToSegment(
      marble.x,
      marble.y,
      x1,
      y1,
      x2,
      y2
    );

    return distance <= MARBLE_RADIUS + obstacle.thickness / 2;
  }

  private collectItems(marble: Marble) {
    for (const item of this.items) {
      if (!item.active) continue;

      if (
        collision(
          marble.x,
          marble.y,
          item.x,
          item.y,
          MARBLE_RADIUS,
          ITEM_RADIUS
        )
      ) {
        if (item.type === "shield") {
          marble.shield = true;
        } else {
          marble.power = true;
        }

        item.active = false;

        // 10초 후 아이템 재생성
        setTimeout(() => {
          item.active = true;
          this.render();
        }, RESPAWN_TIME);
      }
    }
  }

  private nextTurn() {
    let attempts = 0;

    do {
      this.turn = (this.turn + 1) % this.marbleCount;
      attempts += 1;
    } while (!this.marbles[this.turn].alive && attempts < this.marbleCount);

    this.render();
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
        if (marble.lion) {
          // 보호막이 있는 상대는 한 번 공격을 방어
          if (otherMarble.shield) {
            otherMarble.shield = false;
          } else {
            otherMarble.alive = false;
          }

          return true;
        }

        if (otherMarble.lion) {
          if (marble.shield) {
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
    Math.pow(x1 - x2, 2) + Math.pow(y1 - y2, 2)
  );

  return distance <= d1 + d2;
}

function distanceToSegment(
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
    return Math.hypot(px - x1, py - y1);
  }

  const t = clamp(
    ((px - x1) * dx + (py - y1) * dy) / lengthSquared,
    0,
    1
  );

  const closestX = x1 + t * dx;
  const closestY = y1 + t * dy;

  return Math.hypot(px - closestX, py - closestY);
}

function randomNumber(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}
