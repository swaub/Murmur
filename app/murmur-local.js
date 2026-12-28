// The AI on this computer, with what sets Murmur apart: it acts on commands
// while the person is still talking. Anything it can't do from words alone goes
// to the same model with a picture of the screen, one step at a time.
const LocalVision = require("./local-vision");
const { Instant } = require("./instant");
const { createActions } = require("./actions");
const { ask } = require("./router");

class MurmurLocal extends LocalVision {
  constructor(key, options, request) {
    super(key, options, request);
    this.here = this.studio = true;
    // Commands use the first place in the server. This one keeps the screen.
    this.slot = 1;
    const ears = this.ears?.();
    // While the models are still downloading, voice works as with other AIs.
    if (!ears) return;
    // Loading takes several seconds, so don't wait for the first command.
    this.server().catch(() => {});
    const run = createActions({
      act: (steps) => (this.arm(), this.act(steps, true)),
      locate: (label) => this.locate?.(label),
      open: (url) => this.openLink(url),
      ...options.actions,
    });
    this.instant = new Instant(
      async (action) => {
        await run(action);
        this.aim?.();
        this.status("Did: " + action);
      },
      this.language,
      async (text) => ask(await this.server(), text, { request: this.request }),
    );
    const { speech } = this;
    speech.eager = speech.pad = true;
    const start = speech.start;
    speech.start = () => {
      this.instant.reset();
      start();
    };
    speech.useLocalTranscription(
      (audio) => this.ears()(audio),
      (text) => {
        this.partial?.(text);
        this.instant.preview(text);
      },
      speech.complete,
    );
  }
  // It hears by itself, so it doesn't wait for the other speech server.
  async voiceReady() {
    return this.instant ? undefined : super.voiceReady();
  }
}
module.exports = MurmurLocal;
