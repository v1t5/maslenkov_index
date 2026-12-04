import test from 'node:test';
import assert from 'node:assert/strict';
import { questions, questionBank, categories, TEST_VERSION } from '../site/questions.js';
import { newAttempt, attemptQuestions, parseAttempt, tally, scoreLabel, avatarFill, resolveRoute } from '../site/core.js';

const fresh = () => newAttempt(() => 0.25, 1000);

test('новая попытка не содержит ответов; варианты перемешаны и независимы', () => {
  const a = fresh(), b = fresh();
  assert.equal(a.answers.length, 20);
  assert.ok(a.answers.every(v => v === null));
  for (const [i, order] of a.orders.entries()) {
    assert.deepEqual([...order].sort(), attemptQuestions(a)[i].options.map(o => o.id).sort());
    assert.notDeepEqual(order, attemptQuestions(a)[i].options.map(o => o.id));
  }
  a.answers[0] = 'a'; a.orders[0].reverse();
  assert.equal(b.answers[0], null);
  assert.notDeepEqual(a.orders[0], b.orders[0]);
});

test('восстановление сохраняет порядок, ответы и отметки; лишние поля отбрасываются', () => {
  const a = fresh();
  a.answers[3] = 'c'; a.answers[5] = 'b'; a.marked[5] = true; a.current = 5; a.revision = 8;
  const restored = parseAttempt(JSON.stringify({ ...a, injected: 'ignored' }));
  assert.equal(restored.reason, null);
  assert.deepEqual(restored.attempt, a);
  a.status = 'complete'; a.finishedAt = 1200;
  assert.deepEqual(parseAttempt(JSON.stringify(a)).attempt, a);
});

test('повреждённые или несовместимые данные не восстанавливаются', () => {
  assert.deepEqual(parseAttempt(null), { attempt: null, reason: null });
  assert.equal(parseAttempt('{').reason, 'corrupt');
  assert.equal(parseAttempt(JSON.stringify({ version: 'old' })).reason, 'version');
  const mutations = [
    a => { a.answers.pop(); }, a => { a.answers[0] = '<script>'; },
    a => { a.answers[0] = 'unknown'; },
    a => { a.questionIds[0] = 'missing'; }, a => { a.questionIds[0] = a.questionIds[1]; },
    a => { a.questionIds.pop(); }, a => { delete a.questionIds; },
    a => { a.questionIds[0] = questionBank.find(q => q.category === 'code' && !a.questionIds.includes(q.id)).id; },
    a => { a.orders[0] = ['a', 'a', 'c', 'd']; }, a => { a.orders[0][0] = 'z'; },
    a => { a.marked[0] = 1; }, a => { a.current = 20; },
    a => { a.revision = -1; }, a => { a.startedAt = null; },
    a => { a.status = 'complete'; a.finishedAt = 999; },
    a => { a.finishedAt = 1200; }, a => { a.status = 'unexpected'; },
  ];
  for (const mutate of mutations) {
    const a = fresh(); mutate(a);
    assert.equal(parseAttempt(JSON.stringify(a)).reason, 'corrupt');
  }
  assert.equal(fresh().version, TEST_VERSION);
});

test('вся шкала от 0/20 до 20/20: четверти, темы и заполнение пяти аватаров', () => {
  for (let count = 0; count <= 20; count++) {
    const a = fresh();
    a.answers = attemptQuestions(a).map((q, i) => i < count ? q.correct : q.options.find(o => o.id !== q.correct).id);
    const result = tally(a);
    assert.equal(result.correct, count);
    assert.equal(result.value, count / 4);
    assert.equal(result.answered, 20);
    assert.equal(result.categories.reduce((sum, c) => sum + c.correct, 0), count);
    assert.equal(Array.from({ length: 5 }, (_, i) => avatarFill(result.value, i)).reduce((a, b) => a + b), count / 4);
    const label = scoreLabel(result.value);
    assert.ok(!label.number.includes('.'));
    assert.equal(label.surname, count % 4 ? 'Масленкова' : count === 4 ? 'Масленков' : [8, 12, 16].includes(count) ? 'Масленкова' : 'Масленковых');
  }
  assert.deepEqual(scoreLabel(3.5), { number: '3,5', surname: 'Масленкова' });
  assert.deepEqual(scoreLabel(0.25), { number: '0,25', surname: 'Масленкова' });
  for (const value of [-1, 6, NaN, Infinity]) assert.throws(() => scoreLabel(value), RangeError);
});

test('пропуски не дают баллов; служебного варианта больше нет', () => {
  const a = fresh(); a.answers[1] = attemptQuestions(a)[1].correct;
  const result = tally(a);
  assert.ok(!('unknown' in result)); assert.equal(result.skipped, 19);
  assert.equal(result.answered, 1); assert.equal(result.correct, 1);
});

function seeded(seed) {
  let state = seed;
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}

test('ротация: 20 уникальных вопросов, квоты 7/6/4/3 и все 32 вопроса доступны', () => {
  const seen = new Set();
  const selections = new Set();
  const random = seeded(20261204);
  for (let seed = 1; seed <= 64; seed++) {
    const a = newAttempt(random, 1000);
    assert.equal(a.questionIds.length, 20);
    assert.equal(new Set(a.questionIds).size, 20);
    selections.add([...a.questionIds].sort().join(','));
    for (const id of a.questionIds) seen.add(id);
    for (const c of categories) assert.equal(attemptQuestions(a).filter(q => q.category === c.id).length, c.count);
    assert.deepEqual(parseAttempt(JSON.stringify(a)).attempt, a);
    a.answers = attemptQuestions(a).map(q => q.correct);
    assert.equal(tally(a).correct, 20);
    assert.equal(tally(a).value, 5);
  }
  assert.equal(seen.size, 32);
  assert.ok(selections.size > 1);
});

test('новая попытка включает все 12 вопросов, которых не было в предыдущей', () => {
  let previous = fresh();
  for (let seed = 1; seed <= 32; seed++) {
    const before = structuredClone(previous);
    const next = newAttempt(seeded(seed), 2000, previous.questionIds);
    const unseen = questionBank.filter(q => !previous.questionIds.includes(q.id)).map(q => q.id);
    assert.equal(unseen.length, 12);
    assert.ok(unseen.every(id => next.questionIds.includes(id)));
    assert.equal(next.questionIds.filter(id => previous.questionIds.includes(id)).length, 8);
    for (const c of categories) assert.equal(attemptQuestions(next).filter(q => q.category === c.id).length, c.count);
    assert.deepEqual(previous, before);
    previous = next;
  }
});

test('миграция старой активной и завершённой попыток сохраняет вопросы, ответы и оценку', () => {
  for (const status of ['active', 'complete']) {
    const legacy = {
      version: '2026.12.1', startedAt: 1000, finishedAt: status === 'complete' ? 2000 : null,
      status, current: 8, revision: 15,
      answers: questions.map((q, i) => i < 14 ? q.correct : i === 14 ? 'unknown' : null),
      marked: questions.map((_, i) => i === 3),
      orders: questions.map(q => q.options.map(o => o.id).reverse()),
    };
    const migrated = parseAttempt(JSON.stringify(legacy));
    assert.equal(migrated.reason, 'migrated');
    assert.deepEqual(migrated.attempt.questionIds, questions.map(q => q.id));
    assert.deepEqual(migrated.attempt.orders, legacy.orders);
    assert.deepEqual(migrated.attempt.marked, legacy.marked);
    assert.equal(migrated.attempt.current, 8);
    assert.equal(migrated.attempt.status, status);
    assert.equal(migrated.attempt.answers[14], null);
    assert.equal(tally(migrated.attempt).correct, 14);
    assert.equal(tally(migrated.attempt).value, 3.5);
    assert.equal(tally(migrated.attempt).skipped, 6);
    assert.equal(parseAttempt(JSON.stringify(migrated.attempt)).reason, null);
  }
});

test('маршруты защищают завершённую попытку и восстанавливают текущий вопрос', () => {
  assert.deepEqual(resolveRoute('#review', null), { screen: 'start' });
  const a = fresh(); a.current = 7;
  assert.deepEqual(resolveRoute('#question/20', a), { screen: 'question', index: 19 });
  assert.deepEqual(resolveRoute('#question/21', a), { screen: 'question', index: 7 });
  assert.deepEqual(resolveRoute('#result', a), { screen: 'question', index: 7 });
  assert.deepEqual(resolveRoute('#submit', a), { screen: 'submit' });
  a.status = 'complete'; a.finishedAt = 1200;
  assert.deepEqual(resolveRoute('#question/1', a), { screen: 'result' });
  assert.deepEqual(resolveRoute('#review', a), { screen: 'review' });
  assert.deepEqual(resolveRoute('#start', a), { screen: 'start' });
});
