import assert from "node:assert/strict";
import { questions, categories } from "../site/questions.js";
assert.equal(questions.length, 20, "Тест должен содержать 20 вопросов");
assert.equal(new Set(questions.map(q => q.id)).size, 20, "Идентификаторы должны быть уникальны");
const keys = {};
for (const category of categories) {
  assert.equal(questions.filter(q => q.category === category.id).length, category.count, category.name);
}
for (const question of questions) {
  assert.ok(categories.some(c => c.id === question.category), question.id);
  assert.ok(question.title && question.prompt && question.lesson, question.id);
  assert.equal(question.options.length, 4, question.id);
  assert.equal(new Set(question.options.map(o => o.id)).size, 4, question.id);
  assert.ok(question.options.some(o => o.id === question.correct), question.id);
  for (const option of question.options) assert.ok(option.text && option.explanation, question.id + "/" + option.id);
  assert.equal(new URL(question.source.url).protocol, "https:", question.id);
  keys[question.correct] = (keys[question.correct] || 0) + 1;
}
assert.deepEqual(keys, { a: 5, b: 5, c: 5, d: 5 });
console.log("Проверено: 20 вопросов; темы 7/6/4/3; 80 вариантов с объяснениями; ключи 5/5/5/5.");
