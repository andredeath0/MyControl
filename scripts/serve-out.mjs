import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const PORT = Number.parseInt(process.env.PORT || "3100", 10);
const HOST = process.env.HOST || "127.0.0.1";
const OUT_DIR = path.resolve(process.cwd(), "out");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function resolveFilePath(urlPath) {
  let decoded = "/";
  try {
    decoded = decodeURIComponent(urlPath.split("?")[0] || "/");
  } catch {
    return null;
  }

  const relative = decoded.replace(/^\/+/, "");
  const candidates = [];

  if (!relative) {
    candidates.push(path.join(OUT_DIR, "index.html"));
  } else {
    candidates.push(path.join(OUT_DIR, relative));
    candidates.push(path.join(OUT_DIR, relative, "index.html"));
    candidates.push(path.join(OUT_DIR, `${relative}.html`));
  }

  for (const candidate of candidates) {
    const normalized = path.resolve(candidate);
    if (
      normalized !== OUT_DIR &&
      !normalized.startsWith(`${OUT_DIR}${path.sep}`)
    ) {
      continue;
    }
    if (fs.existsSync(normalized) && fs.statSync(normalized).isFile()) {
      return { filePath: normalized, status: 200 };
    }
  }

  const fallback404 = path.join(OUT_DIR, "404.html");
  if (fs.existsSync(fallback404)) {
    return { filePath: fallback404, status: 404 };
  }
  return null;
}

const server = http.createServer((req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405);
    res.end("Method Not Allowed");
    return;
  }

  const resolved = resolveFilePath(req.url || "/");
  if (!resolved) {
    res.writeHead(404);
    res.end("Not Found");
    return;
  }

  const { filePath, status } = resolved;
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  const pathname = (req.url || "/").split("?")[0];

  const headers = {
    "Content-Type": contentType,
    "X-Content-Type-Options": "nosniff",
  };

  if (pathname === "/sw.js" || pathname === "/manifest.webmanifest") {
    headers["Cache-Control"] = "public, max-age=0, must-revalidate";
  } else if (pathname.startsWith("/_next/static/")) {
    headers["Cache-Control"] = "public, max-age=31536000, immutable";
  }

  res.writeHead(status, headers);
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, HOST, () => {
  console.log(`MyControl static preview running at http://${HOST}:${PORT}`);
});
