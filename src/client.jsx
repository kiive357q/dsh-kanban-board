import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';

const PLUGIN_ID = 'dsh-kanban-board';
const TAB_KIND = 'kanban-board';
export const inject = ['slots'];

const COLS = [
  { id: 'backlog', label: 'Backlog' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'review', label: 'Review' },
  { id: 'done', label: 'Done' },
];

function makeStore() {
  let open = false;
  const ls = new Set();
  return {
    getSnapshot: () => open,
    subscribe: (fn) => { ls.add(fn); return () => ls.delete(fn); },
    toggle: () => { open = !open; ls.forEach((fn) => fn()); },
    close: () => { open = false; ls.forEach((fn) => fn()); },
  };
}

function KanbanIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="5" height="16" rx="1" />
      <rect x="10" y="4" width="5" height="10" rx="1" />
      <rect x="17" y="4" width="4" height="13" rx="1" />
    </svg>
  );
}

function KanbanPanel({ onClose }) {
  const [board, setBoard] = useState({ syncPrompt: true, cards: [] });
  const [markdown, setMarkdown] = useState('');
  const [activeCol, setActiveCol] = useState('in_progress');
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState('P1');
  const [filterQ, setFilterQ] = useState('');
  const [priFilter, setPriFilter] = useState('ALL');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    try {
      const r = await fetch('/kanban-api/board').then((x) => x.json());
      if (r.ok) {
        setBoard(r.board);
        setMarkdown(r.markdown || '');
      }
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const addCard = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const r = await fetch('/kanban-api/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: title.trim(), priority, column: activeCol }),
    }).then((x) => x.json());
    if (r.ok) {
      setTitle('');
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
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ column: next.id }),
    }).then((x) => x.json());
    if (r.ok) {
      setBoard(r.board);
      load();
    }
  };

  const deleteCard = async (card) => {
    const r = await fetch(`/kanban-api/cards/${encodeURIComponent(card.id)}`, { method: 'DELETE' }).then((x) => x.json());
    if (r.ok) {
      setBoard(r.board);
      load();
    }
  };

  const toggleSync = async (checked) => {
    const r = await fetch('/kanban-api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ syncPrompt: checked }),
    }).then((x) => x.json());
    if (r.ok) setBoard(r.board);
  };

  const copyMd = async () => {
    try {
      await navigator.clipboard.writeText(markdown);
      setNotice('Copied Sprint Markdown to clipboard.');
    } catch {
      setNotice('Clipboard unavailable.');
    }
  };

  const clearDone = async () => {
    const r = await fetch('/kanban-api/clear-done', { method: 'POST' }).then((x) => x.json());
    if (r.ok) {
      setBoard(r.board);
      setNotice(`Cleared ${r.removed} completed card(s).`);
      load();
    }
  };

  const cardsInCol = (board.cards || []).filter((c) => {
    if (c.column !== activeCol) return false;
    if (priFilter !== 'ALL' && c.priority !== priFilter) return false;
    if (filterQ.trim()) {
      const q = filterQ.trim().toLowerCase();
      return `${c.id} ${c.title} ${(c.tags || []).join(' ')} ${c.notes || ''}`.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="kb-panel">
      <div className="kb-head">
        <strong>Kanban Board</strong>
        <div className="kb-row">
          {activeCol === 'done' && <button type="button" onClick={clearDone}>Clear Done</button>}
          <button type="button" onClick={copyMd}>Copy MD</button>
          {onClose && <button type="button" onClick={onClose}>×</button>}
        </div>
      </div>

      <label className="kb-check">
        <input type="checkbox" checked={board.syncPrompt !== false} onChange={(e) => toggleSync(e.target.checked)} />
        <span>Sync In-Progress & Review cards to agent context</span>
      </label>

      <div className="kb-tabs">
        {COLS.map((c) => {
          const count = (board.cards || []).filter((x) => x.column === c.id).length;
          return (
            <button type="button" key={c.id} aria-pressed={activeCol === c.id} onClick={() => setActiveCol(c.id)}>
              {c.label} ({count})
            </button>
          );
        })}
      </div>

      <form className="kb-add" onSubmit={addCard}>
        <select value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="P0">P0</option>
          <option value="P1">P1</option>
          <option value="P2">P2</option>
        </select>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`Add task to ${activeCol}...`} />
        <button type="submit" className="kb-primary">Add</button>
      </form>

      <div className="kb-add" style={{ marginTop: -2 }}>
        <select value={priFilter} onChange={(e) => setPriFilter(e.target.value)}>
          <option value="ALL">All Pri</option>
          <option value="P0">P0</option>
          <option value="P1">P1</option>
          <option value="P2">P2</option>
        </select>
        <input value={filterQ} onChange={(e) => setFilterQ(e.target.value)} placeholder="Search cards..." />
      </div>

      <div className="kb-list">
        {!cardsInCol.length && <p className="kb-muted">No cards in this column.</p>}
        {cardsInCol.map((c) => {
          const idx = COLS.findIndex((x) => x.id === c.column);
          return (
            <div key={c.id} className="kb-card">
              <div className="kb-card-top">
                <span className={`kb-pri kb-${c.priority.toLowerCase()}`}>{c.priority}</span>
                <code>{c.id}</code>
                <strong className="kb-title">{c.title}</strong>
              </div>
              <div className="kb-card-actions">
                <button type="button" disabled={idx <= 0} onClick={() => moveCard(c, -1)}>←</button>
                <button type="button" disabled={idx >= COLS.length - 1} onClick={() => moveCard(c, 1)}>→</button>
                <button type="button" className="kb-del" onClick={() => deleteCard(c)}>Delete</button>
              </div>
            </div>
          );
        })}
      </div>
      {notice && <div className="kb-notice">{notice}</div>}
    </div>
  );
}

function ModalHost({ store }) {
  const open = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  if (!open) return null;
  return createPortal(
    <div className="kb-mask" onPointerDown={(e) => { if (e.target === e.currentTarget) store.close(); }}>
      <div className="kb-modal"><KanbanPanel onClose={store.close} /></div>
    </div>,
    document.body,
  );
}

function ToolbarBtn({ onOpen }) {
  return (
    <button type="button" className="kb-tbtn" title="Kanban Sprint Board" aria-label="Kanban Board" onClick={onOpen}>
      <KanbanIcon />
    </button>
  );
}

export function apply(ctx) {
  const store = makeStore();
  ctx.effect(() => {
    const style = document.createElement('style');
    style.dataset.plugin = PLUGIN_ID;
    style.textContent = __KB_CSS__;
    document.head.appendChild(style);
    return () => style.remove();
  }, 'kanban-board: styles');

  ctx.effect(() => {
    const tabs = ctx.get('sidebarRightTabs');
    if (!tabs || typeof tabs.register !== 'function') return () => {};
    return tabs.register({
      id: PLUGIN_ID,
      kind: TAB_KIND,
      priority: 'extension',
      title: () => 'Kanban',
      guide: [{ id: 'kanban-board', order: 21, title: () => 'Kanban Board', description: () => 'Agent-aware local sprint board with Markdown export', icon: KanbanIcon }],
    });
  }, 'kanban-board: right tab');

  ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register(
    { name: 'sidebar.right.pane.tab', key: PLUGIN_ID },
    () => <KanbanPanel />,
  )), 'kanban-board: tab body');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register(
    { name: 'shell.overlay', id: 'kanban-board-modal', order: 43, inject: () => ({ store }) },
    ModalHost,
  )), 'kanban-board: modal');

  ctx.effect(() => ctx.slots.inject('conversation.input.right', () => ctx.slots.register(
    { name: 'conversation.input.right', id: 'kanban-board-trigger', order: 80, inject: () => ({ onOpen: store.toggle }) },
    ToolbarBtn,
  )), 'kanban-board: trigger');
}
