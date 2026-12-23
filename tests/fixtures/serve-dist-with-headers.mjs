import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const ROOT = process.cwd();
const DIST_DIR = path.join(ROOT, "dist");
const HEADERS_FILE = path.join(DIST_DIR, "_headers");
const PORT = Number(process.env.TEST_PORT || 4329);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".svg": "image/svg+xml",
};

function parseHeadersFile(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  const rules = [];
  let current = null;
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!/^\s/.test(line)) {
      current = { pattern: line.trim(), headers: {} };
      rules.push(current);
    } else if (current) {
      const idx = line.indexOf(":");
      if (idx > 0) {
        const k = line.slice(0, idx).trim();
        const v = line.slice(idx + 1).trim();
        current.headers[k] = v;
      }
    }
  }
  return rules;
}

function matchPattern(pattern, pathname) {
  if (pattern === "/*") return true;
  if (pattern.endsWith("/*")) {
    const prefix = pattern.slice(0, -1);
    return pathname.startsWith(prefix);
  }
  return pathname === pattern || pathname === `${pattern}/`;
}

const rules = parseHeadersFile(HEADERS_FILE);

const server = http.createServer((req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
  const pathname = decodeURIComponent(url.pathname);

  const candidates = [];
  const rel = pathname.replace(/^\/+/, "");
  if (!rel) {
    candidates.push(path.join(DIST_DIR, "index.html"));
  } else {
    candidates.push(path.join(DIST_DIR, rel));
    candidates.push(path.join(DIST_DIR, rel, "index.html"));
    candidates.push(path.join(DIST_DIR, `${rel}.html`));
  }

  let filePath = null;
  let statusCode = 200;
  for (const cand of candidates) {
    const resolved = path.resolve(cand);
    if (!resolved.startsWith(DIST_DIR)) continue;
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) {
      filePath = resolved;
      break;
    }
  }

  if (!filePath) {
    statusCode = 404;
    filePath = path.join(DIST_DIR, "404.html");
  }

  const ext = path.extname(filePath).toLowerCase();
  const headers = { "Content-Type": MIME[ext] || "application/octet-stream" };

  for (const rule of rules) {
    if (matchPattern(rule.pattern, pathname)) {
      Object.assign(headers, rule.headers);
    }
  }

  res.writeHead(statusCode, headers);
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`[test-server] listening on http://127.0.0.1:${PORT}`);
});
