import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildAgentPromptContext, createCard, exportBoardMarkdown } from '../src/kanban-store.mjs';
import { apply } from '../src/index.mjs';

test('kanban store creates cards, exports sprint Markdown, and scopes system prompt to active items only', () => {
  const c1 = createCard({ title: 'Fix auth token refresh', priority: 'P0', column: 'in_progress' }, 1);
  const c2 = createCard({ title: 'Archive old logs', priority: 'P2', column: 'done' }, 2);
  const board = { syncPrompt: true, cards: [c1, c2] };

  const prompt = buildAgentPromptContext(board);
  assert.ok(prompt.includes('KB-1'));
  assert.ok(prompt.includes('Fix auth token refresh'));
  assert.equal(prompt.includes('KB-2'), false, 'Done cards must not bloat agent prompt');

  const md = exportBoardMarkdown(board);
  assert.ok(md.includes('## In Progress (1)'));
  assert.ok(md.includes('[x] **KB-2**'));
});

test('host plugin supports CRUD API, prompt sync toggle, and /board + /card-add + /card-move commands', async () => {
  await mkdir('.cache', { recursive: true });
  const home = await mkdtemp(resolve('.cache/kanban-test-'));
  const prev = process.env.DSH_HOME;
  process.env.DSH_HOME = home;
  try {
    let route, promptCtx;
    const cmds = new Map();
    const ctx = {
      webServer: { register: (r) => { route = r; return () => {}; } },
      systemPrompt: { context: (c) => { promptCtx = c; } },
      effect: (fn) => fn(),
      emit: () => {},
      inject: (_deps, fn) => fn({
        commands: { register: (c) => { cmds.set(c.name, c); return () => {}; } },
        effect: (f) => f(),
      }),
    };
    await apply(ctx);

    const addRes = await cmds.get('card-add').handler({ rawInput: 'P0 Ship release notes' });
    assert.equal(addRes.kind, 'success');
    assert.ok(addRes.text.includes('KB-1'));

    const moveRes = await cmds.get('card-move').handler({ rawInput: 'KB-1 in_progress' });
    assert.equal(moveRes.kind, 'success');
    assert.ok(promptCtx.text().includes('Ship release notes'));

    const doneRes = await cmds.get('card-done').handler({ rawInput: 'KB-1' });
    assert.equal(doneRes.kind, 'success');
    assert.equal(promptCtx.text(), '');

    let clrSt, clrBody;
    const reqClr = Readable.from([]);
    reqClr.method = 'POST';
    reqClr.url = '/kanban-api/clear-done';
    await route.handler(reqClr, { writeHead: (c) => { clrSt = c; }, end: (v) => { clrBody = JSON.parse(v); } });
    assert.equal(clrSt, 200);
    assert.equal(clrBody.removed, 1);

    await cmds.get('card-add').handler({ rawInput: 'P1 Follow up item' });
    await cmds.get('card-move').handler({ rawInput: 'KB-2 in_progress' });

    const boardRes = await cmds.get('board').handler();
    assert.equal(boardRes.kind, 'success');
    assert.ok(boardRes.text.includes('## In Progress (1)'));

    let st, body;
    const req = Readable.from([Buffer.from(JSON.stringify({ syncPrompt: false }))]);
    req.method = 'POST';
    req.url = '/kanban-api/settings';
    await route.handler(req, { writeHead: (c) => { st = c; }, end: (v) => { body = JSON.parse(v); } });
    assert.equal(st, 200);
    assert.equal(body.board.syncPrompt, false);
    assert.equal(promptCtx.text(), '');
  } finally {
    if (prev === undefined) delete process.env.DSH_HOME;
    else process.env.DSH_HOME = prev;
  }
});
