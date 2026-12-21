# LLM dialogue tests · Monet's Water Lilies

This test pack accompanies the **Ask the guide** interaction in the [Cleveland presentation](https://jzhang2468.github.io/beyond-the-frame/#monet-immersive). The prototype screens show example questions and answers. In the presentation, choose **Ask the guide**, then **Open interactive guide** to try your own questions. The guide uses museum and conservation source notes. When a model is available, it selects from those notes, and the interface shows the supporting citations.

[Download the standalone LLM dialogue test package](https://github.com/jzhang2468/beyond-the-frame/releases/download/project-archive/Beyond-the-Frame-LLM-Dialogue-Test-Package.zip).

## Run the tests

From the repository root or the extracted package, run this with Node.js 22 or later.

```sh
node --test research/llm-dialogue-tests/chat.test.mjs
node research/llm-dialogue-tests/serve.mjs
```

The automated suite covers follow-up context, changing topics, citation selection with a model fixture, Chinese source answers, provider failure, request validation, and on-device response parsing. It requires no installed packages or credentials. The local preview opens at [127.0.0.1:8080](http://127.0.0.1:8080/).

1. Ask “What did the X-ray reveal?” and then “Where exactly?” The guide should identify the overpainted agapanthus in the lower-left area and cite its conservation sources.
2. Ask “Why is there no horizon?” The guide should move to the composition topic.
3. Ask “这幅画的颜色是怎样的？” The guide should reply in Chinese and cite the relevant color notes.
4. Choose **Load on-device AI** and ask “What did the X-ray reveal?” after the model is ready. A model-backed answer uses the **AI guide** label. The guide uses curated notes for questions the model declines and labels those responses **From the source notes**. The first model load may download several hundred megabytes, depending on browser support.

The preview server also supports an optional OpenAI-compatible service configured through `ARTWORK_CHAT_MODEL`, `ARTWORK_CHAT_ENDPOINT`, and, for a remote service, `ARTWORK_CHAT_API_KEY`. Keep credentials in the local environment.

## Optional real-model test

Run these commands from `research/llm-dialogue-tests/` to check that the same Qwen model revision used by the guide selects a cited note for the X-ray question. The first run fetches its model weights. Set `ARTWORK_MODEL_CACHE` to reuse a cache and `ARTWORK_MODEL_OFFLINE=1` to require cached files.

```sh
npm install --no-save --no-package-lock @huggingface/transformers@4.3.2
node --test real-model.test.mjs
```

## Test evidence

- [Real-model preview from the original Qwen test](evidence/model-response.png)
- [Source-note and follow-up preview](evidence/source-response.png)
- [Automated test cases](chat.test.mjs)
- [Conservation evidence and citation registry](../../viewer/artwork-sources.mjs)
