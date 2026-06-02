# Nowtype

A lightweight realtime text sync board built with Node.js and WebSocket.

## Features

- Share a room URL and sync text across devices in real time
- No database required
- Single-file server for easy deployment

## Requirements

- Node.js 18 or newer

## Install

```bash
npm install
```

## Run

```bash
npm start
```

By default the server listens on port `3030`. You can override it with `PORT`.

```bash
PORT=8080 npm start
```

## Usage

- Open `/` to create or join a room
- Open `/room/<name>` directly to join a specific room
- Text is stored in memory only, so it clears when the server restarts

## Notes

- The app uses the system default fonts
- The repository intentionally excludes `node_modules/`
