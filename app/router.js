// A small model on this computer turns any wording into actions.
const { messages, grammar } = require("./router-prompt");

async function ask(url, text, { request = fetch, timeout = 4000 } = {}) {
  const response = await request(url + "/v1/chat/completions", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(timeout),
    body: JSON.stringify({
      messages: messages(text),
      grammar,
      temperature: 0,
      max_tokens: 60,
      cache_prompt: true,
      id_slot: 0,
      chat_template_kwargs: { enable_thinking: false },
    }),
  });
  if (!response.ok) throw Error("The local server returned " + response.status);
  const data = await response.json();
  return (data.choices[0].message.content ?? "")
    .split(";")
    .map((action) => action.trim())
    .filter(Boolean);
}
module.exports = { ask };
