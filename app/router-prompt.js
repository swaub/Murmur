const system = `You turn what a person says into computer actions. Reply with actions only, separated by "; ".
Actions: open NAME (app or website), close NAME, close_tab, close_window, new_tab, back, forward, scroll up N, scroll down N, top, bottom, refresh, undo, volume up, volume down, mute, play_pause, click LABEL, search WORDS, type WORDS, press KEY, copy, paste, select_all, fullscreen, minimize, screenshot.
Use "assist" if it needs reading or understanding the screen, or planning several unknown steps.
Use "none" if the person is not asking the computer to do something, or says not to.
The browser is firefox. To search, reply only "search WORDS"; never open google first. Keep the order the person said.
"lower" or "higher" means scroll, not volume. Writing or sending messages, and anything with steps you would have to guess, is "assist".`;
const shots = [
  ["get me netflix", "open netflix"],
  ["ditch this tab", "close_tab"],
  ["a little further down", "scroll down 1"],
  ["hit the share button", "click share"],
  [
    "new tab and pull up wikipedia then look for black holes",
    "new_tab; open wikipedia; search black holes",
  ],
  ["what's this article about", "assist"],
  ["launch the web browser", "open firefox"],
  ["a bit lower", "scroll down 1"],
  ["right to the top", "top"],
  ["clear down to the end", "bottom"],
  ["go through to my bag", "click bag"],
  ["start the third clip", "click third clip"],
  ["carry on playing", "play_pause"],
  ["choose the second one", "click second"],
  ["take me to the checkout", "click checkout"],
  ["google cheap flights to denver", "search cheap flights to denver"],
  ["grab that, bring up word and stick it in", "copy; open word; paste"],
  ["send mom a text that i'm running behind", "assist"],
  ["open her latest post and comment on it", "assist"],
  ["did you feed the dog", "none"],
  ["don't open that", "none"],
];
const grammar = String.raw`root ::= action ("; " action){0,5}
action ::= "open " words | "close " words | "close_tab" | "close_window" | "new_tab" | "back" | "forward" | "scroll " ("up"|"down") " " [1-9] | "top" | "bottom" | "refresh" | "undo" | "volume up" | "volume down" | "mute" | "play_pause" | "click " words | "search " words | "type " words | "press " words | "copy" | "paste" | "select_all" | "fullscreen" | "minimize" | "screenshot" | "assist" | "none"
words ::= [a-z0-9] [a-z0-9 '.?-]{0,50}`;
const messages = (text) => [
  { role: "system", content: system },
  ...shots.flatMap(([user, assistant]) => [
    { role: "user", content: user },
    { role: "assistant", content: assistant },
  ]),
  { role: "user", content: text },
];
module.exports = { messages, grammar };
