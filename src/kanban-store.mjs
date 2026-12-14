/** Local atomic Kanban store, compact agent prompt builder, and Markdown exporter. */

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const COLUMNS = Object.freeze(['backlog', 'in_progress', 'review', 'done']);
export const PRIORITIES = Object.freeze(['P0', 'P1', 'P2']);

export function boardFilePath() {
  const base = process.env.DSH_HOME ?? fileURLToPath(new URL('../.local-state/', import.meta.url));
  return resolve(join(base, 'customizations', 'kanban-board', 'board.json'));
}

export function createCard(input, seq = 1) {
  const title = String(input?.title || '').trim().slice(0, 140);
  if (!title) throw new Error('Card title is required');
  const column = COLUMNS.includes(input?.column) ? input.column : 'backlog';
  const priority = PRIORITIES.includes(String(input?.priority || 'P1').toUpperCase())
    ? String(input.priority).toUpperCase()
    : 'P1';
  const notes = String(input?.notes || '').trim().slice(0, 1000);
  const due = /^\d{4}-\d{2}-\d{2}$/.test(String(input?.due || '').trim()) ? String(input.due).trim() : '';
  const tags = Array.isArray(input?.tags)
    ? [...new Set(input.tags.map((t) => String(t).trim().toLowerCase().slice(0, 24)).filter(Boolean))].slice(0, 8)
    : [];
  const id = `KB-${seq}`;
  return {
    id,
    title,
    column,
    priority,
    notes,
    due,
    tags,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export function buildAgentPromptContext(board) {
  if (!board?.syncPrompt) return '';
  const active = (board.cards || []).filter((c) => c.column === 'in_progress' || c.column === 'review');
  if (!active.length) return '';
  const lines = active.slice(0, 12).map((c) => `- [${c.id}][${c.priority}][${c.column}] ${c.title}${c.notes ? ` — ${c.notes.slice(0, 120)}` : ''}`);
  return `<dsh-kanban-board active="${active.length}">\nCurrent active sprint items:\n${lines.join('\n')}\n</dsh-kanban-board>`;
}

export function exportBoardMarkdown(board) {
  const titles = { backlog: 'Backlog', in_progress: 'In Progress', review: 'Review', done: 'Done' };
  const out = ['# Sprint Kanban Board'];
  for (const col of COLUMNS) {
    const items = (board.cards || []).filter((c) => c.column === col);
    out.push(`\n## ${titles[col]} (${items.length})`);
    if (!items.length) out.push('- *(empty)*');
    for (const c of items) {
      const box = col === 'done' ? '[x]' : '[ ]';
      const meta = [c.due ? `due:${c.due}` : '', ...(c.tags || []).map((t) => `#${t}`)].filter(Boolean).join(' ');
      out.push(`- ${box} **${c.id}** (${c.priority}) ${c.title}${meta ? ` [${meta}]` : ''}${c.notes ? ` — ${c.notes}` : ''}`);
    }
  }
  return out.join('\n');
}

export async function loadBoard(filePath = boardFilePath()) {
  try {
    const parsed = JSON.parse(await readFile(filePath, 'utf8'));
    return {
      version: 1,
      nextSeq: Math.max(1, Number(parsed.nextSeq) || 1),
      syncPrompt: parsed.syncPrompt !== false,
      cards: Array.isArray(parsed.cards) ? parsed.cards : [],
    };
  } catch (err) {
    if (err.code === 'ENOENT') {
      return { version: 1, nextSeq: 1, syncPrompt: true, cards: [] };
    }
    throw err;
  }
}

export async function saveBoard(board, filePath = boardFilePath()) {
  await mkdir(resolve(filePath, '..'), { recursive: true });
  const tmp = `${filePath}.tmp`;
  await writeFile(tmp, JSON.stringify(board, null, 2), 'utf8');
  await rename(tmp, filePath);
  return board;
}
