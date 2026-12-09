import { installSound } from "./game/sound";
import StartGame from "./game/main";

export let game: ReturnType<typeof StartGame>;

document.addEventListener("DOMContentLoaded", () => {
  installSound();
  game = StartGame("game-container");
});
