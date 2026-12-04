import { questions, questionBank, categories, TEST_VERSION } from "./questions.js";

export const STORAGE_KEY = "maslenkov.attempt";
export const ATTEMPT_SIZE = categories.reduce((sum, c) => sum + c.count, 0);
const questionsById = new Map(questionBank.map(q => [q.id, q]));

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function attemptQuestions(attempt) {
  return attempt.questionIds.map(id => questionsById.get(id));
}
export function newAttempt(random = Math.random, now = Date.now(), previousQuestionIds = []) {
  const previous = new Set(previousQuestionIds);
  const selected = categories.flatMap(category => {
    const pool = questionBank.filter(q => q.category === category.id);
    const fresh = shuffle(pool.filter(q => !previous.has(q.id)), random);
    const repeated = shuffle(pool.filter(q => previous.has(q.id)), random);
    return shuffle([...fresh, ...repeated].slice(0, category.count), random);
  });
  const orders = selected.map(q => shuffle(q.options.map(o => o.id), random));
  return { version: TEST_VERSION, startedAt: now, finishedAt: null, current: 0,
    questionIds: selected.map(q => q.id),
    answers: selected.map(() => null), marked: selected.map(() => false),
    orders, status: "active", revision: 0 };
}
export function parseAttempt(raw) {
  if (!raw) return { attempt: null, reason: null };
  try {
    const a = JSON.parse(raw);
    const legacy = a?.version === "2026.12.1";
    if (!a || (!legacy && a.version !== TEST_VERSION)) return { attempt: null, reason: "version" };
    const questionIds = legacy ? questions.map(q => q.id) : a.questionIds;
    const validQuestions = Array.isArray(questionIds) && questionIds.length === ATTEMPT_SIZE &&
      new Set(questionIds).size === ATTEMPT_SIZE && questionIds.every(id => questionsById.has(id)) &&
      categories.every(c => questionIds.filter(id => questionsById.get(id).category === c.id).length === c.count);
    if (!validQuestions || !Array.isArray(a.answers)) return { attempt: null, reason: "corrupt" };
    const selected = questionIds.map(id => questionsById.get(id));
    const answers = a.answers.map(v => legacy && v === "unknown" ? null : v);
    const valid = answers.length === ATTEMPT_SIZE &&
      answers.every((v, i) => v === null || selected[i].options.some(o => o.id === v)) &&
      Array.isArray(a.marked) && a.marked.length === 20 && a.marked.every(v => typeof v === "boolean") &&
      Array.isArray(a.orders) && a.orders.length === 20 && a.orders.every((order, i) =>
        Array.isArray(order) && order.length === 4 && new Set(order).size === 4 &&
        order.every(id => selected[i].options.some(o => o.id === id))) &&
      Number.isInteger(a.current) && a.current >= 0 && a.current < 20 &&
      Number.isFinite(a.startedAt) && a.startedAt > 0 &&
      Number.isInteger(a.revision) && a.revision >= 0 &&
      ((a.status === "active" && a.finishedAt === null) ||
       (a.status === "complete" && Number.isFinite(a.finishedAt) && a.finishedAt >= a.startedAt));
    if (!valid) return { attempt: null, reason: "corrupt" };
    return { attempt: { version: TEST_VERSION, startedAt: a.startedAt, finishedAt: a.finishedAt,
      questionIds: [...questionIds], current: a.current, answers, marked: [...a.marked],
      orders: a.orders.map(o => [...o]), status: a.status, revision: a.revision }, reason: legacy ? "migrated" : null };
  } catch { return { attempt: null, reason: "corrupt" }; }
}
export function tally(attempt) {
  const selected = attemptQuestions(attempt);
  const correct = selected.filter((q, i) => attempt.answers[i] === q.correct).length;
  return { correct, value: correct / 4, total: selected.length,
    answered: attempt.answers.filter(a => a !== null).length,
    skipped: attempt.answers.filter(a => a === null).length,
    categories: categories.map(c => ({ ...c,
      correct: selected.filter((q, i) => q.category === c.id && attempt.answers[i] === q.correct).length })) };
}
export function scoreLabel(value) {
  if (!Number.isFinite(value) || value < 0 || value > 5) throw new RangeError("Оценка вне шкалы");
  const surname = !Number.isInteger(value) ? "Масленкова" : value === 1 ? "Масленков" : value >= 2 && value <= 4 ? "Масленкова" : "Масленковых";
  return { number: value.toLocaleString("ru-RU", { maximumFractionDigits: 2 }), surname };
}
export function verdict(value) {
  if (value === 5) return { title: "Масленков одобряет Масленкова", badge: "Все системы в норме" };
  if (value >= 4) return { title: "Предусмотрел отказ до пятничного релиза", badge: "Прод доверяет" };
  if (value >= 3) return { title: "Решения принимает сам", badge: "Дежурство без паники" };
  if (value >= 2) return { title: "Ретраит. Уже с backoff", badge: "Система набирает опыт" };
  return { title: "Масленков прогревается", badge: "Есть куда масштабироваться" };
}
export function avatarFill(value, index) { return Math.min(1, Math.max(0, value - index)); }
export function resolveRoute(hash, attempt) {
  const route = hash.replace(/^#\/?/, "");
  if (!route || route === "start") return { screen: "start" };
  if (!attempt) return { screen: "start" };
  if (attempt.status === "complete") return { screen: route === "review" ? "review" : "result" };
  if (route === "submit") return { screen: "submit" };
  const match = /^question\/([1-9]|1[0-9]|20)$/.exec(route);
  return { screen: "question", index: match ? Number(match[1]) - 1 : attempt.current };
}
