// Serves the built pages. Saved data, if the product needs any, belongs in DATA_DIR.
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const pages = join(import.meta.dirname, "dist");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".json": "application/json",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
};

createServer((req, res) => {
  let path;
  try {
    path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
  } catch {
    res.statusCode = 400;
    return res.end();
  }
  if (path === "/api/health") return res.end("ok");
  let file = join(pages, path);
  if (!file.startsWith(pages) || !statSync(file, { throwIfNoEntry: false })?.isFile()) file = join(pages, "index.html");
  res.setHeader("content-type", types[extname(file)] ?? "application/octet-stream");
  createReadStream(file).pipe(res);
}).listen(Number(process.env.PORT ?? 3000));
