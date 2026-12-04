import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../dist/", import.meta.url);
async function filesIn(directory, prefix = "") {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    assert.ok(!entry.isSymbolicLink(), `Символическая ссылка в сборке: ${prefix}${entry.name}`);
    const name = prefix + entry.name;
    if (entry.isDirectory()) files.push(...await filesIn(new URL(entry.name + "/", directory), name + "/"));
    else files.push(name);
  }
  return files;
}
const files = await filesIn(root);
for (const name of ["index.html", "app.js", "core.js", "card.js", "questions.js", "reserve-questions.js", "styles.css", ".nojekyll", "assets/OFL-Exo2.txt", "assets/PROVENANCE.md"]) {
  assert.ok(files.includes(name), `Нет обязательного файла: ${name}`);
}
assert.ok(files.every(name => name === ".nojekyll" || !name.split("/").some(part => part.startsWith("."))), "В сборке есть скрытые файлы");

let references = 0;
async function checkReference(reference, owner) {
  if (reference.startsWith("#")) return;
  assert.ok(!reference.startsWith("/") && !/^[a-z][a-z\d+.-]*:/i.test(reference), `Ресурс должен иметь относительный путь: ${owner} → ${reference}`);
  for (const mount of ["/", "/arbitrary-repository/"]) {
    const target = new URL(reference, `https://pages.example${mount}${owner}`);
    assert.ok(target.pathname.startsWith(mount), `Ресурс выходит за пределы сайта: ${reference}`);
    const relative = decodeURIComponent(target.pathname.slice(mount.length));
    assert.ok(files.includes(relative), `Отсутствует ресурс: ${owner} → ${reference}`);
    assert.ok((await stat(new URL(relative, root))).isFile());
  }
  references++;
}

for (const name of files.filter(name => /\.(html|css|js)$/.test(name))) {
  const content = await readFile(new URL(name, root), "utf8");
  let matches;
  if (name.endsWith(".html")) matches = content.matchAll(/\b(?:src|href)=["']([^"']+)["']/g);
  else if (name.endsWith(".css")) matches = content.matchAll(/url\(["']?([^\s"')]+)["']?\)/g);
  else {
    execFileSync(process.execPath, ["--check", fileURLToPath(new URL(name, root))]);
    matches = [...content.matchAll(/\bfrom\s+["']([^"']+)["']/g), ...content.matchAll(/["'](\.\/assets\/[^"']+)["']/g)];
  }
  for (const match of matches) await checkReference(match[1], name);
}
console.log(`Проверена сборка: ${files.length} файлов, ${references} локальных ссылок; корень и произвольный подкаталог Pages.`);
