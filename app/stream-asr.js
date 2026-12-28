// Live speech recognition in its own process, so decoding never stalls the app.
const path = require("node:path");

// To save the battery, Windows leaves a program without a window only a few
// slow cores. More threads than that get in each other's way, and four took
// longer than one. Two keep up there, and are fast enough everywhere else.
const threads = 2;
// Somebody is waiting for these words, so Windows shouldn't slow them down.
function fullSpeed() {
  if (process.platform !== "win32") return false;
  try {
    const set = require("koffi")
      .load("kernel32.dll")
      .func(
        "bool __stdcall SetProcessInformation(intptr_t, int, void *, uint32_t)",
      );
    // PROCESS_POWER_THROTTLING_STATE: version, execution speed, not throttled.
    const state = Buffer.alloc(12);
    state.writeUInt32LE(1, 0);
    state.writeUInt32LE(1, 4);
    return set(-1, 4, state, state.length);
  } catch {
    // It still works, only slower.
    return false;
  }
}

function serve(model) {
  fullSpeed();
  const sherpa = require("sherpa-onnx-node");
  const file = (name) => path.join(model, name);
  const recognizer = new sherpa.OnlineRecognizer({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      transducer: {
        encoder: file("encoder.int8.onnx"),
        decoder: file("decoder.int8.onnx"),
        joiner: file("joiner.int8.onnx"),
      },
      tokens: file("tokens.txt"),
      numThreads: threads,
      provider: "cpu",
    },
  });
  let stream;
  let fed = Buffer.alloc(0);
  process.on("message", ({ id, pcm }) => {
    // The app sends the whole clip each time. Only its new end is decoded.
    const more =
      stream &&
      pcm.length >= fed.length &&
      pcm.subarray(0, fed.length).equals(fed);
    if (!more) {
      stream = recognizer.createStream();
      fed = Buffer.alloc(0);
    }
    const samples = new Float32Array((pcm.length - fed.length) / 2);
    for (let i = 0; i < samples.length; i++)
      samples[i] = pcm.readInt16LE(fed.length + 2 * i) / 32768;
    fed = Buffer.from(pcm);
    stream.acceptWaveform({ samples, sampleRate: 16000 });
    while (recognizer.isReady(stream)) recognizer.decode(stream);
    process.send({ id, text: recognizer.getResult(stream).text });
  });
  process.on("disconnect", () => process.exit());
}

function createRecognizer(model) {
  const { fork } = require("node:child_process");
  // Windows finds the engine's libraries on the path, outside the archive.
  const libraries = path
    .dirname(require.resolve("sherpa-onnx-win-x64/package.json"))
    .replace("app.asar", "app.asar.unpacked");
  const child = fork(__filename, ["--speech", model], {
    serialization: "advanced",
    env: {
      ...process.env,
      PATH: libraries + path.delimiter + process.env.PATH,
      ELECTRON_RUN_AS_NODE: "1",
    },
  });
  const waiting = new Map();
  let next = 0;
  child.on("message", ({ id, text }) => {
    waiting.get(id)?.resolve(text);
    waiting.delete(id);
  });
  child.on("exit", (code) => {
    for (const { reject } of waiting.values())
      reject(Error("Live speech recognition stopped: " + code));
    waiting.clear();
    recognize.stopped = true;
  });
  child.on("error", () => (recognize.stopped = true));
  const recognize = (url) =>
    new Promise((resolve, reject) => {
      const wav = Buffer.from(url.split(",")[1], "base64");
      const id = ++next;
      waiting.set(id, { resolve, reject });
      child.send(
        { id, pcm: wav.subarray(44) },
        (error) => error && reject(error),
      );
    });
  recognize.stop = () => child.kill();
  return recognize;
}

if (process.argv[2] === "--speech") serve(process.argv[3]);
module.exports = { createRecognizer, fullSpeed };
