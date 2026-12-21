import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import { env, pipeline } from '@huggingface/transformers';
import { getContext, readChatInput } from '../../viewer/artwork-chat.mjs';
import { runWithTransformers } from '../../viewer/on-device.js';

const modelId = 'onnx-community/Qwen2.5-0.5B-Instruct';
const revision = '22942cb7d7ba4cc81bb4673549ca4d4614469b5e';
const offline = process.env.ARTWORK_MODEL_OFFLINE === '1';
if (process.env.ARTWORK_MODEL_CACHE) env.cacheDir = resolve(process.env.ARTWORK_MODEL_CACHE);
if (offline) env.allowRemoteModels = false;

test('Qwen selects a cited conservation note in a Monet conversation', async () => {
  const model = offline ? resolve(env.cacheDir, modelId, revision) : modelId;
  const generator = await pipeline('text-generation', model, {
    device: 'cpu',
    dtype: 'q8',
    revision,
    local_files_only: offline,
  });
  try {
    const messages = [
      { role: 'user', content: 'What did the X-ray reveal?' },
      { role: 'assistant', content: 'It revealed a plant that Monet painted over.' },
      { role: 'user', content: 'Where exactly?' },
    ];
    const context = getContext(readChatInput({ messages }));
    const answer = await runWithTransformers(generator, messages, context);
    assert.equal(answer?.mode, 'model');
    assert.ok(answer.sources.some(({ id }) => id === 'yoder' || id === 'slam'));
  } finally {
    await generator.dispose();
  }
});
