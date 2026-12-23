// A stand-in for Ollama on 127.0.0.1, so the tests use real HTTP but need no model.
import { createServer } from "node:http";
import { once } from "node:events";

const stepOf = (prompt) => ["Summarise", "Check", "Correct"].find((word) => prompt.startsWith(word));

/** `reply(step, callNumber)` returns the text, a status number to fail with, or "hang" to never answer. */
export async function startFakeOllama(reply = (step) => `${step} reply`) {
  const calls = [];
  const server = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    if (request.url !== "/api/chat") return response.writeHead(404).end("{}");
    const { messages, tools, options } = JSON.parse(body);
    const prompt = messages.findLast((message) => message.role === "user").content;
    const step = stepOf(prompt);
    calls.push({ step, prompt, tools, options });
    const answer = reply(step, calls.length);
    if (answer === "hang") return undefined;
    if (typeof answer === "number") return response.writeHead(answer).end('{"error":"unavailable"}');
    response.setHeader("content-type", "application/json");
    return response.end(JSON.stringify({ model: "fake", message: { role: "assistant", content: answer }, done: true, done_reason: "stop" }));
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    calls,
    url: `http://127.0.0.1:${server.address().port}`,
    setReply: (next) => { reply = next; },
    close: () => { server.closeAllConnections(); server.close(); }
  };
}
