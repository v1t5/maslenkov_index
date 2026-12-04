import { questions, categories, TEST_VERSION } from "./questions.js";

export const STORAGE_KEY = "maslenkov.attempt";
export function newAttempt(random = Math.random, now = Date.now()) {
  const orders = questions.map(q => {
    const ids = q.options.map(o => o.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    return ids;
  });
  return { version: TEST_VERSION, startedAt: now, finishedAt: null, current: 0,
    answers: questions.map(() => null), marked: questions.map(() => false),
    orders, status: "active", revision: 0 };
}
export function parseAttempt(raw) {
  if (!raw) return { attempt: null, reason: null };
  try {
    const a = JSON.parse(raw);
    if (!a || a.version !== TEST_VERSION) return { attempt: null, reason: "version" };
    const valid = Array.isArray(a.answers) && a.answers.length === 20 &&
      a.answers.every((v, i) => v === null || v === "unknown" || questions[i].options.some(o => o.id === v)) &&
      Array.isArray(a.marked) && a.marked.length === 20 && a.marked.every(v => typeof v === "boolean") &&
      Array.isArray(a.orders) && a.orders.length === 20 && a.orders.every((order, i) =>
        Array.isArray(order) && order.length === 4 && new Set(order).size === 4 &&
        order.every(id => questions[i].options.some(o => o.id === id))) &&
      Number.isInteger(a.current) && a.current >= 0 && a.current < 20 &&
      Number.isFinite(a.startedAt) && a.startedAt > 0 &&
      Number.isInteger(a.revision) && a.revision >= 0 &&
      ((a.status === "active" && a.finishedAt === null) ||
       (a.status === "complete" && Number.isFinite(a.finishedAt) && a.finishedAt >= a.startedAt));
    if (!valid) return { attempt: null, reason: "corrupt" };
    return { attempt: { version: a.version, startedAt: a.startedAt, finishedAt: a.finishedAt,
      current: a.current, answers: [...a.answers], marked: [...a.marked],
      orders: a.orders.map(o => [...o]), status: a.status, revision: a.revision }, reason: null };
  } catch { return { attempt: null, reason: "corrupt" }; }
}
export function tally(attempt) {
  const correct = questions.filter((q, i) => attempt.answers[i] === q.correct).length;
  return { correct, value: correct / 4, total: questions.length,
    answered: attempt.answers.filter(a => a && a !== "unknown").length,
    unknown: attempt.answers.filter(a => a === "unknown").length,
    skipped: attempt.answers.filter(a => a === null).length,
    categories: categories.map(c => ({ ...c,
      correct: questions.filter((q, i) => q.category === c.id && attempt.answers[i] === q.correct).length })) };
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
