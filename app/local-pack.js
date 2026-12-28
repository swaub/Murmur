// "Run everything here": the models it downloads, and the two programs that use
// them. One hears words while they are being said, the other understands them.
const { existsSync } = require("node:fs");
const { join } = require("node:path");
const { PackagedServer } = require("./whisper");
const { createRecognizer } = require("./stream-asr");
const { ask } = require("./router");

const language =
  "https://huggingface.co/unsloth/Qwen3.5-4B-GGUF/resolve/e87f176479d0855a907a41277aca2f8ee7a09523/";
const speech =
  "https://huggingface.co/csukuangfj2/sherpa-onnx-nemotron-speech-streaming-en-0.6b-160ms-int8-2026-04-25/resolve/237e551abd7a411ef92d3595454d9f6ab5fe7d6c/";
const pack = {
  id: "murmur-local",
  needs: { memory: 16, storage: 4.5 },
  files: [
    {
      name: "qwen4b.gguf",
      size: 2740937888,
      digest:
        "00fe7986ff5f6b463e62455821146049db6f9313603938a70800d1fb69ef11a4",
      url: language + "Qwen3.5-4B-Q4_K_M.gguf",
    },
    {
      name: "qwen4b.mmproj",
      size: 672423616,
      digest:
        "cd88edcf8d031894960bb0c9c5b9b7e1fea6ebee02b9f7ce925a00d12891f864",
      url: language + "mmproj-F16.gguf",
    },
    {
      name: "speech/encoder.int8.onnx",
      size: 652916849,
      digest:
        "71111f61b18e1e65e01e369434a5c0434868d2f44892742ae54240600c681209",
      url: speech + "encoder.int8.onnx",
    },
    {
      name: "speech/decoder.int8.onnx",
      size: 7257753,
      digest:
        "0be9702c2f427a2b6bb241d298e0d3836a558de1f5b9fd3018f1cce6e2b3fa98",
      url: speech + "decoder.int8.onnx",
    },
    {
      name: "speech/joiner.int8.onnx",
      size: 1735862,
      digest:
        "a35eac38a22ebceb04d230ed7afe0d68f446ba6914a036b97f14fece95967e23",
      url: speech + "joiner.int8.onnx",
    },
    {
      name: "speech/tokens.txt",
      size: 8952,
      digest:
        "dc0b4584ab2e4ddbf888425c076c61b736e7356a015250db7d307e6f1a8188ff",
      url: speech + "tokens.txt",
    },
  ],
};
const program = "llama-server.exe";

class Engines extends PackagedServer {
  constructor(dir, models, options = {}) {
    super(dir, { timeout: 120000, ...options, list: [program] });
    this.models = models;
    this.recognizer = options.recognizer ?? createRecognizer;
  }
  available() {
    return (
      this.platform === "win32" &&
      this.arch === "x64" &&
      existsSync(join(this.dir, program))
    );
  }
  // The program runs from the models folder, so the paths stay relative.
  folder() {
    return this.models;
  }
  args(port, prefix) {
    return [
      ["--host", "127.0.0.1", "--port", String(port)],
      ["--api-prefix", prefix],
      ["--model", pack.files[0].name, "--mmproj", pack.files[1].name],
      // One place for short commands and one for the screen, so neither makes
      // the other read its instructions again.
      ["--ctx-size", "32768", "--parallel", "2", "--n-gpu-layers", "99"],
      ["--offline", "--no-webui", "--jinja", "--reasoning", "off"],
    ].flat();
  }
  // Reads the instructions once, so the first command isn't slow.
  async warm(url) {
    await ask(url, "hello", { request: this.request, timeout: this.timeout });
  }
  // Words while they are being said. Starts again if it stopped.
  ears() {
    if (!this.listener || this.listener.stopped)
      this.listener = this.recognizer(join(this.models, "speech"));
    return this.listener;
  }
  // Gives the memory back when somebody chooses another AI.
  rest() {
    this.url = null;
    this.child?.kill();
    this.child = null;
    this.listener?.stop();
    this.listener = null;
  }
  close() {
    this.rest();
    super.close();
  }
}
module.exports = { pack, Engines };
