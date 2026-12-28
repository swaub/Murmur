// Asks a window to close, the same as clicking its X, so an app can still offer
// to save. Only the person's own spoken command gets here, never a model.
const { execFile } = require("node:child_process");

const shell = new Set([
  "Progman",
  "WorkerW",
  "Shell_TrayWnd",
  "Shell_SecondaryTrayWnd",
]);
let api;
function windows() {
  if (api) return api;
  const user32 = require("koffi").load("user32.dll");
  api = {
    front: user32.func("intptr_t __stdcall GetForegroundWindow()"),
    name: user32.func(
      "int __stdcall GetClassNameW(intptr_t window, _Out_ uint16_t *name, int size)",
    ),
    owner: user32.func(
      "uint32_t __stdcall GetWindowThreadProcessId(intptr_t window, _Out_ uint32_t *pid)",
    ),
    post: user32.func(
      "bool __stdcall PostMessageW(intptr_t window, uint32_t message, uintptr_t w, intptr_t l)",
    ),
  };
  return api;
}

// The window in front, unless it is the desktop, the taskbar or Murmur itself.
function frontWindow() {
  const { front, name, owner } = windows();
  const window = front();
  if (!window) return null;
  const buffer = new Uint16Array(256);
  const length = name(window, buffer, buffer.length);
  const kind = String.fromCharCode(...buffer.subarray(0, length));
  const pid = [0];
  owner(window, pid);
  return shell.has(kind) || pid[0] === process.pid ? null : window;
}

async function close(target) {
  if (target === "firefox")
    return new Promise((resolve, reject) =>
      execFile(
        "taskkill",
        ["/im", "firefox.exe"],
        { windowsHide: true },
        (error) => (error ? reject(Error("Firefox isn't open.")) : resolve()),
      ),
    );
  const window = frontWindow();
  if (!window || !windows().post(window, 0x0010, 0, 0))
    throw Error("There's no window in front to close.");
}
module.exports = { close, frontWindow };
