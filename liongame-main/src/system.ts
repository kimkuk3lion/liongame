import { GAME_HEIGHT, GAME_WIDTH, MOVE_DURATION, MOVE_RANDOM } from "./constants";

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
};

const HOLES: Hole[] = [
  { id: 0, x: 300, y: 950 },
  { id: 1, x: 300, y: 700 },
  { id: 2, x: 300, y: 400 },
  { id: 3, x: 500, y: 400 },
  { id: 4, x: 100, y: 400 },
  { id: 5, x: 300, y: 150 },
];

type RenderArgs = {
  turn: number;
  marbles: Marble[];
  holes: Hole[];
  state: State;
};

type RenderFunction = (args: RenderArgs) => void;
type State = "대기 중" | "이동 중";

const MARBLE_RADIUS = 25 / 2;
const HOLE_RADIUS = 35 / 2;

export class System {
  private turnIndex = 0;

  private get turn() {
    return this.turnOrder[this.turnIndex];
  }
  private marbles: Marble[];
  private holes: Hole[] = HOLES;
  private state: State = "대기 중";
  debugInfo: string;

  constructor(private readonly turnOrder: readonly number[], private renderFunction: RenderFunction) {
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
      });
    }
    this.debugInfo = `r:${MOVE_RANDOM}`;
  }

  moveMarble(x: number, y: number) {
    x = randomNumber(x - MOVE_RANDOM, x + MOVE_RANDOM);
    y = randomNumber(y - MOVE_RANDOM, y + MOVE_RANDOM);
    x = clamp(x, 10, GAME_WIDTH - 10);
    y = clamp(y, 10, GAME_HEIGHT - 10);
    let i = 0;
    const max = 30;
    let startX = 0;
    let startY = 0;
    this.moveWith((marble) => {
      if (i === 0) {
        startX = marble.x;
        startY = marble.y;
      }
      i += 1;
      marble.x = startX + ((x - startX) / max) * i;
      marble.y = startY + ((y - startY) / max) * i;
      return i < max;
    }, MOVE_DURATION / max);
  }

  shootMarble(angle: number, power: number) {
    if (!Number.isFinite(angle) || !Number.isFinite(power)) {
      throw new Error("Invalid shot angle or power");
    }

    const strength = clamp(power, 0, 1);
    if (strength === 0) {
      return;
    }

    let velocityX = Math.cos(angle) * MAX_SHOT_SPEED * strength;
    let velocityY = Math.sin(angle) * MAX_SHOT_SPEED * strength;
    const minPosition = MARBLE_RADIUS;
    const maxX = GAME_WIDTH - MARBLE_RADIUS;
    const maxY = GAME_HEIGHT - MARBLE_RADIUS;

    this.moveWith((marble) => {
      let nextX = marble.x + velocityX;
      let nextY = marble.y + velocityY;

      if (nextX < minPosition || nextX > maxX) {
        velocityX *= -WALL_BOUNCE;
        nextX = clamp(nextX, minPosition, maxX);
      }
      if (nextY < minPosition || nextY > maxY) {
        velocityY *= -WALL_BOUNCE;
        nextY = clamp(nextY, minPosition, maxY);
      }

      marble.x = nextX;
      marble.y = nextY;
      velocityX *= SHOT_FRICTION;
      velocityY *= SHOT_FRICTION;

      return Math.hypot(velocityX, velocityY) >= MIN_SHOT_SPEED;
    }, SHOT_FRAME_DURATION);
  }

  passTurn() {
    if (this.state !== "대기 중") {
      return;
    }
    this.nextTurn();
    this.render();
  }

  private moveWith(advance: (marble: Marble) => boolean, interval: number) {
    if (this.state !== "대기 중") {
      throw Error("not 대기 중");
    }

    this.state = "이동 중";
    const marble = this.marbles[this.turn];
    marble.inHole = false;

    const finishTurn = () => {
      this.state = "대기 중";
      this.nextTurn();
      this.render();
    };

    const step = () => {
      const keepMoving = advance(marble);
      if (this.checkCollision(marble)) {
        finishTurn();
        return;
      }

      if (!keepMoving) {
        finishTurn();
        return;
      }

      this.render();
      setTimeout(step, interval);
    };

    step();
  }

  private nextTurn() {
    do {
      this.turnIndex = (this.turnIndex + 1) % this.turnOrder.length;
    } while (!this.marbles[this.turn].alive);
  }

  private checkCollision(marble: Marble): boolean {
    if (!marble.lion) {
      const targetHole = this.holes[marble.hole];

      if (collision(targetHole.x, targetHole.y, marble.x, marble.y, HOLE_RADIUS, MARBLE_RADIUS)) {
        this.nextHole(marble);
        return true;
      }
    }

    for (const otherMarble of this.marbles) {
      if (otherMarble.id === marble.id || otherMarble.inHole || !otherMarble.alive) {
        continue;
      }
      if (
        collision(otherMarble.x, otherMarble.y, marble.x, marble.y, MARBLE_RADIUS, MARBLE_RADIUS)
      ) {
        if (marble.lion) {
          otherMarble.alive = false;
          return true;
        }

        if (otherMarble.lion) {
          marble.alive = false;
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
      state: this.state,
    });
  }
}

function collision(x1: number, y1: number, x2: number, y2: number, d1: number, d2: number) {
  const distance = Math.sqrt(Math.pow(x1 - x2, 2) + Math.pow(y1 - y2, 2));
  return distance <= d1 + d2;
}

function randomNumber(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

function clamp(v: number, min: number, max: number) {
  if (v < min) {
    return min;
  }
  if (v > max) {
    return max;
  }
  return v;
}

const MAX_SHOT_SPEED = 24;
const SHOT_FRICTION = 0.94;
const MIN_SHOT_SPEED = 0.35;
const WALL_BOUNCE = 0.72;
const SHOT_FRAME_DURATION = 16;
