import test from 'node:test';
import assert from 'node:assert/strict';
import { questions, TEST_VERSION } from '../site/questions.js';
import { newAttempt, parseAttempt, tally, scoreLabel, avatarFill, resolveRoute } from '../site/core.js';

const fresh = () => newAttempt(() => 0.25, 1000);

test('новая попытка не содержит ответов; варианты перемешаны и независимы', () => {
  const a = fresh(), b = fresh();
  assert.equal(a.answers.length, 20);
  assert.ok(a.answers.every(v => v === null));
  for (const [i, order] of a.orders.entries()) {
    assert.deepEqual([...order].sort(), questions[i].options.map(o => o.id).sort());
    assert.notDeepEqual(order, questions[i].options.map(o => o.id));
  }
  a.answers[0] = 'a'; a.orders[0].reverse();
  assert.equal(b.answers[0], null);
  assert.notDeepEqual(a.orders[0], b.orders[0]);
});

test('восстановление сохраняет порядок, ответы и отметки; лишние поля отбрасываются', () => {
  const a = fresh();
  a.answers[3] = 'unknown'; a.answers[5] = 'b'; a.marked[5] = true; a.current = 5; a.revision = 8;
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
    a.answers = questions.map((q, i) => i < count ? q.correct : q.options.find(o => o.id !== q.correct).id);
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

test('неизвестные и пропущенные ответы различаются и не дают баллов', () => {
  const a = fresh(); a.answers[0] = 'unknown'; a.answers[1] = questions[1].correct;
  const result = tally(a);
  assert.equal(result.unknown, 1); assert.equal(result.skipped, 18);
  assert.equal(result.answered, 1); assert.equal(result.correct, 1);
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
