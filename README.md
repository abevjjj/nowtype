# Nowtype

A lightweight realtime text sync board built with Node.js and WebSocket.

一个基于 Node.js 和 WebSocket 的轻量级实时文本同步板。

## Features / 特性

- Share a room URL and sync text across devices in real time
- 通过房间链接在多设备之间实时同步文本
- No database required
- 无需数据库
- Single-file server for easy deployment
- 单文件服务端，便于部署

## Requirements / 环境要求

- Node.js 18 or newer
- Node.js 18 或更高版本

## Install / 安装

```bash
npm install
```

## Run / 运行

```bash
npm start
```

By default the server listens on port `3030`. You can override it with `PORT`.

默认监听端口为 `3030`，可通过 `PORT` 环境变量修改。

```bash
PORT=8080 npm start
```

## Usage / 使用方法

- Open `/` to create or join a room
- 打开 `/` 创建或加入房间
- Open `/room/<name>` directly to join a specific room
- 直接打开 `/room/<name>` 进入指定房间
- Text is stored in memory only, so it clears when the server restarts
- 文本仅保存在内存中，服务器重启后会清空

## Notes / 说明

- The app uses the system default fonts
- 应用使用系统默认字体
- The repository intentionally excludes `node_modules/`
- 仓库已刻意排除 `node_modules/`
