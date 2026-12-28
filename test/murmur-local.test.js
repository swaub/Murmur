const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createActions } = require("../app/actions");
const { fullSpeed } = require("../app/stream-asr");
const { Instant } = require("../app/instant");
const { OnDevice, total } = require("../app/on-device");
const { pack, Engines } = require("../app/local-pack");
const MurmurLocal = require("../app/murmur-local");
const { trouble } = require("../app/trouble");
const { saveConfig } = require("../app/providers");

const settle = () => new Promise((done) => setTimeout(done, 5));

function hands() {
  const did = [];
  const run = createActions({
    act: async ([step]) => did.push(step),
    locate: async (label) => (label === "Send" ? { x: 10, y: 20 } : null),
    open: async (url) => did.push(url),
    media: (key) => did.push("key " + key),
    windows: { close: (what) => did.push("close " + what) },
    kill: () => assert.fail("nothing may be closed"),
  });
  return { did, run };
}

test("an action is carried out as the step or address it names", async () => {
  const { did, run } = hands();
  for (const action of [
    "new_tab",
    "scroll up 2",
    "open youtube",
    "search lofi & rain",
    "click Send",
    "close_window",
  ])
    await run(action);
  assert.deepEqual(did, [
    { action: "press", text: "primary+t" },
    { action: "scroll", dy: -600 },
    { action: "scroll", dy: -600 },
    "https://www.youtube.com",
    "https://www.youtube.com/results?search_query=lofi%20%26%20rain",
    { action: "click", x: 10, y: 20 },
    "close window",
  ]);
});

test("a control that isn't there is never clicked, and unknown actions stop", async () => {
  const { did, run } = hands();
  await assert.rejects(run("click Delete"), /don't see/);
  await assert.rejects(run("format disk"), /Unknown action/);
  assert.deepEqual(did, []);
});

test("commands run in the middle of a sentence, once each and in order", async () => {
  const did = [];
  const instant = new Instant(
    async (action) => did.push(action),
    "en",
    () => assert.fail("no model is needed"),
  );
  instant.preview("Open YouTube");
  instant.preview("Open YouTube, then scroll down");
  instant.preview("Open YouTube, then scroll down, then scroll");
  await settle();
  assert.deepEqual(did, ["open youtube", "scroll down"]);
  const { rest } = await instant.finish(
    "Open YouTube, then scroll down, then scroll up.",
  );
  assert.equal(rest, "");
  assert.deepEqual(did, ["open youtube", "scroll down", "scroll up"]);
});

test("polite words around a command are not a request of their own", async () => {
  const did = [];
  const instant = new Instant(
    async (action) => did.push(action),
    "en",
    async (text) => assert.fail("asked about: " + text),
  );
  const { rest } = await instant.finish("Pull up eBay for me.");
  assert.equal(rest, "");
  assert.deepEqual(did, ["open ebay"]);
});

test("what needs the screen is left for the AI, and nothing after it runs", async () => {
  const did = [];
  const instant = new Instant(
    async (action) => did.push(action),
    "en",
    async (text) => (/cheaper/.test(text) ? ["assist"] : ["new_tab"]),
  );
  const { rest } = await instant.finish(
    "Which one is cheaper? Then scroll down",
  );
  assert.match(rest, /^Which one is cheaper\?/);
  assert.deepEqual(did, []);
});

test("a command that waited too long isn't carried out", async (t) => {
  t.mock.timers.enable({ apis: ["Date"] });
  const did = [];
  const slow = (action, ms) =>
    new Instant(
      async (action) => did.push(action),
      "en",
      async () => (t.mock.timers.tick(ms), [action]),
    );
  // The AI was still loading, and the page may be another one by now.
  await assert.rejects(
    slow("click save", 20000).finish("Press the save button"),
    /too long/,
  );
  assert.deepEqual(did, []);
  await slow("click save", 3000).finish("Press the save button");
  assert.deepEqual(did, ["click save"]);
  // Words alone can't do harm late, so a question still gets its answer.
  const { rest } = await slow("assist", 20000).finish("Which is cheaper?");
  assert.equal(rest, "Which is cheaper?");
});

test("a command that failed never counts as done", async () => {
  const did = [];
  const instant = (error, actions) =>
    new Instant(
      async (action) => {
        if (action === "click x") throw error;
        did.push(action);
      },
      "en",
      async () => actions,
    );
  await assert.rejects(
    instant(Error("Action cancelled"), ["click x", "new_tab"]).finish("Do it"),
    /Action cancelled/,
  );
  assert.deepEqual(did, []);
  // A name that isn't there is looked for in a picture instead, but not after
  // part of the request was done, which would then happen twice.
  const unseen = Object.assign(Error("I don't see it"), { unseen: true });
  assert.equal(
    (await instant(unseen, ["click x"]).finish("Press the x")).rest,
    "Press the x",
  );
  await assert.rejects(
    instant(unseen, ["new_tab", "click x"]).finish("Do both"),
    /don't see/,
  );
});

function client(options = {}) {
  const log = { did: [], asked: [], done: [], errors: [] };
  const bot = new MurmurLocal(
    null,
    {
      provider: "murmur",
      model: "murmur-local",
      language: "en",
      arm() {},
      cancel() {},
      status() {},
      partial() {},
      done: (text) => log.done.push(text),
      error: (text) => log.errors.push(text),
      frame: async () => "data:image/jpeg;base64,AA==",
      act: async (steps) => void log.did.push(...steps),
      openLink: async (url) => void log.did.push(url),
      server: async () => "http://127.0.0.1:1/secret",
      ears: () => async () => options.heard,
      ...options.callbacks,
    },
    async (url, { body }) => {
      const request = JSON.parse(body);
      log.asked.push(request);
      const content = options.reply?.(request, log.asked.length) ?? "assist";
      return Response.json({
        choices: [{ message: { content }, finish_reason: "stop" }],
      });
    },
  );
  return { bot, log };
}

test("a spoken command runs without a picture of the screen", async () => {
  const { bot, log } = client({ heard: "Open YouTube then scroll down." });
  await bot.ask(null, "data:audio/wav;base64,YXVkaW8=");
  assert.deepEqual(log.errors, []);
  assert.deepEqual(log.asked, []);
  assert.equal(log.did[0], "https://www.youtube.com");
  assert.deepEqual(log.did[1], { action: "scroll", dy: 600 });
});

test("a question about the screen is answered in words, in its own slot", async () => {
  const { bot, log } = client({
    heard: "How much are they?",
    reply: (request, n) =>
      n === 1 ? "assist" : n === 2 ? '{"kind":"answer"}' : "They cost $5.",
  });
  await bot.ask(null, "data:audio/wav;base64,YXVkaW8=");
  assert.deepEqual(log.errors, []);
  assert.deepEqual(log.did, []);
  assert.equal(log.asked[0].id_slot, 0);
  assert(log.asked.slice(1).every((request) => request.id_slot === 1));
  assert.match(log.done.at(-1), /\$5/);
});

test("voice works like the other AIs until the models are here", () => {
  const { bot } = client({ callbacks: { ears: () => null } });
  assert.equal(bot.instant, undefined);
  assert(!bot.speech.eager);
});

test("both private AIs count only their own download", (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "murmur-pack-"));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  const server = { available: () => true, close() {} };
  const large = new OnDevice({ pack, folder, server }).state();
  assert.equal(large.state, "idle");
  assert.equal((large.total / 1e9).toFixed(1), "4.1");
  assert.equal(large.needs.storage, pack.needs.storage);
  assert.equal(new OnDevice({ folder, server }).state().total, total);
  assert.equal((total / 1e9).toFixed(1), "1.9");
});

test("Windows doesn't slow speech down to save the battery", () => {
  assert.equal(fullSpeed(), process.platform === "win32");
});

test("every download is pinned to one version and has a checksum", () => {
  for (const { url, digest, size } of pack.files) {
    assert.match(
      url,
      /^https:\/\/huggingface\.co\/.+\/resolve\/[0-9a-f]{40}\//,
    );
    assert.match(digest, /^[0-9a-f]{64}$/);
    assert(size > 0);
  }
});

test("both screens that offer the download give its real size", () => {
  const size =
    (pack.files.reduce((sum, file) => sum + file.size, 0) / 1e9).toFixed(1) +
    " GB";
  for (const file of ["setup.js", "settings.js"]) {
    const source = fs.readFileSync(
      path.join(__dirname, "../app", file),
      "utf8",
    );
    assert(source.includes(`One ${size} download.`), file);
  }
});

test("choosing another AI frees the memory, and coming back starts again", () => {
  const stopped = [];
  const engines = new Engines("programs", "models", {
    platform: "win32",
    arch: "x64",
    recognizer: () => ({ stop: () => stopped.push(1) }),
  });
  const first = engines.ears();
  assert.equal(engines.ears(), first);
  engines.child = { kill: () => stopped.push(2) };
  engines.rest();
  assert.deepEqual(stopped, [2, 1]);
  assert.notEqual(engines.ears(), first);
  first.stopped = true;
});

test("its problems lead back to its own download", () => {
  const { id, right } = trouble(
    "The local model isn’t here yet. Download it in Settings.",
    { connection: "murmur", platform: "win32", tr: (text) => text },
  );
  assert.equal(id, "missing");
  assert.equal(right.act, "setup:everything");
});

test("it is saved without a key, and only with its own model", () => {
  const prefs = { provider: "murmur", model: "murmur-local", preferences: "" };
  assert.equal(saveConfig({}, prefs, {}, {}).provider, "murmur");
  assert.throws(() => saveConfig({}, { ...prefs, model: "x" }, {}, {}));
});

const spokenClick = async (name, options = {}) => {
  const { Guard } = require("../app/controls/guard");
  const { Access } = require("../app/controls/platform");
  const control = (name, more) => ({
    id: name,
    role: "button",
    name,
    x: 500,
    y: 300,
    width: 100,
    height: 40,
    ...more,
  });
  const asked = [];
  let looks = 0;
  const guard = new Guard({
    bounds: () => ({ x: 0, y: 0, width: 1000, height: 1000 }),
    access: new Access({
      snapshot: () => ({
        window: "w",
        controls: (options.later && looks++
          ? options.later
          : [name, ...(options.over ?? [])]
        ).map((name) => control(name)),
      }),
      matches: () => true,
      press: () => true,
    }),
    read: async () => "same",
    patchMatches: () => true,
    approve: async ({ kind }) => void asked.push(kind),
    delay: async () => {},
    reviewMode: () => options.mode ?? "matters",
  });
  const at = await guard.locate(name);
  const step = { action: "click", x: at.x + (options.off ?? 0), y: at.y };
  await guard
    .before(step, async () => {})
    .catch((error) => {
      if (error.message !== "Action cancelled") throw error;
    });
  return asked;
};

test("a click by name asks only when the button's name says it costs something", async () => {
  assert.deepEqual(await spokenClick("Save for later"), []);
  assert.deepEqual(await spokenClick("Details"), []);
  assert.deepEqual(await spokenClick("Checkout"), ["pay"]);
  assert.deepEqual(await spokenClick("Delete"), ["delete"]);
  assert.deepEqual(await spokenClick("Send"), ["send"]);
  assert.deepEqual(await spokenClick("Details", { mode: "always" }), [null]);
});

test("a click by name asks when it can't tell what is there now", async () => {
  // The page changed, something that costs lies on top, or it's another place.
  assert.deepEqual(await spokenClick("Details", { later: ["Next"] }), [
    "unknown",
  ]);
  assert.deepEqual(await spokenClick("Details", { over: ["Buy now"] }), [
    "pay",
  ]);
  assert.deepEqual(await spokenClick("Details", { off: 20 }), ["unknown"]);
});
