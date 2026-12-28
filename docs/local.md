# Run Murmur without the internet

**On Windows, choose Keep it on this PC in setup.** Murmur downloads its AI once and then works offline. There's no account, no API key and no charge.

- **Keep it on this PC** is a 4.1 GB download for a PC with 16 GB of memory. It acts while you talk.
- **Keep it here, smaller model** is a 1.9 GB download. It needs less memory and uses the processor instead of the graphics card.

To change it later, open **Settings → Your AI → Switch**.

## Use your own server

Choose **Connect your own server** in setup and enter its address. It has to be OpenAI compatible and run a model that accepts pictures. With [Ollama](https://ollama.com/download), for example:

1. Run `ollama pull qwen3-vl:2b-instruct`.
2. Enter `http://localhost:11434/v1`, press **Connect** and pick the model.

Your screen goes to the address you enter, so use a server you trust.

## Add voice with Whisper

Murmur for Windows and Mac already includes speech recognition, so there's nothing to add. Your audio stays on the computer.

On Linux, or to use a speech server of your own, start [whisper.cpp](https://github.com/ggml-org/whisper.cpp) on port 8178:

```sh
curl -L -o ~/ggml-base.bin https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin
whisper-server --port 8178 --model ~/ggml-base.bin
```

Set `MURMUR_WHISPER_PORT` to use another port.
