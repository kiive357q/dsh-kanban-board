# dsh-kanban-board · DeepSeek Harness Agent 感知本地敏捷看板插件

[English](README.md) · [简体中文](README.zh-CN.md)

为 **DeepSeek Harness (`0.2.2-rc.5+`)** 提供轻量本地四列看板（`Backlog / In Progress / Review / Done`）：支持 `P0/P1/P2` 优先级、将进行中/待评审卡片自动精简同步至 Agent 上下文（绝不把已完成卡片塞进上下文浪费 Token）、一键导出 Sprint Markdown 清单，以及零 Token 命令 `/board`、`/card-add`、`/card-move`。

## 安装

从 [Releases](https://github.com/kiive357q/dsh-kanban-board/releases) 下载 `.tgz` 后执行：

```bash
dsh plugin --profile desktop add ./dsh-kanban-board-0.1.0.tgz
```

## 开源协议

MIT © 2026 kiive357q
