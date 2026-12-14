# Changelog

## v0.2.0 (2026-12-14)
- **Due Dates & Tags Support**: Cards now accept optional ISO `due` dates (`YYYY-MM-DD`) and `tags` rendered in Markdown export.
- **Search & Priority Filtering + Clear Done (`POST /kanban-api/clear-done`)**: Filter cards live by keyword or P0/P1/P2 priority and archive completed cards in one click.
- **New Zero-Token Slash Commands**: `/card-done <KB-1>` and `/card-del <KB-1>`.

## v0.1.0 (2026-12-14)
- Initial release of `dsh-kanban-board` with 4-column local Kanban board, compact `<dsh-kanban-board>` active-task system prompt sync, Markdown export, `/board`, `/card-add`, and `/card-move`.
