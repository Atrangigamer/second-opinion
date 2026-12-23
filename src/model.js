import { createOllamaChatProvider } from "@future-agi/omega-core";

/** The local Ollama model. A blank reply is an error, so the step retries instead of saving nothing. */
export function createModel(config) {
  const model = createOllamaChatProvider({
    id: "local-ollama",
    baseUrl: config.ollamaUrl,
    model: config.ollamaModel,
    numCtx: config.ollamaContext
  });
  const stream = model.stream.bind(model); // agents read replies as a stream
  model.stream = async function* checkedStream(request) {
    let text = "";
    for await (const event of stream(request)) {
      if (event.kind === "model.stream.delta") text += event.content;
      if (event.kind === "model.stream.completed" && !text.trim()) {
        throw new Error(`Ollama model ${config.ollamaModel} returned an empty reply.`);
      }
      yield event;
    }
  };
  return model;
}
