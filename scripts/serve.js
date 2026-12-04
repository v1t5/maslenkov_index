import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { fileURLToPath } from "node:url";
const args = process.argv.slice(2);
const portIndex = args.indexOf("--port");
const port = portIndex >= 0 ? Number(args[portIndex + 1]) : 5173;
const projectPath = "/maslenkov_index";
const root = fileURLToPath(new URL(args.includes("--dist") ? "../dist/" : "../site/", import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml",
  ".ttf": "font/ttf", ".md": "text/plain; charset=utf-8", ".txt": "text/plain; charset=utf-8" };
const server = http.createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    // Both mounts are available to verify project Pages paths locally.
    if (path === projectPath) { res.writeHead(301, { Location: projectPath + "/" }); res.end(); return; }
    if (path.startsWith(projectPath + "/")) path = path.slice(projectPath.length);
    let file = resolve(root, "." + path);
    if (file !== root.slice(0, -1) && !file.startsWith(root.endsWith(sep) ? root : root + sep)) {
      res.writeHead(403); res.end(); return;
    }
    if ((await stat(file)).isDirectory()) file = resolve(file, "index.html");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(body);
  } catch { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("Not found"); }
});
server.listen(port, "127.0.0.1", () => console.log("Local: http://127.0.0.1:" + port + "/\nPages check: http://127.0.0.1:" + port + projectPath + "/"));
