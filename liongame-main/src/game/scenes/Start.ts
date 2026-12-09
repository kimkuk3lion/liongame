import { addSoundButton, cue, soundtrack } from "../sound";
import { remote } from "../remote";
import { Scene } from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "../../constants";
import {
  GameSetup,
  matchmakingGameSetup,
  network,
  soloGameSetup,
} from "../network";

import { requestNicknames } from "../nickname";

const TUTORIAL_PAGES = [
  {
    title: "조작 방법",
    body: "← → 방향키로 조준하고 ↑ ↓로 미세 조절합니다.\n스페이스바를 길게 눌러 힘을 모으고\n손을 떼면 구슬이 발사됩니다.\n모바일은 ◀ ▶ 버튼과 파워 버튼을 사용하세요.",
  },
  {
    title: "승리 목표",
    body: "4명이 순서대로 구슬을 튕겨 1번 출발 구멍부터\n6번 사자구멍까지 7개 경로\n(1→2→3→4→3→5→3→6)을 먼저 통과하면 '사자'가 됩니다.",
  },
  {
    title: "공격과 알까기",
    body: "필드의 다른 구슬을 맞추면 내 구슬은 다음 목표 구멍으로\n직행하고, 맞은 상대 구슬을 한 번 더 '알까기'로\n멀리 날릴 수 있습니다.\n(구멍 안 구슬은 안전지대)",
  },
  {
    title: "사자 모드",
    body: "'사자'가 된 후 필드의 다른 구슬들을 맞춰\n모두 탈락(킬)시키면 최종 승리합니다.\n\n사자 변신 후 상대를 모두 탈락시키면 승리하며,\n변신에 실패해도 구멍 통과와 명중·알까기 콤보 등으로\n먼저 1,000점을 달성하면 역전 승리할 수 있습니다.",
  },
];

export class Start extends Scene {
  constructor() {
    super("Start");
  }

  create() {
    soundtrack("menu");
    addSoundButton(this, 75);
    const background = this.add.graphics();
    background.fillGradientStyle(0x160b2c, 0x160b2c, 0x32105b, 0x32105b, 1);
    background.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);

    const glow = this.add.graphics();
    glow.fillStyle(0xff007f, 0.1);
    glow.fillCircle(300, 555, 230);
    glow.fillStyle(0x00f0ff, 0.08);
    glow.fillCircle(300, 555, 160);

    const panel = this.add.graphics();
    panel.fillStyle(0x211638, 0.96);
    panel.fillRoundedRect(36, 145, GAME_WIDTH - 72, 1010, 34);
    panel.lineStyle(2, 0x7545a5, 0.9);
    panel.strokeRoundedRect(36, 145, GAME_WIDTH - 72, 1010, 34);

    this.add
      .text(GAME_WIDTH / 2, 225, "LION MARBLE", {
        color: "#00f0ff",
        fontFamily: "Jua, sans-serif",
        fontSize: "22px",
        letterSpacing: 6,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 330, "사자 구슬 게임", {
        color: "#ffffff",
        fontFamily: "Jua, sans-serif",
        fontSize: "58px",
        fontStyle: "bold",
        stroke: "#9b32e8",
        strokeThickness: 3,
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 410, "굴려라! 피하고! 살아남아라!", {
        color: "#ff58b8",
        fontFamily: "Jua, sans-serif",
        fontSize: "25px",
      })
      .setOrigin(0.5);

    const board = this.add.graphics();
    board.lineStyle(5, 0x75518f, 0.8);
    board.beginPath();
    board.moveTo(175, 650);
    board.lineTo(300, 570);
    board.lineTo(425, 650);
    board.moveTo(300, 570);
    board.lineTo(300, 500);
    board.strokePath();

    board.fillStyle(0x090711, 1);
    board.fillCircle(300, 570, 48);
    board.lineStyle(5, 0x00f0ff, 0.9);
    board.strokeCircle(300, 570, 48);

    const marbleColors = [0xff007f, 0x00f0ff, 0x39ff14, 0xffe600];
    const marbles = [
      { x: 175, y: 650 },
      { x: 425, y: 650 },
      { x: 300, y: 500 },
      { x: 300, y: 735 },
    ];

    marbles.forEach((marble, index) => {
      board.fillStyle(marbleColors[index], 0.18);
      board.fillCircle(marble.x, marble.y, 43);
      board.fillStyle(marbleColors[index], 1);
      board.fillCircle(marble.x, marble.y, 27);
      board.fillStyle(0xffffff, 0.75);
      board.fillCircle(marble.x - 8, marble.y - 9, 7);
    });

    this.add
      .text(GAME_WIDTH / 2, 850, "게임을 시작하거나 게임 설명을 확인하세요.", {
        color: "#c5b7d8",
        fontFamily: "Jua, sans-serif",
        fontSize: "22px",
      })
      .setOrigin(0.5);

    const createButton = (
      x: number,
      y: number,
      width: number,
      height: number,
      label: string,
      fillColor: number,
      textColor: string,
      onClick: () => void
    ) => {
      const button = this.add.graphics();
      const drawButton = (color: number) => {
        button.clear();
        button.fillStyle(color, 1);
        button.fillRoundedRect(0, 0, width, height, 18);
      };
      drawButton(fillColor);
      button.setPosition(x - width / 2, y - height / 2);
      button.setInteractive(
        new Phaser.Geom.Rectangle(0, 0, width, height),
        Phaser.Geom.Rectangle.Contains
      );
      button.on("pointerover", () => drawButton(0x75ff79));
      button.on("pointerout", () => drawButton(fillColor));
      // Defer UI replacement until Phaser finishes dispatching this pointer event.
      button.on("pointerdown", () => { cue("click"); this.time.delayedCall(0, onClick); });

      this.add
        .text(x, y, label, {
          color: textColor,
          fontFamily: "Jua, sans-serif",
          fontSize: "28px",
          fontStyle: "bold",
        })
        .setOrigin(0.5);
    };

    let tutorialOpen = false;
    let pageIndex = 0;
    let tutorialContainer: Phaser.GameObjects.Container | undefined;
    let pageTitle: Phaser.GameObjects.Text | undefined;
    let pageIndicator: Phaser.GameObjects.Text | undefined;
    let pageBody: Phaser.GameObjects.Text | undefined;
    let previousButton: Phaser.GameObjects.Graphics | undefined;
    let nextButton: Phaser.GameObjects.Graphics | undefined;
    let modeContainer: Phaser.GameObjects.Container | undefined;
    let roomSubscription: (() => void) | undefined;
    let matchSubscription: (() => void) | undefined;
    let matchTimer: Phaser.Time.TimerEvent | undefined;
    let roomCodeKeyHandler: ((event: KeyboardEvent) => void) | undefined;
    let practiceKeyDownHandler: (() => void) | undefined;
    let practiceKeyUpHandler: (() => void) | undefined;
    let practiceUpdateHandler: ((_time: number, delta: number) => void) | undefined;
    let tutorialButtons: Phaser.GameObjects.Graphics[] = [];

    const clearModeUI = () => {
      roomSubscription?.();
      roomSubscription = undefined;
      matchSubscription?.();
      matchSubscription = undefined;
      matchTimer?.remove(false);
      matchTimer = undefined;
      if (roomCodeKeyHandler) {
        this.input.keyboard?.off("keydown", roomCodeKeyHandler);
        roomCodeKeyHandler = undefined;
      }
      if (practiceKeyDownHandler) {
        this.input.keyboard?.off("keydown-SPACE", practiceKeyDownHandler);
        practiceKeyDownHandler = undefined;
      }
      if (practiceKeyUpHandler) {
        this.input.keyboard?.off("keyup-SPACE", practiceKeyUpHandler);
        practiceKeyUpHandler = undefined;
      }
      if (practiceUpdateHandler) {
        this.events.off("update", practiceUpdateHandler);
        practiceUpdateHandler = undefined;
      }
      modeContainer?.destroy(true);
      modeContainer = undefined;
    };

    const launchGame = (setup: GameSetup) => {
      clearModeUI();
      this.scene.start("Game", setup);
    };

    const createModeButton = (
      x: number,
      y: number,
      label: string,
      color: number,
      onClick: () => void,
      width = 390,
      height = 82
    ) => {
      if (!modeContainer) {
        return;
      }
      const button = this.add.graphics();
      const drawButton = (fillColor: number) => {
        button.clear();
        button.fillStyle(fillColor, 1);
        button.fillRoundedRect(0, 0, width, height, 18);
      };
      drawButton(color);
      button.setPosition(x - width / 2, y - height / 2);
      button.setInteractive(
        new Phaser.Geom.Rectangle(0, 0, width, height),
        Phaser.Geom.Rectangle.Contains
      );
      button.on("pointerover", () => drawButton(0x75ff79));
      button.on("pointerout", () => drawButton(color));
      // Defer UI replacement until Phaser finishes dispatching this pointer event.
      button.on("pointerdown", () => { cue("click"); this.time.delayedCall(0, onClick); });
      const text = this.add
        .text(x, y, label, {
          color: "#ffffff",
          fontFamily: "Jua, sans-serif",
          fontSize: "27px",
          fontStyle: "bold",
        })
        .setOrigin(0.5);
      modeContainer.add([button, text]);
    };

    const createModePanel = (title: string, subtitle: string) => {
      clearModeUI();
      modeContainer = this.add.container(0, 0).setDepth(150);
      const overlay = this.add
        .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x090711, 0.78)
        .setInteractive();
      const card = this.add.graphics();
      card.fillStyle(0x211638, 1);
      card.fillRoundedRect(38, 315, 524, 720, 30);
      card.lineStyle(2, 0x7545a5, 1);
      card.strokeRoundedRect(38, 315, 524, 720, 30);
      const heading = this.add
        .text(GAME_WIDTH / 2, 390, title, {
          color: "#00f0ff",
          fontFamily: "Jua, sans-serif",
          fontSize: "37px",
          fontStyle: "bold",
        })
        .setOrigin(0.5);
      const caption = this.add
        .text(GAME_WIDTH / 2, 445, subtitle, {
          color: "#c5b7d8",
          fontFamily: "Jua, sans-serif",
          fontSize: "19px",
          align: "center",
          wordWrap: { width: 450 },
        })
        .setOrigin(0.5);
      modeContainer.add([overlay, card, heading, caption]);
    };

    let soloNames: string[] = [];
    let nickname = "";
    const withNickname = (next: () => void) => requestNicknames(
      this, ["내 닉네임"], [nickname], ([name]) => {
        nickname = name;
        next();
      }
    );
    const showModeMenu = () => {
      createModePanel("게임 모드 선택", "원하는 방식으로 사자 구슬 게임을 시작하세요.");
      createModeButton(300, 485, "봇 연습 (오프라인)", 0x553878, () => launchGame(matchmakingGameSetup(1, nickname)), 300, 40);
      createModeButton(300, 555, "솔로", 0x39d353, () => {
        requestNicknames(this, ["1번 · 치이카와", "2번 · 하치와레", "3번 · 우사기", "4번 · 모몽가"], soloNames, (names) => {
          soloNames = names;
          launchGame(soloGameSetup(names));
        });
      });
      createModeButton(300, 665, "방 만들기", 0x7545a5, () => {
        withNickname(() => void openOnline("create"));
      });
      createModeButton(300, 775, "방 찾기", 0x553878, () => withNickname(() => void openOnline("join")));
      createModeButton(300, 885, "랜덤 매칭", 0xff007f, () => withNickname(() => void openOnline("match")));
      createModeButton(300, 990, "돌아가기", 0x553878, clearModeUI, 250, 64);
    };

    const showRoomSearch = () => {
      createModePanel("방 찾기", "친구에게 받은 6자리 방 코드를 입력하세요.");
      let roomCode = "";
      let fieldFocused = false;
      const field = this.add.graphics();
      const drawField = () => {
        field.clear();
        field.fillStyle(0x160b2c, 1);
        field.fillRoundedRect(0, 0, 390, 76, 14);
        field.lineStyle(2, fieldFocused ? 0x00f0ff : 0x7545a5, 1);
        field.strokeRoundedRect(0, 0, 390, 76, 14);
      };
      drawField();
      field.setPosition(105, 570);
      field.setInteractive(
        new Phaser.Geom.Rectangle(0, 0, 390, 76),
        Phaser.Geom.Rectangle.Contains
      );
      const valueText = this.add
        .text(GAME_WIDTH / 2, 608, "방 코드 입력", {
          color: "#a996c0",
          fontFamily: "Jua, sans-serif",
          fontSize: "27px",
          letterSpacing: 4,
        })
        .setOrigin(0.5);
      const errorText = this.add
        .text(GAME_WIDTH / 2, 825, "", {
          color: "#ff58b8",
          fontFamily: "Jua, sans-serif",
          fontSize: "19px",
          align: "center",
        })
        .setOrigin(0.5);
      modeContainer?.add([field, valueText, errorText]);

      const joinRoom = () => {
        try {
          const playerIndex = network.joinRoom(roomCode.trim());
          showRoomLobby(roomCode.trim().toUpperCase(), playerIndex);
        } catch (error) {
          errorText.setText(error instanceof Error ? error.message : "방에 입장할 수 없습니다.");
        }
      };
      field.on("pointerdown", () => {
        fieldFocused = true;
        drawField();
        valueText.setColor("#ffffff");
      });
      roomCodeKeyHandler = (event: KeyboardEvent) => {
        if (!fieldFocused) {
          return;
        }
        if (event.key === "Backspace") {
          roomCode = roomCode.slice(0, -1);
        } else if (event.key === "Enter") {
          joinRoom();
          return;
        } else if (/^[a-zA-Z0-9]$/.test(event.key) && roomCode.length < 6) {
          roomCode += event.key.toUpperCase();
        } else {
          return;
        }
        valueText.setText(roomCode || "방 코드 입력");
        valueText.setColor(roomCode ? "#ffffff" : "#a996c0");
        errorText.setText("");
      };
      this.input.keyboard?.on("keydown", roomCodeKeyHandler);
      createModeButton(300, 730, "입장", 0x39d353, joinRoom, 250, 72);
      createModeButton(300, 945, "뒤로", 0x553878, showModeMenu, 250, 64);
    };

    const showRoomLobby = (code: string, localPlayer: number) => {
      createModePanel("대기실", `방 코드  ${code}`);
      const slots = [0, 1, 2, 3].map((index) =>
        this.add
          .text(GAME_WIDTH / 2, 510 + index * 60, "", {
            color: "#ffffff",
            fontFamily: "Jua, sans-serif",
            fontSize: "21px",
            align: "center",
          })
          .setOrigin(0.5)
      );
      const errorText = this.add.text(300, 805, "", {
        color: "#ff58b8", fontFamily: "Jua, sans-serif", fontSize: "19px",
        align: "center", wordWrap: { width: 450 },
      }).setOrigin(0.5);
      modeContainer?.add([...slots, errorText]);
      roomSubscription = network.subscribeToRoom(code, (room) => {
        errorText.setText("");
        slots.forEach((slot, index) => {
          const name = room.players[index];
          const state = name === null ? "" : room.nicknameReady[index] ? " · 준비 완료" : " · 닉네임 미설정";
          slot.setText(`P${index + 1}  ·  ${name ?? "대기 중"}${state}`);
          slot.setColor(name === null ? "#a996c0" : "#00f0ff");
        });
      });
      const tryStart = () => {
        try {
          launchGame(network.startRoom(code, localPlayer));
        } catch (error) {
          errorText.setText(error instanceof Error ? error.message : "게임을 시작할 수 없습니다.");
        }
      };
      const setNickname = (startAfterConfirm = false) => {
        const room = network.getRoom(code);
        requestNicknames(this, ["내 닉네임"], [room?.nicknameReady[localPlayer] ? room.players[localPlayer] ?? "" : nickname], ([name]) => {
          try {
            network.setPlayerNickname(code, localPlayer, name);
            nickname = name;
            if (startAfterConfirm) tryStart();
          } catch (error) {
            errorText.setText(error instanceof Error ? error.message : "닉네임을 설정할 수 없습니다.");
          }
        });
      };
      createModeButton(300, 755, "닉네임 설정", 0x7545a5, () => setNickname(), 250, 60);
      createModeButton(300, 875, "게임 시작", 0x39d353, () => {
        if (!network.getRoom(code)?.nicknameReady[localPlayer]) {
          setNickname(true);
        } else {
          tryStart();
        }
      }, 250, 64);
      createModeButton(300, 965, "나가기", 0x553878, () => {
        roomSubscription?.();
        roomSubscription = undefined;
        network.leaveRoom(code, localPlayer);
        showModeMenu();
      }, 250, 64);
    };

    const showMatchmaking = () => {
      createModePanel(
        "랜덤 매칭",
        "4명이 모이면 바로 시작하고, 60초 후 빈자리는 봇으로 채웁니다."
      );
      const status = this.add
        .text(GAME_WIDTH / 2, 555, "매칭 중... (1/4)", {
          color: "#ff58b8",
          fontFamily: "Jua, sans-serif",
          fontSize: "29px",
          fontStyle: "bold",
        })
        .setOrigin(0.5);
      const countdown = this.add
        .text(GAME_WIDTH / 2, 615, "남은 시간 60초", {
          color: "#ffffff",
          fontFamily: "Jua, sans-serif",
          fontSize: "25px",
        })
        .setOrigin(0.5);
      const practicePanel = this.add.graphics();
      practicePanel.fillStyle(0x160b2c, 0.9);
      practicePanel.fillRoundedRect(48, 675, 504, 245, 20);
      practicePanel.lineStyle(2, 0x7545a5, 0.9);
      practicePanel.strokeRoundedRect(48, 675, 504, 245, 20);
      practicePanel.lineStyle(1, 0x7545a5, 0.8);
      practicePanel.lineBetween(360, 695, 360, 900);
      const practiceTitle = this.add
        .text(205, 710, "미니 조작 연습", {
          color: "#00f0ff",
          fontFamily: "Jua, sans-serif",
          fontSize: "21px",
          fontStyle: "bold",
        })
        .setOrigin(0.5);
      const practiceHint = this.add
        .text(205, 745, "← → 조준  ·  Space 길게 눌러 파워", {
          color: "#c5b7d8",
          fontFamily: "Jua, sans-serif",
          fontSize: "14px",
        })
        .setOrigin(0.5);
      const aimLine = this.add.graphics().setDepth(151);
      const practiceMarble = this.add.circle(205, 820, 15, 0x00f0ff).setDepth(152);
      practiceMarble.setStrokeStyle(3, 0xffffff, 0.9);
      const powerTrack = this.add.rectangle(205, 875, 210, 14, 0x24183c).setDepth(152);
      powerTrack.setStrokeStyle(1, 0x9b6fc1);
      const powerFill = this.add.graphics().setDepth(153);
      const practicePowerText = this.add
        .text(205, 899, "0%", {
          color: "#ffffff",
          fontFamily: "Jua, sans-serif",
          fontSize: "15px",
        })
        .setOrigin(0.5);
      const tipText = this.add
        .text(455, 810, "", {
          color: "#ffffff",
          fontFamily: "Jua, sans-serif",
          fontSize: "16px",
          align: "center",
          lineSpacing: 7,
          wordWrap: { width: 155 },
        })
        .setOrigin(0.5);
      modeContainer?.add([
        status,
        countdown,
        practicePanel,
        practiceTitle,
        practiceHint,
        aimLine,
        practiceMarble,
        powerTrack,
        powerFill,
        practicePowerText,
        tipText,
      ]);

      const practiceKeys = this.input.keyboard?.createCursorKeys();
      let practiceAngle = -Math.PI / 2;
      let practicePower = 0;
      let powerDirection = 1;
      let isCharging = false;
      const drawPractice = () => {
        aimLine.clear();
        const directionX = Math.cos(practiceAngle);
        const directionY = Math.sin(practiceAngle);
        const length = 65 + practicePower * 100;
        const endX = 205 + directionX * length;
        const endY = 820 + directionY * length;
        const color = Phaser.Display.Color.GetColor(
          255 - Math.round(198 * practicePower),
          255 - Math.round(255 * practicePower),
          255 - Math.round(235 * practicePower)
        );
        aimLine.lineStyle(3 + practicePower * 4, color, 0.95);
        aimLine.beginPath();
        aimLine.moveTo(205, 820);
        aimLine.lineTo(endX, endY);
        aimLine.strokePath();
        aimLine.fillStyle(color, 1);
        aimLine.fillTriangle(
          endX,
          endY,
          endX - directionX * 13 - directionY * 7,
          endY - directionY * 13 + directionX * 7,
          endX - directionX * 13 + directionY * 7,
          endY - directionY * 13 - directionX * 7
        );
        powerFill.clear();
        powerFill.fillStyle(color, 1);
        powerFill.fillRoundedRect(101, 868, 208 * practicePower, 14, 7);
        practicePowerText.setText(`${Math.round(practicePower * 100)}%`);
      };
      drawPractice();

      let tipIndex = 0;
      const tips = [
        "턴 제한 15초\n5초 이하에는 빨간색으로 깜빡여요.",
        "구멍 6개 · 경로 7개\n1→2→3→4→3→5→3→6",
        "상대 구슬을 맞히면 알까기!\n구멍 안 구슬은 안전해요.",
        "6번 구멍에 도착하면 사자!\n상대를 모두 탈락시키면 승리해요.",
      ];
      const showTip = () => {
        tipText.setText(tips[tipIndex]);
      };
      showTip();
      createModeButton(455, 718, "다음 팁", 0x553878, () => {
        tipIndex = (tipIndex + 1) % tips.length;
        showTip();
      }, 150, 48);

      practiceKeyDownHandler = () => {
        if (isCharging) {
          return;
        }
        isCharging = true;
        practicePower = 0;
        powerDirection = 1;
        drawPractice();
      };
      practiceKeyUpHandler = () => {
        isCharging = false;
      };
      practiceUpdateHandler = (_time, delta) => {
        const seconds = delta / 1000;
        if (practiceKeys?.left.isDown) {
          practiceAngle -= 1.8 * seconds;
        }
        if (practiceKeys?.right.isDown) {
          practiceAngle += 1.8 * seconds;
        }
        if (isCharging) {
          practicePower += 0.85 * seconds * powerDirection;
          if (practicePower >= 1) {
            practicePower = 1;
            powerDirection = -1;
          } else if (practicePower <= 0) {
            practicePower = 0;
            powerDirection = 1;
          }
        }
        drawPractice();
      };
      this.input.keyboard?.on("keydown-SPACE", practiceKeyDownHandler);
      this.input.keyboard?.on("keyup-SPACE", practiceKeyUpHandler);
      this.events.on("update", practiceUpdateHandler);

      let remaining = 60;
      let matchComplete = false;
      const unsubscribeMatch = network.startMatchmaking((playerCount) => {
        status.setText(`매칭 중... (${Math.min(4, playerCount)}/4)`);
        if (playerCount >= 4) {
          matchComplete = true;
          launchGame(matchmakingGameSetup(playerCount, nickname));
        }
      });
      if (matchComplete) {
        unsubscribeMatch();
      } else {
        matchSubscription = unsubscribeMatch;
        matchTimer = this.time.addEvent({
          delay: 1000,
          repeat: 59,
          callback: () => {
            remaining -= 1;
            countdown.setText(`남은 시간 ${remaining}초`);
            if (remaining <= 5) {
              countdown.setColor("#ff3355");
            }
            if (remaining === 0) {
              launchGame(matchmakingGameSetup(1, nickname));
            }
          },
        });
      }
      createModeButton(300, 975, "취소", 0x553878, showModeMenu, 250, 64);
    };


    void showRoomSearch; void showMatchmaking;
    const openOnline = async (mode: 'create' | 'join' | 'match' | 'resume') => {
      createModePanel("온라인 멀티플레이", "4명이 모이면 게임을 시작할 수 있습니다.");
      const status = this.add.text(300, 560, "", { fontSize: '22px', color: '#ffffff', align: 'center', wordWrap: { width: 450 } }).setOrigin(0.5);
      modeContainer?.add(status);
      let alive = true;
      let launched = false;
      let off: (() => void) | undefined;
      let autoStarting = false;
      const cancel = async () => { alive = false; off?.(); try { await remote.leave(); } catch { remote.detach(); } showModeMenu(); };
      createModeButton(300, 965, "나가기", 0x553878, () => void cancel(), 250, 64);
      try {
        let code: string;
        if (mode === 'resume') {
          code = sessionStorage.getItem('lion-room') ?? '';
          await remote.joinRoom(code, nickname || '재접속');
        } else if (mode === 'create') code = await remote.createRoom(nickname);
        else if (mode === 'match') code = await remote.match(nickname);
        else {
          const input = window.prompt('친구에게 받은 6자리 방 코드');
          if (!input) { showModeMenu(); return; }
          code = await remote.joinRoom(input, nickname);
        }
        if (!alive) { await remote.leave(); return; }
        const start = async () => {
          try { await remote.start(); } catch (e) { if (alive) status.setText(e instanceof Error ? e.message : '4명 모두 연결되어야 시작할 수 있습니다.'); }
        };
        createModeButton(300, 790, "닉네임 변경", 0x7545a5, () => {
          requestNicknames(this, ['내 닉네임'], [nickname], ([name]) => { nickname = name; void remote.rename(name).catch(e => status.setText(e.message)); });
        }, 300, 60);
        if (remote.snapshot?.meta.host === remote.uid || mode === 'create') createModeButton(300, 875, "4인 게임 시작", 0x39d353, () => void start(), 300, 64);
        off = remote.subscribe(room => {
          if (!alive || launched) return;
          if (room.meta.phase === 'closed') { status.setText('방장이 방을 종료했습니다.'); return; }
          if (room.meta.phase === 'playing') { launched = true; off?.(); launchGame(remote.setup(room)); return; }
          status.setText(`방 코드: ${code}\n\n` + [0,1,2,3].map(i => {
            const m = room.slots?.[i]; return `${i+1}. ${m?.name ?? '대기 중'}${m ? room.presence?.[m.uid]?.online ? ' · 연결됨' : ' · 연결 끊김' : ''}`;
          }).join('\n'));
          if (mode === 'match' && remote.isHost && !autoStarting && [0,1,2,3].every(i => { const m = room.slots?.[i]; return m && room.presence?.[m.uid]?.online; })) {
            autoStarting = true; void start().finally(() => { autoStarting = false; });
          }
        });
        roomSubscription = () => { alive = false; off?.(); };
        if (launched) off();
      } catch (e) { if (alive) status.setText(e instanceof Error ? e.message : '연결 실패'); }
    };
    if (sessionStorage.getItem('lion-room')) {
      createButton(300, 920, 320, 60, "이전 온라인 방 재접속", 0x7545a5, '#ffffff', () => void openOnline('resume'));
    }
    const startGame = () => {
      if (tutorialOpen) {
        closeTutorial();
      }
      showModeMenu();
    };

    const closeTutorial = () => {
      tutorialOpen = false;
      tutorialButtons.forEach((button) => button.disableInteractive());
      tutorialButtons = [];
      tutorialContainer?.destroy(true);
      tutorialContainer = undefined;
      pageTitle = undefined;
      pageIndicator = undefined;
      pageBody = undefined;
      previousButton = undefined;
      nextButton = undefined;
    };

    const createTutorialButton = (
      x: number,
      y: number,
      width: number,
      height: number,
      label: string,
      color: number,
      onClick: () => void
    ) => {
      const button = this.add.graphics();
      const drawButton = (fillColor: number) => {
        button.clear();
        button.fillStyle(fillColor, 1);
        button.fillRoundedRect(0, 0, width, height, height / 5);
      };
      drawButton(color);
      button.setPosition(x - width / 2, y - height / 2);
      button.setInteractive(
        new Phaser.Geom.Rectangle(0, 0, width, height),
        Phaser.Geom.Rectangle.Contains
      );
      button.on("pointerover", () => drawButton(0x7545a5));
      button.on("pointerout", () => drawButton(color));
      // Defer UI replacement until Phaser finishes dispatching this pointer event.
      button.on("pointerdown", () => { cue("click"); this.time.delayedCall(0, onClick); });

      const buttonLabel = this.add
        .text(x, y, label, {
          color: "#ffffff",
          fontFamily: "Jua, sans-serif",
          fontSize: "22px",
          fontStyle: "bold",
        })
        .setOrigin(0.5);

      tutorialContainer?.add([button, buttonLabel]);
      tutorialButtons.push(button);
      return button;
    };

    const updateTutorialPage = () => {
      const page = TUTORIAL_PAGES[pageIndex];
      pageTitle?.setText(page.title);
      pageIndicator?.setText(`${pageIndex + 1} / ${TUTORIAL_PAGES.length}`);
      pageBody?.setText(page.body);
      previousButton?.setAlpha(pageIndex === 0 ? 0.45 : 1);
      nextButton?.setAlpha(pageIndex === TUTORIAL_PAGES.length - 1 ? 0.45 : 1);
    };

    const openTutorial = () => {
      if (tutorialOpen) {
        return;
      }

      tutorialOpen = true;
      pageIndex = 0;
      tutorialContainer = this.add.container(0, 0).setDepth(200);
      const overlay = this.add
        .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0x090711, 0.78)
        .setInteractive();
      const card = this.add.graphics();
      card.fillStyle(0x211638, 1);
      card.fillRoundedRect(50, 250, 500, 800, 28);
      card.lineStyle(2, 0x7545a5, 1);
      card.strokeRoundedRect(50, 250, 500, 800, 28);

      pageTitle = this.add
        .text(GAME_WIDTH / 2, 310, "", {
          color: "#00f0ff",
          fontFamily: "Jua, sans-serif",
          fontSize: "38px",
          fontStyle: "bold",
        })
        .setOrigin(0.5);
      pageIndicator = this.add
        .text(GAME_WIDTH / 2, 365, "", {
          color: "#ff58b8",
          fontFamily: "Jua, sans-serif",
          fontSize: "20px",
        })
        .setOrigin(0.5);
      pageBody = this.add
        .text(GAME_WIDTH / 2, 415, "", {
          color: "#ffffff",
          fontFamily: "Jua, sans-serif",
          fontSize: "21px",
          align: "center",
          lineSpacing: 7,
          wordWrap: { width: 430 },
        })
        .setOrigin(0.5, 0);
      tutorialContainer.add([overlay, card, pageTitle, pageIndicator, pageBody]);

      previousButton = createTutorialButton(165, 790, 90, 40, "이전", 0x553878, () => {
        if (pageIndex > 0) {
          pageIndex -= 1;
          updateTutorialPage();
        }
      });
      nextButton = createTutorialButton(435, 790, 90, 40, "다음", 0x553878, () => {
        if (pageIndex < TUTORIAL_PAGES.length - 1) {
          pageIndex += 1;
          updateTutorialPage();
        }
      });
      createTutorialButton(165, 925, 145, 54, "닫기", 0x7545a5, closeTutorial);
      createTutorialButton(435, 925, 145, 54, "게임 시작", 0x39d353, startGame);
      updateTutorialPage();
    };

    createButton(174, 1030, 245, 88, "게임 시작", 0x39d353, "#160b2c", startGame);
    createButton(426, 1030, 245, 88, "게임 설명", 0x553878, "#ffffff", openTutorial);
    this.input.keyboard?.on("keydown-ENTER", () => {
      if (!tutorialOpen && !modeContainer) {
        startGame();
      }
    });

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 65, "버튼을 선택해 시작하세요", {
        color: "#a996c0",
        fontFamily: "Jua, sans-serif",
        fontSize: "18px",
      })
      .setOrigin(0.5);
  }
}
