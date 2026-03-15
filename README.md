# The Tetris

A retro arcade-style Tetris game built with Flask, HTML5 Canvas, and the Web Audio API. Fully playable in browser on both desktop and mobile.

![Python](https://img.shields.io/badge/Python-3.11-blue?style=flat-square) ![Flask](https://img.shields.io/badge/Flask-3.0-red?style=flat-square) ![License](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)

---

## Features

- Classic Tetris gameplay — 7-bag random piece generator for fair distribution
- Ghost piece showing exact landing position
- Hold piece mechanic
- Hard drop & soft drop
- Three difficulty levels: Easy, Medium, Hard
- Persistent leaderboard — top 10 scores saved to SQLite
- 8-bit chiptune background music and sound effects (Web Audio API — no files needed)
- Fully responsive — dedicated mobile layout with swipe gesture controls
- Retro arcade aesthetic with scanline overlay and animated falling-piece background
- DAS (Delayed Auto Shift) for smooth keyboard movement

## Mobile Controls

On touchscreen devices a dedicated layout activates automatically:

| Gesture | Action |
|---------|--------|
| **Tap** canvas | Rotate piece |
| **Swipe left / right** | Move piece (swipe length determines steps) |
| **Swipe down (slow)** | Soft drop |
| **Swipe down (fast)** | Hard drop |
| **Tap HOLD area** | Hold current piece |

## Desktop Controls

| Key | Action |
|-----|--------|
| `← →` | Move |
| `↑` or `X` | Rotate |
| `↓` | Soft drop |
| `Space` | Hard drop |
| `C` or `Shift` | Hold piece |
| `P` or `Esc` | Pause |

## Getting Started

```bash
# 1. Clone the repository
git clone https://github.com/your-username/the-tetris.git
cd the-tetris

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run locally
python app.py

# Open http://localhost:5000
```

## Deployment

### Render (recommended)

1. Push this repo to GitHub
2. Go to [render.com](https://render.com) → **New Web Service**
3. Connect your GitHub repository
4. Render auto-detects `render.yaml` — no extra configuration needed
5. Click **Deploy**

> **Note:** Render's free tier uses an ephemeral filesystem. The SQLite leaderboard resets on each new deploy. For persistent scores across deploys, attach a [Render PostgreSQL](https://render.com/docs/databases) database or upgrade to a paid plan with a persistent disk.

### Other platforms

Any platform that supports Python + Gunicorn works (Railway, Fly.io, Heroku, VPS, etc.):

```bash
gunicorn app:app --bind 0.0.0.0:$PORT
```

## Project Structure

```
the-tetris/
├── app.py                   # Flask app + leaderboard REST API
├── requirements.txt
├── Procfile                 # Gunicorn entry point
├── render.yaml              # Render deployment config
├── templates/
│   ├── index.html           # Start page (name input, difficulty, leaderboard)
│   └── game.html            # Game page (desktop + mobile layouts)
└── static/
    ├── css/style.css        # Retro arcade styles, responsive breakpoints
    └── js/
        ├── bg-animation.js  # Animated falling-tetromino background
        ├── sounds.js        # Web Audio API chiptune engine
        └── game.js          # Tetris engine, swipe gestures, canvas sizing
```

## API

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET`  | `/api/leaderboard` | Returns top 10 scores as JSON |
| `POST` | `/api/leaderboard` | Submits a score `{ name, score, level, lines, difficulty }` |

## License

MIT
