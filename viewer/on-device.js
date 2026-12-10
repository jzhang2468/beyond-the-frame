import { getContext, readChatInput, selectedAnswer, selectionPrompt } from './artwork-chat.mjs';

const transformersModule = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm';
const modelId = 'onnx-community/Qwen2.5-0.5B-Instruct';
const modelRevision = '22942cb7d7ba4cc81bb4673549ca4d4614469b5e';
const englishText = [{ type: 'text', languages: ['en'] }];
const languageOptions = { expectedInputs: englishText, expectedOutputs: englishText };
let localPipeline;

async function chromeModelIsReady() {
  try {
    return await globalThis.LanguageModel?.availability(languageOptions) === 'available';
  } catch {
    return false;
  }
}

async function getPipeline(onStatus) {
  if (!localPipeline) {
    onStatus({ phase: 'loading', progress: null });
    localPipeline = (async () => {
      const { env, pipeline } = await import(/* @vite-ignore */ transformersModule);
      env.allowLocalModels = false;
      env.backends.onnx.wasm.numThreads = 1;
      let lastPercent = -1;
      return pipeline('text-generation', modelId, {
        device: 'wasm',
        dtype: 'q8',
        revision: modelRevision,
        progress_callback(event) {
          if (event.status === 'progress' && event.file?.endsWith('.onnx')) {
            const percent = Math.min(100, Math.round(event.progress));
            if (Number.isFinite(percent) && percent !== lastPercent) {
              lastPercent = percent;
              onStatus({ phase: 'loading', progress: percent });
            }
          }
        },
      });
    })().catch((error) => {
      localPipeline = undefined;
      throw error;
    });
  }
  return localPipeline;
}

export async function loadOnDevice({ onStatus = () => {} } = {}) {
  if (await chromeModelIsReady()) return true;
  try {
    await getPipeline(onStatus);
    return true;
  } catch {
    return false;
  }
}

export async function runWithTransformers(generator, messages, context) {
  const prompt = selectionPrompt(messages, context);
  const allowedTokens = Array.from({ length: prompt.evidence.length + 1 }, (_, id) => {
    const [token] = generator.tokenizer.encode(String(id), { add_special_tokens: false });
    return Number(token);
  });
  const [result] = await generator([
    { role: 'system', content: prompt.system },
    { role: 'user', content: prompt.content },
  ], {
    do_sample: false,
    max_new_tokens: 1,
    logits_processor: [(_input, logits) => {
      const scores = allowedTokens.map((token) => logits.data[token]);
      logits.data.fill(-Infinity);
      allowedTokens.forEach((token, index) => { logits.data[token] = scores[index]; });
      return logits;
    }],
  });
  const output = result?.generated_text;
  const reply = Array.isArray(output) ? output.at(-1)?.content : output;
  return selectedAnswer(reply, prompt.evidence);
}

export async function answerOnDevice(input, { onStatus = () => {} } = {}) {
  const chat = readChatInput(input);
  const context = getContext(chat);
  if (!context.selected.length) return null;
  const messages = chat.messages.slice(-5);

  if (!context.chinese && await chromeModelIsReady()) {
    let session;
    const signal = AbortSignal.timeout(16000);
    try {
      onStatus({ phase: 'generating', progress: null });
      const prompt = selectionPrompt(messages, context);
      session = await globalThis.LanguageModel.create({
        ...languageOptions,
        initialPrompts: [{ role: 'system', content: prompt.system }],
        signal,
      });
      const answer = selectedAnswer(await session.prompt(prompt.content, { signal }), prompt.evidence);
      if (answer) return answer;
    } catch {
      // The built-in API may be blocked by the embedding context.
    } finally {
      session?.destroy();
    }
  }

  try {
    const generator = await getPipeline(onStatus);
    onStatus({ phase: 'generating', progress: null });
    return await runWithTransformers(generator, messages, context);
  } catch {
    return null;
  }
}
