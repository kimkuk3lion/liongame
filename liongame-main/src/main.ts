import StartGame from "./game/main";

export let game: ReturnType<typeof StartGame>;

document.addEventListener("DOMContentLoaded", () => {
  game = StartGame("game-container");
});
