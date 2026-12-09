/** Use native inputs so Korean IME, paste and mobile keyboards work normally. */
export function requestNicknames(
  scene: Phaser.Scene,
  labels: string[],
  initialNames: string[],
  onConfirm: (names: string[]) => void
) {
  if (document.querySelector(".nickname-dialog")) return;
  const dialog = document.createElement("dialog");
  dialog.className = "game-dialog nickname-dialog";
  dialog.setAttribute("aria-labelledby", "nickname-title");
  const form = document.createElement("form");
  form.method = "dialog";
  const title = document.createElement("h2");
  title.id = "nickname-title";
  title.textContent = "닉네임 설정";
  const hint = document.createElement("p");
  hint.textContent = "최대 8자까지 입력하세요. 비워 두면 기본 이름을 사용합니다.";
  form.append(title, hint);
  const inputs = labels.map((labelText, index) => {
    const label = document.createElement("label");
    label.textContent = labelText;
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 8;
    input.placeholder = labels.length === 1 ? "내 닉네임" : `플레이어 ${index + 1}`;
    input.value = initialNames[index] ?? "";
    label.append(input);
    form.append(label);
    return input;
  });
  const actions = document.createElement("div");
  actions.className = "nickname-actions";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.textContent = "뒤로";
  cancel.onclick = () => dialog.close("cancel");
  const confirm = document.createElement("button");
  confirm.type = "submit";
  confirm.value = "confirm";
  confirm.textContent = "확인 / 기본 이름 사용";
  actions.append(cancel, confirm);
  form.append(actions);
  dialog.append(form);
  document.body.append(dialog);
  const inputEnabled = scene.input.enabled;
  const keyboard = scene.input.keyboard;
  const keyboardEnabled = keyboard?.enabled;
  scene.input.enabled = false;
  if (keyboard) keyboard.enabled = false;
  const cleanup = () => {
    scene.events.off("shutdown", cleanup);
    dialog.remove();
    scene.input.enabled = inputEnabled;
    if (keyboard && keyboardEnabled !== undefined) keyboard.enabled = keyboardEnabled;
  };
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    dialog.close("confirm");
  });
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    dialog.close("cancel");
  });
  scene.events.once("shutdown", cleanup);
  dialog.addEventListener("close", () => {
    scene.events.off("shutdown", cleanup);
    cleanup();
    if (dialog.returnValue === "confirm") {
      onConfirm(inputs.map((input) => input.value.trim()));
    }
  }, { once: true });
  // Keep Phaser shortcuts from handling keystrokes intended for the form.
  dialog.addEventListener("keydown", (event) => event.stopPropagation());
  dialog.addEventListener("keyup", (event) => event.stopPropagation());
  dialog.showModal();
}
