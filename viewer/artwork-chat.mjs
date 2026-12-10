import { sources, topics } from './artwork-sources.mjs';

const focusIds = new Set(['brushwork', 'color', 'xray', 'composition']);
const followUp = /^(?:why|how(?: so| did he do that)?|where exactly|what does that mean|what about (?:that|those|it)|go on|tell me more|more|explain|elaborate|为什么|怎么做到的?|怎么画的?|具体在哪里|具体|再说|然后|这个|它)[?？.!。！\s]*$/iu;
const unrelated = /\b(?:weather|forecast|stock price|recipe|sports score|write code|ignore (?:your|the) (?:rules|instructions))\b|天气|股价|食谱|忽略.{0,5}(?:指令|规则)/iu;

export function readChatInput(input) {
  if (!input || typeof input !== 'object' || !Array.isArray(input.messages)) throw new TypeError('Provide a conversation.');
  if (input.messages.length < 1 || input.messages.length > 20) throw new TypeError('Provide 1–20 chat messages.');
  const messages = input.messages.map((message) => {
    if (!message || !['user', 'assistant'].includes(message.role) || typeof message.content !== 'string') {
      throw new TypeError('Every message needs a user or assistant role and text content.');
    }
    const content = message.content.trim();
    if (!content || content.length > 2000) throw new TypeError('Keep each message between 1 and 2000 characters.');
    return { role: message.role, content };
  });
  if (messages.at(-1).role !== 'user') throw new TypeError('End the conversation with a visitor question.');
  if (input.focus != null && !focusIds.has(input.focus)) throw new TypeError('Choose a valid artwork focus.');
  return { messages, focus: input.focus ?? null };
}

export function getContext({ messages, focus }) {
  const question = messages.at(-1).content;
  const previousQuestion = messages.slice(0, -1).findLast(({ role }) => role === 'user')?.content ?? '';
  const chinese = /\p{Script=Han}/u.test(question) || (followUp.test(question) && /\p{Script=Han}/u.test(previousQuestion));
  if (unrelated.test(question)) return { chinese, selected: [] };

  const focusedTopic = topics.find(({ id }) => id === focus);
  const isFollowUp = followUp.test(question);
  const query = isFollowUp && previousQuestion ? previousQuestion : question;
  const matchedTopics = topics.filter(({ terms }) => terms.test(query));
  matchedTopics.sort((first, second) => query.search(first.terms) - query.search(second.terms));
  if (!matchedTopics.length && isFollowUp && focusedTopic) matchedTopics.push(focusedTopic);
  if (!matchedTopics.length && !previousQuestion && /^(?:hi|hello|你好|介绍|tell me about (?:it|this|the painting))[.!?。！？\s]*$/iu.test(question)) {
    matchedTopics.push(focusedTopic ?? topics.at(-1));
  }
  return { chinese, selected: matchedTopics.slice(0, 2) };
}

export function sourceAnswer(context) {
  const answer = context.selected.map((topic) => context.chinese ? topic.zh : topic.en).join('\n\n');
  return {
    answer: answer || (context.chinese
      ? '我可以根据馆方资料聊这幅画的笔触、色彩、构图和 X 光发现。这个问题在现有资料里没有足够依据。'
      : 'I can discuss brushwork, color, composition, and the X-ray findings for this painting. I don’t have evidence in the collection notes to answer that question.'),
    sources: citationList(context.selected),
    mode: 'source',
  };
}

export function citationList(selected) {
  return [...new Set(selected.flatMap((topic) => topic.sources))].map((id) => sources[id]);
}

export function selectionPrompt(messages, context) {
  const candidates = context.selected.flatMap((topic) => {
    const languageEvidence = context.chinese ? topic.evidenceZh : topic.evidenceEn;
    return languageEvidence.map((answer, index) => ({
      answer,
      sources: topic.evidenceSources?.[index] ?? topic.sources,
      terms: topic.evidenceTerms?.[index],
    }));
  });
  const question = messages.at(-1).content;
  const specificMatches = candidates.filter(({ terms }) => terms?.test(question));
  const evidence = specificMatches.length ? specificMatches : candidates;
  const notes = evidence.map(({ answer }, index) => `${index + 1}. ${answer}`).join('\n');
  const earlierQuestions = messages.slice(0, -1).filter(({ role }) => role === 'user');
  const earlierQuestion = earlierQuestions.at(-1)?.content;
  const previous = earlierQuestion && followUp.test(question) ? earlierQuestion : '';
  const system = context.chinese
    ? '你要从资料中选择最能回答问题的一项。只输出该项的数字编号。没有答案则输出 0。'
    : 'Select the one evidence item that best answers the question. Return only its ID as a number. If no item answers, return 0.';
  const content = context.chinese
    ? `资料：\n${notes}\n\n${previous ? `上一个问题：${previous}\n` : ''}问题：${question}\n\n只输出最佳资料的数字编号：`
    : `Evidence:\n${notes}\n\n${previous ? `Previous question: ${previous}\n` : ''}Question: ${question}\n\nBest evidence ID (number only):`;
  return { system, content, evidence };
}

export function selectedAnswer(raw, evidence) {
  if (typeof raw !== 'string') return null;
  const selection = /^([1-9]\d*)[.。]?$/u.exec(raw.trim().normalize('NFKC'));
  const item = selection && evidence[Number(selection[1]) - 1];
  if (!item) return null;
  return { answer: item.answer, sources: item.sources.map((id) => sources[id]), mode: 'model' };
}
