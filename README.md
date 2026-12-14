# dsh-kanban-board

[English](README.md) · [简体中文](README.zh-CN.md)

**Agent-Aware Local Kanban & Sprint Board with Compact System Prompt Sync and Markdown Export for DeepSeek Harness (`0.2.2-rc.5+`).**

## Features

- **4-Column Local Sprint Board**: `Backlog`, `In Progress`, `Review`, `Done` with `P0` / `P1` / `P2` priority badges and one-click `←` / `→` column movement.
- **Compact Agent Context Sync**: Automatically injects ONLY active `in_progress` and `review` cards (`<dsh-kanban-board>`) into DSH's system prompt so your agent stays laser-focused on current sprint goals without bloating context with finished tasks (toggleable anytime).
- **One-Click Sprint Markdown Export**: Copy a clean checklist summary for standups, PRs, or `HANDOFF.md`.
- **Zero-Token Native Slash Commands**:
  - `/board` — print full Markdown board summary
  - `/card-add [P0|P1|P2] <title>` — add a card directly from chat
  - `/card-move <KB-1> <backlog|in_progress|review|done>` — move a card across columns

## Install

Download `dsh-kanban-board-0.1.0.tgz` from [Releases](https://github.com/kiive357q/dsh-kanban-board/releases):

```bash
dsh plugin --profile desktop add ./dsh-kanban-board-0.1.0.tgz
```

## License

MIT © 2026 kiive357q
