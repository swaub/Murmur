// Carries out one action, named the way the instant commands and the local
// model write them. Keys and scrolling still go through Murmur's own checks.
const { execFile } = require("node:child_process");
const { validate } = require("./commands");

const sites = {
  youtube: "https://www.youtube.com",
  google: "https://www.google.com",
  ebay: "https://www.ebay.com",
  amazon: "https://www.amazon.com",
  reddit: "https://www.reddit.com",
  wikipedia: "https://www.wikipedia.org",
  netflix: "https://www.netflix.com",
  gmail: "https://mail.google.com",
  facebook: "https://www.facebook.com",
  github: "https://github.com",
};
const searches = {
  youtube: "https://www.youtube.com/results?search_query=",
  amazon: "https://www.amazon.com/s?k=",
  ebay: "https://www.ebay.com/sch/i.html?_nkw=",
  google: "https://www.google.com/search?q=",
};
const keys = {
  new_tab: "primary+t",
  close_tab: "primary+w",
  back: "alt+left",
  forward: "alt+right",
  top: "home",
  bottom: "end",
  refresh: "primary+r",
  undo: "primary+z",
  copy: "primary+c",
  paste: "primary+v",
  select_all: "primary+a",
  fullscreen: "f11",
};
const media = {
  "volume up": 0xaf,
  "volume down": 0xae,
  mute: 0xad,
  play_pause: 0xb3,
};
const processes = {
  notepad: "notepad.exe",
  calculator: "CalculatorApp.exe",
  discord: "Discord.exe",
  spotify: "Spotify.exe",
};

let user32;
function user() {
  if (user32) return user32;
  const lib = require("koffi").load("user32.dll");
  return (user32 = {
    key: lib.func(
      "void __stdcall keybd_event(uint8_t key, uint8_t scan, uint32_t flags, uintptr_t extra)",
    ),
    show: lib.func("bool __stdcall ShowWindow(intptr_t window, int how)"),
  });
}

function tap(key) {
  user().key(key, 0, 0, 0);
  user().key(key, 0, 2, 0);
}
// Tests replace everything that reaches the computer.
function createActions({
  act,
  locate,
  open,
  media: press = tap,
  windows = require("./close-window"),
  kill = execFile,
}) {
  let site = "google";
  let loading = 0;
  const visit = async (url, name) => {
    await open(url);
    loading = Date.now() + 2000;
    site = searches[name] ? name : "google";
  };
  const step = (s) => act(validate([s]));
  return async function run(action) {
    const [verb, ...more] = action.split(" ");
    const rest = more.join(" ").trim();
    if (keys[action]) return step({ action: "press", text: keys[action] });
    if (media[action]) {
      for (let i = 0; i < (action.startsWith("volume") ? 5 : 1); i++)
        press(media[action]);
      return;
    }
    if (verb === "scroll") {
      const [direction, count = 1] = rest.split(" ");
      // A page that just opened ignores the wheel until it has drawn.
      if (loading > Date.now())
        await new Promise((done) => setTimeout(done, loading - Date.now()));
      for (let i = 0; i < +count; i++)
        await step({ action: "scroll", dy: direction === "up" ? -600 : 600 });
      return;
    }
    if (action === "close_window") return windows.close("window");
    if (action === "minimize") {
      const window = windows.frontWindow();
      if (window) user().show(window, 6);
      return;
    }
    if (verb === "close") {
      if (rest === "firefox" || rest === "browser")
        return windows.close("firefox");
      if (!processes[rest])
        throw Error("I can't close " + rest + " by name yet.");
      return new Promise((resolve, reject) =>
        kill(
          "taskkill",
          ["/im", processes[rest]],
          { windowsHide: true },
          (error) => (error ? reject(Error(rest + " isn't open.")) : resolve()),
        ),
      );
    }
    if (verb === "open") {
      const name = rest.replace(/^(?:the|my) /, "");
      if (sites[name]) return visit(sites[name], name);
      if (/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(name))
        return visit("https://" + name, name);
      return step({
        action: "open",
        text: name === "firefox" ? "browser" : name,
      });
    }
    if (verb === "search")
      return visit(searches[site] + encodeURIComponent(rest), site);
    if (verb === "type") return step({ action: "type", text: rest });
    if (verb === "press") return step({ action: "press", text: rest });
    if (verb === "click") {
      const at = await locate(rest);
      if (!at)
        throw Object.assign(Error(`I don't see "${rest}" on screen.`), {
          unseen: true,
        });
      return act(validate([{ action: "click", x: at.x, y: at.y }]));
    }
    throw Error("Unknown action: " + action);
  };
}
module.exports = { createActions, sites };
