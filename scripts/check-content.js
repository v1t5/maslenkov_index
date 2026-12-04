import assert from "node:assert/strict";
import { questions, reserveQuestions, questionBank, categories } from "../site/questions.js";
assert.equal(questions.length, 20, "Тест должен содержать 20 вопросов");
assert.equal(reserveQuestions.length, 12, "Резерв должен содержать 12 вопросов");
assert.equal(new Set(questionBank.map(q => q.id)).size, 32, "Идентификаторы банка должны быть уникальны");
const keys = {};
const reserveCounts = { design: 4, code: 4, operations: 2, judgment: 2 };
for (const category of categories) {
  assert.equal(questions.filter(q => q.category === category.id).length, category.count, category.name);
  assert.equal(reserveQuestions.filter(q => q.category === category.id).length, reserveCounts[category.id], category.name);
}
for (const question of questionBank) {
  assert.ok(categories.some(c => c.id === question.category), question.id);
  assert.ok(question.title && question.prompt && question.lesson, question.id);
  assert.equal(question.options.length, 4, question.id);
  assert.equal(new Set(question.options.map(o => o.id)).size, 4, question.id);
  assert.ok(question.options.some(o => o.id === question.correct), question.id);
  for (const option of question.options) assert.ok(option.text && option.explanation, question.id + "/" + option.id);
  assert.equal(new URL(question.source.url).protocol, "https:", question.id);
  keys[question.correct] = (keys[question.correct] || 0) + 1;
}
assert.deepEqual(keys, { a: 8, b: 8, c: 8, d: 8 });
console.log("Проверено: 20 основных + 12 резервных; 128 вариантов с объяснениями; ключи 8/8/8/8.");
