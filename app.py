import sqlite3
import os
from flask import Flask, render_template, request, jsonify, session

app = Flask(__name__)
app.secret_key = os.environ.get('SECRET_KEY', 'supersecretkey')

DATABASE = 'scores.db'

def init_db():
    conn = sqlite3.connect(DATABASE)
    c = conn.cursor()
    c.execute('''
        CREATE TABLE IF NOT EXISTS scores (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            time REAL NOT NULL,
            mistakes INTEGER DEFAULT 0,
            wpm REAL NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    conn.commit()
    conn.close()

init_db()

@app.route('/')
def index():
    # Retrieve top 10 scores for display on home page
    conn = sqlite3.connect(DATABASE)
    c = conn.cursor()
    c.execute('SELECT name, time, mistakes, wpm FROM scores ORDER BY wpm DESC, time ASC LIMIT 10')
    top_scores = c.fetchall()
    conn.close()
    return render_template('index.html', scores=top_scores)

@app.route('/score', methods=['POST'])
def submit_score():
    data = request.get_json()
    name = data.get('name', 'AAA')[:3].upper()
    time = data.get('time', 0)
    mistakes = data.get('mistakes', 0)
    wpm = data.get('wpm', 0)
    if not name or not time:
        return jsonify({'error': 'Invalid data'}), 400
    conn = sqlite3.connect(DATABASE)
    c = conn.cursor()
    c.execute('INSERT INTO scores (name, time, mistakes, wpm) VALUES (?, ?, ?, ?)',
              (name, time, mistakes, wpm))
    conn.commit()
    conn.close()
    return jsonify({'success': True})

@app.route('/leaderboard')
def leaderboard():
    conn = sqlite3.connect(DATABASE)
    c = conn.cursor()
    c.execute('SELECT name, time, mistakes, wpm FROM scores ORDER BY wpm DESC, time ASC LIMIT 10')
    scores = c.fetchall()
    conn.close()
    return jsonify([{'name': row[0], 'time': row[1], 'mistakes': row[2], 'wpm': row[3]} for row in scores])

if __name__ == '__main__':
    app.run(debug=True)
# works
# adjust
