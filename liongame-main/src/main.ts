import { installSound } from "./game/sound";
import StartGame from "./game/main";

export let game: ReturnType<typeof StartGame>;

document.addEventListener("DOMContentLoaded", () => {
  game = StartGame("game-container");
  installSound();
  const alignSoundButton = () => {
    const bounds = game.canvas.getBoundingClientRect();
    const button = document.getElementById("sound-open")!;
    button.style.setProperty("--sound-right", (document.documentElement.clientWidth - bounds.right + 8) + "px");
    button.style.setProperty("--sound-top", (bounds.top + bounds.height * 0.102) + "px");
  };
  game.events.once("ready", alignSoundButton);
  game.scale.on("resize", alignSoundButton);
  window.addEventListener("scroll", alignSoundButton, { passive: true });
  requestAnimationFrame(alignSoundButton);
});
