// src/kanban-store.mjs
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
var COLUMNS = Object.freeze(["backlog", "in_progress", "review", "done"]);
var PRIORITIES = Object.freeze(["P0", "P1", "P2"]);
function boardFilePath() {
  const base = process.env.DSH_HOME ?? fileURLToPath(new URL("../.local-state/", import.meta.url));
  return resolve(join(base, "customizations", "kanban-board", "board.json"));
}
function createCard(input, seq = 1) {
  const title = String(input?.title || "").trim().slice(0, 140);
  if (!title) throw new Error("Card title is required");
  const column = COLUMNS.includes(input?.column) ? input.column : "backlog";
  const priority = PRIORITIES.includes(String(input?.priority || "P1").toUpperCase()) ? String(input.priority).toUpperCase() : "P1";
  const notes = String(input?.notes || "").trim().slice(0, 1e3);
  const due = /^\d{4}-\d{2}-\d{2}$/.test(String(input?.due || "").trim()) ? String(input.due).trim() : "";
  const tags = Array.isArray(input?.tags) ? [...new Set(input.tags.map((t) => String(t).trim().toLowerCase().slice(0, 24)).filter(Boolean))].slice(0, 8) : [];
  const id = `KB-${seq}`;
  return {
    id,
    title,
    column,
    priority,
    notes,
    due,
    tags,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    updatedAt: (/* @__PURE__ */ new Date()).toISOString()
  };
}
function buildAgentPromptContext(board) {
  if (!board?.syncPrompt) return "";
  const active = (board.cards || []).filter((c) => c.column === "in_progress" || c.column === "review");
  if (!active.length) return "";
  const lines = active.slice(0, 12).map((c) => `- [${c.id}][${c.priority}][${c.column}] ${c.title}${c.notes ? ` \u2014 ${c.notes.slice(0, 120)}` : ""}`);
  return `<dsh-kanban-board active="${active.length}">
Current active sprint items:
${lines.join("\n")}
</dsh-kanban-board>`;
}
function exportBoardMarkdown(board) {
  const titles = { backlog: "Backlog", in_progress: "In Progress", review: "Review", done: "Done" };
  const out = ["# Sprint Kanban Board"];
  for (const col of COLUMNS) {
    const items = (board.cards || []).filter((c) => c.column === col);
    out.push(`
## ${titles[col]} (${items.length})`);
    if (!items.length) out.push("- *(empty)*");
    for (const c of items) {
      const box = col === "done" ? "[x]" : "[ ]";
      const meta = [c.due ? `due:${c.due}` : "", ...(c.tags || []).map((t) => `#${t}`)].filter(Boolean).join(" ");
      out.push(`- ${box} **${c.id}** (${c.priority}) ${c.title}${meta ? ` [${meta}]` : ""}${c.notes ? ` \u2014 ${c.notes}` : ""}`);
    }
  }
  return out.join("\n");
}
async function loadBoard(filePath = boardFilePath()) {
  try {
    const parsed = JSON.parse(await readFile(filePath, "utf8"));
    return {
      version: 1,
      nextSeq: Math.max(1, Number(parsed.nextSeq) || 1),
      syncPrompt: parsed.syncPrompt !== false,
      cards: Array.isArray(parsed.cards) ? parsed.cards : []
    };
  } catch (err) {
    if (err.code === "ENOENT") {
      return { version: 1, nextSeq: 1, syncPrompt: true, cards: [] };
    }
    throw err;
  }
}
async function saveBoard(board, filePath = boardFilePath()) {
  await mkdir(resolve(filePath, ".."), { recursive: true });
  const tmp = `${filePath}.tmp`;
  await writeFile(tmp, JSON.stringify(board, null, 2), "utf8");
  await rename(tmp, filePath);
  return board;
}

// src/index.mjs
var name = "kanban-board";
var inject = ["webServer", "systemPrompt"];
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}
async function readJsonBody(req, maxBytes = 128 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error("Payload too large");
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  if (!size) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const err = new Error("Invalid JSON");
    err.status = 400;
    throw err;
  }
}
async function apply(ctx) {
  let board = await loadBoard();
  const notifyAndSave = async () => {
    await saveBoard(board);
    ctx.emit?.("system-prompt/change");
  };
  ctx.systemPrompt.context({
    name: "dsh-kanban-board:active-tasks",
    order: 870,
    required: false,
    interpolate: false,
    text: () => buildAgentPromptContext(board)
  });
  ctx.effect(() => ctx.webServer.register({
    kind: "prefix",
    path: "/kanban-api",
    handler: async (req, res) => {
      try {
        const sub = new URL(req.url, "http://127.0.0.1").pathname.slice("/kanban-api".length) || "/";
        if (req.method === "GET" && sub === "/board") {
          sendJson(res, 200, { ok: true, board, markdown: exportBoardMarkdown(board) });
          return;
        }
        if (req.method === "POST" && sub === "/cards") {
          const body = await readJsonBody(req);
          const card = createCard(body, board.nextSeq);
          board.nextSeq += 1;
          board.cards.unshift(card);
          await notifyAndSave();
          sendJson(res, 201, { ok: true, card, board });
          return;
        }
        if (req.method === "PATCH" && sub.startsWith("/cards/")) {
          const id = decodeURIComponent(sub.slice("/cards/".length));
          const card = board.cards.find((c) => c.id === id);
          if (!card) {
            sendJson(res, 404, { ok: false, error: `Card not found: ${id}` });
            return;
          }
          const body = await readJsonBody(req);
          if (body.title !== void 0 && String(body.title).trim()) card.title = String(body.title).trim().slice(0, 140);
          if (body.notes !== void 0) card.notes = String(body.notes).trim().slice(0, 1e3);
          if (body.due !== void 0) card.due = /^\d{4}-\d{2}-\d{2}$/.test(String(body.due).trim()) ? String(body.due).trim() : "";
          if (Array.isArray(body.tags)) card.tags = [...new Set(body.tags.map((t) => String(t).trim().toLowerCase().slice(0, 24)).filter(Boolean))].slice(0, 8);
          if (COLUMNS.includes(body.column)) card.column = body.column;
          if (PRIORITIES.includes(String(body.priority || "").toUpperCase())) card.priority = String(body.priority).toUpperCase();
          card.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
          await notifyAndSave();
          sendJson(res, 200, { ok: true, card, board });
          return;
        }
        if (req.method === "DELETE" && sub.startsWith("/cards/")) {
          const id = decodeURIComponent(sub.slice("/cards/".length));
          const before = board.cards.length;
          board.cards = board.cards.filter((c) => c.id !== id);
          if (board.cards.length === before) {
            sendJson(res, 404, { ok: false, error: `Card not found: ${id}` });
            return;
          }
          await notifyAndSave();
          sendJson(res, 200, { ok: true, deleted: id, board });
          return;
        }
        if (req.method === "POST" && sub === "/clear-done") {
          const before = board.cards.length;
          board.cards = board.cards.filter((c) => c.column !== "done");
          const removed = before - board.cards.length;
          await notifyAndSave();
          sendJson(res, 200, { ok: true, removed, board });
          return;
        }
        if (req.method === "POST" && sub === "/settings") {
          const body = await readJsonBody(req);
          if (typeof body.syncPrompt === "boolean") board.syncPrompt = body.syncPrompt;
          await notifyAndSave();
          sendJson(res, 200, { ok: true, board });
          return;
        }
        sendJson(res, 404, { ok: false, error: `Unknown endpoint: ${sub}` });
      } catch (error) {
        sendJson(res, error?.status ?? 400, { ok: false, error: String(error?.message ?? error) });
      }
    }
  }), "kanban-board: http api");
  ctx.inject(["commands"], (cmdCtx) => {
    const commands = cmdCtx.commands;
    if (!commands || typeof commands.register !== "function") return;
    cmdCtx.effect(() => commands.register({
      name: "board",
      description: "Print current Kanban sprint board summary (zero LLM tokens)",
      handler: async () => ({ kind: "success", text: exportBoardMarkdown(board) })
    }), "kanban-board: /board");
    cmdCtx.effect(() => commands.register({
      name: "card-add",
      description: "Add a Kanban card: /card-add [P0|P1|P2] <title>",
      input: "[P0|P1|P2] <title>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        if (!raw) return { kind: "error", text: "Usage: /card-add [P0|P1|P2] <title>" };
        const m = /^(P[0-2])\s+([\s\S]+)$/i.exec(raw);
        const priority = m ? m[1].toUpperCase() : "P1";
        const title = m ? m[2].trim() : raw;
        const card = createCard({ title, priority, column: "backlog" }, board.nextSeq);
        board.nextSeq += 1;
        board.cards.unshift(card);
        await notifyAndSave();
        return { kind: "success", text: `Created ${card.id} [${card.priority}] (${card.column}): ${card.title}` };
      }
    }), "kanban-board: /card-add");
    cmdCtx.effect(() => commands.register({
      name: "card-move",
      description: "Move a Kanban card: /card-move <KB-1> <backlog|in_progress|review|done>",
      input: "<id> <backlog|in_progress|review|done>",
      handler: async (inv) => {
        const raw = String(inv?.rawInput ?? "").trim();
        const m = /^([A-Za-z0-9_-]+)\s+([a-z_]+)$/i.exec(raw);
        if (!m) return { kind: "error", text: `Usage: /card-move <KB-1> <${COLUMNS.join("|")}>` };
        const id = m[1].toUpperCase();
        const col = m[2].toLowerCase();
        if (!COLUMNS.includes(col)) return { kind: "error", text: `Invalid column "${col}". Choose: ${COLUMNS.join(", ")}` };
        const card = board.cards.find((c) => c.id === id);
        if (!card) return { kind: "error", text: `Card not found: ${id}` };
        card.column = col;
        card.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await notifyAndSave();
        return { kind: "success", text: `Moved ${card.id} -> ${col}: ${card.title}` };
      }
    }), "kanban-board: /card-move");
    cmdCtx.effect(() => commands.register({
      name: "card-done",
      description: "Mark a Kanban card as done immediately: /card-done <KB-1>",
      input: "<id>",
      handler: async (inv) => {
        const id = String(inv?.rawInput ?? "").trim().toUpperCase();
        if (!id) return { kind: "error", text: "Usage: /card-done <KB-1>" };
        const card = board.cards.find((c) => c.id === id);
        if (!card) return { kind: "error", text: `Card not found: ${id}` };
        card.column = "done";
        card.updatedAt = (/* @__PURE__ */ new Date()).toISOString();
        await notifyAndSave();
        return { kind: "success", text: `Completed ${card.id}: ${card.title}` };
      }
    }), "kanban-board: /card-done");
    cmdCtx.effect(() => commands.register({
      name: "card-del",
      description: "Delete a Kanban card: /card-del <KB-1>",
      input: "<id>",
      handler: async (inv) => {
        const id = String(inv?.rawInput ?? "").trim().toUpperCase();
        if (!id) return { kind: "error", text: "Usage: /card-del <KB-1>" };
        const before = board.cards.length;
        board.cards = board.cards.filter((c) => c.id !== id);
        if (board.cards.length === before) return { kind: "error", text: `Card not found: ${id}` };
        await notifyAndSave();
        return { kind: "success", text: `Deleted ${id}.` };
      }
    }), "kanban-board: /card-del");
  });
}
export {
  apply,
  inject,
  name
};
//# sourceMappingURL=index.js.map
