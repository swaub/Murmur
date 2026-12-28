# Murmur on Linux

There's no Linux download yet. Murmur is tested on Windows. The Linux parts are still in the code, so you can run it yourself on X11 or on Wayland with GNOME:

```sh
npm ci
npm start
```

- Your desktop needs a status notifier host for the tray icon.
- Saving an API key needs Secret Service or KWallet to be unlocked.
- Speech isn't included. See [Add voice with Whisper](local.md#add-voice-with-whisper).
