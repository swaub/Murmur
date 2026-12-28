// Runs what has been said while the person is still talking. Exact commands run
// at once; any other finished clause goes to the small local model.
const { LocalCommands } = require("./commands");

// A debugging record of everything heard. Off unless asked for.
const note = (kind, text) =>
  process.env.MURMUR_LOG &&
  require("node:fs").appendFileSync(
    require("node:path").join(__dirname, "../../murmur-heard.log"),
    `${new Date().toISOString().slice(11, 23)} ${kind} ${text}\n`,
  );

const fillers = new Set("and then please also now okay ok so um uh".split(" "));
// Talk around a command, which would otherwise hold back everything after it.
const chatter =
  /^(?:i (?:want|need|would like) you to|(?:you are|youre) (?:gonna|going to) (?:have|need) to|(?:so )?now that (?:we are|were) (?:on|in) [a-z0-9]+|go ahead and|after that|i said|(?:for )?a second time|for me|can you|could you|lets)(?= |$)/;
const again = /^(?:one more time|once more|again)(?= |$)/;
const times = /^(one|two|three|four|five|[1-5]) (?:more )?times(?= |$)/;
const counts = { one: 1, two: 2, three: 3, four: 4, five: 5 };
// Words after these belong to them, so wait for the person to finish.
const open = /^(?:search|look|type|google|write|find|send|reply|tell|put)$/;

const exact = {
  "go back": "back",
  "go forward": "forward",
  "undo that": "undo",
  "revert that": "undo",
  "new tab": "new_tab",
  "open new tab": "new_tab",
  "go to new tab": "new_tab",
  "new tack": "new_tab",
  "new tag": "new_tab",
  "new tap": "new_tab",
  "close tab": "close_tab",
  "close window": "close_window",
  "close this window": "close_window",
  "close firefox": "close firefox",
  "close fire fox": "close firefox",
  "close browser": "close firefox",
  "open firefox": "open firefox",
  "open fire fox": "open firefox",
};
for (const name of ["youtube", "google", "ebay", "amazon", "reddit"])
  for (const verb of ["go to", "open", "open up", "pull up", "bring up"])
    exact[`${verb} ${name}`] = "open " + name;
const tidy = (phrase) => phrase.replace(/\b(?:a|an|the|brand) /g, "");

function known(phrase, local, language) {
  if (exact[phrase]) return exact[phrase];
  // "scroll down a lot" or "go back to the menu" ask for more than these.
  const step = local.peek(phrase, language);
  if (step?.action === "scroll")
    return "scroll " + (step.dy < 0 ? "up" : "down");
  if (step?.action === "open") return "open " + step.text;
}

const split = (text) => {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return {
    words,
    plain: words.map((w) => w.toLowerCase().replace(/[^a-z0-9]/g, "")),
  };
};

// The exact command, or talk to skip, that starts at this word.
function next(plain, i, last, language) {
  const ahead = plain.slice(i).filter(Boolean).join(" ");
  if (!plain[i] || fillers.has(plain[i])) return { end: i + 1, actions: [] };
  const skip = chatter.exec(ahead);
  if (skip) return { end: i + skip[0].split(" ").length, actions: [] };
  const repeat = last && again.exec(ahead);
  if (repeat) return { end: i + repeat[0].split(" ").length, actions: [last] };
  const many = last && times.exec(ahead);
  if (many) {
    // "two more times" adds two; "three times" means three in all.
    const extra =
      (counts[many[1]] ?? +many[1]) - (/more/.test(many[0]) ? 0 : 1);
    return {
      end: i + many[0].split(" ").length,
      actions: Array(extra).fill(last),
    };
  }
  const local = new LocalCommands();
  for (let n = Math.min(6, plain.length - i); n > 0; n--) {
    const phrase = tidy(plain.slice(i, i + n).join(" "));
    const action = known(phrase, local, language);
    if (action && !(action === "back" && plain[i + n] === "to"))
      return { end: i + n, actions: [action], phrase };
  }
}

// The last word of the clause starting here, once more has been said after it.
function clause(words, plain, i) {
  if (open.test(plain[i])) return;
  for (let j = i; j < words.length - 1; j++)
    // Not at a comma: "firefox can go now, close it" is one thought.
    if (
      /[.?!]$/.test(words[j]) ||
      /^(?:and )?then /.test(plain[j + 1] + " " + (plain[j + 2] ?? ""))
    )
      return j + 1;
}

// A click or key that comes this long after the words could land on something
// else by now.
const late = 8000;
const tooLate = () =>
  Error("That took too long, so nothing was done. Say it again.");

class Instant {
  constructor(run, language, route) {
    Object.assign(this, { run, language, route });
    this.queue = Promise.resolve();
    this.reset();
  }
  reset() {
    this.pos = 0;
    this.seen = "";
    this.turn = { handled: false, stopped: null, last: null, failed: null };
  }
  // In order, and nothing more once a part turns out to need the AI.
  later(turn, work, label) {
    this.queue = this.queue
      .then(() => turn.stopped === null && !turn.failed && work())
      .catch((error) => {
        note("FAILED", `${label}: ${error.message}`);
        turn.failed = error;
      });
  }
  fire(turn, action) {
    turn.handled = true;
    turn.last = action;
    const heard = Date.now();
    this.later(
      turn,
      async () => {
        if (Date.now() - heard > late) throw tooLate();
        note("RUN", action);
        await this.run(action);
        note("DONE", action);
      },
      action,
    );
  }
  think(turn, text, from) {
    const heard = Date.now();
    this.later(
      turn,
      async () => {
        const started = Date.now();
        const actions = this.route
          ? await this.route(text).catch(
              (error) => (note("FAILED", error.message), ["assist"]),
            )
          : ["assist"];
        note(
          "MODEL",
          `${Date.now() - started}ms "${text}" => ${actions.join("; ")}`,
        );
        if (actions.includes("assist")) return (turn.stopped = from);
        const wanted = actions.filter((a) => a !== "none");
        if (wanted.length && Date.now() - heard > late) throw tooLate();
        for (const [i, action] of wanted.entries()) {
          note("RUN", action);
          try {
            await this.run(action);
          } catch (error) {
            // It has no such name, so let the AI look for it in a picture.
            if (error.unseen && !i) return (turn.stopped = from);
            throw error;
          }
          turn.last = action;
          note("DONE", action);
        }
        turn.handled = true;
      },
      text,
    );
  }
  advance(text, final) {
    const { words, plain } = split(text);
    while (this.pos < words.length) {
      const found = next(plain, this.pos, this.turn.last, this.language);
      if (found) {
        // Opening is harmless; the rest waits for more words or a second look.
        const sure =
          final ||
          found.end < words.length ||
          !found.actions.length ||
          /^(?:open|new_tab)/.test(found.actions[0]) ||
          this.seen === found.phrase;
        if (!sure) {
          this.seen = found.phrase;
          break;
        }
        for (const action of found.actions) this.fire(this.turn, action);
        this.pos = found.end;
        continue;
      }
      const end = this.route && !final && clause(words, plain, this.pos);
      if (!end) break;
      this.think(this.turn, words.slice(this.pos, end).join(" "), this.pos);
      this.pos = end;
    }
    return words;
  }
  preview(text) {
    note("live", text);
    this.advance(text, false);
  }
  // What is left for the AI, after everything before it has been done.
  async finish(text) {
    note("final", text);
    const words = this.advance(text, true);
    const { turn, pos } = this;
    if (this.route && pos < words.length)
      this.think(turn, words.slice(pos).join(" "), pos);
    this.reset();
    await this.queue;
    const from = turn.stopped ?? (this.route ? words.length : pos);
    if (turn.failed) throw turn.failed;
    return { handled: turn.handled, rest: words.slice(from).join(" ") };
  }
}
module.exports = { Instant, note };
