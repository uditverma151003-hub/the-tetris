from flask import Flask, render_template, request, jsonify
import sqlite3
import os
from datetime import datetime

app = Flask(__name__)

DB_PATH = os.environ.get('DB_PATH', 'leaderboard.db')

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db()
    conn.execute('''
        CREATE TABLE IF NOT EXISTS scores (
            id        INTEGER PRIMARY KEY AUTOINCREMENT,
            name      TEXT    NOT NULL,
            score     INTEGER NOT NULL,
            level     INTEGER NOT NULL,
            lines     INTEGER NOT NULL,
            difficulty TEXT   NOT NULL,
            date      TEXT    NOT NULL
        )
    ''')
    conn.commit()
    conn.close()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/game')
def game():
    name       = request.args.get('name', 'PLAYER 1')[:20]
    difficulty = request.args.get('difficulty', 'medium')
    if difficulty not in ('easy', 'medium', 'hard'):
        difficulty = 'medium'
    return render_template('game.html', name=name, difficulty=difficulty)

@app.route('/api/leaderboard', methods=['GET'])
def get_leaderboard():
    conn = get_db()
    rows = conn.execute(
        'SELECT name, score, level, lines, difficulty, date '
        'FROM scores ORDER BY score DESC LIMIT 10'
    ).fetchall()
    conn.close()
    return jsonify([dict(r) for r in rows])

@app.route('/api/leaderboard', methods=['POST'])
def post_score():
    data = request.get_json(force=True)
    name       = str(data.get('name', 'PLAYER 1'))[:20]
    score      = max(0, int(data.get('score', 0)))
    level      = max(1, int(data.get('level', 1)))
    lines      = max(0, int(data.get('lines', 0)))
    difficulty = data.get('difficulty', 'medium')
    if difficulty not in ('easy', 'medium', 'hard'):
        difficulty = 'medium'
    date = datetime.utcnow().strftime('%Y-%m-%d')

    conn = get_db()
    conn.execute(
        'INSERT INTO scores (name, score, level, lines, difficulty, date) '
        'VALUES (?, ?, ?, ?, ?, ?)',
        (name, score, level, lines, difficulty, date)
    )
    conn.commit()
    conn.close()
    return jsonify({'success': True})

init_db()

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=False)
