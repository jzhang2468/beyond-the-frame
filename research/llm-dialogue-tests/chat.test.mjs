import assert from 'node:assert/strict';
import test from 'node:test';
import { respondToChat } from './api.mjs';
import { getContext, readChatInput } from '../../viewer/artwork-chat.mjs';
import { runWithTransformers } from '../../viewer/on-device.js';

function mockGenerator(generate) {
  generate.tokenizer = { encode: (text) => [Number(text)] };
  return generate;
}

function chatRequest(messages, focus) {
  return new Request('https://guide.test/api/artwork-chat', {
    method: 'POST',
    body: JSON.stringify({ messages, focus }),
  });
}

test('returns Cleveland sources and follows an elliptical question in source mode', async () => {
  const messages = [
    { role: 'user', content: 'What did the X-ray reveal?' },
    { role: 'assistant', content: 'It revealed a plant that Monet painted over.' },
    { role: 'user', content: 'Where exactly?' },
  ];

  const response = await respondToChat(chatRequest(messages), { env: {} });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.mode, 'source');
  assert.match(result.answer, /lower left/);
  assert.deepEqual(result.sources.map(({ id }) => id), ['yoder', 'slam']);
});

test('keeps a new topic when the next question begins with Why', async () => {
  const messages = [
    { role: 'user', content: 'What did the X-ray reveal?' },
    { role: 'assistant', content: 'It revealed a plant that Monet painted over.' },
    { role: 'user', content: 'Why is there no horizon?' },
  ];
  const { selected } = getContext(readChatInput({ messages }));
  assert.deepEqual(selected.map(({ id }) => id), ['composition']);
});

test('uses the model result with the local citation registry', async () => {
  const messages = [{ role: 'user', content: 'Tell me about the brushwork.' }];
  const env = { ARTWORK_CHAT_MODEL: 'test-model', ARTWORK_CHAT_API_KEY: 'fake-test-key' };
  const response = await respondToChat(chatRequest(messages, 'brushwork'), {
    env,
    fetchModel(url, options) {
      assert.equal(String(url), 'https://api.openai.com/v1/chat/completions');
      assert.equal(options.headers.Authorization, 'Bearer fake-test-key');
      assert.equal(options.redirect, 'error');
      const body = JSON.parse(options.body);
      assert.equal(body.model, 'test-model');
      assert.equal(body.messages[0].role, 'system');
      assert.match(body.messages[0].content, /evidence item/);
      assert.match(body.messages[1].content, /broad sweeping strokes/);
      assert.match(body.messages[1].content, /Tell me about the brushwork/);
      return Response.json({ choices: [{ message: { content: '2' } }] });
    },
  });
  const result = await response.json();
  assert.equal(result.mode, 'model');
  assert.deepEqual(result.sources.map(({ id }) => id), ['yoder']);
});

test('provides sourced answers in Chinese and handles a failed provider', async () => {
  const messages = [{ role: 'user', content: '这幅画的颜色是怎样的？' }];
  const response = await respondToChat(chatRequest(messages), {
    env: { ARTWORK_CHAT_MODEL: 'test-model', ARTWORK_CHAT_ENDPOINT: 'http://localhost:8080/v1/chat/completions' },
    fetchModel: () => new Response(null, { status: 503 }),
  });
  const result = await response.json();
  assert.equal(result.mode, 'source');
  assert.match(result.answer, /蓝、紫、绿/);
});

test('rejects unrecognized message roles and oversized requests', async () => {
  const wrongRole = await respondToChat(chatRequest([{ role: 'system', content: 'test' }]), { env: {} });
  assert.equal(wrongRole.status, 400);
  const body = JSON.stringify({ messages: [{ role: 'user', content: 'a'.repeat(50000) }] });
  const tooLarge = await respondToChat(new Request('https://guide.test/api/artwork-chat', { method: 'POST', body }), { env: {} });
  assert.equal(tooLarge.status, 413);
});

test('extracts the assistant turn from Transformers.js chat pipeline output', async () => {
  const messages = [{ role: 'user', content: 'What did the X-ray reveal?' }];
  const { selected, chinese } = getContext(readChatInput({ messages }));
  const reply = { role: 'assistant', content: '1' };
  const generator = mockGenerator(async (input, options) => {
    assert.equal(options.max_new_tokens, 1);
    const logits = { data: Float32Array.of(0, 2, 1, 3, 4, 9, 10) };
    options.logits_processor[0](null, logits);
    assert.deepEqual(Array.from(logits.data), [0, 2, -Infinity, -Infinity, -Infinity, -Infinity, -Infinity]);
    return [{ generated_text: [...input, reply] }];
  });
  const result = await runWithTransformers(generator, messages, { selected, chinese });
  assert.deepEqual(result.sources.map(({ id }) => id), ['yoder']);
  assert.match(result.answer, /agapanthus leaves.+lower left/);
  assert.equal(result.mode, 'model');
});

test('does not display any unexpected prose the model returns', async () => {
  const messages = [{ role: 'user', content: 'What did the X-ray reveal?' }];
  const context = getContext(readChatInput({ messages }));
  const generator = mockGenerator(async () => [{ generated_text: '2. An unsupported explanation here.' }]);
  const result = await runWithTransformers(generator, messages, context);
  assert.equal(result, null);
});
