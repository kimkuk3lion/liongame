import { Scene } from "phaser";
import { GAME_HEIGHT, GAME_WIDTH } from "../../constants";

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
      .text(GAME_WIDTH / 2, 830, "게임 방법", {
        color: "#ffffff",
        fontFamily: "Jua, sans-serif",
        fontSize: "30px",
      })
      .setOrigin(0.5);

    this.add
      .text(GAME_WIDTH / 2, 895, "차례마다 화면을 눌러 구슬을 움직이세요.\n사자 구슬을 피해 마지막 구멍까지 도착하세요!", {
        color: "#c5b7d8",
        fontFamily: "Jua, sans-serif",
        fontSize: "20px",
        align: "center",
        lineSpacing: 12,
      })
      .setOrigin(0.5);

    const startButton = this.add
      .rectangle(GAME_WIDTH / 2, 1030, 360, 92, 0x39d353)
      .setInteractive({ useHandCursor: true });

    this.add
      .text(GAME_WIDTH / 2, 1030, "게임 시작  ▶", {
        color: "#160b2c",
        fontFamily: "Jua, sans-serif",
        fontSize: "32px",
        fontStyle: "bold",
      })
      .setOrigin(0.5);

    startButton.on("pointerover", () => startButton.setFillStyle(0x75ff79));
    startButton.on("pointerout", () => startButton.setFillStyle(0x39d353));

    const startGame = () => this.scene.start("Game");
    startButton.once("pointerdown", startGame);
    this.input.keyboard?.once("keydown-ENTER", startGame);
    this.input.keyboard?.once("keydown-SPACE", startGame);

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 65, "클릭 또는 Enter 키를 눌러 시작", {
        color: "#a996c0",
        fontFamily: "Jua, sans-serif",
        fontSize: "18px",
      })
      .setOrigin(0.5);
  }
}
