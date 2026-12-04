import { cp, mkdir, readdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
const target = new URL("dist/", root);
await rm(target, { recursive: true, force: true });
await mkdir(target, { recursive: true });
await cp(new URL("site/", root), target, { recursive: true });
console.log("Статическая сборка: " + fileURLToPath(target));
console.log("Файлы: " + (await readdir(target)).join(", "));
