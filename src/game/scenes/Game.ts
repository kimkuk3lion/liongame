
import { Scene } from "phaser";
import { System } from "../../system";
import { MOVE_DURATION, MOVE_RANDOM } from "../../constants";

export class Game extends Scene {
  constructor() {
    super("Game");
  }

  preload() {
    this.load.setPath("assets");
    this.load.image("marble_red", "marble_red.png");
    this.load.image("marble_green", "marble_green.png");
    this.load.image("hole", "hole.png");
    this.load.image("cursor", "cursor.png");
  }

  create() {
    const marbleImages: Phaser.GameObjects.Image[] = [];
    const marbleLabelTexts: Phaser.GameObjects.Text[] = [];
    const holeImages: Phaser.GameObjects.Image[] = [];

    const obstacleImages: Phaser.GameObjects.Rectangle[] = [];
    const itemImages: Phaser.GameObjects.Arc[] = [];
    const itemLabels: Phaser.GameObjects.Text[] = [];

    const descriptionText = this.add.text(0, 0, "", {
      color: "#000",
      fontSize: 28,
    }).setDepth(100);

    const guideLine = this.add.line(
      0, 0, 0, 0, 0, 0, 0xff0000, 0.3
    );

    guideLine.setDepth(99).setLineWidth(20, 1);

    const cursorCircle = this.add.circle(
      -9990, 0, MOVE_RANDOM, 0x0000ff, 0.2
    ).setDepth(-10);

    let init = false;

    const system = new System(4, (args) => {
      if (!init) {
        init = true;

        args.marbles.forEach((marble) => {
          marbleImages.push(
            this.add.image(
              0,
              0,
              marble.lion ? "marble_red" : "marble_green"
            ).setDepth(10)
          );

          marbleLabelTexts.push(
            this.add.text(0, 0, "", {
              color: "#000",
              fontSize: 22,
              fontStyle: "bold",
            }).setOrigin(0.5).setDepth(11)
          );
        });

        args.holes.forEach((hole) => {
          holeImages.push(
            this.add.image(hole.x, hole.y, "hole").setDepth(0)
          );
        });

        // 회전 장애물 생성
        args.obstacles.forEach((obstacle) => {
          obstacleImages.push(
            this.add.rectangle(
              obstacle.x,
              obstacle.y,
              obstacle.length,
              obstacle.thickness,
              0x555555
            ).setDepth(5)
          );
        });

        // 아이템 생성
        args.items.forEach((item) => {
          const color =
            item.type === "shield" ? 0x2196f3 : 0xffc107;

          itemImages.push(
            this.add.circle(
              item.x,
              item.y,
              17,
              color
            ).setStrokeStyle(3, 0xffffff).setDepth(6)
          );

          itemLabels.push(
            this.add.text(
              item.x,
              item.y - 9,
              item.type === "shield" ? "S" : "P",
              {
                color: "#ffffff",
                fontSize: 18,
                fontStyle: "bold",
              }
            ).setOrigin(0.5).setDepth(7)
          );
        });
      }

      descriptionText.setText(
        `turn: ${args.turn}\nstate: ${args.state}`
      );

      // 구슬 표시
      args.marbles.forEach((marble, i) => {
        const myTurn = i === args.turn;

        if (myTurn) {
          holeImages.forEach((hole, holeIndex) => {
            const targetHole = holeIndex === marble.hole;

            hole.setAlpha(targetHole ? 0.9 : 0.3);

            if (targetHole) {
              guideLine.setTo(
                marble.x,
                marble.y,
                hole.x,
                hole.y
              );
            }
          });
        }

        const img = marbleImages[i];
        const txt = marbleLabelTexts[i];

        img.setPosition(marble.x, marble.y);
        img.setTexture(
          marble.lion ? "marble_red" : "marble_green"
        );

        txt.setPosition(marble.x, marble.y);
        txt.setText(`${marble.id}`);

        img.setAlpha(marble.alive ? 1 : 0);
        txt.setAlpha(
          marble.alive ? (myTurn ? 1 : 0.5) : 0
        );

        // 보호막 표시
        if (marble.shield && marble.alive) {
          if (!img.getData("shield")) {
            const shield = this.add.circle(
              marble.x,
              marble.y,
              22,
              0x2196ff,
              0.15
            ).setStrokeStyle(3, 0x2196ff).setDepth(9);

            img.setData("shield", shield);
          }

          const shield = img.getData(
            "shield"
          ) as Phaser.GameObjects.Arc;

          shield.setPosition(marble.x, marble.y);
          shield.setVisible(true);
        } else {
          const shield = img.getData("shield") as
            | Phaser.GameObjects.Arc
            | undefined;

          shield?.setVisible(false);
        }

        // 파워업 표시
        txt.setColor(
          marble.power && marble.alive ? "#ff9800" : "#000000"
        );
      });

      // 장애물 위치 및 회전 업데이트
      args.obstacles.forEach((obstacle, i) => {
        const image = obstacleImages[i];

        image.setPosition(obstacle.x, obstacle.y);
        image.setRotation(obstacle.angle);
      });

      // 아이템 표시 및 재생성 상태 업데이트
      args.items.forEach((item, i) => {
        itemImages[i].setVisible(item.active);
        itemLabels[i].setVisible(item.active);
      });
    });

    this.add.text(450, 0, system.debugInfo, {
      color: "#000",
      fontSize: 18,
    });

    system.render();

    // 마우스 또는 터치로 구슬 발사
    this.input.on(
      "pointerdown",
      (pointer: Phaser.Input.Pointer) => {
        system.moveMarble(pointer.x, pointer.y);

        cursorCircle.setPosition(pointer.x, pointer.y);

        this.time.delayedCall(MOVE_DURATION, () => {
          cursorCircle.setPosition(-999, 0);
        });
      }
    );
  }
}
