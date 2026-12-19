const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");
const registry = require("./engine/registry");
const { createRoomManager } = require("./engine/room-manager");

const ROOT_DIR = path.resolve(__dirname);
const MAX_BODY_BYTES = 64 * 1024;
const SSE_PING_MS = 20000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8"
};

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function sendError(res, err) {
  const status = err && Number.isInteger(err.statusCode) ? err.statusCode : 500;
  const message = status >= 500 ? "Lỗi máy chủ nội bộ." : err.message || "Yêu cầu không hợp lệ.";
  if (status >= 500) {
    console.error("[server]", err);
  }
  sendJson(res, status, { error: message });
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        const err = new Error("Dữ liệu gửi lên quá lớn.");
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (chunks.length === 0) return resolve({});
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw.trim() ? JSON.parse(raw) : {});
      } catch (_err) {
        const err = new Error("JSON không hợp lệ.");
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function safeResolvePath(urlPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(urlPath);
  } catch (_err) {
    return null;
  }
  if (decoded.includes("\0")) return null;
  const normalized = decoded.replace(/^\/+/, "");
  const resolved = path.resolve(ROOT_DIR, normalized);
  if (resolved !== ROOT_DIR && !resolved.startsWith(ROOT_DIR + path.sep)) {
    return null;
  }
  const segments = normalized.split(/[\\/]/);
  if (segments.some((s) => s.startsWith(".") && s !== "")) {
    return null;
  }
  return resolved;
}

function serveFile(res, filePath, isHead = false) {
  fs.stat(filePath, (statErr, stat) => {
    if (statErr) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Không tìm thấy trang.");
      return;
    }
    const target = stat.isDirectory() ? path.join(filePath, "index.html") : filePath;
    fs.readFile(target, (readErr, data) => {
      if (readErr) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Không tìm thấy trang.");
        return;
      }
      const ext = path.extname(target).toLowerCase();
      const mime = MIME_TYPES[ext] || "application/octet-stream";
      const cacheControl = ext === ".html" ? "no-cache" : "public, max-age=300";
      res.writeHead(200, {
        "Content-Type": mime,
        "Cache-Control": cacheControl,
        "Content-Length": data.length
      });
      res.end(isHead ? undefined : data);
    });
  });
}

function extractToken(url, body, req) {
  const headerToken = req.headers["x-player-token"];
  if (typeof headerToken === "string" && headerToken.trim()) return headerToken.trim();
  if (body && typeof body.playerToken === "string" && body.playerToken.trim()) {
    return body.playerToken.trim();
  }
  if (body && typeof body.token === "string" && body.token.trim()) {
    return body.token.trim();
  }
  const q = url.searchParams.get("token");
  return q && q.trim() ? q.trim() : null;
}

function createServer(options = {}) {
  const roomManager = options.roomManager || createRoomManager(options.managerOptions);

  const server = http.createServer(async (req, res) => {
    const method = req.method || "GET";
    const isHead = method === "HEAD";
    let url;
    try {
      url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    } catch (_err) {
      sendJson(res, 400, { error: "URL không hợp lệ." });
      return;
    }
    const pathname = url.pathname;

    try {
      // --- API routes ---
      if (pathname === "/api/games" && method === "GET") {
        return sendJson(res, 200, { games: registry.listGames() });
      }

      if (pathname === "/api/rooms" && method === "GET") {
        const game = url.searchParams.get("game") || "";
        return sendJson(res, 200, { rooms: roomManager.listOpenRooms(game) });
      }

      if (pathname === "/api/rooms" && method === "POST") {
        const body = await readJsonBody(req);
        const created = roomManager.createRoom(body);
        return sendJson(res, 201, {
          code: created.room.code,
          playerId: created.playerId,
          playerToken: created.playerToken,
          role: created.role,
          room: created.view
        });
      }

      const streamMatch = pathname.match(/^\/api\/rooms\/([A-Za-z0-9]{3,8})\/stream$/);
      if (streamMatch && method === "GET") {
        const code = streamMatch[1].toUpperCase();
        const token = extractToken(url, null, req);
        let initialView;
        try {
          initialView = roomManager.getRoomByToken(code, token);
        } catch (err) {
          return sendError(res, err);
        }

        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no"
        });
        if (typeof res.flushHeaders === "function") res.flushHeaders();

        const writeEvent = (eventName, data) => {
          res.write(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        res.write("retry: 2000\n\n");
        if (initialView && initialView.viewerId) {
          try {
            roomManager.markConnected(code, initialView.viewerId);
          } catch (_err) {
            // Ignore.
          }
        }
        writeEvent("room", initialView);

        const unsubscribe = roomManager.subscribe(code, () => {
          try {
            const view = roomManager.getRoomByToken(code, token);
            writeEvent("room", view);
          } catch (_err) {
            writeEvent("closed", { code });
          }
        });

        const keepAlive = setInterval(() => {
          res.write(": keepalive\n\n");
        }, SSE_PING_MS);
        if (typeof keepAlive.unref === "function") keepAlive.unref();

        req.on("close", () => {
          clearInterval(keepAlive);
          unsubscribe();
          if (initialView && initialView.viewerId) {
            try {
              roomManager.markDisconnected(code, initialView.viewerId);
            } catch (_err) {
              // Ignore.
            }
          }
        });
        return;
      }

      const botDeleteMatch = pathname.match(
        /^\/api\/rooms\/([A-Za-z0-9]{3,8})\/bots\/([A-Za-z0-9_-]+)$/
      );
      if (botDeleteMatch && method === "DELETE") {
        const code = botDeleteMatch[1].toUpperCase();
        const botId = botDeleteMatch[2];
        const body = await readJsonBody(req);
        const token = extractToken(url, body, req);
        const view = roomManager.removeBot(code, token, botId);
        return sendJson(res, 200, { room: view });
      }

      const roomActionMatch = pathname.match(
        /^\/api\/rooms\/([A-Za-z0-9]{3,8})(?:\/(join|ready|bots|start|action|chat|rematch|resign|offer|refill-chips|failover|leave))?$/
      );
      if (roomActionMatch) {
        const code = roomActionMatch[1].toUpperCase();
        const sub = roomActionMatch[2] || "";

        if (!sub && method === "GET") {
          const token = extractToken(url, null, req);
          const view = roomManager.getRoomByToken(code, token);
          return sendJson(res, 200, { room: view });
        }

        if (sub === "join" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const joined = roomManager.joinRoom(code, Object.assign({}, body, { playerToken: token }));
          return sendJson(res, 200, {
            code: joined.room.code,
            playerId: joined.playerId,
            playerToken: joined.playerToken,
            role: joined.role,
            reconnected: joined.reconnected,
            room: joined.view
          });
        }

        if (sub === "ready" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const view = roomManager.toggleReady(code, token, body.ready);
          return sendJson(res, 200, { room: view });
        }

        if (sub === "bots" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const result = roomManager.addBot(code, token, body);
          return sendJson(res, 201, result);
        }

        if (sub === "start" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const view = roomManager.startGame(code, token);
          return sendJson(res, 200, { room: view });
        }

        if (sub === "action" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const action = body.action !== undefined ? body.action : body;
          const view = roomManager.submitAction(code, token, action);
          return sendJson(res, 200, { room: view });
        }

        if (sub === "chat" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const message = roomManager.sendChat(code, token, body.text);
          return sendJson(res, 201, { message });
        }

        if (sub === "rematch" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const view = roomManager.rematch(code, token);
          return sendJson(res, 200, { room: view });
        }

        if (sub === "resign" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const view = roomManager.resign(code, token);
          return sendJson(res, 200, { room: view });
        }

        if (sub === "offer" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const view = roomManager.sendOffer(code, token, body);
          return sendJson(res, 200, { room: view });
        }

        if (sub === "refill-chips" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const result = roomManager.claimFreeChips(code, token);
          return sendJson(res, 200, result);
        }

        if (sub === "failover" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const view = roomManager.electNewHost(code, token, body);
          return sendJson(res, 200, { room: view });
        }

        if (sub === "leave" && method === "POST") {
          const body = await readJsonBody(req);
          const token = extractToken(url, body, req);
          const result = roomManager.leaveRoom(code, token, { forfeit: Boolean(body.forfeit) });
          return sendJson(res, 200, result);
        }
      }

      if (pathname.startsWith("/api/")) {
        return sendJson(res, 404, { error: "API endpoint không tồn tại." });
      }

      if (method !== "GET" && method !== "HEAD") {
        res.writeHead(405, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Method Not Allowed");
        return;
      }

      // --- Clean SPA routes ---
      if (pathname === "/sanh" || pathname === "/sanh/") {
        return serveFile(res, path.join(ROOT_DIR, "sanh", "index.html"), isHead);
      }
      if (/^\/game\/[^/]+\/?$/.test(pathname)) {
        return serveFile(res, path.join(ROOT_DIR, "game", "index.html"), isHead);
      }
      if (/^\/phong\/[^/]+\/?$/.test(pathname)) {
        return serveFile(res, path.join(ROOT_DIR, "phong", "index.html"), isHead);
      }
      if (pathname === "/") {
        return serveFile(res, path.join(ROOT_DIR, "index.html"), isHead);
      }

      // --- Static files ---
      const resolved = safeResolvePath(pathname);
      if (!resolved) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
      }
      return serveFile(res, resolved, isHead);
    } catch (err) {
      return sendError(res, err);
    }
  });

  server.roomManager = roomManager;
  return server;
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 4173;
  const server = createServer();
  server.listen(port, () => {
    console.log(`khu ổ chuột server running at http://localhost:${port}`);
  });
  const shutdown = () => {
    server.roomManager.destroy();
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

module.exports = { createServer };
