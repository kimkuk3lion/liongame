import { Scene } from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "../../constants";

const TUTORIAL_PAGES = [
  {
    title: "조작 방법",
    body: "좌/우 방향키(ArrowLeft, ArrowRight)로 발사 각도를 조절하고,\n스페이스바(Space)를 길게 눌러 파워 게이지를 조절한 뒤\n떼면 구슬이 발사됩니다.",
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
    body: "'사자'가 된 후 필드의 다른 구슬들을 맞춰\n모두 탈락(킬)시키면 최종 승리합니다.",
  },
];

export class Start extends Scene {
  constructor() {
    super("Start");
  }

  create() {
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
      button.on("pointerdown", onClick);

      this.add
        .text(x, y, label, {
          color: textColor,
          fontFamily: "Jua, sans-serif",
          fontSize: "28px",
          fontStyle: "bold",
        })
        .setOrigin(0.5);
    };

    const startGame = () => this.scene.start("Game");
    createButton(174, 1030, 245, 88, "게임 시작", 0x39d353, "#160b2c", startGame);

    let tutorialOpen = false;
    let pageIndex = 0;
    let tutorialContainer: Phaser.GameObjects.Container | undefined;
    let pageTitle: Phaser.GameObjects.Text | undefined;
    let pageIndicator: Phaser.GameObjects.Text | undefined;
    let pageBody: Phaser.GameObjects.Text | undefined;
    let previousButton: Phaser.GameObjects.Graphics | undefined;
    let nextButton: Phaser.GameObjects.Graphics | undefined;

    const closeTutorial = () => {
      tutorialOpen = false;
      tutorialContainer?.destroy();
      tutorialContainer = undefined;
    };

    const createTutorialButton = (
      x: number,
      y: number,
      width: number,
      label: string,
      color: number,
      onClick: () => void
    ) => {
      const button = this.add.graphics();
      const drawButton = (fillColor: number) => {
        button.clear();
        button.fillStyle(fillColor, 1);
        button.fillRoundedRect(0, 0, width, 64, 14);
      };
      drawButton(color);
      button.setPosition(x - width / 2, y - 32);
      button.setInteractive(
        new Phaser.Geom.Rectangle(0, 0, width, 64),
        Phaser.Geom.Rectangle.Contains
      );
      button.on("pointerover", () => drawButton(0x7545a5));
      button.on("pointerout", () => drawButton(color));
      button.on("pointerdown", onClick);

      const buttonLabel = this.add
        .text(x, y, label, {
          color: "#ffffff",
          fontFamily: "Jua, sans-serif",
          fontSize: "22px",
          fontStyle: "bold",
        })
        .setOrigin(0.5);

      tutorialContainer?.add([button, buttonLabel]);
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
      card.fillRoundedRect(50, 365, 500, 570, 28);
      card.lineStyle(2, 0x7545a5, 1);
      card.strokeRoundedRect(50, 365, 500, 570, 28);

      pageTitle = this.add
        .text(GAME_WIDTH / 2, 445, "", {
          color: "#00f0ff",
          fontFamily: "Jua, sans-serif",
          fontSize: "38px",
          fontStyle: "bold",
        })
        .setOrigin(0.5);
      pageIndicator = this.add
        .text(GAME_WIDTH / 2, 500, "", {
          color: "#ff58b8",
          fontFamily: "Jua, sans-serif",
          fontSize: "20px",
        })
        .setOrigin(0.5);
      pageBody = this.add
        .text(GAME_WIDTH / 2, 625, "", {
          color: "#ffffff",
          fontFamily: "Jua, sans-serif",
          fontSize: "23px",
          align: "center",
          lineSpacing: 16,
          wordWrap: { width: 430 },
        })
        .setOrigin(0.5);
      tutorialContainer.add([overlay, card, pageTitle, pageIndicator, pageBody]);

      previousButton = createTutorialButton(165, 765, 180, "이전", 0x553878, () => {
        if (pageIndex > 0) {
          pageIndex -= 1;
          updateTutorialPage();
        }
      });
      nextButton = createTutorialButton(435, 765, 180, "다음", 0x553878, () => {
        if (pageIndex < TUTORIAL_PAGES.length - 1) {
          pageIndex += 1;
          updateTutorialPage();
        }
      });
      createTutorialButton(165, 855, 180, "닫기", 0x7545a5, closeTutorial);
      createTutorialButton(435, 855, 180, "게임 시작", 0x39d353, startGame);
      updateTutorialPage();
    };

    createButton(426, 1030, 245, 88, "게임 설명", 0x553878, "#ffffff", openTutorial);
    this.input.keyboard?.on("keydown-ENTER", () => {
      if (!tutorialOpen) {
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
