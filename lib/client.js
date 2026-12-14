window.__ModuleLoader__.load({id:"dsh-kanban-board",factory:(require)=>{var module={exports:{}};var exports=module.exports;
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.jsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react = __toESM(require("react"), 1);
var import_react_dom = require("react-dom");
var import_jsx_runtime = require("react/jsx-runtime");
var PLUGIN_ID = "dsh-kanban-board";
var TAB_KIND = "kanban-board";
var inject = ["slots"];
var COLS = [
  { id: "backlog", label: "Backlog" },
  { id: "in_progress", label: "In Progress" },
  { id: "review", label: "Review" },
  { id: "done", label: "Done" }
];
function makeStore() {
  let open = false;
  const ls = /* @__PURE__ */ new Set();
  return {
    getSnapshot: () => open,
    subscribe: (fn) => {
      ls.add(fn);
      return () => ls.delete(fn);
    },
    toggle: () => {
      open = !open;
      ls.forEach((fn) => fn());
    },
    close: () => {
      open = false;
      ls.forEach((fn) => fn());
    }
  };
}
function KanbanIcon() {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", { width: "16", height: "16", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "3", y: "4", width: "5", height: "16", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "10", y: "4", width: "5", height: "10", rx: "1" }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", { x: "17", y: "4", width: "4", height: "13", rx: "1" })
  ] });
}
function KanbanPanel({ onClose }) {
  const [board, setBoard] = (0, import_react.useState)({ syncPrompt: true, cards: [] });
  const [markdown, setMarkdown] = (0, import_react.useState)("");
  const [activeCol, setActiveCol] = (0, import_react.useState)("in_progress");
  const [title, setTitle] = (0, import_react.useState)("");
  const [priority, setPriority] = (0, import_react.useState)("P1");
  const [filterQ, setFilterQ] = (0, import_react.useState)("");
  const [priFilter, setPriFilter] = (0, import_react.useState)("ALL");
  const [notice, setNotice] = (0, import_react.useState)("");
  const load = (0, import_react.useCallback)(async () => {
    try {
      const r = await fetch("/kanban-api/board").then((x) => x.json());
      if (r.ok) {
        setBoard(r.board);
        setMarkdown(r.markdown || "");
      }
    } catch {
    }
  }, []);
  (0, import_react.useEffect)(() => {
    load();
  }, [load]);
  const addCard = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const r = await fetch("/kanban-api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title.trim(), priority, column: activeCol })
    }).then((x) => x.json());
    if (r.ok) {
      setTitle("");
      setBoard(r.board);
      setNotice(`Added ${r.card.id}`);
      load();
    }
  };
  const moveCard = async (card, dir) => {
    const idx = COLS.findIndex((c) => c.id === card.column);
    const next = COLS[idx + dir];
    if (!next) return;
    const r = await fetch(`/kanban-api/cards/${encodeURIComponent(card.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ column: next.id })
    }).then((x) => x.json());
    if (r.ok) {
      setBoard(r.board);
      load();
    }
  };
  const deleteCard = async (card) => {
    const r = await fetch(`/kanban-api/cards/${encodeURIComponent(card.id)}`, { method: "DELETE" }).then((x) => x.json());
    if (r.ok) {
      setBoard(r.board);
      load();
    }
  };
  const toggleSync = async (checked) => {
    const r = await fetch("/kanban-api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ syncPrompt: checked })
    }).then((x) => x.json());
    if (r.ok) setBoard(r.board);
  };
  const copyMd = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setNotice("Copied Sprint Markdown to clipboard.");
    } catch {
      setNotice("Clipboard unavailable.");
    }
  };
  const clearDone = async () => {
    const r = await fetch("/kanban-api/clear-done", { method: "POST" }).then((x) => x.json());
    if (r.ok) {
      setBoard(r.board);
      setNotice(`Cleared ${r.removed} completed card(s).`);
      load();
    }
  };
  const cardsInCol = (board.cards || []).filter((c) => {
    if (c.column !== activeCol) return false;
    if (priFilter !== "ALL" && c.priority !== priFilter) return false;
    if (filterQ.trim()) {
      const q = filterQ.trim().toLowerCase();
      return `${c.id} ${c.title} ${(c.tags || []).join(" ")} ${c.notes || ""}`.toLowerCase().includes(q);
    }
    return true;
  });
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "kb-panel", children: [
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "kb-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { children: "Kanban Board" }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "kb-row", children: [
        activeCol === "done" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: clearDone, children: "Clear Done" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: copyMd, children: "Copy MD" }),
        onClose && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", onClick: onClose, children: "\xD7" })
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", { className: "kb-check", children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { type: "checkbox", checked: board.syncPrompt !== false, onChange: (e) => toggleSync(e.target.checked) }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Sync In-Progress & Review cards to agent context" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "kb-tabs", children: COLS.map((c) => {
      const count = (board.cards || []).filter((x) => x.column === c.id).length;
      return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", { type: "button", "aria-pressed": activeCol === c.id, onClick: () => setActiveCol(c.id), children: [
        c.label,
        " (",
        count,
        ")"
      ] }, c.id);
    }) }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", { className: "kb-add", onSubmit: addCard, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: priority, onChange: (e) => setPriority(e.target.value), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "P0", children: "P0" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "P1", children: "P1" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "P2", children: "P2" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { value: title, onChange: (e) => setTitle(e.target.value), placeholder: `Add task to ${activeCol}...` }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "submit", className: "kb-primary", children: "Add" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "kb-add", style: { marginTop: -2 }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", { value: priFilter, onChange: (e) => setPriFilter(e.target.value), children: [
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "ALL", children: "All Pri" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "P0", children: "P0" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "P1", children: "P1" }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { value: "P2", children: "P2" })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", { value: filterQ, onChange: (e) => setFilterQ(e.target.value), placeholder: "Search cards..." })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "kb-list", children: [
      !cardsInCol.length && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { className: "kb-muted", children: "No cards in this column." }),
      cardsInCol.map((c) => {
        const idx = COLS.findIndex((x) => x.id === c.column);
        return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "kb-card", children: [
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "kb-card-top", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `kb-pri kb-${c.priority.toLowerCase()}`, children: c.priority }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", { children: c.id }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", { className: "kb-title", children: c.title })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { className: "kb-card-actions", children: [
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", disabled: idx <= 0, onClick: () => moveCard(c, -1), children: "\u2190" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", disabled: idx >= COLS.length - 1, onClick: () => moveCard(c, 1), children: "\u2192" }),
            /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "kb-del", onClick: () => deleteCard(c), children: "Delete" })
          ] })
        ] }, c.id);
      })
    ] }),
    notice && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "kb-notice", children: notice })
  ] });
}
function ModalHost({ store }) {
  const open = (0, import_react.useSyncExternalStore)(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return (0, import_react_dom.createPortal)(
    /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "kb-mask", onPointerDown: (e) => {
      if (e.target === e.currentTarget) store.close();
    }, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "kb-modal", children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KanbanPanel, { onClose: store.close }) }) }),
    document.body
  );
}
function ToolbarBtn({ onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", { type: "button", className: "kb-tbtn", title: "Kanban Sprint Board", "aria-label": "Kanban Board", onClick: onOpen, children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KanbanIcon, {}) });
}
function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement("style");
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = '.kb-panel { padding:12px; color:#e6edf8; font:12px/1.5 system-ui,-apple-system,sans-serif; }\n.kb-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }\n.kb-row { display:flex; align-items:center; gap:6px; }\n.kb-check { display:flex; align-items:center; gap:7px; font-size:11px; color:#b7c5df; margin-bottom:8px; }\n.kb-tabs { display:grid; grid-template-columns:repeat(2,1fr); gap:5px; margin-bottom:8px; }\n.kb-panel button { padding:4px 9px; border-radius:6px; border:1px solid #ffffff24; background:#192338; color:#e6edf8; cursor:pointer; font-size:11px; }\n.kb-tabs button[aria-pressed="true"], .kb-primary { background:#2563eb33!important; border-color:#60a5fa!important; color:#bfdbfe!important; }\n.kb-add { display:flex; gap:5px; margin-bottom:10px; }\n.kb-add input, .kb-add select { background:#0e1524; color:#e6edf8; border:1px solid #ffffff28; border-radius:6px; padding:5px 7px; font:inherit; }\n.kb-add input { flex:1; min-width:0; }\n.kb-list { display:flex; flex-direction:column; gap:6px; max-height:280px; overflow-y:auto; }\n.kb-card { padding:8px; border:1px solid #ffffff1c; border-radius:8px; background:#121a2a; display:flex; flex-direction:column; gap:6px; }\n.kb-card-top { display:flex; align-items:center; gap:6px; flex-wrap:wrap; }\n.kb-title { font-weight:500; }\n.kb-pri { font-size:10px; font-weight:600; padding:1px 6px; border-radius:99px; }\n.kb-p0 { background:#45161f; color:#fecaca; }\n.kb-p1 { background:#3a2b12; color:#fde047; }\n.kb-p2 { background:#182b47; color:#93c5fd; }\n.kb-card-actions { display:flex; gap:6px; }\n.kb-del { margin-left:auto; border-color:#f8717155!important; color:#fecaca!important; background:#3b1820!important; }\n.kb-muted { color:#93a6c8; font-size:11px; }\n.kb-notice { margin-top:8px; padding:6px 8px; border-radius:6px; background:#1c2940; color:#93c5fd; font-size:11px; }\n.kb-mask { position:fixed; inset:0; z-index:9998; background:#00000070; display:grid; place-items:center; padding:16px; }\n.kb-modal { width:min(540px,100%); background:#0f1624; border:1px solid #2b3a59; border-radius:12px; box-shadow:0 16px 48px #000a; }\n.kb-tbtn { width:28px; height:28px; display:inline-grid; place-items:center; border:0; border-radius:6px; background:transparent; color:inherit; cursor:pointer; }\n.kb-tbtn:hover { background:#ffffff14; }\n';
    document.head.appendChild(style);
    return () => style.remove();
  }, "kanban-board: styles");
  ctx.effect(() => {
    const tabs = ctx.get("sidebarRightTabs");
    if (!tabs || typeof tabs.register !== "function") return () => {
    };
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: "extension",
      title: () => "Kanban",
      guide: [{ id: "kanban-board", order: 21, title: () => "Kanban Board", description: () => "Agent-aware local sprint board with Markdown export", icon: KanbanIcon }]
    });
  }, "kanban-board: right tab");
  ctx.effect(() => ctx.slots.inject("sidebar.right.pane.tab", () => ctx.slots.register(
    { name: "sidebar.right.pane.tab", key: PLUGIN_ID },
    () => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KanbanPanel, {})
  )), "kanban-board: tab body");
  ctx.effect(() => ctx.slots.inject("shell.overlay", () => ctx.slots.register(
    { name: "shell.overlay", id: "kanban-board-modal", order: 43, inject: () => ({ store }) },
    ModalHost
  )), "kanban-board: modal");
  ctx.effect(() => ctx.slots.inject("conversation.input.right", () => ctx.slots.register(
    { name: "conversation.input.right", id: "kanban-board-trigger", order: 80, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn
  )), "kanban-board: trigger");
}
return module.exports;}});
//# sourceMappingURL=client.js.map
