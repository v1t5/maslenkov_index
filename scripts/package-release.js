import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import "./check-build.js";

const root = new URL("../", import.meta.url);
const { version } = JSON.parse(await readFile(new URL("package.json", root), "utf8"));
assert.match(version, /^\d+\.\d+\.\d+(?:-[\da-zA-Z.-]+)?$/, "Недопустимая версия релиза");
if (process.env.RELEASE_TAG) assert.equal(process.env.RELEASE_TAG, `v${version}`, "Тег должен совпадать с версией package.json");

const changelog = (await readFile(new URL("CHANGELOG.md", root), "utf8")).split(/\r?\n/);
const start = changelog.findIndex(line => line === `## ${version}`);
assert.ok(start >= 0, `Нет описания версии ${version} в CHANGELOG.md`);
const next = changelog.findIndex((line, index) => index > start && line.startsWith("## "));
const notes = changelog.slice(start + 1, next < 0 ? undefined : next).join("\n").trim();
assert.ok(notes, "Описание релиза пустое");

const directory = new URL("release/", root);
await mkdir(directory, { recursive: true });
const name = `maslenkov-v${version}.tar.gz`;
const archive = new URL(name, directory);
execFileSync("tar", ["-czf", fileURLToPath(archive), "-C", fileURLToPath(new URL("dist/", root)), "."]);
const checksum = createHash("sha256").update(await readFile(archive)).digest("hex");
await writeFile(new URL(name + ".sha256", directory), `${checksum}  ${name}\n`);
await writeFile(new URL("NOTES.md", directory), `# Насколько ты Масленков? · v${version}\n\n${notes}\n`);
console.log(`Релиз подготовлен: release/${name}, SHA-256 и NOTES.md.`);
