import { mkdir, writeFile } from "node:fs/promises";
import { questions, reserveQuestions, categories, TEST_VERSION } from "../site/questions.js";
const lines = [
  "# Банк вопросов «Насколько ты Масленков?»", "",
  "Версия: " + TEST_VERSION + ". Генерируется из site/questions.js командой node scripts/export-questions.js.", "",
  "32 авторских вопроса: 20 основных и 12 резервных. В попытке — 20 вопросов с квотами 7/6/4/3. Каждый правильный ответ даёт один балл, итог по шкале Масленкова = число баллов / 4.", "",
];
for (const [label, group] of [["Основная группа", questions], ["Резервная группа", reserveQuestions]]) {
lines.push("## " + label, "");
group.forEach((q, i) => {
  lines.push("### " + (i + 1) + ". " + q.title, "", categories.find(c => c.id === q.category).name + " · " + q.id, "", q.prompt, "");
  if (q.code) lines.push("~~~", q.code, "~~~", "");
  for (const o of q.options) lines.push("- **" + o.id.toUpperCase() + ". " + o.text + "**" + (o.id === q.correct ? " — верно" : ""), "  " + o.explanation, "");
  lines.push("**Разбор:** " + q.lesson, "", "[Источник: " + q.source.title + "](" + q.source.url + ")", "");
});
}
await mkdir(new URL("../docs/", import.meta.url), { recursive: true });
await writeFile(new URL("../docs/QUESTIONS.md", import.meta.url), lines.join("\n"));
console.log("Сохранён docs/QUESTIONS.md — 32 вопроса в двух группах с ключами и разбором.");
