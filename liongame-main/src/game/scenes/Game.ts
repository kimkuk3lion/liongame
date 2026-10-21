import { Scene } from "phaser";
import { System } from "../../system";
import { MOVE_DURATION, MOVE_RANDOM } from "../../constants";

// 🎨 네온 사이버펑크 4가지 색상 (혼합 없이 단색 적용)
const MARBLE_COLORS = [
  0xff007f, // 0번 구슬: 핫핑크
  0x00f0ff, // 1번 구슬: 형광 시안
  0x39ff14, // 2번 구슬: 형광 라임
  0xffe600  // 3번 구슬: 네온 옐로우
];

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

  create() {
    // 🌌 네온 우주 그라데이션 배경
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x2b1055, 0x2b1055, 0x7597de, 0x7597de, 1);
    bg.fillRect(0, 0, this.scale.width, this.scale.height);
    bg.setDepth(-10);

    const marbleImages: Phaser.GameObjects.Image[] = []; 
    const holeImages: Phaser.GameObjects.Image[] = []; 
    const marbleLabelTexts: Phaser.GameObjects.Text[] = [];
    const descriptionText = this.add.text(0, 0, "", {  
      fontFamily: 'Jua',
      color: "#ffffff", 
      fontSize: 34,
    });
    const guideLine = this.add.line(0, 0, 0, 0, 0, 0, 0xff0000, 0.3);
    guideLine.setDepth(99).setLineWidth(20, 1);
    const cursorCircle = this.add.circle(-9990, 0, MOVE_RANDOM, 0x0000ff, 0.2).setDepth(-10);

    let init = false;
    const system = new System(4, (args) => {
      if (!init) {
        init = true;
        args.marbles.forEach((_, i) => {
          const img = this.add.image(0, 0, "marble_green").setDepth(1);
          // 💡 setTintFill: 원본 색을 무시하고 네온 색상으로 꽉 채움
          img.setTintFill(MARBLE_COLORS[i % MARBLE_COLORS.length]);
          marbleImages.push(img);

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

      descriptionText.setText(`턴: ${args.turn}\n상태: ${args.state}`); // 💡 턴과 상태 표시

      args.marbles.forEach((marble, i) => {
        const myTurn = i == args.turn;
        if (myTurn) {
          holeImages.forEach((hole, hole_i) => {
            const targetHole = hole_i == marble.hole;
            hole.setAlpha(targetHole ? 0.9 : 0.3);
            if (targetHole) {
              guideLine.setTo(marble.x, marble.y, hole.x, hole.y);
            }
          });
        }
        const img = marbleImages[i];
        img.setX(marble.x);
        img.setY(marble.y);
        // 💡 단색 유지
        img.setTintFill(MARBLE_COLORS[i % MARBLE_COLORS.length]);

        const txt = marbleLabelTexts[i];
        txt.setX(marble.x - 13);
        txt.setY(marble.y - 17); 
        txt.setText(`${marble.id}`); 
        txt.setAlpha(myTurn ? 1 : 0.3); // 💡 내 턴이면 글자 선명, 아니면 흐리게

        if (!marble.lion) {  
        }

        if (!marble.alive) {
          img.setAlpha(0);
          txt.setAlpha(0); 
          return;
        }
      });
    });

    this.add.text(450, 0, system.debugInfo, { 
    fontFamily: 'Jua', 
    color: "#eeeeee",
    fontSize: "20px",
    });

    system.render();

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      system.moveMarble(pointer.x, pointer.y);
      cursorCircle.setPosition(pointer.x, pointer.y);
      setTimeout(() => {
        cursorCircle.setPosition(-999, 0);
      }, MOVE_DURATION);
    });
  }
}