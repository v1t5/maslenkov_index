import { categories } from "./questions.js";
import { STORAGE_KEY, newAttempt, attemptQuestions, parseAttempt, tally, scoreLabel, verdict, avatarFill, resolveRoute } from "./core.js";
import { downloadCard } from "./card.js";

const main = document.querySelector("main");
const notice = document.querySelector("#notice");
let attempt = null;
let reviewErrorsOnly = false;
let storageAvailable = true;
const restored = (() => {
  try { return parseAttempt(localStorage.getItem(STORAGE_KEY)); }
  catch { storageAvailable = false; return { attempt: null, reason: "storage" }; }
})();
attempt = restored.attempt;
function announce(message) { notice.textContent = message; notice.hidden = !message; }
if (restored.reason === "version") announce("Банк вопросов обновился. Предыдущая попытка несовместима с этой версией — начни новую.");
if (restored.reason === "corrupt") announce("Не удалось восстановить сохранённую попытку. Можно начать новую.");
if (restored.reason === "migrated") {
  announce("Сохранённая попытка обновлена. Вопросы и выбранные ответы сохранены; прежние служебные варианты учтены как пропуски.");
  persist();
}
if (!storageAvailable) announce("Браузер не разрешает сохранение. Тест работает, но после закрытия страницы прогресс потеряется.");

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith("on")) el.addEventListener(key.slice(2), value);
    else if (key === "className") el.className = value;
    else if (value !== false && value !== null && value !== undefined) el.setAttribute(key, value === true ? "" : value);
  }
  for (const child of children.flat(Infinity)) {
    if (child !== null && child !== undefined && child !== false) el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}
function button(text, action, kind = "secondary", extra = {}) {
  return h("button", { type: "button", className: "button " + kind, onclick: action, ...extra }, text);
}
function persist() {
  attempt.revision++;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(attempt)); }
  catch {
    storageAvailable = false;
    announce("Прогресс остаётся в открытой вкладке, но браузер не смог его сохранить. Не закрывай страницу до результата.");
  }
}
function navigate(route) {
  if (location.hash === "#" + route) render();
  else location.hash = route;
}
function confirmRestart() {
  if (!attempt) { start(); return; }
  const dialog = h("dialog", { className: "confirm-dialog", "aria-labelledby": "restart-title" },
    h("h2", { id: "restart-title" }, "Начать заново?"),
    h("p", {}, "Текущая попытка и её результат будут заменены. Сначала можно сохранить карточку."),
    h("div", { className: "actions" },
      button("Оставить попытку", () => dialog.close(), "secondary", { autofocus: true }),
      button("Начать новую", () => { dialog.close(); start(); }, "primary")));
  dialog.addEventListener("close", () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
}
function start() {
  attempt = newAttempt(Math.random, Date.now(), attempt?.questionIds ?? []);
  reviewErrorsOnly = false;
  persist();
  navigate("question/1");
}
function goQuestion(index) {
  attempt.current = index;
  persist();
  navigate("question/" + (index + 1));
}
function avatar(value, i) {
  const fill = avatarFill(value, i) * 100;
  const photo = () => h("span", { className: "portrait" },
    h("img", { src: "./assets/maslenkov-reference.png", alt: "", draggable: "false" }));
  return h("span", { className: "avatar", "aria-hidden": "true" },
    h("span", { className: "avatar-base" }, photo()),
    h("span", { className: "avatar-filled", style: "clip-path: inset(0 " + (100 - fill) + "% 0 0)" }, photo()));
}
function resultCard(value, preview = false) {
  const label = scoreLabel(value);
  const tier = verdict(value);
  return h("div", { className: "result-card" + (preview ? " is-preview" : "") },
    h("div", { className: "card-topline" }, "Уровень разработчика"),
    h("div", { className: "avatars" }, Array.from({ length: 5 }, (_, i) => avatar(value, i))),
    h("p", { className: "score", "aria-label": label.number + " " + label.surname },
      h("span", { className: "score-number" }, label.number), " ",
      h("span", { className: "score-name" }, label.surname)),
    h("p", { className: "verdict" }, tier.title),
    h("span", { className: "result-badge" }, tier.badge));
}
function startScreen() {
  const resume = attempt && attempt.status === "active";
  const finished = attempt && attempt.status === "complete";
  return h("div", { className: "start-screen" },
    h("section", { className: "welcome" },
      h("div", { className: "welcome-copy" },
        h("h1", {}, "Насколько ты ", h("span", {}, "Масленков?")),
        h("p", { className: "lead" }, "Проектируешь системы? Пишешь код? Держишь прод? Отец/Мать 3х детей?", h("br"), "Проверим инженерную интуицию!"),
        h("p", { className: "audience" }, "Для senior, senior+, staff и lead"),
        h("div", { className: "facts" }, h("span", {}, h("strong", {}, "20"), " вопросов"), h("span", {}, h("strong", {}, "30–40"), " минут"), h("span", {}, "Без таймера")),
        h("div", { className: "actions welcome-actions" },
          button(resume ? "Продолжить тест" : finished ? "Мой результат" : "Начать тест",
            () => resume ? goQuestion(attempt.current) : finished ? navigate("result") : start(), "primary"),
          attempt ? button("Начать заново", confirmRestart, "text-button") : null),
        resume ? h("p", { className: "save-note" }, "Сохранено ответов: " + attempt.answers.filter(v => v !== null).length + " из 20. Можно продолжить с этого места.") : null,
        h("p", { className: "small-note" }, "20 ситуаций из банка 32 вопросов. В новой попытке состав обновится. Разбор каждого ответа — в финале.")),
      h("figure", { className: "preview" }, resultCard(3.5, true), h("figcaption", {}, "Пример результата. Твой ещё предстоит узнать."))),
    h("section", { className: "topics", "aria-labelledby": "topics-heading" },
      h("h2", { id: "topics-heading" }, "От кода до последствий"),
      h("div", { className: "topic-list" }, categories.map(c => h("div", { className: "topic" },
        h("span", { className: "topic-count" }, String(c.count).padStart(2, "0")),
        h("div", {}, h("h3", {}, c.name), h("p", {}, ({
          design: "Отказы, кеш, очереди и границы гарантий.",
          code: "Гонки, SQL, совместимость и безопасность.",
          operations: "Ретраи, миграции и восстановление.",
          judgment: "Миграции систем, платформы и приоритеты.",
        })[c.id])))))));
}
function navigation(current) {
  const progress = attempt.answers.filter(v => v !== null).length;
  const grid = h("div", { className: "question-grid" }, attemptQuestions(attempt).map((q, i) => {
    const answered = attempt.answers[i] !== null;
    const status = (answered ? "ответ есть" : "без ответа") + (attempt.marked[i] ? ", отмечен" : "");
    return button(String(i + 1), () => goQuestion(i), "question-dot" +
      (answered ? " answered" : "") + (attempt.marked[i] ? " marked" : "") + (i === current ? " current" : ""),
      { "aria-label": "Вопрос " + (i + 1) + ", " + status, "aria-current": i === current ? "step" : null });
  }));
  const details = h("details", { className: "question-map", open: !matchMedia("(max-width: 760px)").matches },
    h("summary", {}, "Все вопросы · " + progress + "/20"),
    grid,
    h("p", { className: "map-legend" }, "Заполненные — с ответом. Фиолетовая точка — вернуться позже."),
    button("Проверить и завершить", () => navigate("submit"), "secondary full-width"));
  return h("aside", { className: "question-sidebar", "aria-label": "Навигация по тесту" }, details,
    h("p", { className: "save-note" }, storageAvailable ? "Прогресс сохраняется в этом браузере." : "Прогресс хранится только в открытой вкладке."));
}
function questionScreen(index) {
  if (attempt.current !== index) { attempt.current = index; persist(); }
  const q = attemptQuestions(attempt)[index];
  const category = categories.find(c => c.id === q.category);
  const answered = attempt.answers.filter(v => v !== null).length;
  const options = attempt.orders[index].map(id => q.options.find(o => o.id === id));
  const choose = id => {
    attempt.answers[index] = id; persist();
    render({ focus: "option-" + id, scroll: false });
  };
  const fieldset = h("fieldset", { className: "answers" }, h("legend", {}, "Выбери один наиболее подходящий ответ"));
  options.forEach((o, position) => {
    const selected = attempt.answers[index] === o.id;
    fieldset.append(h("label", { className: "answer" + (selected ? " selected" : "") },
      h("input", { type: "radio", name: "answer", id: "option-" + o.id, value: o.id, checked: selected, onchange: () => choose(o.id) }),
      h("span", { className: "answer-index", "aria-hidden": "true" }, selected ? "" : String.fromCharCode(65 + position)),
      h("span", { className: "answer-text" }, o.text)));
  });
  return h("div", { className: "test-screen" },
    h("div", { className: "test-progress" }, h("span", {}, "Отвечено " + answered + " из 20"),
      h("progress", { value: answered, max: 20, "aria-label": "Ответы на вопросы" })),
    h("div", { className: "question-layout" },
      h("section", { className: "question-body" },
        h("h1", {}, q.title),
        h("div", { className: "question-meta" }, h("span", {}, "Вопрос " + (index + 1) + " из 20"), h("span", {}, category.name)),
        h("p", { className: "question-prompt" }, q.prompt),
        q.code ? h("pre", { tabindex: "0", "aria-label": "Код или данные к вопросу" }, h("code", {}, q.code)) : null,
        fieldset,
        h("div", { className: "question-actions" },
          button("Назад", () => goQuestion(index - 1), "secondary", { disabled: index === 0 }),
          button(attempt.marked[index] ? "Отмечено для возврата" : "Отметить для возврата",
            () => { attempt.marked[index] = !attempt.marked[index]; persist(); render({ focus: "mark-question", scroll: false }); },
            "text-button bookmark", { id: "mark-question", "aria-pressed": String(attempt.marked[index]) }),
          button(index === 19 ? "К завершению" : "Далее", () => index === 19 ? navigate("submit") : goQuestion(index + 1), "primary"))),
      navigation(index)));
}
function submitScreen() {
  const stats = tally(attempt);
  const toRevisit = attemptQuestions(attempt).map((q, i) => ({ q, i })).filter(({ i }) => attempt.answers[i] === null || attempt.marked[i]);
  return h("section", { className: "submit-screen narrow" },
    h("h1", {}, "Готов узнать результат?"),
    h("p", { className: "lead" }, "После завершения откроется оценка и разбор. До этого момента любой ответ можно изменить."),
    h("dl", { className: "submit-stats" },
      h("div", {}, h("dt", {}, "Выбрано ответов"), h("dd", {}, stats.answered)),
      h("div", {}, h("dt", {}, "Без ответа"), h("dd", {}, stats.skipped))),
    stats.skipped ? h("p", { className: "inline-note" }, "За вопросы без ответа будет начислено 0 баллов.") : null,
    toRevisit.length ? h("div", { className: "revisit" }, h("h2", {}, "Можно вернуться"),
      toRevisit.map(({ q, i }) => button((i + 1) + ". " + q.title + (attempt.marked[i] ? " · отмечен" : " · без ответа"), () => goQuestion(i), "revisit-link"))) : null,
    h("div", { className: "actions" }, button("Вернуться к вопросам", () => goQuestion(attempt.current)),
      button("Показать мой результат", () => {
        attempt.status = "complete"; attempt.finishedAt = Math.max(Date.now(), attempt.startedAt);
        persist(); navigate("result");
      }, "primary")));
}
async function exportResult(event) {
  const btn = event.currentTarget;
  btn.disabled = true; btn.textContent = "Создаю карточку…"; btn.setAttribute("aria-busy", "true");
  try { await downloadCard(tally(attempt)); announce("Карточка готова. PNG передан браузеру для сохранения."); }
  catch { announce("Не получилось создать карточку. Попробуй ещё раз после загрузки страницы."); }
  finally { btn.disabled = false; btn.textContent = "Скачать карточку PNG"; btn.removeAttribute("aria-busy"); }
}
function resultScreen() {
  const result = tally(attempt);
  return h("section", { className: "result-screen" },
    h("h1", {}, "Вот насколько ты Масленков"),
    resultCard(result.value),
    h("div", { className: "result-summary" }, h("strong", {}, result.correct + " из 20"), " верных ответов. Один правильный ответ — 0,25 Масленкова."),
    h("div", { className: "actions centered" },
      button("Разобрать ответы", () => navigate("review"), "primary"),
      button("Скачать карточку PNG", exportResult)),
    h("section", { className: "skill-profile", "aria-labelledby": "profile-title" },
      h("h2", { id: "profile-title" }, "Что получилось"),
      result.categories.map(c => h("div", { className: "skill-row" },
        h("div", {}, h("span", {}, c.name), h("strong", {}, c.correct + " / " + c.count)),
        h("progress", { value: c.correct, max: c.count, "aria-label": c.name + ": " + c.correct + " из " + c.count })))),
    h("p", { className: "result-note" }, "Это результат этих 20 ситуаций, а не профессиональный грейд. Самое полезное начинается в разборе."),
    button("Попробовать ещё раз", confirmRestart, "text-button"));
}
function reviewScreen() {
  const result = tally(attempt);
  const list = attemptQuestions(attempt).map((q, i) => ({ q, i })).filter(({ q, i }) => !reviewErrorsOnly || attempt.answers[i] !== q.correct);
  return h("section", { className: "review-screen narrow" },
    h("h1", {}, "Разберём решения"),
    h("p", { className: "lead" }, "У каждого решения есть границы. Здесь — правильные ответы, объяснения альтернатив и источники."),
    h("div", { className: "review-toolbar" },
      h("div", { className: "filter-group", role: "group", "aria-label": "Какие ответы показать" },
        button("Все 20", () => { reviewErrorsOnly = false; render({ focus: "filter-all", scroll: false }); }, "filter" + (!reviewErrorsOnly ? " active" : ""), { id: "filter-all", "aria-pressed": String(!reviewErrorsOnly) }),
        button("Ошибки и пропуски · " + (20 - result.correct), () => { reviewErrorsOnly = true; render({ focus: "filter-errors", scroll: false }); }, "filter" + (reviewErrorsOnly ? " active" : ""), { id: "filter-errors", "aria-pressed": String(reviewErrorsOnly) })),
      button("К результату", () => navigate("result"), "text-button")),
    list.length === 0 ? h("p", { className: "empty-state" }, "Все 20 ответов верные. Можно открыть полный разбор и проверить ход рассуждений.") : null,
    list.map(({ q, i }) => {
      const selected = attempt.answers[i];
      const correct = selected === q.correct;
      return h("details", { className: "review-item" + (correct ? " correct" : " incorrect") },
        h("summary", {}, h("span", { className: "review-number" }, String(i + 1).padStart(2, "0")), h("span", { className: "review-title" }, q.title),
          h("span", { className: "review-status" }, correct ? "Верно" : selected === null ? "Пропущен" : "Ошибка")),
        h("div", { className: "review-content" }, h("p", {}, q.prompt),
          q.code ? h("pre", { tabindex: "0" }, h("code", {}, q.code)) : null,
          h("div", { className: "review-options" }, attempt.orders[i].map(id => {
            const o = q.options.find(o => o.id === id);
            return h("div", { className: "review-option" + (id === q.correct ? " is-correct" : "") },
              h("p", { className: "option-status" }, id === q.correct ? "Правильный ответ" + (selected === id ? " · твой выбор" : "") : selected === id ? "Твой ответ" : "Другой вариант"),
              h("p", {}, h("strong", {}, o.text)), h("p", {}, o.explanation));
          })),
          h("p", { className: "lesson" }, q.lesson),
          h("a", { href: q.source.url, target: "_blank", rel: "noopener noreferrer", className: "source-link" }, q.source.title)));
    }),
    h("div", { className: "actions" }, button("К результату", () => navigate("result")), button("Новая попытка", confirmRestart, "primary")));
}
function render({ focus, scroll = true } = {}) {
  const route = resolveRoute(location.hash, attempt);
  const screens = { start: startScreen, question: () => questionScreen(route.index), submit: submitScreen, result: resultScreen, review: reviewScreen };
  main.replaceChildren(screens[route.screen]());
  document.body.dataset.screen = route.screen;
  document.title = (route.screen === "question" ? "Вопрос " + (route.index + 1) + " — " : "") + "Насколько ты Масленков?";
  if (focus) document.getElementById(focus)?.focus({ preventScroll: true });
  else {
    const heading = main.querySelector("h1");
    heading?.setAttribute("tabindex", "-1"); heading?.focus({ preventScroll: true });
    if (scroll) window.scrollTo({ top: 0, behavior: "instant" });
  }
}
window.addEventListener("hashchange", () => {
  if (location.hash === "#main") { main.focus(); return; }
  render();
});
window.addEventListener("storage", event => {
  if (event.key !== STORAGE_KEY) return;
  const next = parseAttempt(event.newValue);
  if (next.attempt) {
    attempt = next.attempt;
    announce("Попытка обновлена в другой вкладке. Здесь показана её последняя сохранённая версия.");
    if (attempt.status === "complete") navigate("result");
    else navigate("question/" + (attempt.current + 1));
  }
});
render({ scroll: false });
