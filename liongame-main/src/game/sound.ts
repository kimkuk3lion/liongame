import Phaser from "phaser";
// Original melodies and synthesized effects, distributed under the project's MIT license.
const phrases = {
  click: [650], start: [392,494,587], launch: [580,370], ball: [280,395],
  bounce: [410,300], pickup: [660,880], power: [330,495,740], shield: [880,660,990],
  turn: [523,698], score: [659,784,988], end: [523,659,784], win: [784,988,1047,1319],
};
export type Cue = keyof typeof phrases;
const key = 'liongame.sound.v1';
const settings = { music: 30, effects: 70, muted: false };
try {
  const saved = JSON.parse(localStorage.getItem(key) || '{}');
  for (const channel of ['music','effects'] as const)
    if (Number.isFinite(saved[channel])) settings[channel] = Math.max(0,Math.min(100,saved[channel]));
  settings.muted = saved.muted === true;
} catch { /* Storage is optional. */ }

let context: AudioContext | undefined;
let music: GainNode, effects: GainNode;
let track: 'menu' | 'play' = 'menu';
let timer: number | undefined;
let step = 0, next = 0;
const melodies = {
  menu: [76,0,79,0,74,71,0,0,72,76,0,79,77,0,74,0,76,0,72,69,0,72,76,0,74,0,71,0,67,0,0,0],
  play: [72,0,76,79,0,76,74,0,71,74,0,78,0,74,0,0,69,72,76,0,79,0,76,0,74,0,71,74,0,67,0,0],
};
function tone(bus: GainNode, hz: number, at: number, length: number, volume: number, wave: OscillatorType) {
  const ctx = context!;
  const osc = ctx.createOscillator(), env = ctx.createGain();
  osc.type = wave;
  osc.frequency.value = hz;
  env.gain.setValueAtTime(0.0001,at);
  env.gain.exponentialRampToValueAtTime(volume,at+0.009);
  env.gain.exponentialRampToValueAtTime(0.0001,at+length);
  osc.connect(env).connect(bus);
  osc.onended = () => { osc.disconnect(); env.disconnect(); };
  osc.start(at); osc.stop(at+length);
}
function schedule() {
  if (!context || context.state !== 'running' || document.hidden) return;
  next = Math.max(next,context.currentTime);
  while (next < context.currentTime + 0.09) {
    const pitch = melodies[track][step];
    const hz = (n: number) => 440 * 2 ** ((n-69)/12);
    if (pitch) tone(music,hz(pitch),next,0.29,0.11,'sine');
    if (step % 4 === 0) tone(music,hz([48,55,45,55][Math.floor(step/8)]),next,0.37,0.08,'triangle');
    next += track === 'menu' ? 0.29 : 0.23;
    step = (step+1)%32;
  }
}
function mix() {
  if (!context) return;
  for (const [bus,level] of [[music,settings.music],[effects,settings.effects]] as const)
    bus.gain.setTargetAtTime(settings.muted ? 0 : level/100,context.currentTime,0.008);
}
function unlock() {
  try {
    if (!context) {
      context = new AudioContext();
      music = context.createGain(); effects = context.createGain();
      music.connect(context.destination); effects.connect(context.destination); mix();
      timer = window.setInterval(schedule,50);
    }
    if (context.state !== 'running') void context.resume().catch(()=>{});
  } catch { /* Keep gameplay available when audio is unavailable. */ }
}
export function soundtrack(value: typeof track) {
  if (value !== track) { track = value; step = 0; }
}
export function cue(name: Cue, delay = 0) {
  if (!context || context.state !== 'running' || document.hidden || settings.muted || !Object.prototype.hasOwnProperty.call(phrases,name)) return;
  phrases[name].forEach((hz,i) => tone(effects,hz,context!.currentTime+delay+i*0.068,name==='click'?0.055:0.14,0.14,'sine'));
}
export function addSoundButton(scene: Phaser.Scene, y: number) {
  const x = scene.scale.width - 28;
  const icon = scene.add.text(x, y, "♫", {
    fontFamily: "sans-serif", fontSize: "24px", color: "#ffffff",
    backgroundColor: "#382552", align: "center",
  }).setFixedSize(46, 32).setOrigin(0.5).setDepth(500);
  icon.setInteractive(new Phaser.Geom.Rectangle(-3, -5, 52, 42), Phaser.Geom.Rectangle.Contains);
  icon.on("pointerdown", () => {
    cue("click");
    const panel = document.querySelector<HTMLDialogElement>("#sound-panel")!;
    if (!panel.open) panel.showModal();
  });
}

export function installSound() {
  const panel = document.querySelector<HTMLDialogElement>('#sound-panel')!;
  const mute = panel.querySelector<HTMLButtonElement>('#sound-mute')!;
  function save() {
    mix();
    try { localStorage.setItem(key,JSON.stringify(settings)); } catch {}
    mute.setAttribute('aria-pressed',String(settings.muted));
    mute.textContent = settings.muted ? '음소거 해제' : '전체 음소거';
  }
  for (const channel of ['music','effects'] as const) {
    const input = panel.querySelector<HTMLInputElement>('#sound-'+channel)!;
    const output = input.parentElement!.querySelector('output')!;
    input.value = String(settings[channel]); output.value = input.value+'%';
    input.oninput = () => { settings[channel] = Number(input.value); output.value = input.value+'%'; save(); };
    if (channel==='effects') input.onchange = () => cue('click');
  }
  save();
  mute.onclick = () => { settings.muted = !settings.muted; save(); cue('click'); };
  panel.querySelector('form')!.onsubmit = () => cue('click');
  for (const event of ['pointerdown','touchend','keydown']) window.addEventListener(event,unlock,true);
  const visibility = () => {
    if (document.hidden) void context?.suspend().catch(()=>{});
    else if (context) unlock();
  };
  document.addEventListener('visibilitychange', visibility);
  if (import.meta.hot) import.meta.hot.dispose(() => {
    document.removeEventListener("visibilitychange", visibility);
    clearInterval(timer); void context?.close();
    for (const event of ['pointerdown','touchend','keydown']) window.removeEventListener(event,unlock,true);
  });
}
