import { mkdir, writeFile } from "node:fs/promises";
import { questions, categories, TEST_VERSION } from "../site/questions.js";
const lines = [
  "# Банк вопросов «Насколько ты Масленков?»", "",
  "Версия: " + TEST_VERSION + ". Генерируется из site/questions.js командой node scripts/export-questions.js.", "",
  "20 авторских вопросов для самопроверки. Каждый вопрос оценивается в один балл, итог по шкале Масленкова = число баллов / 4.", "",
];
questions.forEach((q, i) => {
  lines.push("## " + (i + 1) + ". " + q.title, "", categories.find(c => c.id === q.category).name + " · " + q.id, "", q.prompt, "");
  if (q.code) lines.push("~~~", q.code, "~~~", "");
  for (const o of q.options) lines.push("- **" + o.id.toUpperCase() + ". " + o.text + "**" + (o.id === q.correct ? " — верно" : ""), "  " + o.explanation, "");
  lines.push("**Разбор:** " + q.lesson, "", "[Источник: " + q.source.title + "](" + q.source.url + ")", "");
});
await mkdir(new URL("../docs/", import.meta.url), { recursive: true });
await writeFile(new URL("../docs/QUESTIONS.md", import.meta.url), lines.join("\n"));
console.log("Сохранён docs/QUESTIONS.md — 20 вопросов с ключами и разбором.");
