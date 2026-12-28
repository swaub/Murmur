<p align="center"><img src="assets/icon.png" width="128" alt="Murmur"></p>

# Murmur

**Your computer, by voice.** Say what you want and Murmur does it: opens apps and websites, scrolls, clicks, types, and answers questions about what's on your screen. It can run entirely on your own PC, for free.

## Download

**[Download the Windows installer](https://github.com/swaub/Murmur/releases/latest)**. Get the file ending in `Setup.exe` and open it. It installs just for you, so no administrator password is needed.

The installer isn't signed yet, so Windows may warn you the first time. Choose **More info**, then **Run anyway**.

## Set it up

Setup asks for your microphone, then which AI to use:

| Choice                                     | What it means                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| **Keep it on this PC**                     | Free and private, and it acts while you talk. One 4.1 GB download, for a PC with 16 GB of memory. |
| **Keep it here, smaller model**            | Free and private. One 1.9 GB download.                                                            |
| **ChatGPT, an API key or your own server** | Uses an account or server you already have.                                                       |

After the download, the first two work without internet.

## Try saying

- "Scroll down"
- "Take me to eBay"
- "Click save for later"
- "Which lamp is cheaper?", with a shop page open

Press **Ctrl + Space** to call Murmur from anywhere. Quick commands start almost right away. Questions about your screen take several seconds with the local AI.

## You stay in control

Murmur asks first when a click would pay, send, delete or change something important. Move the mouse or press Stop to take over. It listens while its bar says so; turn off **Start listening when Murmur opens** under **Settings → Voice** if you'd rather start it yourself.

## Updates

Download the newest installer and open it. It replaces the old version and keeps your settings.

## Build it yourself

You only need this to change the code. On Windows with Node.js 24, CMake and the Visual C++ build tools:

1. `npm ci`
2. `npm run servers`
3. Unpack [llama.cpp b13735 for Windows with Vulkan](https://github.com/ggml-org/llama.cpp/releases/download/b13735/llama-b13735-bin-win-vulkan-x64.zip) into `vendor/engine/win-x64`, so `llama-server.exe` is directly in that folder.
4. `npx electron-builder --win nsis --x64 --publish never`

The installer is then in `dist`. [PRODUCT.md](PRODUCT.md) explains every feature, and [SECURITY.md](SECURITY.md) how Murmur keeps you in control.

## License

[MIT](LICENSE). The local AI models are downloaded from Hugging Face and have their own licenses: [Qwen3.5 4B](https://huggingface.co/Qwen/Qwen3.5-4B) for the screen and [Nemotron Speech Streaming](https://huggingface.co/nvidia/nemotron-speech-streaming-en-0.6b) for speech.
