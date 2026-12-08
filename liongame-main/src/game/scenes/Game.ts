import { Scene } from "phaser";
import { System } from "../../system";
import { GameSetup, network, soloGameSetup } from "../network";

// 🎨 네온 사이버펑크 4가지 색상 (혼합 없이 단색 적용)
const MARBLE_COLORS = [
  0xff007f, // 0번 구슬: 핫핑크
  0x00f0ff, // 1번 구슬: 형광 시안
  0x39ff14, // 2번 구슬: 형광 라임
  0xffe600  // 3번 구슬: 네온 옐로우
];
const AIM_ROTATION_SPEED = 1.8;
const FINE_AIM_ROTATION_SPEED = 0.45;
const POWER_CHARGE_RATE = 0.85;
const BASE_AIM_LENGTH = 150;
const POWER_AIM_LENGTH = 420;

export class Game extends Scene {
  constructor() {
    super("Game");
  }

  preload() {
    this.load.setPath("assets");
    this.load.image("marble_red", "marble_red.png");
    this.load.image("marble_green", "marble_green.png");
    this.load.image("latko", "latko.png");
    this.load.image("cursor", "cursor.png");
  }

  create(setup: GameSetup = soloGameSetup()) {
    // 🌌 네온 우주 그라데이션 배경
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x2b1055, 0x2b1055, 0x7597de, 0x7597de, 1);
    bg.fillRect(0, 0, this.scale.width, this.scale.height);
    bg.setDepth(-10);

    const marbleImages: Phaser.GameObjects.Image[] = []; 
    const holeImages: Phaser.GameObjects.Image[] = []; 
    const marbleLabelTexts: Phaser.GameObjects.Text[] = [];
    const marbleNameTexts: Phaser.GameObjects.Text[] = [];
    const descriptionText = this.add.text(12, 12, "", {
      fontFamily: 'Jua',
      color: "#ffffff", 
      fontSize: 20,
    });
    const turnOrderLabel = setup.turnOrder.map((id) => id + 1).join(" → ");
    this.add.text(584, 32, `순서  ${turnOrderLabel}`, {
      fontFamily: "Jua, sans-serif",
      color: "#e5d7f5",
      fontSize: "18px",
    }).setOrigin(1, 0.5);
    const guideLine = this.add.graphics().setDepth(99);
    const turnTimerText = this.add
      .text(300, 32, "15", {
        fontFamily: "Jua",
        color: "#ffffff",
        fontSize: "30px",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(100);

    this.add.text(30, 72, "파워", {
      fontFamily: "Jua",
      color: "#ffffff",
      fontSize: "18px",
    }).setOrigin(0, 0.5).setDepth(100);
    const powerTrack = this.add.rectangle(300, 72, 360, 20, 0x24183c).setDepth(100);
    powerTrack.setStrokeStyle(1, 0x9b6fc1);
    const powerFill = this.add.graphics().setDepth(101);
    const powerText = this.add.text(500, 72, "0%", {
      fontFamily: "Jua",
      color: "#ffffff",
      fontSize: "18px",
    }).setOrigin(0, 0.5).setDepth(100);
    this.add.text(300, 108, "← → 조준   ·   ↑ ↓ 미세 조절   ·   Space를 길게 눌러 파워 조절 후 떼면 발사", {
      fontFamily: "Jua",
      color: "#e5d7f5",
      fontSize: "15px",
    }).setOrigin(0.5).setDepth(100);
    const startButton = this.add
      .graphics()
      .setPosition(this.scale.width - 130, 12)
      .setDepth(120);
    startButton.fillStyle(0x190f31, 0.92);
    startButton.fillRoundedRect(0, 0, 118, 40, 12);
    startButton.lineStyle(2, 0xff007f, 0.95);
    startButton.strokeRoundedRect(2, 2, 114, 36, 10);
    startButton.lineStyle(2, 0x00f0ff, 0.95);
    startButton.strokeRoundedRect(0, 0, 118, 40, 12);
    startButton.setInteractive(
      new Phaser.Geom.Rectangle(0, 0, 118, 40),
      Phaser.Geom.Rectangle.Contains
    );
    if (startButton.input) {
      startButton.input.cursor = "pointer";
    }
    this.add
      .text(this.scale.width - 71, 32, "시작 화면", {
        color: "#ffffff",
        fontFamily: "Jua, sans-serif",
        fontSize: "17px",
        fontStyle: "bold",
        shadow: {
          color: "#00f0ff",
          blur: 8,
          fill: true,
        },
      })
      .setOrigin(0.5)
      .setDepth(121)
      .disableInteractive();
    startButton.on("pointerdown", () => {
      cleanupForExit();
      this.scene.start("Start");
    });

    let aimAngle = -Math.PI / 2;
    let power = 0;
    let powerDirection = 1;
    let isCharging = false;
    let canAim = false;
    let activeMarble: { x: number; y: number; alive: boolean; hole: number; lion: boolean } | undefined;
    let currentTurn = -1;
    let turnTimeRemaining = 15;
    let turnTimerActive = false;
    let botTurn = -1;
    let botThinkTimer: Phaser.Time.TimerEvent | undefined;
    let shotSubscription: (() => void) | undefined;
    let isExitCleanupComplete = false;
    const touchAimPresses = new Map<number, "left" | "right">();
    let virtualPowerPointerId: number | undefined;
    let leftAimButton: Phaser.GameObjects.Graphics | undefined;
    let rightAimButton: Phaser.GameObjects.Graphics | undefined;
    let powerButton: Phaser.GameObjects.Graphics | undefined;

    const cleanupForExit = () => {
      if (isExitCleanupComplete) {
        return;
      }
      isExitCleanupComplete = true;
      botThinkTimer?.remove(false);
      botThinkTimer = undefined;
      turnTimerActive = false;
      canAim = false;
      isCharging = false;
      virtualPowerPointerId = undefined;
      touchAimPresses.clear();
      shotSubscription?.();
      shotSubscription = undefined;
    };

    const getPowerColor = () => {
      const red = Math.round(255 + (57 - 255) * power);
      const green = Math.round(255 * power);
      const blue = Math.round(127 + (20 - 127) * power);
      return (red << 16) | (green << 8) | blue;
    };

    const drawPower = () => {
      const color = getPowerColor();
      powerFill.clear();
      powerFill.fillStyle(color, 1);
      powerFill.fillRoundedRect(120, 64, 360 * power, 16, 8);
      powerText.setText(`${Math.round(power * 100)}%`);
      powerButton?.clear();
      powerButton?.fillStyle(color, 0.18 + power * 0.3);
      powerButton?.fillCircle(42, 42, 42);
      powerButton?.lineStyle(3 + power * 4, color, 0.85 + power * 0.15);
      powerButton?.strokeCircle(42, 42, 42);
    };

    const drawAim = (x: number, y: number) => {
      guideLine.clear();
      if (!canAim) {
        return;
      }

      const color = getPowerColor();
      const directionX = Math.cos(aimAngle);
      const directionY = Math.sin(aimAngle);
      const length = BASE_AIM_LENGTH + POWER_AIM_LENGTH * power;
      const endX = x + directionX * length;
      const endY = y + directionY * length;
      const arrowLength = 14 + power * 8;
      const arrowWidth = 7 + power * 5;

      guideLine.lineStyle(3 + power * 5, color, 0.8 + power * 0.2);
      guideLine.beginPath();
      guideLine.moveTo(x, y);
      guideLine.lineTo(endX, endY);
      guideLine.strokePath();
      guideLine.fillStyle(color, 1);
      guideLine.fillTriangle(
        endX,
        endY,
        endX - directionX * arrowLength - directionY * arrowWidth,
        endY - directionY * arrowLength + directionX * arrowWidth,
        endX - directionX * arrowLength + directionY * arrowWidth,
        endY - directionY * arrowLength - directionX * arrowWidth
      );
    };

    let init = false;
    const system = new System(setup.turnOrder, (args) => {
      if (isExitCleanupComplete) return;
      if (!init) {
        init = true;
        args.marbles.forEach((marble, i) => {
          const img = this.add.image(0, 0, "marble_green").setDepth(1);
          // 💡 setTintFill: 원본 색을 무시하고 네온 색상으로 꽉 채움
          img.setTintFill(MARBLE_COLORS[i % MARBLE_COLORS.length]);
          marbleImages.push(img);

          const name = setup.playerNames[marble.id]?.trim() ||
            `${setup.playerKinds[marble.id] === "bot" ? "봇" : "플레이어"} ${marble.id + 1}`;
          const nameText = this.add.text(0, 0, name.replace(/\s+/g, " "), {
            fontFamily: "Jua, sans-serif",
            fontSize: "18px",
            color: "#ffffff",
            stroke: "#190f31",
            strokeThickness: 4,
            padding: { x: 3, y: 2 },
          }).setOrigin(0.5, 1).setDepth(100).disableInteractive();
          // Keep long names readable without covering adjacent marbles.
          const characters = Array.from(nameText.text);
          while (nameText.width > 120 && characters.length > 1) {
            characters.pop();
            nameText.setText(`${characters.join("")}…`);
          }
          marbleNameTexts.push(nameText);

          marbleLabelTexts.push( 
            this.add
              .text(0, 0, "asdjflkasdjfl", { 
                color: "#000000", // 글자 색상
                fontSize: 40,
                fontStyle: "bold",
              })
              .setDepth(2)
          );
        });

        // 검은색 점 6개의 번호
// 순서: 아래부터 1, 2, 중앙 3, 오른쪽 4, 왼쪽 5, 맨 위 6
const numberedHoles = [...args.holes]
  .sort((a, b) => b.y - a.y);

const bottom = numberedHoles[0];
const second = numberedHoles[1];
const top = numberedHoles[numberedHoles.length - 1];

const middleHoles = args.holes
  .filter((hole) =>
    hole !== bottom &&
    hole !== second && 
    hole !== top
  )
  .sort((a, b) => a.x - b.x);

const holeNumbers = new Map([
  [bottom, 1],
  [second, 2],
  [middleHoles[1], 3],
  [middleHoles[2], 4],
  [middleHoles[0], 5], 
  [top, 6],
]);

args.holes.forEach((hole) => {
  holeImages.push(this.add.image(hole.x, hole.y, "latko")); // 💡 구멍 이미지 추가
  holeImages[holeImages.length - 1].setScale(0.08); // 💡 구멍 이미지 크기 조정

  const number = holeNumbers.get(hole);

  this.add
    .text(hole.x, hole.y, String(number), {
      color: "#631a04", 
      fontSize: "30px",
      fontStyle: "bold",
    })
    .setOrigin(0.5) 
    .setDepth(3);
});
      }

      const activeName = `${args.turn + 1}번 · ${setup.playerNames[args.turn]}`;
      descriptionText.setText(`${activeName}\n상태: ${args.state}`);
      if (currentTurn !== args.turn) {
        currentTurn = args.turn;
        turnTimeRemaining = 15;
        botThinkTimer?.remove(false);
        botThinkTimer = undefined;
        botTurn = -1;
      }
      const currentPlayerIsLocal =
        setup.localPlayer < 0
          ? setup.playerKinds[args.turn] === "human"
          : args.turn === setup.localPlayer;
      const isIdle = args.state === "대기 중";
      turnTimerActive = isIdle;
      canAim = isIdle && currentPlayerIsLocal && setup.playerKinds[args.turn] === "human";
      if (!canAim) {
        touchAimPresses.clear();
        leftAimButton?.setAlpha(1);
        rightAimButton?.setAlpha(1);
        virtualPowerPointerId = undefined;
        if (isCharging) {
          isCharging = false;
          power = 0;
          powerDirection = 1;
          drawPower();
        }
      }

      args.marbles.forEach((marble, i) => {
        const myTurn = i == args.turn;
        if (myTurn) {
          activeMarble = marble;
          holeImages.forEach((hole, hole_i) => {
            const targetHole = hole_i == marble.hole;
            hole.setAlpha(targetHole ? 0.9 : 0.3);
          });
        }
        const img = marbleImages[i];
        img.setX(marble.x);
        img.setY(marble.y);
        img.setAlpha(marble.alive ? 1 : 0);
        // 💡 단색 유지
        img.setTintFill(MARBLE_COLORS[i % MARBLE_COLORS.length]);

        const txt = marbleLabelTexts[i];
        txt.setX(marble.x - 13);
        txt.setY(marble.y - 17); 
        txt.setText(`${marble.id + 1}`); 
        txt.setAlpha(myTurn ? 1 : 0.3); // 💡 내 턴이면 글자 선명, 아니면 흐리게

        const nameText = marbleNameTexts[i];
        const halfWidth = nameText.width / 2;
        // Reserve the top HUD and bottom touch controls, including at the walls.
        nameText.setPosition(
          Phaser.Math.Clamp(marble.x, halfWidth + 8, this.scale.width - halfWidth - 8),
          Phaser.Math.Clamp(
            marble.y - img.displayHeight / 2 - 6,
            124 + nameText.height,
            this.scale.height - 102
          )
        );
        nameText.setVisible(marble.alive);

        if (!marble.alive) {
          img.setAlpha(0);
          txt.setAlpha(0); 
          return;
        }
      });

      if (activeMarble?.alive && canAim) {
        drawAim(activeMarble.x, activeMarble.y);
      } else {
        guideLine.clear();
      }

      if (isIdle && setup.playerKinds[args.turn] === "bot" && botTurn !== args.turn) {
        botTurn = args.turn;
        descriptionText.setText(`${activeName}\n상태: AI 조준 중`);
        botThinkTimer = this.time.delayedCall(1000, () => {
          if (currentTurn !== args.turn || !turnTimerActive) {
            return;
          }
          const marble = args.marbles[args.turn];
          if (!marble?.alive) {
            system.passTurn();
            return;
          }
          let target: { x: number; y: number } | undefined;
          if (!marble.lion) {
            target = args.holes[marble.hole];
          } else {
            target = args.marbles
              .filter((other) => other.alive && !other.inHole && other.id !== marble.id)
              .sort(
                (a, b) =>
                  Math.hypot(a.x - marble.x, a.y - marble.y) -
                  Math.hypot(b.x - marble.x, b.y - marble.y)
              )[0];
          }
          if (!target) {
            system.passTurn();
            return;
          }
          const distance = Math.hypot(target.x - marble.x, target.y - marble.y);
          const angle = Math.atan2(target.y - marble.y, target.x - marble.x);
          const shotPower = Phaser.Math.Clamp(distance / 400, 0.2, 1);
          turnTimerActive = false;
          shoot(angle, shotPower);
        });
      }
    });

    if (setup.roomCode) {
      shotSubscription = network.subscribeToShots(setup.roomCode, (action) => {
        if (
          action.playerIndex !== setup.localPlayer &&
          action.playerIndex === currentTurn &&
          turnTimerActive
        ) {
          turnTimerActive = false;
          system.shootMarble(action.angle, action.power);
        }
      });
    }

    const shoot = (angle: number, shotPower: number) => {
      if (setup.roomCode && setup.playerKinds[currentTurn] === "human") {
        network.publishShot(setup.roomCode, {
          playerIndex: currentTurn,
          angle,
          power: shotPower,
        });
      }
      system.shootMarble(angle, shotPower);
    };

    system.render();

    const keyboard = this.input.keyboard;
    const cursors = keyboard?.createCursorKeys();
    const beginCharging = () => {
      if (!canAim || isCharging) {
        return;
      }
      isCharging = true;
      power = 0;
      powerDirection = 1;
      drawPower();
    };
    const finishCharging = (fire: boolean) => {
      if (!isCharging) {
        return;
      }
      isCharging = false;
      const shotPower = power;
      power = 0;
      powerDirection = 1;
      drawPower();

      if (fire && canAim && shotPower > 0) {
        canAim = false;
        guideLine.clear();
        shoot(aimAngle, shotPower);
      }
    };
    const drawAimButton = (button: Phaser.GameObjects.Graphics, color: number) => {
      button.clear();
      button.fillStyle(color, 0.24);
      button.fillRoundedRect(0, 0, 58, 58, 18);
      button.lineStyle(2, color, 0.9);
      button.strokeRoundedRect(0, 0, 58, 58, 18);
    };
    const createAimButton = (x: number, label: string, color: number) => {
      const button = this.add.graphics().setPosition(x - 29, this.scale.height - 77).setDepth(110);
      drawAimButton(button, color);
      button.setInteractive(
        new Phaser.Geom.Rectangle(0, 0, 58, 58),
        Phaser.Geom.Rectangle.Contains
      );
      this.add
        .text(x, this.scale.height - 48, label, {
          color: "#ffffff",
          fontFamily: "Jua, sans-serif",
          fontSize: "27px",
          fontStyle: "bold",
        })
        .setOrigin(0.5)
        .setDepth(111);
      return button;
    };

    leftAimButton = createAimButton(43, "◀", 0xff007f);
    rightAimButton = createAimButton(113, "▶", 0x00f0ff);
    const powerButtonX = this.scale.width - 55;
    const powerButtonY = this.scale.height - 52;
    powerButton = this.add
      .graphics()
      .setPosition(this.scale.width - 97, this.scale.height - 94)
      .setDepth(110)
      .setInteractive(
        new Phaser.Geom.Rectangle(0, 0, 84, 84),
        Phaser.Geom.Rectangle.Contains
      );
    if (powerButton.input) {
      powerButton.input.cursor = "pointer";
    }
    const powerButtonLabel = this.add
      .text(powerButtonX, powerButtonY, "파워", {
        color: "#ffffff",
        fontFamily: "Jua, sans-serif",
        fontSize: "19px",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(111);
    powerButtonLabel.disableInteractive();
    drawPower();

    const onAimPointerDown = (
      direction: "left" | "right",
      button: Phaser.GameObjects.Graphics
    ) => (pointer: Phaser.Input.Pointer) => {
      if (!canAim) {
        return;
      }
      touchAimPresses.set(pointer.id, direction);
      button.setAlpha(0.72);
    };
    const releaseAimPointer = (pointer: Phaser.Input.Pointer) => {
      const direction = touchAimPresses.get(pointer.id);
      if (!direction) {
        return;
      }
      touchAimPresses.delete(pointer.id);
      (direction === "left" ? leftAimButton : rightAimButton)?.setAlpha(1);
    };
    const onPowerPointerDown = (pointer: Phaser.Input.Pointer) => {
      console.log("[power down]", { canAim, isCharging, turn: currentTurn });
      if (!canAim || virtualPowerPointerId !== undefined) {
        return;
      }
      virtualPowerPointerId = pointer.id;
      beginCharging();
    };
    const onPowerPointerOut = (pointer: Phaser.Input.Pointer) => {
      if (virtualPowerPointerId !== pointer.id) {
        return;
      }
      virtualPowerPointerId = undefined;
      finishCharging(false);
    };
    const onPointerUp = (pointer: Phaser.Input.Pointer) => {
      releaseAimPointer(pointer);
      if (virtualPowerPointerId === pointer.id) {
        virtualPowerPointerId = undefined;
        finishCharging(true);
      }
    };
    leftAimButton.on("pointerdown", onAimPointerDown("left", leftAimButton));
    leftAimButton.on("pointerout", releaseAimPointer);
    rightAimButton.on("pointerdown", onAimPointerDown("right", rightAimButton));
    rightAimButton.on("pointerout", releaseAimPointer);
    powerButton.on("pointerdown", onPowerPointerDown);
    powerButton.on("pointerout", onPowerPointerOut);
    this.input.on("pointerup", onPointerUp);
    this.input.on("pointerupoutside", onPointerUp);

    const onSpaceDown = () => beginCharging();
    const onSpaceUp = () => finishCharging(true);
    keyboard?.on("keydown-SPACE", onSpaceDown);
    keyboard?.on("keyup-SPACE", onSpaceUp);

    this.events.on("update", (_time: number, delta: number) => {
      if (turnTimerActive) {
        turnTimeRemaining = Math.max(0, turnTimeRemaining - delta / 1000);
        turnTimerText.setText(`${Math.ceil(turnTimeRemaining)}`);
        if (turnTimeRemaining <= 5) {
          turnTimerText.setColor("#ff3355");
          turnTimerText.setAlpha(Math.floor(_time / 250) % 2 === 0 ? 1 : 0.35);
        } else {
          turnTimerText.setColor("#ffffff");
          turnTimerText.setAlpha(1);
        }
        if (turnTimeRemaining === 0) {
          turnTimerActive = false;
          botThinkTimer?.remove(false);
          botThinkTimer = undefined;
          isCharging = false;
          canAim = false;
          system.passTurn();
        }
      }

      if (!canAim) {
        return;
      }

      const seconds = delta / 1000;
      const leftHeld =
        cursors?.left.isDown ||
        [...touchAimPresses.values()].includes("left");
      const rightHeld =
        cursors?.right.isDown ||
        [...touchAimPresses.values()].includes("right");
      if (leftHeld) {
        aimAngle -= AIM_ROTATION_SPEED * seconds;
      }
      if (rightHeld) {
        aimAngle += AIM_ROTATION_SPEED * seconds;
      }
      if (cursors?.up.isDown) {
        aimAngle -= FINE_AIM_ROTATION_SPEED * seconds;
      }
      if (cursors?.down.isDown) {
        aimAngle += FINE_AIM_ROTATION_SPEED * seconds;
      }
      aimAngle = (aimAngle + Math.PI * 2) % (Math.PI * 2);

      if (isCharging) {
        power += POWER_CHARGE_RATE * seconds * powerDirection;
        if (power >= 1) {
          power = 1;
          powerDirection = -1;
        } else if (power <= 0) {
          power = 0;
          powerDirection = 1;
        }
        drawPower();
      }

      if (activeMarble?.alive) {
        drawAim(activeMarble.x, activeMarble.y);
      }
    });

    this.events.once("shutdown", () => {
      cleanupForExit();
      this.input.off("pointerup", onPointerUp);
      this.input.off("pointerupoutside", onPointerUp);
      keyboard?.off("keydown-SPACE", onSpaceDown);
      keyboard?.off("keyup-SPACE", onSpaceUp);
    });
  }
}