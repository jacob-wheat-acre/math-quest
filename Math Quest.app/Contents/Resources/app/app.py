import sqlite3, socket, io, base64, os, json, random, re
from datetime import date, timedelta
from flask import Flask, render_template, request, jsonify, redirect

app  = Flask(__name__)
PORT = 5001

# Store the database in the OS-appropriate user data folder
import platform as _platform
_sys = _platform.system()
if _sys == 'Windows':
    _DATA_DIR = os.path.join(os.environ.get('APPDATA', os.path.expanduser('~')), 'MathQuest')
elif _sys == 'Darwin':
    _DATA_DIR = os.path.expanduser('~/Library/Application Support/MathQuest')
else:
    _DATA_DIR = os.path.expanduser('~/.local/share/MathQuest')
os.makedirs(_DATA_DIR, exist_ok=True)
DB = os.path.join(_DATA_DIR, 'scores.db')

# ── Item catalog ─────────────────────────────────────────────
ITEMS = {
    'health_potion':  {'name': 'Health Potion',      'emoji': '🧪', 'rarity': 'common'},
    'gold_coin':      {'name': 'Gold Coin',           'emoji': '🪙', 'rarity': 'common'},
    'trail_bread':    {'name': 'Trail Bread',         'emoji': '🍞', 'rarity': 'common'},
    'firewood':       {'name': 'Firewood',            'emoji': '🪵', 'rarity': 'common'},
    'adventure_pack': {'name': 'Adventure Pack',      'emoji': '🎒', 'rarity': 'common'},
    'rope':           {'name': 'Sturdy Rope',         'emoji': '🧶', 'rarity': 'common'},
    'iron_sword':     {'name': 'Iron Sword',          'emoji': '🗡️', 'rarity': 'uncommon'},
    'wooden_shield':  {'name': 'Wooden Shield',       'emoji': '🛡️', 'rarity': 'uncommon'},
    'wizard_hat':     {'name': 'Wizard Hat',          'emoji': '🎩', 'rarity': 'uncommon'},
    'spell_book':     {'name': 'Spell Book',          'emoji': '📖', 'rarity': 'uncommon'},
    'compass':        {'name': 'Compass',             'emoji': '🧭', 'rarity': 'uncommon'},
    'magic_wand':     {'name': 'Magic Wand',          'emoji': '🪄', 'rarity': 'uncommon'},
    'lantern':        {'name': 'Enchanted Lantern',   'emoji': '🏮', 'rarity': 'uncommon'},
    'leather_helm':   {'name': 'Leather Helmet',      'emoji': '⛑️', 'rarity': 'uncommon'},
    'crystal_orb':    {'name': 'Crystal Orb',         'emoji': '🔮', 'rarity': 'rare'},
    'silver_crown':   {'name': 'Silver Crown',        'emoji': '👑', 'rarity': 'rare'},
    'steel_sword':    {'name': 'Steel Sword',         'emoji': '⚔️', 'rarity': 'rare'},
    'magic_gem':      {'name': 'Magic Gem',           'emoji': '💎', 'rarity': 'rare'},
    'treasure_map':   {'name': 'Treasure Map',        'emoji': '🗺️', 'rarity': 'rare'},
    'iron_armor':     {'name': 'Iron Armor',          'emoji': '🦺', 'rarity': 'rare'},
    'dragon_scale':   {'name': 'Dragon Scale',        'emoji': '🐉', 'rarity': 'legendary'},
    'star_fragment':  {'name': 'Star Fragment',       'emoji': '🌟', 'rarity': 'legendary'},
    'mystic_amulet':  {'name': 'Mystic Amulet',       'emoji': '🧿', 'rarity': 'legendary'},
    'enchanted_helm': {'name': 'Enchanted Helmet',    'emoji': '🪖', 'rarity': 'legendary'},
}
BY_RARITY = {r: [k for k, v in ITEMS.items() if v['rarity'] == r]
             for r in ['common', 'uncommon', 'rare', 'legendary']}

LEVEL_THRESHOLDS = [0, 900, 2100, 3900, 6300, 9300, 12900, 17100, 21900, 27600, 34500, 43500]

# All valid IM unit IDs
IM_UNITS = [f'u{i}' for i in range(1, 9)]

# IM unit metadata for diagnostics display
IM_UNIT_META = {
    'u1': (1, 'Area and Surface Area',       '📐'),
    'u2': (2, 'Introducing Ratios',           '⚖️'),
    'u3': (3, 'Unit Rates and Percentages',  '💯'),
    'u4': (4, 'Dividing Fractions',           '🍕'),
    'u5': (5, 'Arithmetic in Base Ten',       '🔢'),
    'u6': (6, 'Expressions and Equations',   '🔮'),
    'u7': (7, 'Rational Numbers',            '🧭'),
    'u8': (8, 'Data Sets and Distributions', '📊'),
}

def this_monday():
    today = date.today()
    return (today - timedelta(days=today.weekday())).isoformat()

def maybe_reset_week(c):
    """Lazily rotate week_xp → last_week_xp on the first request after Monday."""
    monday = this_monday()
    row = c.execute("SELECT value FROM settings WHERE key='week_start'").fetchone()
    if not row or row[0] != monday:
        c.execute('UPDATE characters SET last_week_xp = week_xp, week_xp = 0')
        c.execute("INSERT OR REPLACE INTO settings (key,value) VALUES ('week_start',?)", (monday,))

def calc_level(xp):
    lv = 1
    for i, t in enumerate(LEVEL_THRESHOLDS):
        if xp >= t:
            lv = i + 1
    return min(lv, len(LEVEL_THRESHOLDS))

# ── Helpers ──────────────────────────────────────────────────
def get_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(('8.8.8.8', 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return '127.0.0.1'

def make_qr(url):
    import qrcode
    qr = qrcode.QRCode(version=1, box_size=9, border=3,
                       error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color='#1e1d38', back_color='#ffffff')
    buf = io.BytesIO()
    img.save(buf, 'PNG')
    return base64.b64encode(buf.getvalue()).decode()

def init_db():
    with sqlite3.connect(DB) as c:
        c.execute('PRAGMA journal_mode=WAL')   # better concurrent-write performance
        c.execute('''CREATE TABLE IF NOT EXISTS characters (
            name          TEXT PRIMARY KEY,
            xp            INTEGER DEFAULT 0,
            level         INTEGER DEFAULT 1,
            items         TEXT DEFAULT '[]',
            rounds_played INTEGER DEFAULT 0,
            week_xp       INTEGER DEFAULT 0,
            last_week_xp  INTEGER DEFAULT 0,
            unit_xp       TEXT DEFAULT '{}',
            cosmetics     TEXT DEFAULT '{}',
            last_played   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )''')
        # Migrate existing DB: add new columns if they don't exist yet
        for col_sql in [
            'ALTER TABLE characters ADD COLUMN week_xp      INTEGER DEFAULT 0',
            'ALTER TABLE characters ADD COLUMN last_week_xp INTEGER DEFAULT 0',
            "ALTER TABLE characters ADD COLUMN unit_xp      TEXT DEFAULT '{}'",
            "ALTER TABLE characters ADD COLUMN cosmetics     TEXT DEFAULT '{}'",
            'ALTER TABLE characters ADD COLUMN rounds_en     INTEGER DEFAULT 0',
            'ALTER TABLE characters ADD COLUMN rounds_es     INTEGER DEFAULT 0',
            "ALTER TABLE characters ADD COLUMN unit_rounds   TEXT DEFAULT '{}'",
        ]:
            try:
                c.execute(col_sql)
            except sqlite3.OperationalError:
                pass  # column already exists
        c.execute('''CREATE TABLE IF NOT EXISTS settings (
            key   TEXT PRIMARY KEY,
            value TEXT DEFAULT '1'
        )''')
        c.execute('''CREATE TABLE IF NOT EXISTS question_stats (
            unit_id    TEXT NOT NULL,
            difficulty TEXT NOT NULL,
            attempts   INTEGER DEFAULT 0,
            misses     INTEGER DEFAULT 0,
            PRIMARY KEY (unit_id, difficulty)
        )''')
        c.execute('''CREATE TABLE IF NOT EXISTS xp_history (
            id     INTEGER PRIMARY KEY AUTOINCREMENT,
            name   TEXT NOT NULL,
            delta  INTEGER NOT NULL,
            reason TEXT DEFAULT '',
            ts     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )''')
        c.execute('''CREATE TABLE IF NOT EXISTS student_unit_stats (
            name       TEXT NOT NULL,
            unit_id    TEXT NOT NULL,
            difficulty TEXT NOT NULL,
            attempts   INTEGER DEFAULT 0,
            misses     INTEGER DEFAULT 0,
            PRIMARY KEY (name, unit_id, difficulty)
        )''')
        # Default settings
        for uid in IM_UNITS:
            c.execute('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', (uid, '1'))
        c.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('max_difficulty', '2')")
        c.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('week_start', ?)", (this_monday(),))
        # Migrate: recalculate all stored levels in case LEVEL_THRESHOLDS changed
        try:
            char_rows = c.execute('SELECT name, xp FROM characters').fetchall()
            for cname, cxp in char_rows:
                c.execute('UPDATE characters SET level=? WHERE name=?', (calc_level(cxp), cname))
        except Exception:
            pass

# ── Game routes ───────────────────────────────────────────────
@app.route('/')
def index():
    return render_template('index.html')

# ── Settings API ──────────────────────────────────────────────
@app.route('/api/settings')
def api_settings():
    with sqlite3.connect(DB) as c:
        rows = c.execute(
            "SELECT key, value FROM settings WHERE key LIKE 'u%' OR key='max_difficulty'"
        ).fetchall()
    result = {}
    for k, v in rows:
        result[k] = int(v) if k == 'max_difficulty' else (v == '1')
    return jsonify(result)

@app.route('/teacher/toggle', methods=['POST'])
def teacher_toggle():
    d       = request.get_json(force=True)
    unit_id = str(d.get('unit', ''))
    enabled = bool(d.get('enabled', True))
    # Accept both top-level IDs (u1–u9) and sub-module IDs (u1a, u2b, u9z, …)
    if not re.match(r'^u\d+[a-z]?$', unit_id):
        return jsonify({'ok': False, 'error': 'invalid unit'}), 400
    with sqlite3.connect(DB) as c:
        c.execute('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
                  (unit_id, '1' if enabled else '0'))
    return jsonify({'ok': True})

@app.route('/teacher/set_difficulty', methods=['POST'])
def teacher_set_difficulty():
    d = request.get_json(force=True)
    try:
        level = int(d.get('level', 2))
    except (TypeError, ValueError):
        return jsonify({'ok': False, 'error': 'invalid'}), 400
    if level not in (0, 1, 2):
        return jsonify({'ok': False, 'error': 'invalid level'}), 400
    with sqlite3.connect(DB) as c:
        c.execute("INSERT OR REPLACE INTO settings (key, value) VALUES ('max_difficulty', ?)",
                  (str(level),))
    return jsonify({'ok': True})

@app.route('/api/question_result', methods=['POST'])
def question_result():
    d       = request.get_json(force=True)
    uid     = str(d.get('unit', ''))
    diff    = str(d.get('difficulty', ''))
    correct = bool(d.get('correct', False))
    name    = str(d.get('name', '')).strip()
    if uid not in set(IM_UNITS) or diff not in ('easy', 'medium', 'hard'):
        return jsonify({'ok': False, 'error': 'invalid'}), 400
    miss = 0 if correct else 1
    with sqlite3.connect(DB) as c:
        # Class-wide aggregate
        c.execute('''
            INSERT INTO question_stats (unit_id, difficulty, attempts, misses)
            VALUES (?, ?, 1, ?)
            ON CONFLICT(unit_id, difficulty) DO UPDATE SET
                attempts = attempts + 1,
                misses   = misses + ?
        ''', (uid, diff, miss, miss))
        # Per-student breakdown (enables "X of Y students" analytics)
        if name:
            c.execute('''
                INSERT INTO student_unit_stats (name, unit_id, difficulty, attempts, misses)
                VALUES (?,?,?,1,?)
                ON CONFLICT(name,unit_id,difficulty) DO UPDATE SET
                    attempts = attempts + 1,
                    misses   = misses + ?
            ''', (name, uid, diff, miss, miss))
    return jsonify({'ok': True})

# ── Character API ─────────────────────────────────────────────
@app.route('/api/character/<name>')
def get_character(name):
    with sqlite3.connect(DB) as c:
        row = c.execute(
            "SELECT xp, level, items, rounds_played, COALESCE(cosmetics,'{}'), COALESCE(unit_xp,'{}'), COALESCE(week_xp,0), COALESCE(unit_rounds,'{}') FROM characters WHERE name=?", (name,)
        ).fetchone()
        if not row:
            c.execute('INSERT OR IGNORE INTO characters (name) VALUES (?)', (name,))
            return jsonify({'name': name, 'xp': 0, 'level': 1,
                            'items': [], 'rounds_played': 0, 'new': True,
                            'cosmetics': {}, 'unit_xp': {}, 'week_xp': 0, 'unit_rounds': {}})
        xp, level, items_json, rounds, cosmetics_json, unit_xp_json, week_xp, unit_rounds_json = row
        return jsonify({'name': name, 'xp': xp, 'level': level,
                        'items': json.loads(items_json or '[]'),
                        'rounds_played': rounds, 'new': False,
                        'cosmetics': json.loads(cosmetics_json or '{}'),
                        'unit_xp': json.loads(unit_xp_json or '{}'),
                        'week_xp': week_xp,
                        'unit_rounds': json.loads(unit_rounds_json or '{}')})

@app.route('/api/character/<name>/equip', methods=['POST'])
def equip_cosmetic(name):
    d     = request.get_json(force=True)
    ctype = str(d.get('type', ''))
    cid   = str(d.get('id', ''))
    valid = {
        'theme':  {'arcane', 'forest', 'ember', 'ocean', 'void', 'solar'},
        'avatar': {'auto', 'knight', 'archer', 'mage', 'wizard', 'bard', 'dragon', 'legend'},
        'frame':  {'none', 'silver', 'gold', 'dragon', 'legend'},
    }
    if ctype not in valid or cid not in valid[ctype]:
        return jsonify({'ok': False, 'error': 'invalid'}), 400
    with sqlite3.connect(DB) as c:
        row = c.execute("SELECT COALESCE(cosmetics,'{}') FROM characters WHERE name=?", (name,)).fetchone()
        if not row:
            return jsonify({'ok': False, 'error': 'not found'}), 404
        cosmetics        = json.loads(row[0] or '{}')
        cosmetics[ctype] = cid
        c.execute('UPDATE characters SET cosmetics=? WHERE name=?', (json.dumps(cosmetics), name))
    return jsonify({'ok': True, 'cosmetics': cosmetics})

@app.route('/api/character/<name>/use_item', methods=['POST'])
def use_item(name):
    """Remove one item from a student's bag (they've committed to using it)."""
    d   = request.get_json(force=True)
    key = str(d.get('key', ''))
    if key not in ITEMS:
        return jsonify({'ok': False, 'error': 'invalid item'}), 400
    with sqlite3.connect(DB) as c:
        row = c.execute('SELECT items FROM characters WHERE name=?', (name,)).fetchone()
        if not row:
            return jsonify({'ok': False, 'error': 'not found'}), 404
        items = json.loads(row[0] or '[]')
        if key not in items:
            return jsonify({'ok': False, 'error': 'not in bag'}), 400
        items.remove(key)
        c.execute('UPDATE characters SET items=? WHERE name=?', (json.dumps(items), name))
    return jsonify({'ok': True, 'items': items})

@app.route('/api/character/<name>/reward', methods=['POST'])
def give_reward(name):
    d         = request.get_json(force=True)
    xp_earned = max(0, int(d.get('xp', 0)))
    new_items = [i for i in d.get('items', []) if i in ITEMS]
    unit_id   = str(d.get('unit', ''))   # topic played (sub-topic like 'u1a', parent 'u1'–'u9', or 'mix')
    lang      = 'es' if d.get('lang') == 'es' else 'en'

    # Map sub-topic ID (e.g. 'u1a') → parent unit ID (e.g. 'u1') for XP credit
    _parent = re.match(r'^(u\d+)[a-z]$', unit_id)
    credit_unit = _parent.group(1) if _parent else unit_id

    with sqlite3.connect(DB) as c:
        maybe_reset_week(c)
        row = c.execute(
            'SELECT xp, items, rounds_played, COALESCE(week_xp,0), COALESCE(unit_xp,"{}"), '
            'COALESCE(rounds_en,0), COALESCE(rounds_es,0), COALESCE(unit_rounds,"{}") FROM characters WHERE name=?',
            (name,)
        ).fetchone()
        if row:
            old_xp, items_json, old_rounds, old_week_xp, unit_xp_json, old_rounds_en, old_rounds_es, unit_rounds_json = row
            old_items   = json.loads(items_json or '[]')
            unit_xp     = json.loads(unit_xp_json or '{}')
            unit_rounds = json.loads(unit_rounds_json or '{}')
        else:
            old_xp, old_items, old_rounds, old_week_xp, unit_xp = 0, [], 0, 0, {}
            old_rounds_en, old_rounds_es, unit_rounds = 0, 0, {}

        total_xp    = old_xp + xp_earned
        new_level   = calc_level(total_xp)
        all_items   = old_items + new_items
        new_rounds  = old_rounds + 1
        new_week_xp = old_week_xp + xp_earned
        new_rounds_en = old_rounds_en + (1 if lang == 'en' else 0)
        new_rounds_es = old_rounds_es + (1 if lang == 'es' else 0)

        if credit_unit in IM_UNIT_META:      # skip 'mix' — no single unit to credit
            unit_xp[credit_unit]     = unit_xp.get(credit_unit, 0) + xp_earned
            unit_rounds[credit_unit] = unit_rounds.get(credit_unit, 0) + 1

        c.execute('''
            INSERT INTO characters (name, xp, level, items, rounds_played, week_xp, unit_xp,
                                    rounds_en, rounds_es, unit_rounds, last_played)
            VALUES (?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
            ON CONFLICT(name) DO UPDATE SET
                xp=excluded.xp, level=excluded.level, items=excluded.items,
                rounds_played=excluded.rounds_played, week_xp=excluded.week_xp,
                unit_xp=excluded.unit_xp, rounds_en=excluded.rounds_en,
                rounds_es=excluded.rounds_es, unit_rounds=excluded.unit_rounds,
                last_played=CURRENT_TIMESTAMP
        ''', (name, total_xp, new_level, json.dumps(all_items), new_rounds,
              new_week_xp, json.dumps(unit_xp), new_rounds_en, new_rounds_es, json.dumps(unit_rounds)))

    return jsonify({'xp': total_xp, 'level': new_level, 'items': all_items,
                    'unit_xp': unit_xp, 'unit_rounds': unit_rounds})

@app.route('/api/guild')
def api_guild():
    view    = request.args.get('view', 'alltime')
    unit_id = request.args.get('unit', '')

    with sqlite3.connect(DB) as c:
        maybe_reset_week(c)

        if view == 'weekly':
            rows = c.execute('''
                SELECT name, xp, level, items, rounds_played,
                       COALESCE(week_xp, 0) AS score,
                       COALESCE(cosmetics,'{}')
                FROM characters WHERE week_xp > 0
                ORDER BY week_xp DESC LIMIT 25
            ''').fetchall()
        elif view == 'improved':
            rows = c.execute('''
                SELECT name, xp, level, items, rounds_played,
                       COALESCE(week_xp,0) - COALESCE(last_week_xp,0) AS score,
                       COALESCE(cosmetics,'{}')
                FROM characters
                WHERE last_week_xp > 0
                ORDER BY score DESC LIMIT 25
            ''').fetchall()
        elif view == 'topic' and unit_id in IM_UNIT_META:
            all_rows = c.execute(
                "SELECT name, xp, level, items, rounds_played, COALESCE(unit_xp,'{}'), COALESCE(cosmetics,'{}') FROM characters"
            ).fetchall()
            topic_rows = []
            for r in all_rows:
                u_xp = json.loads(r[5] or '{}').get(unit_id, 0)
                if u_xp > 0:
                    topic_rows.append(r[:5] + (u_xp, r[6]))
            rows = sorted(topic_rows, key=lambda x: x[5], reverse=True)[:25]
        else:  # alltime
            rows = c.execute('''
                SELECT name, xp, level, items, rounds_played, xp AS score,
                       COALESCE(cosmetics,'{}')
                FROM characters ORDER BY xp DESC LIMIT 25
            ''').fetchall()

    rarity_rank = {'legendary': 3, 'rare': 2, 'uncommon': 1, 'common': 0}
    result = []
    for r in rows:
        items     = json.loads(r[3] or '[]')
        cosmetics = json.loads(r[6] or '{}') if len(r) > 6 else {}
        rarest_key = max(items,
            key=lambda k: rarity_rank.get(ITEMS.get(k, {}).get('rarity', 'common'), 0),
            default=None)
        result.append({
            'name': r[0], 'xp': r[1], 'level': r[2],
            'item_count': len(items), 'rounds': r[4],
            'score': r[5],
            'cosmetics': cosmetics,
            'rarest': ({'key': rarest_key, **ITEMS[rarest_key]}
                       if rarest_key and rarest_key in ITEMS else None)
        })
    return jsonify(result)

@app.route('/teacher/award_xp', methods=['POST'])
def teacher_award_xp():
    d      = request.get_json(force=True)
    name   = str(d.get('name', ''))
    reason = str(d.get('reason', 'Teacher award'))[:200]
    try:
        delta = int(d.get('xp', 0))
    except (TypeError, ValueError):
        return jsonify({'ok': False, 'error': 'invalid xp'}), 400
    if not name or delta == 0:
        return jsonify({'ok': False, 'error': 'name and non-zero xp required'}), 400
    with sqlite3.connect(DB) as c:
        maybe_reset_week(c)
        row = c.execute(
            'SELECT xp, COALESCE(week_xp,0) FROM characters WHERE name=?', (name,)
        ).fetchone()
        if not row:
            return jsonify({'ok': False, 'error': 'student not found'}), 404
        new_xp      = max(0, row[0] + delta)
        new_week_xp = max(0, row[1] + delta)
        new_level   = calc_level(new_xp)
        c.execute('''UPDATE characters SET xp=?, level=?, week_xp=?, last_played=CURRENT_TIMESTAMP
                     WHERE name=?''', (new_xp, new_level, new_week_xp, name))
        c.execute('INSERT INTO xp_history (name, delta, reason) VALUES (?,?,?)',
                  (name, delta, reason))
    return jsonify({'ok': True, 'new_xp': new_xp, 'new_level': new_level})

@app.route('/api/xp_history')
def api_xp_history():
    limit = min(int(request.args.get('limit', 30)), 100)
    with sqlite3.connect(DB) as c:
        rows = c.execute(
            'SELECT name, delta, reason, ts FROM xp_history ORDER BY ts DESC LIMIT ?', (limit,)
        ).fetchall()
    return jsonify([{'name': r[0], 'delta': r[1], 'reason': r[2], 'ts': r[3][:16]} for r in rows])

# ── Teacher dashboard ─────────────────────────────────────────
@app.route('/teacher')
def teacher():
    ip  = get_ip()
    url = f'http://{ip}:{PORT}'
    msg = request.args.get('msg', '')

    with sqlite3.connect(DB) as c:
        chars_raw = c.execute(
            'SELECT name, xp, level, items, rounds_played, last_played, '
            'COALESCE(rounds_en,0), COALESCE(rounds_es,0) '
            'FROM characters ORDER BY xp DESC LIMIT 30'
        ).fetchall()
        total_rounds = c.execute('SELECT COALESCE(SUM(rounds_played),0) FROM characters').fetchone()[0]
        char_count   = c.execute('SELECT COUNT(*) FROM characters').fetchone()[0]
        max_level    = max((calc_level(r[0]) for r in c.execute('SELECT xp FROM characters').fetchall()), default=1)
        settings_rows = c.execute(
            "SELECT key, value FROM settings WHERE key LIKE 'u%' OR key='max_difficulty' ORDER BY key"
        ).fetchall()
        diag_rows = c.execute(
            'SELECT unit_id, difficulty, attempts, misses FROM question_stats'
        ).fetchall()
        student_rows = c.execute(
            'SELECT name, unit_id, difficulty, attempts, misses FROM student_unit_stats'
        ).fetchall()

    chars    = [{'name': r[0], 'xp': r[1], 'level': calc_level(r[1]),  # always derive from XP
                 'item_count': len(json.loads(r[3] or '[]')),
                 'rounds': r[4], 'last_played': (r[5] or '')[:10],
                 'rounds_en': r[6], 'rounds_es': r[7]}
                for r in chars_raw]
    spanish_count = sum(1 for c in chars if c['rounds_es'] > 0)
    settings = {r[0]: r[1] == '1' for r in settings_rows if r[0] != 'max_difficulty'}
    max_difficulty = next((int(r[1]) for r in settings_rows if r[0] == 'max_difficulty'), 2)

    # ── Per-student lookup: {uid: {diff: {name: {attempts, misses, miss_rate}}}}
    stu = {}
    for sname, uid, diff, att, miss in student_rows:
        stu.setdefault(uid, {}).setdefault(diff, {})[sname] = {
            'attempts':  att, 'misses': miss,
            'miss_rate': round(miss / att * 100) if att > 0 else 0,
        }

    # Which units have prerequisite dependencies in IM 6th grade
    IM_PREREQS = {'u3': ('u2', 'Introducing Ratios'),
                  'u6': ('u5', 'Arithmetic in Base Ten')}

    # ── Build diagnostics
    by_unit = {}
    for uid, diff, att, miss in diag_rows:
        by_unit.setdefault(uid, {})[diff] = {
            'attempts':  att, 'misses': miss,
            'miss_rate': round(miss / att * 100) if att > 0 else 0,
        }

    diag_data = []
    for uid, diffs in by_unit.items():
        if uid not in IM_UNIT_META:
            continue
        num, uname, icon = IM_UNIT_META[uid]
        total_att  = sum(d['attempts'] for d in diffs.values())
        total_miss = sum(d['misses']   for d in diffs.values())
        if total_att == 0:
            continue

        diffs_list = []
        unit_students = set()
        at_risk_names = {}   # name → highest miss_rate across diffs

        for key in ('easy', 'medium', 'hard'):
            if key not in diffs:
                continue
            d   = diffs[key]
            s   = stu.get(uid, {}).get(key, {})
            unit_students |= s.keys()

            # At-risk: ≥ 5 attempts and > 60 % miss rate for this student/diff
            at_risk_here = sorted(
                [{'name': n, 'miss_rate': v['miss_rate']}
                 for n, v in s.items() if v['attempts'] >= 5 and v['miss_rate'] >= 60],
                key=lambda x: -x['miss_rate']
            )
            for ar in at_risk_here:
                at_risk_names[ar['name']] = max(
                    at_risk_names.get(ar['name'], 0), ar['miss_rate'])

            diffs_list.append({
                'key': key, 'label': key.capitalize(),
                'student_count': len(s),
                'at_risk_here':  at_risk_here,
                **d,
            })

        prereq = IM_PREREQS.get(uid)
        overall_rate = round(total_miss / total_att * 100)

        diag_data.append({
            'uid': uid, 'num': num, 'name': uname, 'icon': icon,
            'overall_rate':   overall_rate,
            'total_attempts': total_att,
            'total_students': len(unit_students),
            'at_risk': sorted(
                [{'name': n, 'miss_rate': r} for n, r in at_risk_names.items()],
                key=lambda x: -x['miss_rate']
            ),
            'prereq':  prereq,   # None or (uid, display_name)
            'diffs':   diffs_list,
        })

    diag_data.sort(key=lambda x: x['overall_rate'], reverse=True)

    # ── "Needs Attention" — top urgent unit × difficulty combos (≥ 5 attempts, ≥ 60 % miss)
    needs_attention = sorted(
        [{'unit_name': u['name'], 'unit_icon': u['icon'], 'unit_num': u['num'],
          'uid': u['uid'],
          'difficulty': d['key'], 'miss_rate': d['miss_rate'],
          'student_count': d['student_count'], 'at_risk_count': len(d['at_risk_here'])}
         for u in diag_data for d in u['diffs']
         if d['attempts'] >= 5 and d['miss_rate'] >= 60],
        key=lambda x: (-x['miss_rate'], -x['at_risk_count'])
    )[:4]

    return render_template('teacher.html',
        chars=chars, qr=make_qr(url), url=url, msg=msg,
        total_rounds=total_rounds, char_count=char_count, max_level=max_level,
        settings=settings, diag_data=diag_data, max_difficulty=max_difficulty,
        needs_attention=needs_attention, spanish_count=spanish_count)

@app.route('/teacher/delete_student', methods=['POST'])
def delete_student():
    d    = request.get_json(force=True)
    name = str(d.get('name', ''))
    if not name:
        return jsonify({'ok': False, 'error': 'no name'}), 400
    with sqlite3.connect(DB) as c:
        c.execute('DELETE FROM characters WHERE name=?', (name,))
    return jsonify({'ok': True})

@app.route('/teacher/reset', methods=['POST'])
def teacher_reset():
    if request.form.get('password') == 'math':
        with sqlite3.connect(DB) as c:
            c.execute('DELETE FROM characters')
            c.execute('DELETE FROM question_stats')
            c.execute('DELETE FROM student_unit_stats')
            c.execute('DELETE FROM xp_history')
            # Re-seed settings defaults after reset
            for uid in IM_UNITS:
                c.execute('INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)', (uid,'1'))
            c.execute("INSERT OR REPLACE INTO settings (key,value) VALUES ('max_difficulty','2')")
        return redirect('/teacher?msg=cleared')
    return redirect('/teacher?msg=wrong')

# ── Entry point ───────────────────────────────────────────────
if __name__ == '__main__':
    init_db()
    ip = get_ip()
    print(f'\n  ┌────────────────────────────────────────┐')
    print(f'  │  🎮  Math Quest is running!             │')
    print(f'  ├────────────────────────────────────────┤')
    print(f'  │  Teacher:  http://{ip}:{PORT}/teacher  │')
    print(f'  │  Students: http://{ip}:{PORT}          │')
    print(f'  └────────────────────────────────────────┘\n')
    app.run(host='0.0.0.0', port=PORT, debug=False, threaded=True)
