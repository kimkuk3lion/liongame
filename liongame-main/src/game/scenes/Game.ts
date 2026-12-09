import { addSoundButton, cue, soundtrack, type Cue } from "../sound";
import { remote, type Payload } from "../remote";
import type { RenderArgs } from "../../system";

import { Scene } from "phaser";
import { System } from "../../system";
import { GameSetup, network, soloGameSetup } from "../network";

// 네온 사이버펑크 구슬 색상
const MARBLE_COLORS = [
  0xff007f,
  0x00f0ff,
  0x39ff14,
  0xffe600,
];
const MARBLE_TEXTURES = ["chii", "hachi", "sagi", "momo"];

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
    this.load.image("chii", "chii.png");
    this.load.image("hachi", "hachi.png");
    this.load.image("sagi", "sagi.png");
    this.load.image("momo", "momo.png");
    this.load.image("latko", "latko.png");
    this.load.image("cursor", "cursor.png");
  }

  create(setup: GameSetup = soloGameSetup()) {
    const online = setup.remote === true;
    const host = online && remote.isHost;
    soundtrack("play");
    addSoundButton(this, 108);
    if (!online || !remote.snapshot?.frame) cue("start");
    let soundId = 0;
    let receivedId = 0;
    const sounds: { id: number; name: Cue }[] = [];
    const lastSound = new Map<Cue, number>();
    const emitSound = (name: Cue) => {
      const now = performance.now();
      if (now - (lastSound.get(name) ?? -Infinity) < 100) return;
      lastSound.set(name, now);
      cue(name);
      if (host) {
        sounds.push({ id: ++soundId, name });
        if (sounds.length > 12) sounds.shift();
      }
    };
    let hostReady = false;
    let remoteOff: (() => void) | undefined;
    let syncTimer: ReturnType<typeof setInterval> | undefined;
    let latestRender: RenderArgs | undefined;
    let seq = remote.snapshot?.frame?.seq ?? 0;
    let token = remote.snapshot?.frame?.token ?? 0;
    let lastTurn = -1;
    let resultTitle = '';
    let publishing = false;
    let shotPending = false;
    const connectionText = this.add.text(410, 205, '', { fontSize: '16px', color: '#ffcc00', align: 'center', wordWrap: { width: 320 } }).setOrigin(0.5).setDepth(250);
    const authority = () => !online || (host && hostReady && remote.healthy && remote.snapshot?.meta.session === remote.session);
    // 배경
    const bg = this.add.graphics();
    bg.fillGradientStyle(
      0x2b1055,
      0x2b1055,
      0x7597de,
      0x7597de,
      1
    );
    bg.fillRect(0, 0, this.scale.width, this.scale.height);
    bg.setDepth(-10);

    const marbleImages: Phaser.GameObjects.Image[] = [];
    const holeImages: Phaser.GameObjects.Image[] = [];
    const marbleNameTexts: Phaser.GameObjects.Text[] = [];
    const marbleLabelTexts: Phaser.GameObjects.Text[] = [];

    // 추가된 그래픽 객체
    const obstacleImages: Phaser.GameObjects.Rectangle[] = [];
    const itemImages: Phaser.GameObjects.Arc[] = [];
    const itemLabels: Phaser.GameObjects.Text[] = [];
    const shieldImages: Phaser.GameObjects.Arc[] = [];

    const descriptionText = this.add.text(12, 12, "", {
      fontFamily: "Jua",
      color: "#ffffff",
      fontSize: 20,
    });

    const turnOrderLabel = setup.turnOrder
      .map((id) => id + 1)
      .join(" → ");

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

    const powerTrack = this.add
      .rectangle(300, 72, 360, 20, 0x24183c)
      .setDepth(100);

    powerTrack.setStrokeStyle(1, 0x9b6fc1);

    const powerFill = this.add.graphics().setDepth(101);

    const powerText = this.add.text(500, 72, "0%", {
      fontFamily: "Jua",
      color: "#ffffff",
      fontSize: "18px",
    }).setOrigin(0, 0.5).setDepth(100);

    this.add.text(
      300,
      108,
      "← → 조준   ·   ↑ ↓ 미세 조절   ·   Space를 길게 눌러 파워 조절 후 떼면 발사",
      {
        fontFamily: "Jua",
        color: "#e5d7f5",
        fontSize: "15px",
      }
    ).setOrigin(0.5).setDepth(100);

    // 시작 화면 버튼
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

    let aimAngle = -Math.PI / 2;
    let power = 0;
    let powerDirection = 1;
    let isCharging = false;
    let canAim = false;

    let activeMarble:
      | {
          x: number;
          y: number;
          alive: boolean;
          hole: number;
          lion: boolean;
        }
      | undefined;

    let currentTurn = -1;
    let turnTimeRemaining = 15;
    let turnTimerActive = false;
    let botTurn = -1;
    let gameOver = false;

    type MarbleSnapshot = {
      x: number;
      y: number;
      hole: number;
      lion: boolean;
      alive: boolean;
      inHole: boolean;
    };

    let previousMarbles: MarbleSnapshot[] | undefined;
    let previousTurn = -1;
    const playerScores = [0, 0, 0, 0];
    const scoreRows = playerScores.map(() => this.add.graphics().setDepth(90));
    const scoreIndicators = playerScores.map((_, index) =>
      this.add
        .image(30, 0, MARBLE_TEXTURES[index])
        .setDisplaySize(12, 12)
        .setDepth(92)
    );
    const scoreTexts = playerScores.map((_, index) =>
      this.add
        .text(46, 0, `P${index + 1}: 0 / 1,000`, {
          fontFamily: "Jua, sans-serif",
          color: "#ffffff",
          fontSize: "16px",
          fontStyle: "bold",
        })
        .setOrigin(0, 0.5)
        .setDepth(92)
    );

    const scorePanel = this.add.graphics().setPosition(12, 132).setDepth(89);
    scorePanel.fillStyle(0x190f31, 0.78);
    scorePanel.fillRoundedRect(0, 0, 210, 188, 14);
    scorePanel.lineStyle(2, 0x00f0ff, 0.9);
    scorePanel.strokeRoundedRect(1, 1, 208, 186, 13);
    scorePanel.lineStyle(1, 0xff007f, 0.75);
    scorePanel.strokeRoundedRect(4, 4, 202, 180, 11);

    this.add
      .text(24, 148, "목표: 1,000점", {
        fontFamily: "Jua, sans-serif",
        color: "#00f0ff",
        fontSize: "18px",
        fontStyle: "bold",
      })
      .setOrigin(0, 0.5)
      .setDepth(92);

    const updateScoreboard = (
      turn: number,
      marbles: { alive: boolean }[]
    ) => {
      playerScores.forEach((score, index) => {
        const y = 178 + index * 32;
        const row = scoreRows[index];
        row.clear();
        if (index === turn && marbles[index]?.alive) {
          row.fillStyle(MARBLE_COLORS[index], 0.2);
          row.fillRoundedRect(18, y - 13, 196, 27, 8);
          row.lineStyle(1, MARBLE_COLORS[index], 0.8);
          row.strokeRoundedRect(18, y - 13, 196, 27, 8);
        }

        scoreIndicators[index].setY(y);
        scoreIndicators[index].setAlpha(marbles[index]?.alive ? 1 : 0.28);
        scoreTexts[index]
          .setY(y)
          .setText(`${setup.playerNames[index]}: ${score.toLocaleString()} / 1,000`)
          .setAlpha(marbles[index]?.alive ? 1 : 0.35);
      });
    };

    const showResultModal = (
      title: string,
      marbles: {
        id: number;
        alive: boolean;
        lion: boolean;
        hole: number;
      }[]
    ) => {
      if (gameOver) {
        return;
      }

      cue("end");
      resultTitle = title;
      gameOver = true;
      turnTimerActive = false;
      canAim = false;
      isCharging = false;
      botThinkTimer?.remove(false);
      botThinkTimer = undefined;

      const modal = this.add.container(0, 0).setDepth(200);
      const overlay = this.add
        .rectangle(
          this.scale.width / 2,
          this.scale.height / 2,
          this.scale.width,
          this.scale.height,
          0x090711,
          0.82
        )
        .setInteractive();
      const card = this.add.graphics();
      card.fillStyle(0x211638, 0.98);
      card.fillRoundedRect(40, 310, 520, 680, 26);
      card.lineStyle(3, 0x00f0ff, 0.95);
      card.strokeRoundedRect(40, 310, 520, 680, 26);
      card.lineStyle(2, 0xff007f, 0.85);
      card.strokeRoundedRect(46, 316, 508, 668, 22);

      const titleText = this.add
        .text(this.scale.width / 2, 365, title, {
          fontFamily: "Jua, sans-serif",
          color: "#ffffff",
          fontSize: "27px",
          fontStyle: "bold",
          align: "center",
          wordWrap: { width: 470 },
          shadow: { color: "#00f0ff", blur: 10, fill: true },
        })
        .setOrigin(0.5);
      const subtitle = this.add
        .text(this.scale.width / 2, 420, "최종 순위 · 점수 · 상태", {
          fontFamily: "Jua, sans-serif",
          color: "#ff58b8",
          fontSize: "19px",
        })
        .setOrigin(0.5);

      const rankings = [...marbles].sort(
        (a, b) => playerScores[b.id] - playerScores[a.id] || a.id - b.id
      );
      const victor = title.includes("사자") ? marbles.find(m => m.lion && m.alive) : rankings[0];
      if (victor && (setup.localPlayer < 0 || victor.id === setup.localPlayer)) cue("win", 0.36);
      const rows: Phaser.GameObjects.GameObject[] = [];

      rankings.forEach((marble, rank) => {
        const y = 475 + rank * 78;
        const row = this.add.graphics();
        row.fillStyle(0x130d25, 0.92);
        row.fillRoundedRect(70, y - 27, 460, 62, 12);
        row.lineStyle(1, MARBLE_COLORS[marble.id], 0.8);
        row.strokeRoundedRect(70, y - 27, 460, 62, 12);

        const indicator = this.add
          .circle(94, y + 4, 9, MARBLE_COLORS[marble.id])
          .setAlpha(marble.alive ? 1 : 0.35);
        const status = marble.alive
          ? marble.lion
            ? "사자"
            : `구멍 ${Math.min(marble.hole + 1, 6)}단계`
          : "탈락";
        const player = this.add.text(
          116,
          y - 17,
          `${rank + 1}위  P${marble.id + 1}`,
          {
            fontFamily: "Jua, sans-serif",
            color: marble.alive ? "#ffffff" : "#8a8492",
            fontSize: "19px",
            fontStyle: "bold",
          }
        );
        const details = this.add.text(
          116,
          y + 5,
          `${playerScores[marble.id].toLocaleString()}점  ·  ${status}`,
          {
            fontFamily: "Jua, sans-serif",
            color: marble.alive ? "#d8c8ed" : "#77717f",
            fontSize: "15px",
          }
        );
        rows.push(row, indicator, player, details);
      });

      const createModalButton = (
        x: number,
        label: string,
        color: number,
        onClick: () => void
      ) => {
        const button = this.add.graphics().setPosition(x - 100, 820);
        button.fillStyle(color, 0.9);
        button.fillRoundedRect(0, 0, 200, 60, 14);
        button.lineStyle(2, 0xffffff, 0.8);
        button.strokeRoundedRect(0, 0, 200, 60, 14);
        button.setInteractive(
          new Phaser.Geom.Rectangle(0, 0, 200, 60),
          Phaser.Geom.Rectangle.Contains
        );
        if (button.input) {
          button.input.cursor = "pointer";
        }
        button.on("pointerdown", () => { cue("click"); this.time.delayedCall(0, onClick); });
        return [
          button,
          this.add
            .text(x, 850, label, {
              fontFamily: "Jua, sans-serif",
              color: "#ffffff",
              fontSize: "20px",
              fontStyle: "bold",
            })
            .setOrigin(0.5),
        ];
      };

      modal.add([
        overlay,
        card,
        titleText,
        subtitle,
        ...rows,
        ...createModalButton(185, "다시 하기", 0x7545a5, () => {
          cleanupForExit();
          if (online) { void remote.leave().catch(() => undefined); this.scene.start("Start"); }
          else this.scene.start("Game", setup);
        }),
        ...createModalButton(415, "시작 화면", 0x553878, () => {
          cleanupForExit();
          this.scene.start("Start");
        }),
      ]);
    };

    const awardPoints = (
      playerIndex: number,
      points: number,
      message: string,
      marble: { x: number; y: number },
      marbles: {
        id: number;
        alive: boolean;
        lion: boolean;
        hole: number;
      }[]
    ) => {
      if (gameOver) {
        return;
      }

      playerScores[playerIndex] += points;
      emitSound("score");
      updateScoreboard(currentTurn, marbles);
      const popup = this.add
        .text(marble.x, marble.y - 28, message, {
          fontFamily: "Jua, sans-serif",
          color: "#ffffff",
          fontSize: "21px",
          fontStyle: "bold",
          stroke: "#ff007f",
          strokeThickness: 4,
          shadow: { color: "#00f0ff", blur: 12, fill: true },
        })
        .setOrigin(0.5)
        .setDepth(130);

      this.tweens.add({
        targets: popup,
        y: marble.y - 100,
        alpha: 0,
        duration: 1000,
        ease: "Cubic.easeOut",
        onComplete: () => popup.destroy(),
      });

      if (playerScores[playerIndex] >= 1000) {
        showResultModal("🏆 포인트 역전 승리! (1,000점 달성)", marbles);
      }
    };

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
      remoteOff?.(); clearInterval(syncTimer); system.dispose();
      if (online) void remote.leave().catch(() => remote.detach());
    };

    startButton.on("pointerdown", () => {
      cue("click");
      cleanupForExit();
      this.scene.start("Start");
    });

    // 파워 색상
    const getPowerColor = () => {
      const red = Math.round(255 + (57 - 255) * power);
      const green = Math.round(255 * power);
      const blue = Math.round(127 + (20 - 127) * power);

      return (red << 16) | (green << 8) | blue;
    };

    // 파워 게이지
    const drawPower = () => {
      const color = getPowerColor();

      powerFill.clear();
      powerFill.fillStyle(color, 1);
      powerFill.fillRoundedRect(120, 64, 360 * power, 16, 8);

      powerText.setText(`${Math.round(power * 100)}%`);

      powerButton?.clear();
      powerButton?.fillStyle(color, 0.18 + power * 0.3);
      powerButton?.fillCircle(42, 42, 42);
      powerButton?.lineStyle(
        3 + power * 4,
        color,
        0.85 + power * 0.15
      );
      powerButton?.strokeCircle(42, 42, 42);
    };

    // 조준선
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

      guideLine.lineStyle(
        3 + power * 5,
        color,
        0.8 + power * 0.2
      );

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
      latestRender = args;
      if (online && host && args.turn !== lastTurn) { token++; lastTurn = args.turn; }

      if (gameOver) {
        return;
      }

      // 게임 오브젝트 최초 생성
      if (!init) {
        init = true;

        args.marbles.forEach((_, i) => {
          const img = this.add
            .image(0, 0, MARBLE_TEXTURES[i % MARBLE_TEXTURES.length])
            .setDisplaySize(40, 40)
            .setDepth(10);

          marbleImages.push(img);
          marbleNameTexts.push(this.add.text(0, 0, setup.playerNames[i], {
            fontFamily: 'Jua, sans-serif', fontSize: '20px', color: '#ffffff', stroke: '#160b2c', strokeThickness: 4,
          }).setOrigin(0.5, 1).setDepth(13));

          marbleLabelTexts.push(
            this.add
              .text(0, 0, "", {
                color: "#000000",
                fontSize: 40,
                fontStyle: "bold",
              })
              .setDepth(12)
          );

          // 보호막 그래픽
          const shield = this.add
            .circle(0, 0, 22, 0x2196ff, 0.15)
            .setStrokeStyle(3, 0x00f0ff)
            .setDepth(11);

          shield.setVisible(false);
          shieldImages.push(shield);
        });

        // 구멍 번호 정렬
        const numberedHoles = [...args.holes].sort(
          (a, b) => b.y - a.y
        );

        const bottom = numberedHoles[0];
        const second = numberedHoles[1];
        const top = numberedHoles[numberedHoles.length - 1];

        const middleHoles = args.holes
          .filter(
            (hole) =>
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
          const holeImage = this.add
            .image(hole.x, hole.y, "latko")
            .setDepth(0);

          holeImage.setScale(0.08);
          holeImages.push(holeImage);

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

        // 회전 장애물 생성
        args.obstacles.forEach((obstacle) => {
          const image = this.add
            .rectangle(
              obstacle.x,
              obstacle.y,
              obstacle.length,
              obstacle.thickness,
              0x333344
            )
            .setStrokeStyle(3, 0x00f0ff)
            .setDepth(4);

          obstacleImages.push(image);
        });

        // 아이템 생성
        args.items.forEach((item) => {
          const isShield = item.type === "shield";
          const color = isShield ? 0x2196ff : 0xffc107;

          const image = this.add
            .circle(item.x, item.y, 17, color)
            .setStrokeStyle(3, 0xffffff)
            .setDepth(6);

          itemImages.push(image);

          const label = this.add
            .text(
              item.x,
              item.y,
              isShield ? "S" : "P",
              {
                color: "#ffffff",
                fontFamily: "Jua",
                fontSize: "18px",
                fontStyle: "bold",
              }
            )
            .setOrigin(0.5)
            .setDepth(7);

          itemLabels.push(label);
        });
      }

      if (previousMarbles && (!online || host)) {
        for (let i = 0; i < args.marbles.length; i += 1) {
          const marble = args.marbles[i];
          const previous = previousMarbles[i];
          if (!marble || !previous) {
            continue;
          }

          if (previousTurn >= 0 && i !== previousTurn) {
            const wasDisplaced =
              previous.alive &&
              marble.alive &&
              Math.hypot(marble.x - previous.x, marble.y - previous.y) > 8;
            const attacker = args.marbles[previousTurn];
            if (wasDisplaced && attacker) {
              awardPoints(
                previousTurn,
                40,
                "+40 알까기!",
                attacker,
                args.marbles
              );
            }
          }

          if (previous.alive && !marble.alive && previousTurn >= 0) {
            const attacker = args.marbles[previousTurn];
            if (attacker) {
              awardPoints(
                previousTurn,
                75,
                "+75 킬!",
                attacker,
                args.marbles
              );
            }
          }

          if (!previous.lion && marble.lion) {
            awardPoints(
              i,
              75,
              "+75 사자 변신!",
              marble,
              args.marbles
            );
          }

          if (marble.hole > previous.hole) {
            const targetHole = args.holes[previous.hole];
            const distanceToHole = targetHole
              ? Math.hypot(previous.x - targetHole.x, previous.y - targetHole.y)
              : Number.POSITIVE_INFINITY;
            let distanceToOpponent = Number.POSITIVE_INFINITY;

            args.marbles.forEach((other, otherIndex) => {
              const previousOther = previousMarbles?.[otherIndex];
              if (
                otherIndex !== i &&
                other.alive &&
                previousOther?.alive &&
                !previousOther.inHole
              ) {
                distanceToOpponent = Math.min(
                  distanceToOpponent,
                  Math.hypot(previous.x - previousOther.x, previous.y - previousOther.y)
                );
              }
            });

            const hitOpponent =
              distanceToOpponent <= 50 &&
              distanceToOpponent < distanceToHole;
            if (hitOpponent) {
              awardPoints(i, 60, "+60 명중!", marble, args.marbles);
            } else if (distanceToHole <= 56) {
              awardPoints(i, 100, "+100 구멍 통과!", marble, args.marbles);
            }
          }

          if (gameOver) {
            break;
          }
        }
      }

      updateScoreboard(args.turn, args.marbles);
      previousMarbles = args.marbles.map((marble) => ({
        x: marble.x,
        y: marble.y,
        hole: marble.hole,
        lion: marble.lion,
        alive: marble.alive,
        inHole: marble.inHole,
      }));
      previousTurn = args.turn;

      if (gameOver) {
        return;
      }

      const survivors = args.marbles.filter((marble) => marble.alive);
      if ((!online || host) && survivors.length === 1 && survivors[0]?.lion) {
        showResultModal(
          "👑 사자 승리! (상대 전원 탈락)",
          args.marbles
        );
        return;
      }

      // 현재 턴 표시
      const activeName =
        `${args.turn + 1}번 · ${setup.playerNames[args.turn]}`;

      descriptionText.setText(
        `${activeName}\n상태: ${args.state}`
      );

      if (currentTurn !== args.turn) {
        if ((!online || hostReady || !host) && (setup.localPlayer < 0 ? setup.playerKinds[args.turn] === "human" : args.turn === setup.localPlayer)) cue("turn");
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

      canAim =
        isIdle && (!online || (remote.healthy && !shotPending)) &&
        currentPlayerIsLocal &&
        setup.playerKinds[args.turn] === "human";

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

      // 구슬 표시
      args.marbles.forEach((marble, i) => {
        const myTurn = i === args.turn;

        if (myTurn) {
          activeMarble = marble;

          holeImages.forEach((hole, holeIndex) => {
            const targetHole = holeIndex === marble.hole;
            hole.setAlpha(targetHole ? 0.9 : 0.3);
          });
        }

        const img = marbleImages[i];
        const txt = marbleLabelTexts[i];
        const shield = shieldImages[i];

        marbleNameTexts[i].setPosition(marble.x, marble.y - 22).setVisible(marble.alive);
        img.setPosition(marble.x, marble.y);

        txt.setPosition(marble.x - 13, marble.y - 17);
        txt.setText(`${marble.id + 1}`);

        img.setAlpha(marble.alive ? 1 : 0);
        txt.setAlpha(
          marble.alive ? (myTurn ? 1 : 0.3) : 0
        );

        // 보호막 표시
        shield.setPosition(marble.x, marble.y);
        shield.setVisible(
          marble.alive && marble.shield
        );

        // 파워 아이템 보유 시 번호를 노란색으로 표시
        txt.setColor(
          marble.power ? "#ffcc00" : "#000000"
        );
      });

      // 장애물 위치와 회전 표시
      args.obstacles.forEach((obstacle, i) => {
        const image = obstacleImages[i];

        image.setPosition(obstacle.x, obstacle.y);
        image.setRotation(obstacle.angle);
      });

      // 아이템 표시
      args.items.forEach((item, i) => {
        itemImages[i].setVisible(item.active);
        itemLabels[i].setVisible(item.active);
      });

      // 조준선 표시
      if (activeMarble?.alive && canAim) {
        drawAim(activeMarble.x, activeMarble.y);
      } else {
        guideLine.clear();
      }

      // AI 플레이어
      if (
        isIdle &&
        setup.playerKinds[args.turn] === "bot" &&
        botTurn !== args.turn
      ) {
        botTurn = args.turn;

        descriptionText.setText(
          `${activeName}\n상태: AI 조준 중`
        );

        botThinkTimer = this.time.delayedCall(1000, () => {
          if (
            currentTurn !== args.turn ||
            !turnTimerActive
          ) {
            return;
          }

          const marble = args.marbles[args.turn];

          if (!marble?.alive) {
            system.passTurn();
            return;
          }

          let target:
            | { x: number; y: number }
            | undefined;

          if (!marble.lion) {
            target = args.holes[marble.hole];
          } else {
            target = args.marbles
              .filter(
                (other) =>
                  other.alive &&
                  !other.inHole &&
                  other.id !== marble.id
              )
              .sort(
                (a, b) =>
                  Math.hypot(
                    a.x - marble.x,
                    a.y - marble.y
                  ) -
                  Math.hypot(
                    b.x - marble.x,
                    b.y - marble.y
                  )
              )[0];
          }

          if (!target) {
            system.passTurn();
            return;
          }

          const distance = Math.hypot(
            target.x - marble.x,
            target.y - marble.y
          );

          const angle = Math.atan2(
            target.y - marble.y,
            target.x - marble.x
          );

          const shotPower = Phaser.Math.Clamp(
            distance / 400,
            0.2,
            1
          );

          turnTimerActive = false;
          shoot(angle, shotPower);
        });
      }
    }, emitSound);

    // 온라인 멀티플레이 발사 동기화
    if (setup.roomCode && !online) {
      shotSubscription = network.subscribeToShots(
        setup.roomCode,
        (action) => {
          if (
            action.playerIndex !== setup.localPlayer &&
            action.playerIndex === currentTurn &&
            turnTimerActive
          ) {
            turnTimerActive = false;

            system.shootMarble(
              action.angle,
              action.power
            );
          }
        }
      );
    }

    // 발사 함수
    const shoot = (angle: number, shotPower: number) => {
      if (online) {
        if (shotPending) return;
        shotPending = true; canAim = false;
        void remote.shoot(angle, shotPower).catch(e => { shotPending = false; connectionText.setText(e.message); });
        return;
      }
      if (
        setup.roomCode &&
        setup.playerKinds[currentTurn] === "human"
      ) {
        network.publishShot(setup.roomCode, {
          playerIndex: currentTurn,
          angle,
          power: shotPower,
        });
      }

      system.shootMarble(angle, shotPower);
    };

    const publishState = async () => {
      if (!online || !host || !hostReady || !latestRender || publishing || !remote.healthy) return;
      publishing = true;
      const payload: Payload = { sounds, render: latestRender, scores: playerScores, result: resultTitle, remaining: turnTimeRemaining, simulation: system.snapshot() };
      try {
        await remote.publish({ seq: ++seq, token, turn: latestRender.turn,
          idle: latestRender.state === '대기 중' && !gameOver,
          payload: JSON.stringify(payload), session: remote.session });
      } catch (e) { hostReady = false; connectionText.setText('동기화 실패: 재접속하세요. ' + String(e)); }
      finally { publishing = false; }
    };
    if (online) {
      const apply = (payload: Payload, initial = false) => {
        for (const event of payload.sounds ?? []) {
          if (!initial && event.id > receivedId) cue(event.name);
          receivedId = Math.max(receivedId, event.id);
        }
        payload.scores.forEach((value, i) => { playerScores[i] = value; });
        turnTimeRemaining = payload.remaining;
        system.applyRemote(payload.render);
        turnTimeRemaining = payload.remaining;
        if (payload.result) showResultModal(payload.result, payload.render.marbles);
      };
      remoteOff = remote.subscribe(room => {
        if (room.meta.phase === 'closed') { hostReady = false; canAim = false; connectionText.setText('방이 종료되었습니다. 시작 화면으로 돌아가세요.'); return; }
        if (!host && room.frame && room.frame.seq > seq) {
          seq = room.frame.seq; token = room.frame.token; shotPending = false;
          apply(JSON.parse(room.frame.payload) as Payload);
        }
      });
      if (host) {
        void (async () => {
          await remote.claimHost();
          const frame = remote.snapshot?.frame;
          if (frame) {
            const saved = JSON.parse(frame.payload) as Payload;
            soundId = Math.max(0, ...(saved.sounds ?? []).map(e => e.id));
            system.restore(saved.simulation);
            saved.scores.forEach((v, i) => { playerScores[i] = v; });
            turnTimeRemaining = saved.remaining; lastTurn = saved.render.turn;
            resultTitle = saved.result;
          }
          hostReady = true; system.render();
          if (frame) {
            const saved = JSON.parse(frame.payload) as Payload;
            turnTimeRemaining = saved.remaining;
            if (saved.result) showResultModal(saved.result, saved.render.marbles);
          }
          await publishState();
          await remote.commands(command => {
            const member = remote.snapshot?.slots?.[currentTurn];
            if (!authority() || gameOver || command.token !== token || command.uid !== member?.uid || latestRender?.state !== '대기 중') return;
            token++; shotPending = false;
            system.shootMarble(command.angle, command.power);
            void publishState();
          });
        })().catch(e => connectionText.setText(String(e)));
      } else if (remote.snapshot?.frame) apply(JSON.parse(remote.snapshot.frame.payload) as Payload, true);
      syncTimer = setInterval(() => {
        if (!remote.healthy) { canAim = false; connectionText.setText('연결 대기 중 · 호스트 복귀 시 계속됩니다'); }
        else if (host && remote.snapshot?.meta.session !== remote.session) { canAim = false; connectionText.setText('다른 창에서 호스트가 재접속했습니다.'); }
        else connectionText.setText(remote.error || `온라인 · ${Object.values(remote.snapshot?.presence ?? {}).filter(p => p.online && Date.now() - p.at < 12000).length}/4 연결`);
        void publishState();
      }, 100);
    } else system.render();

    // 키보드 조작
    const keyboard = this.input.keyboard;
    const cursors = keyboard?.createCursorKeys();

    // 파워 충전 시작
    const beginCharging = () => {
      if (!canAim || isCharging) {
        return;
      }

      isCharging = true;
      power = 0;
      powerDirection = 1;

      drawPower();
    };

    // 파워 충전 종료 및 발사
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

    // 조준 버튼 디자인
    const drawAimButton = (
      button: Phaser.GameObjects.Graphics,
      color: number
    ) => {
      button.clear();

      button.fillStyle(color, 0.24);
      button.fillRoundedRect(0, 0, 58, 58, 18);

      button.lineStyle(2, color, 0.9);
      button.strokeRoundedRect(0, 0, 58, 58, 18);
    };

    // 조준 버튼 생성
    const createAimButton = (
      x: number,
      label: string,
      color: number
    ) => {
      const button = this.add
        .graphics()
        .setPosition(
          x - 29,
          this.scale.height - 77
        )
        .setDepth(110);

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

    leftAimButton = createAimButton(
      43,
      "◀",
      0xff007f
    );

    rightAimButton = createAimButton(
      113,
      "▶",
      0x00f0ff
    );

    // 파워 버튼
    const powerButtonX = this.scale.width - 55;
    const powerButtonY = this.scale.height - 52;

    powerButton = this.add
      .graphics()
      .setPosition(
        this.scale.width - 97,
        this.scale.height - 94
      )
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

    // 터치 조준 버튼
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

    const releaseAimPointer = (
      pointer: Phaser.Input.Pointer
    ) => {
      const direction = touchAimPresses.get(pointer.id);

      if (!direction) {
        return;
      }

      touchAimPresses.delete(pointer.id);

      (
        direction === "left"
          ? leftAimButton
          : rightAimButton
      )?.setAlpha(1);
    };

    // 터치 파워 버튼
    const onPowerPointerDown = (
      pointer: Phaser.Input.Pointer
    ) => {
      if (
        !canAim ||
        virtualPowerPointerId !== undefined
      ) {
        return;
      }

      virtualPowerPointerId = pointer.id;
      beginCharging();
    };

    const onPowerPointerOut = (
      pointer: Phaser.Input.Pointer
    ) => {
      if (virtualPowerPointerId !== pointer.id) {
        return;
      }

      virtualPowerPointerId = undefined;
      finishCharging(false);
    };

    const onPointerUp = (
      pointer: Phaser.Input.Pointer
    ) => {
      releaseAimPointer(pointer);

      if (virtualPowerPointerId === pointer.id) {
        virtualPowerPointerId = undefined;
        finishCharging(true);
      }
    };

    leftAimButton.on(
      "pointerdown",
      onAimPointerDown("left", leftAimButton)
    );

    leftAimButton.on(
      "pointerout",
      releaseAimPointer
    );

    rightAimButton.on(
      "pointerdown",
      onAimPointerDown("right", rightAimButton)
    );

    rightAimButton.on(
      "pointerout",
      releaseAimPointer
    );

    powerButton.on(
      "pointerdown",
      onPowerPointerDown
    );

    powerButton.on(
      "pointerout",
      onPowerPointerOut
    );

    this.input.on("pointerup", onPointerUp);
    this.input.on("pointerupoutside", onPointerUp);

    // 스페이스바 조작
    const onSpaceDown = () => beginCharging();
    const onSpaceUp = () => finishCharging(true);

    keyboard?.on("keydown-SPACE", onSpaceDown);
    keyboard?.on("keyup-SPACE", onSpaceUp);

    // 매 프레임 업데이트
    this.events.on(
      "update",
      (_time: number, delta: number) => {
      if (gameOver) {
        return;
      }

        // 장애물 회전 업데이트
        // 조준 가능 여부와 관계없이 계속 실행
        if (authority()) system.update(Math.min(delta, 100));

        // 턴 타이머
        if (turnTimerActive && (!online || remote.healthy)) {
          turnTimeRemaining = Math.max(
            0,
            turnTimeRemaining - (authority() ? delta / 1000 : 0)
          );

          turnTimerText.setText(
            `${Math.ceil(turnTimeRemaining)}`
          );

          if (turnTimeRemaining <= 5) {
            turnTimerText.setColor("#ff3355");

            turnTimerText.setAlpha(
              Math.floor(_time / 250) % 2 === 0
                ? 1
                : 0.35
            );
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

            if (authority()) system.passTurn();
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

        aimAngle =
          (aimAngle + Math.PI * 2) %
          (Math.PI * 2);

        // 파워 충전
        if (isCharging) {
          power +=
            POWER_CHARGE_RATE *
            seconds *
            powerDirection;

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
          drawAim(
            activeMarble.x,
            activeMarble.y
          );
        }
      }
    );

    // 씬 종료 시 이벤트 정리
    this.events.once("shutdown", () => {
      cleanupForExit();

      this.input.off("pointerup", onPointerUp);
      this.input.off("pointerupoutside", onPointerUp);

      keyboard?.off("keydown-SPACE", onSpaceDown);
      keyboard?.off("keyup-SPACE", onSpaceUp);
    });
  }
}
