# Co-op Minesweeper 💣

A fully **browser-based**, real-time co-operative Minesweeper for **up to 4 players**. No server required after deployment — peer-to-peer connections handle all game state sync.

## 🚀 Play It

Host on GitHub Pages → go to `Settings → Pages → Source: /docs`

Then share your GitHub Pages URL with friends!

## 🎮 How to Play

1. **Host:** Click **Create Game** → share the 6-character room code
2. **Friends:** Click **Join Game** → enter the room code → Connect
3. Host clicks **▶ Start Game** when everyone's ready
4. Play Minesweeper together! Everyone can see each other's cursors in real time.

## ✨ Features

- **Up to 4 players** simultaneously
- **Real-time cursor tracking** — see where everyone is hovering
- **No server needed** — uses [PeerJS](https://peerjs.com) (free public relay)
- **Clean minimalist UI** — calm light palette and crisp vector board
- **GitHub Pages ready** — 100% static files

## 🏗️ Tech Stack

| Layer | Tech |
|---|---|
| Networking | [PeerJS](https://peerjs.com) (WebRTC) |
| Frontend | Vanilla HTML/CSS/JS |
| Hosting | GitHub Pages |

## 📁 Project Structure

```
docs/               ← GitHub Pages source
├── index.html      ← Main menu
├── create.html     ← Host page
├── join.html       ← Client page  
├── style.css       ← Dark theme styles
└── js/
    ├── config.js   ← Constants & event types
    ├── game.js     ← Core game logic (shared)
    ├── renderer.js ← Canvas drawing
    ├── host.js     ← Host player (creates room, runs game)
    └── client.js   ← Client player (joins room, sends input)
```

## 🔧 Local Development

```bash
cd docs
python -m http.server 8080
# open http://localhost:8080
```

## 📜 License

The Unlicense — do whatever you want with it.
