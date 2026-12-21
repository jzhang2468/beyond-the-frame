import { getContext, readChatInput, selectedAnswer, selectionPrompt, sourceAnswer } from '../../viewer/artwork-chat.mjs';

const maxRequestBytes = 48 * 1024;
const responseHeaders = { 'Cache-Control': 'no-store' };

function json(payload, status = 200) {
  return Response.json(payload, { status, headers: responseHeaders });
}

async function readJson(request) {
  if (Number(request.headers.get('Content-Length')) > maxRequestBytes) throw new RangeError();
  if (!request.body) throw new TypeError();
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let byteLength = 0;
  let text = '';
  try {
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      byteLength += part.value.byteLength;
      if (byteLength > maxRequestBytes) {
        await reader.cancel();
        throw new RangeError();
      }
      text += decoder.decode(part.value, { stream: true });
    }
    return JSON.parse(text + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

function modelConfiguration(env) {
  if (!env.ARTWORK_CHAT_MODEL) return null;
  const endpoint = new URL(env.ARTWORK_CHAT_ENDPOINT || 'https://api.openai.com/v1/chat/completions');
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname);
  if (!local && !env.ARTWORK_CHAT_API_KEY) return null;
  if ((endpoint.protocol !== 'https:' && !(local && endpoint.protocol === 'http:')) || endpoint.username || endpoint.password) {
    return null;
  }
  const headers = { 'Content-Type': 'application/json' };
  if (env.ARTWORK_CHAT_API_KEY) headers.Authorization = `Bearer ${env.ARTWORK_CHAT_API_KEY}`;
  return { endpoint, model: env.ARTWORK_CHAT_MODEL, headers };
}

export async function respondToChat(request, { env = process.env, fetchModel = globalThis.fetch } = {}) {
  let data;
  try {
    data = await readJson(request);
  } catch (error) {
    if (error instanceof RangeError) return json({ error: 'Keep the conversation below 48 KB.' }, 413);
    return json({ error: 'Send a valid JSON conversation.' }, 400);
  }

  let chat;
  try {
    chat = readChatInput(data);
  } catch (error) {
    return json({ error: error.message }, 400);
  }

  const context = getContext(chat);
  if (!context.selected.length) return json(sourceAnswer(context));

  try {
    const provider = modelConfiguration(env);
    if (provider) {
      const prompt = selectionPrompt(chat.messages, context);
      const response = await fetchModel(provider.endpoint, {
        method: 'POST',
        headers: provider.headers,
        redirect: 'error',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(12000)]),
        body: JSON.stringify({
          model: provider.model,
          messages: [
            { role: 'system', content: prompt.system },
            { role: 'user', content: prompt.content },
          ],
          max_completion_tokens: 550,
        }),
      });
      if (response.ok) {
        const payload = await response.json();
        const answer = selectedAnswer(payload?.choices?.[0]?.message?.content, prompt.evidence);
        if (answer) return json(answer);
      }
    }
  } catch {
    // Source notes remain usable if the configured model is unavailable.
  }

  return json(sourceAnswer(context));
}

export async function POST(request) {
  return respondToChat(request);
}
