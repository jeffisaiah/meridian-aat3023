#!/usr/bin/env node
// serve.mjs: serves this folder at http://localhost:4180/ for the course site. No dependencies.
// It answers byte ranges (HTTP 206), so the film can be scrubbed and the loops seek cleanly.
//
//   node serve.mjs              http://localhost:4180/
//   node serve.mjs --port 5000  another port
//
// It listens on this computer only (127.0.0.1) and makes no requests of its own.
import http from "node:http";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const HOST = "127.0.0.1";

function portFromArgs(argv) {
  for (let i = 2; i < argv.length; i++) {
    const arg = argv[i];
    let value = null;
    if (arg === "--port" || arg === "-p") value = argv[i + 1];
    else if (arg.startsWith("--port=")) value = arg.slice("--port=".length);
    else if (arg === "--help" || arg === "-h") {
      console.log("Usage: node serve.mjs [--port 4180]");
      process.exit(0);
    }
    if (value !== null) {
      const port = Number(value);
      if (!Number.isInteger(port) || port < 1 || port > 65535) {
        console.error(`Not a port number: ${value}`);
        process.exit(2);
      }
      return port;
    }
  }
  return 4180;
}

const PORT = portFromArgs(process.argv);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
  ".vtt": "text/vtt; charset=utf-8",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache", ...headers });
  res.end(body);
}

/** The file a request path names inside ROOT, or null if it would leave the folder. */
function resolvePath(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;
  if (decoded.endsWith("/")) decoded += "index.html";
  const file = path.resolve(ROOT, "." + path.posix.normalize("/" + decoded));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) return null;
  return file;
}

/** One byte range from a Range header, or null to send the whole file, or "bad" for a 416. */
function parseRange(header, size) {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  // Several ranges, or a unit other than bytes: send the whole file, as servers may.
  if (!match) return null;
  let start;
  let end;
  if (match[1] === "" && match[2] === "") return "bad";
  if (match[1] === "") {
    // The last N bytes.
    const suffix = Number(match[2]);
    if (suffix === 0) return "bad";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (start >= size || start > end) return "bad";
  return { start, end };
}

const server = http.createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, "Method not allowed\n", { Allow: "GET, HEAD" });
    return;
  }

  let pathname;
  try {
    pathname = new URL(req.url, "http://localhost").pathname;
  } catch {
    send(res, 400, "Bad request\n");
    return;
  }

  let file = resolvePath(pathname);
  if (!file) {
    send(res, 403, "Forbidden\n");
    return;
  }

  let stat = await fsp.stat(file).catch(() => null);
  if (stat && stat.isDirectory()) {
    if (!pathname.endsWith("/")) {
      res.writeHead(301, { Location: pathname + "/" });
      res.end();
      return;
    }
    file = path.join(file, "index.html");
    stat = await fsp.stat(file).catch(() => null);
  }
  if (!stat || !stat.isFile()) {
    send(res, 404, "Not found\n");
    return;
  }

  const size = stat.size;
  const headers = {
    "Content-Type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Last-Modified": stat.mtime.toUTCString(),
    "Cache-Control": "no-cache",
  };

  const range = parseRange(req.headers.range, size);
  if (range === "bad") {
    send(res, 416, "Range not satisfiable\n", { "Content-Range": `bytes */${size}` });
    return;
  }

  let status = 200;
  let start = 0;
  let end = size - 1;
  if (range) {
    status = 206;
    start = range.start;
    end = range.end;
    headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  }
  headers["Content-Length"] = size === 0 ? 0 : end - start + 1;
  res.writeHead(status, headers);

  if (req.method === "HEAD" || size === 0) {
    res.end();
    return;
  }

  const stream = fs.createReadStream(file, { start, end });
  stream.on("error", () => res.destroy());
  res.on("close", () => stream.destroy());
  stream.pipe(res);
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${PORT} is already in use. Try: node serve.mjs --port ${PORT + 1}`);
  } else {
    console.error(error.message);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  console.log(`Meridian course site: http://localhost:${PORT}/  (or http://127.0.0.1:${PORT}/)`);
  console.log("Serving " + ROOT);
  console.log("Press Ctrl+C to stop.");
});
