import sqlite3, socket, io, base64, os, json, random, re
from datetime import date, timedelta
from functools import wraps
from flask import Flask, render_template, request, jsonify, redirect, session

app  = Flask(__name__)
app.config['TEMPLATES_AUTO_RELOAD'] = True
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
# MATHQUEST_DB lets a deploy (or a test run) point at a different database
# without editing the source. Defaults to the user data folder as before.
DB = os.environ.get('MATHQUEST_DB') or os.path.join(_DATA_DIR, 'scores.db')

# ── Teacher authentication ───────────────────────────────────
# The dashboard exposes the whole roster, the award/delete buttons, the reset
# and the students' PINs, so it must not be reachable by anyone who guesses the
# URL on the school network.
#
# This password lives in the source and therefore in git history. It is a gate
# to keep students out, not a secret — treat it accordingly. To harden it later,
# read it from an environment variable instead of changing it here.
TEACHER_PASSWORD = 'math'

# Signing key for the session cookie. Persisted next to the database so that
# logging in survives a restart of the app; regenerated if it goes missing.
_SECRET_FILE = os.path.join(_DATA_DIR, 'secret_key')

def _load_secret():
    try:
        with open(_SECRET_FILE, 'rb') as f:
            key = f.read()
        if len(key) >= 32:
            return key
    except OSError:
        pass
    key = os.urandom(32)
    try:
        with open(_SECRET_FILE, 'wb') as f:
            f.write(key)
        os.chmod(_SECRET_FILE, 0o600)
    except OSError:
        pass   # fall back to a per-process key; login simply won't persist
    return key

app.secret_key = _load_secret()
app.permanent_session_lifetime = timedelta(hours=12)   # one school day

def require_teacher(fn):
    """Gate a route behind the teacher login.

    Browser navigations get redirected to the login page; anything scripted
    (POST actions, /api reads) gets a 401 rather than a login page it cannot
    render.
    """
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if session.get('teacher'):
            return fn(*args, **kwargs)
        if request.method == 'POST' or request.path.startswith('/api/'):
            return jsonify({'ok': False, 'error': 'unauthorized'}), 401
        return redirect('/teacher/login?next=' + request.path)
    return wrapper

def _safe_next(raw):
    """Only ever redirect back to a teacher page, never off-site."""
    nxt = str(raw or '/teacher')
    return nxt if nxt.startswith('/teacher') and not nxt.startswith('//') else '/teacher'

@app.route('/teacher/login', methods=['GET', 'POST'])
def teacher_login():
    nxt = _safe_next(request.values.get('next'))
    if request.method == 'POST':
        if request.form.get('password') == TEACHER_PASSWORD:
            session['teacher'] = True
            session.permanent  = True
            return redirect(nxt)
        return render_template('teacher_login.html', error=True, next=nxt), 401
    if session.get('teacher'):
        return redirect(nxt)
    return render_template('teacher_login.html', error=False, next=nxt)

@app.route('/teacher/logout', methods=['GET', 'POST'])
def teacher_logout():
    session.pop('teacher', None)
    return redirect('/teacher/login')

# ── Item catalog ─────────────────────────────────────────────
# Item catalog. Shared with the client, which used to keep its own copy.
ITEMS = {
    "health_potion":  {'name': "Health Potion", 'name_es': "Poción de Salud",
                       'emoji': "🧪", 'rarity': "common"},
    "gold_coin":      {'name': "Gold Coin", 'name_es': "Moneda de Oro",
                       'emoji': "🪙", 'rarity': "common"},
    "trail_bread":    {'name': "Trail Bread", 'name_es': "Pan del Camino",
                       'emoji': "🍞", 'rarity': "common"},
    "firewood":       {'name': "Firewood", 'name_es': "Leña",
                       'emoji': "🪵", 'rarity': "common"},
    "adventure_pack": {'name': "Adventure Pack", 'name_es': "Mochila de Aventura",
                       'emoji': "🎒", 'rarity': "common"},
    "rope":           {'name': "Sturdy Rope", 'name_es': "Cuerda Resistente",
                       'emoji': "🧶", 'rarity': "common"},
    "iron_sword":     {'name': "Iron Sword", 'name_es': "Espada de Hierro",
                       'emoji': "🗡️", 'rarity': "uncommon"},
    "wooden_shield":  {'name': "Wooden Shield", 'name_es': "Escudo de Madera",
                       'emoji': "🛡️", 'rarity': "uncommon"},
    "wizard_hat":     {'name': "Wizard Hat", 'name_es': "Sombrero de Mago",
                       'emoji': "🎩", 'rarity': "uncommon"},
    "spell_book":     {'name': "Spell Book", 'name_es': "Libro de Hechizos",
                       'emoji': "📖", 'rarity': "uncommon"},
    "compass":        {'name': "Compass", 'name_es': "Brújula",
                       'emoji': "🧭", 'rarity': "uncommon"},
    "magic_wand":     {'name': "Magic Wand", 'name_es': "Varita Mágica",
                       'emoji': "🪄", 'rarity': "uncommon"},
    "lantern":        {'name': "Enchanted Lantern", 'name_es': "Linterna Encantada",
                       'emoji': "🏮", 'rarity': "uncommon"},
    "leather_helm":   {'name': "Leather Helmet", 'name_es': "Casco de Cuero",
                       'emoji': "⛑️", 'rarity': "uncommon"},
    "crystal_orb":    {'name': "Crystal Orb", 'name_es': "Orbe de Cristal",
                       'emoji': "🔮", 'rarity': "rare"},
    "silver_crown":   {'name': "Silver Crown", 'name_es': "Corona de Plata",
                       'emoji': "👑", 'rarity': "rare"},
    "steel_sword":    {'name': "Steel Sword", 'name_es': "Espada de Acero",
                       'emoji': "⚔️", 'rarity': "rare"},
    "magic_gem":      {'name': "Magic Gem", 'name_es': "Gema Mágica",
                       'emoji': "💎", 'rarity': "rare"},
    "treasure_map":   {'name': "Treasure Map", 'name_es': "Mapa del Tesoro",
                       'emoji': "🗺️", 'rarity': "rare"},
    "iron_armor":     {'name': "Iron Armor", 'name_es': "Armadura de Hierro",
                       'emoji': "🦺", 'rarity': "rare"},
    "dragon_scale":   {'name': "Dragon Scale", 'name_es': "Escama de Dragón",
                       'emoji': "🐉", 'rarity': "legendary"},
    "star_fragment":  {'name': "Star Fragment", 'name_es': "Fragmento de Estrella",
                       'emoji': "🌟", 'rarity': "legendary"},
    "mystic_amulet":  {'name': "Mystic Amulet", 'name_es': "Amuleto Místico",
                       'emoji': "🧿", 'rarity': "legendary"},
    "enchanted_helm": {'name': "Enchanted Helmet", 'name_es': "Casco Encantado",
                       'emoji': "🪖", 'rarity': "legendary"},
}
BY_RARITY = {r: [k for k, v in ITEMS.items() if v['rarity'] == r]
             for r in ['common', 'uncommon', 'rare', 'legendary']}

# The single source of truth for the level ladder. The client used to carry its
# own copy of this table; index.html now receives it from here (see index()), so
# a student's own screen and the display board can no longer disagree about what
# level they are or what it is called.
LEVELS = [
    {'level': 1,  'xp': 0,     'title': 'Math Squire',     'title_es': 'Escudero Matemático',      'emoji': '🧑'},
    {'level': 2,  'xp': 900,   'title': 'Apprentice',      'title_es': 'Aprendiz',                      'emoji': '📚'},
    {'level': 3,  'xp': 2100,  'title': 'Scout',           'title_es': 'Explorador',                    'emoji': '🗺️'},
    {'level': 4,  'xp': 3900,  'title': 'Number Knight',   'title_es': 'Caballero de los Números', 'emoji': '⚔️'},
    {'level': 5,  'xp': 6300,  'title': 'Equation Mage',   'title_es': 'Mago de Ecuaciones',            'emoji': '🔮'},
    {'level': 6,  'xp': 9300,  'title': 'Ratio Ranger',    'title_es': 'Guardián de Razones',      'emoji': '🏹'},
    {'level': 7,  'xp': 12900, 'title': 'Fraction Warrior','title_es': 'Guerrero de Fracciones',        'emoji': '🛡️'},
    {'level': 8,  'xp': 17100, 'title': 'Spell Caster',    'title_es': 'Lanzador de Hechizos',          'emoji': '✨'},
    {'level': 9,  'xp': 21900, 'title': 'Math Champion',   'title_es': 'Campeón de Matemáticas','emoji': '🏆'},
    {'level': 10, 'xp': 27600, 'title': 'Grand Wizard',    'title_es': 'Gran Brujo',                    'emoji': '🧙'},
    {'level': 11, 'xp': 34500, 'title': 'Arcane Master',   'title_es': 'Maestro Arcano',                'emoji': '⚡'},
    {'level': 12, 'xp': 43500, 'title': 'Math Legend',     'title_es': 'Leyenda Matemática',       'emoji': '🌟'},
]

# Derived views, indexed by level number (so index 0 is unused padding).
LEVEL_THRESHOLDS = [l['xp'] for l in LEVELS]
LEVEL_TITLES     = [''] + [l['title'] for l in LEVELS]
LEVEL_EMOJIS     = [''] + [l['emoji'] for l in LEVELS]
# Sanity bounds on what one round may report. The client computes round XP, so
# these are the ceiling on a malformed or forged POST, not game balance. The
# theoretical maximum round is 11,850 XP — 10 hard questions at 30 base, doubled
# by iron_sword, x6 streak, x3 dragon_scale, +30/correct from magic_gem, plus the
# finish and perfect bonuses and 620 of flat item bonuses — so 15,000 clears
# legitimate play comfortably. Item drops max out at 5 (base + perfect + 2 from
# adventure_pack + 1 guaranteed legendary).
# Difficulty is chosen by the student, not the teacher. These three tables make
# choosing a harder level worth it. Without them the easiest setting dominates on
# every axis — the streak multiplier (up to 3x), the round bonus and the
# accuracy-driven loot all reward *not missing*, which swamps the 15->30 XP
# difference between an easy and a hard question.
#
#   index 0 = easy only, 1 = up to medium, 2 = full ramp
DIFF_XP_MULT   = [1.0, 1.3, 1.7]   # applied to question + finish + round bonus
# Accuracy is judged against what the student actually attempted, so a 8/10 on
# the full ramp counts as a top-tier round just as 10/10 does on easy only.
DIFF_TOP_ACC   = [1.0, 0.9, 0.8]   # earns the round bonus and a second item
DIFF_MID_ACC   = [0.7, 0.6, 0.5]   # earns an uncommon rather than a common

# The theoretical maximum round is now (11,230 x 1.7) + 620 flat item bonuses =
# 19,711, so the forged-request ceiling has to clear that. Flat item bonuses are
# deliberately NOT multiplied — the item labels promise an exact number and #5
# was about exactly that kind of drift.
DIFF_LABELS = ['Easy only', 'Easy + Medium', 'Full ramp']
DIFF_ICONS  = ['🟢', '🟡', '🔴']

MAX_ROUND_XP    = 25000
MAX_ROUND_ITEMS = 10

# XP required to unlock each cosmetic. The client used to hold these thresholds
# alone and the server accepted whatever it was told, so any student could equip
# the Legend frame at 10 XP by posting to /api/character/<name>/equip. The
# wardrobe screen now reads these same numbers (injected into index.html), so
# what the student sees as locked is exactly what the server refuses.
COSMETICS = {
    'theme':  {'arcane': 0, 'forest': 900, 'ember': 2100, 'ocean': 3900,
               'void': 9300, 'solar': 17100},
    'avatar': {'auto': 0, 'knight': 2100, 'archer': 3900, 'mage': 6300,
               'wizard': 9300, 'bard': 12900, 'dragon': 27600, 'legend': 43500},
    'frame':  {'none': 0, 'silver': 6300, 'gold': 12900, 'dragon': 21900,
               'legend': 34500},
}

# Avatar catalog. The client used to own this table and the two had drifted:
# knight, mage and wizard rendered as different emoji on the display board than
# in the wardrobe where the student chose them. The student-facing emoji win.
AVATARS = [
    {'id': "auto", 'emoji': None, 'name': "Auto (Level)", 'name_es': "Auto (Nivel)"},
    {'id': "knight", 'emoji': "⚔️", 'name': "Knight", 'name_es': "Caballero"},
    {'id': "archer", 'emoji': "🏹", 'name': "Archer", 'name_es': "Arquero"},
    {'id': "mage", 'emoji': "🔮", 'name': "Mage", 'name_es': "Mago"},
    {'id': "wizard", 'emoji': "🧙", 'name': "Wizard", 'name_es': "Brujo"},
    {'id': "bard", 'emoji': "🎭", 'name': "Bard", 'name_es': "Bardo"},
    {'id': "dragon", 'emoji': "🐉", 'name': "Dragon Rider", 'name_es': "Jinete de Dragón"},
    {'id': "legend", 'emoji': "🌟", 'name': "Legend", 'name_es': "Leyenda"},
]
# 'auto' has no emoji of its own — char_emoji falls back to the level emoji.
AV_EMOJIS = {a['id']: a['emoji'] for a in AVATARS if a['emoji']}


def parent_unit(uid):
    """Map a sub-topic ID to its parent unit ('u1a' -> 'u1'); pass others through.

    The client works in sub-topics (u1a, u3d, u8c) but stats and XP are credited
    per parent unit, so every entry point must normalise before validating.
    """
    m = re.match(r'^(u\d+)[a-z]$', uid)
    return m.group(1) if m else uid

# ── IM unit catalog ──────────────────────────────────────────
# The single source of truth for units and sub-topics. This data used to
# exist in four places — IM_UNIT_META here, UNIT_GROUPS and IM_UNITS in
# index.html, and a `{% set unit_groups %}` block inside teacher.html — and
# they had drifted: 26 of the 42 sub-topic names on the teacher dashboard
# disagreed with what students saw. Everything below is derived from this.
UNITS = [
    {'id': "u1", 'num': "6.1", 'name': "Area and Surface Area",
     'name_es': "Área y Superficie",
     'icon': "📐", 'color': "#4ade80",
     'en': "https://accessim.org/6-8/grade-6/unit-1?a=student",
     'es': "https://accessim.org/6-8-spanish/grade-6/unit-1?a=student&lang=es",
     'subs': [
        {'id': "u1a", 'name': "Reasoning to Find Area",
         'name_es': "Razonamiento para Hallar el Área",
         'desc': "Count squares, decompose shapes to find area",
         'desc_es': "Cuenta cuadrados y descompone figuras para hallar el área"},
        {'id': "u1b", 'name': "Parallelograms",
         'name_es': "Paralelogramos",
         'desc': "Area = base × height",
         'desc_es': "Área = base × altura"},
        {'id': "u1c", 'name': "Triangles",
         'name_es': "Triángulos",
         'desc': "Area = ½ × base × height",
         'desc_es': "Área = ½ × base × altura"},
        {'id': "u1d", 'name': "Polygons",
         'name_es': "Polígonos",
         'desc': "Composite shapes and trapezoids",
         'desc_es': "Figuras compuestas y trapezoides"},
        {'id': "u1e", 'name': "Surface Area",
         'name_es': "Área de Superficie",
         'desc': "Surface area of 3D figures",
         'desc_es': "Área de superficie de figuras 3D"},
        {'id': "u1f", 'name': "Squares and Cubes",
         'name_es': "Cuadrados y Cubos",
         'desc': "Area of squares and volume of cubes",
         'desc_es': "Área de cuadrados y volumen de cubos"},
        {'id': "u1z", 'name': "Let's Put it to Work",
         'name_es': "A Ponerlo en Práctica",
         'desc': "Mixed area and surface area applications",
         'desc_es': "Aplicaciones mixtas de área y área de superficie"},
     ]},
    {'id': "u2", 'num': "6.2", 'name': "Introducing Ratios",
     'name_es': "Introducción a las Razones",
     'icon': "⚖️", 'color': "#00d4aa",
     'en': "https://accessim.org/6-8/grade-6/unit-2?a=student",
     'es': "https://accessim.org/6-8-spanish/grade-6/unit-2?a=student&lang=es",
     'subs': [
        {'id': "u2a", 'name': "What Are Ratios?",
         'name_es': "¿Qué Son las Razones?",
         'desc': "Ratio notation and meaning",
         'desc_es': "Notación y significado de razones"},
        {'id': "u2b", 'name': "Equivalent Ratios",
         'name_es': "Razones Equivalentes",
         'desc': "Scale ratios up and down",
         'desc_es': "Escala razones hacia arriba y hacia abajo"},
        {'id': "u2c", 'name': "Representing Equivalent Ratios",
         'name_es': "Representar Razones Equivalentes",
         'desc': "Ratio tables and double number lines",
         'desc_es': "Tablas de razones y rectas dobles"},
        {'id': "u2d", 'name': "Solving Ratio & Rate Problems",
         'name_es': "Resolver Problemas de Razones",
         'desc': "Use ratios to solve real-world problems",
         'desc_es': "Usa razones para resolver problemas del mundo real"},
        {'id': "u2e", 'name': "Part-Part-Whole Ratios",
         'name_es': "Razones Parte-Parte-Todo",
         'desc': "Ratios that describe parts of a whole",
         'desc_es': "Razones que describen partes de un todo"},
        {'id': "u2z", 'name': "Let's Put it to Work",
         'name_es': "A Ponerlo en Práctica",
         'desc': "Mixed ratio applications",
         'desc_es': "Aplicaciones mixtas de razones"},
     ]},
    {'id': "u3", 'num': "6.3", 'name': "Unit Rates and Percentages",
     'name_es': "Tasas Unitarias y Porcentajes",
     'icon': "💯", 'color': "#f59e0b",
     'en': "https://accessim.org/6-8/grade-6/unit-3?a=student",
     'es': "https://accessim.org/6-8-spanish/grade-6/unit-3?a=student&lang=es",
     'subs': [
        {'id': "u3a", 'name': "The Burj Khalifa",
         'name_es': "El Burj Khalifa",
         'desc': "Unit rates in real-world contexts",
         'desc_es': "Tasas unitarias en contextos del mundo real"},
        {'id': "u3b", 'name': "Unit Conversion",
         'name_es': "Conversión de Unidades",
         'desc': "Convert measurements using unit rates",
         'desc_es': "Convierte medidas usando tasas unitarias"},
        {'id': "u3c", 'name': "Rates",
         'name_es': "Tasas",
         'desc': "Calculate and compare rates",
         'desc_es': "Calcula y compara tasas"},
        {'id': "u3d", 'name': "Percentages",
         'name_es': "Porcentajes",
         'desc': "Find percent of a number and the whole",
         'desc_es': "Halla el porcentaje de un número y el total"},
        {'id': "u3z", 'name': "Let's Put it to Work",
         'name_es': "A Ponerlo en Práctica",
         'desc': "Mixed rates and percentages applications",
         'desc_es': "Aplicaciones mixtas de tasas y porcentajes"},
     ]},
    {'id': "u4", 'num': "6.4", 'name': "Dividing Fractions",
     'name_es': "División de Fracciones",
     'icon': "🍕", 'color': "#ff6b35",
     'en': "https://accessim.org/6-8/grade-6/unit-4?a=student",
     'es': "https://accessim.org/6-8-spanish/grade-6/unit-4?a=student&lang=es",
     'subs': [
        {'id': "u4a", 'name': "Making Sense of Division",
         'name_es': "Comprendiendo la División",
         'desc': "What does division mean for fractions?",
         'desc_es': "¿Qué significa dividir fracciones?"},
        {'id': "u4b", 'name': "Meanings of Fraction Division",
         'name_es': "Significados de la División",
         'desc': "How many groups? How much per group?",
         'desc_es': "¿Cuántos grupos? ¿Cuánto por grupo?"},
        {'id': "u4c", 'name': "Algorithm for Fraction Division",
         'name_es': "Algoritmo de División",
         'desc': "Multiply by the reciprocal",
         'desc_es': "Multiplica por el recíproco"},
        {'id': "u4d", 'name': "Fractions in Lengths, Areas & Volumes",
         'name_es': "Fracciones en Medidas",
         'desc': "Apply fraction division to measurement",
         'desc_es': "Aplica la división de fracciones a mediciones"},
        {'id': "u4z", 'name': "Let's Put it to Work",
         'name_es': "A Ponerlo en Práctica",
         'desc': "Mixed fraction division applications",
         'desc_es': "Aplicaciones mixtas de división de fracciones"},
     ]},
    {'id': "u5", 'num': "6.5", 'name': "Arithmetic in Base Ten",
     'name_es': "Aritmética en Base Diez",
     'icon': "🔢", 'color': "#ec4899",
     'en': "https://accessim.org/6-8/grade-6/unit-5?a=student",
     'es': "https://accessim.org/6-8-spanish/grade-6/unit-5?a=student&lang=es",
     'subs': [
        {'id': "u5a", 'name': "Warming Up to Decimals",
         'name_es': "Calentando con Decimales",
         'desc': "Place value, comparing, and rounding decimals",
         'desc_es': "Valor posicional, comparación y redondeo de decimales"},
        {'id': "u5b", 'name': "Adding & Subtracting Decimals",
         'name_es': "Suma y Resta de Decimales",
         'desc': "Add and subtract decimal numbers",
         'desc_es': "Suma y resta números decimales"},
        {'id': "u5c", 'name': "Multiplying Decimals",
         'name_es': "Multiplicación de Decimales",
         'desc': "Multiply decimals by whole numbers and decimals",
         'desc_es': "Multiplica decimales por enteros y por decimales"},
        {'id': "u5d", 'name': "Dividing Decimals",
         'name_es': "División de Decimales",
         'desc': "Divide decimal numbers",
         'desc_es': "Divide números decimales"},
        {'id': "u5z", 'name': "Let's Put it to Work",
         'name_es': "A Ponerlo en Práctica",
         'desc': "Mixed decimal arithmetic applications",
         'desc_es': "Aplicaciones mixtas de aritmética con decimales"},
     ]},
    {'id': "u6", 'num': "6.6", 'name': "Expressions and Equations",
     'name_es': "Expresiones y Ecuaciones",
     'icon': "🔮", 'color': "#a855f7",
     'en': "https://accessim.org/6-8/grade-6/unit-6?a=student",
     'es': "https://accessim.org/6-8-spanish/grade-6/unit-6?a=student&lang=es",
     'subs': [
        {'id': "u6a", 'name': "Equations in One Variable",
         'name_es': "Ecuaciones en Una Variable",
         'desc': "Write and solve one-variable equations",
         'desc_es': "Escribe y resuelve ecuaciones de una variable"},
        {'id': "u6b", 'name': "Equal and Equivalent",
         'name_es': "Igual y Equivalente",
         'desc': "Equivalent expressions and properties",
         'desc_es': "Expresiones equivalentes y propiedades"},
        {'id': "u6c", 'name': "Expressions with Exponents",
         'name_es': "Expresiones con Exponentes",
         'desc': "Evaluate and write expressions with exponents",
         'desc_es': "Evalúa y escribe expresiones con exponentes"},
        {'id': "u6d", 'name': "Relationships Between Quantities",
         'name_es': "Relaciones Entre Cantidades",
         'desc': "Tables, equations, and rules for relationships",
         'desc_es': "Tablas, ecuaciones y reglas para relaciones"},
     ]},
    {'id': "u7", 'num': "6.7", 'name': "Rational Numbers",
     'name_es': "Números Racionales",
     'icon': "🧭", 'color': "#60a5fa",
     'en': "https://accessim.org/6-8/grade-6/unit-7?a=student",
     'es': "https://accessim.org/6-8-spanish/grade-6/unit-7?a=student&lang=es",
     'subs': [
        {'id': "u7a", 'name': "Negative Numbers & Absolute Value",
         'name_es': "Números Negativos y Valor Absoluto",
         'desc': "Compare, order, and find absolute value",
         'desc_es': "Compara, ordena y halla el valor absoluto"},
        {'id': "u7b", 'name': "Inequalities",
         'name_es': "Desigualdades",
         'desc': "Write and interpret inequalities",
         'desc_es': "Escribe e interpreta desigualdades"},
        {'id': "u7c", 'name': "The Coordinate Plane",
         'name_es': "El Plano de Coordenadas",
         'desc': "Plot and identify points in all four quadrants",
         'desc_es': "Grafica e identifica puntos en los cuatro cuadrantes"},
        {'id': "u7d", 'name': "Common Factors & Multiples",
         'name_es': "Factores y Múltiplos Comunes",
         'desc': "GCF, LCM, and the distributive property",
         'desc_es': "MCD, MCM y la propiedad distributiva"},
     ]},
    {'id': "u8", 'num': "6.8", 'name': "Data Sets and Distributions",
     'name_es': "Conjuntos de Datos y Distribuciones",
     'icon': "📊", 'color': "#c084fc",
     'en': "https://accessim.org/6-8/grade-6/unit-8?a=student",
     'es': "https://accessim.org/6-8-spanish/grade-6/unit-8?a=student&lang=es",
     'subs': [
        {'id': "u8a", 'name': "Data, Variability & Statistical Questions",
         'name_es': "Datos y Preguntas Estadísticas",
         'desc': "Identify statistical vs. non-statistical questions",
         'desc_es': "Identifica preguntas estadísticas vs. no estadísticas"},
        {'id': "u8b", 'name': "Dot Plots & Histograms",
         'name_es': "Diagramas de Puntos e Histogramas",
         'desc': "Read and interpret data displays",
         'desc_es': "Lee e interpreta representaciones de datos"},
        {'id': "u8c", 'name': "Mean and MAD",
         'name_es': "Media y DAM",
         'desc': "Calculate mean and mean absolute deviation",
         'desc_es': "Calcula la media y la desviación absoluta media"},
        {'id': "u8d", 'name': "Median and IQR",
         'name_es': "Mediana y RIC",
         'desc': "Find median, quartiles, and interquartile range",
         'desc_es': "Halla la mediana, cuartiles y rango intercuartílico"},
        {'id': "u8z", 'name': "Let's Put it to Work",
         'name_es': "A Ponerlo en Práctica",
         'desc': "Mixed data and statistics problems",
         'desc_es': "Problemas mixtos de datos y estadística"},
     ]},
    {'id': "u9", 'num': "6.9", 'name': "Putting It All Together",
     'name_es': "Poniéndolo Todo Junto",
     'icon': "🌟", 'color': "#fbbf24",
     'en': "https://accessim.org/6-8/grade-6/unit-9?a=student",
     'es': "https://accessim.org/6-8-spanish/grade-6/unit-9?a=student&lang=es",
     'subs': [
        {'id': "u9a", 'name': "Making Connections",
         'name_es': "Haciendo Conexiones",
         'desc': "Cross-unit review — all 6th grade skills",
         'desc_es': "Repaso general de todas las habilidades de 6.º grado"},
     ]},
]

# Derived views. Sub-topics inherit their parent's icon and colour, which is
# how the client has always rendered them.
IM_UNITS     = [u['id'] for u in UNITS]
IM_UNIT_META = {u['id']: (int(u['num'].split('.')[1]), u['name'], u['icon']) for u in UNITS}

# Shapes the templates consume.
UNIT_GROUPS_JS = [{k: u[k] for k in ('id','num','name','name_es','icon','color','en','es')}
                  for u in UNITS]
SUB_TOPICS_JS  = [dict(s, parent=u['id'], icon=u['icon'], color=u['color'])
                  for u in UNITS for s in u['subs']]
TEACHER_GROUPS = [(u['id'], u['num'], u['name'], u['color'], u['icon'],
                   u['en'], u['es'], [(s['id'], s['name']) for s in u['subs']])
                  for u in UNITS]

# Names are rendered on the student, teacher and display screens. Output is
# escaped at every sink, but we also refuse the characters that make markup
# possible so a bad name can never reach storage in the first place.
NAME_RE = re.compile(r'^[^\x00-\x1f<>"&\\/]{1,20}$')

def clean_name(raw):
    """Return a validated display name, or None if it isn't usable."""
    name = str(raw or '').strip()[:20]
    return name if NAME_RE.match(name) else None

def this_monday():
    today = date.today()
    return (today - timedelta(days=today.weekday())).isoformat()

def maybe_reset_week(c):
    """Lazily rotate week_xp → last_week_xp on the first request after Monday.

    Every route that reads week_xp, week_rounds or last_week_xp must call this
    first, or it will serve the previous week's numbers as though they were this
    week's.
    """
    monday = this_monday()
    row    = c.execute("SELECT value FROM settings WHERE key='week_start'").fetchone()
    stored = row[0] if row else None
    if stored == monday:
        return

    # Whether the stored week is the one that just ended. If more than one week
    # has elapsed, the immediately preceding week saw no activity at all — any
    # request would have rotated and moved week_start forward — so "last week"
    # is genuinely zero, not whatever the last active week happened to score.
    try:
        last_monday = (date.fromisoformat(monday) - timedelta(days=7)).isoformat()
        carry_over  = stored == last_monday
    except ValueError:
        carry_over = False

    if carry_over:
        c.execute('UPDATE characters SET last_week_xp = week_xp, week_xp = 0, week_rounds = 0')
    else:
        c.execute('UPDATE characters SET last_week_xp = 0, week_xp = 0, week_rounds = 0')
    c.execute("INSERT OR REPLACE INTO settings (key,value) VALUES ('week_start',?)", (monday,))

def char_emoji(cosmetics, xp):
    lv  = min(calc_level(xp), len(LEVEL_EMOJIS) - 1)
    av  = cosmetics.get('avatar', 'auto')
    return AV_EMOJIS.get(av, LEVEL_EMOJIS[lv]) if av != 'auto' else LEVEL_EMOJIS[lv]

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

# Every table keyed by a student's name. delete_student and the teacher reset
# both walk this list, so adding a new per-student table can no longer leave
# orphans behind — the events table already did, and a deleted student kept
# being announced on the classroom display board.
STUDENT_TABLES = ('characters', 'events', 'xp_history', 'student_unit_stats',
                  'student_topic_stats')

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
            'ALTER TABLE characters ADD COLUMN pin           TEXT DEFAULT NULL',
            'ALTER TABLE characters ADD COLUMN week_rounds   INTEGER DEFAULT 0',
            'ALTER TABLE characters ADD COLUMN difficulty    INTEGER DEFAULT 2',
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
        c.execute('''CREATE TABLE IF NOT EXISTS events (
            id     INTEGER PRIMARY KEY AUTOINCREMENT,
            name   TEXT NOT NULL,
            type   TEXT NOT NULL,
            detail TEXT DEFAULT '',
            ts     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )''')
        c.execute('''CREATE TABLE IF NOT EXISTS xp_history (
            id     INTEGER PRIMARY KEY AUTOINCREMENT,
            name   TEXT NOT NULL,
            delta  INTEGER NOT NULL,
            reason TEXT DEFAULT '',
            ts     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )''')
        # Sub-topic granularity, for steering a student's own practice.
        # student_unit_stats stays keyed by parent unit because the teacher
        # diagnostics are built on it and hold real class history; both are
        # written from the same event in question_result, so they cannot drift.
        c.execute('''CREATE TABLE IF NOT EXISTS student_topic_stats (
            name       TEXT NOT NULL,
            sub_id     TEXT NOT NULL,
            difficulty TEXT NOT NULL,
            attempts   INTEGER DEFAULT 0,
            misses     INTEGER DEFAULT 0,
            last_seen  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (name, sub_id, difficulty)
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
        c.execute("INSERT OR IGNORE INTO settings (key, value) VALUES ('week_start', ?)", (this_monday(),))
        # Migrate: recalculate all stored levels in case LEVEL_THRESHOLDS changed
        try:
            char_rows = c.execute('SELECT name, xp FROM characters').fetchall()
            for cname, cxp in char_rows:
                c.execute('UPDATE characters SET level=? WHERE name=?', (calc_level(cxp), cname))
        except Exception:
            pass

# ── Auth routes ───────────────────────────────────────────────
@app.route('/api/players')
def api_players():
    with sqlite3.connect(DB) as c:
        rows = c.execute(
            "SELECT name, xp, COALESCE(cosmetics,'{}') FROM characters ORDER BY name"
        ).fetchall()
    return jsonify([{
        'name':      r[0],
        'level':     calc_level(r[1]),
        'cosmetics': json.loads(r[2] or '{}'),
    } for r in rows])

@app.route('/api/auth', methods=['POST'])
def api_auth():
    d    = request.get_json(force=True)
    name = clean_name(d.get('name', ''))
    pin  = str(d.get('pin', '')).strip()
    if not name or not re.match(r'^\d{4}$', pin):
        return jsonify({'ok': False, 'error': 'invalid'}), 400
    with sqlite3.connect(DB) as c:
        row = c.execute('SELECT pin FROM characters WHERE name=?', (name,)).fetchone()
        if row is None:
            c.execute('INSERT OR IGNORE INTO characters (name, pin) VALUES (?,?)', (name, pin))
            return jsonify({'ok': True, 'status': 'created'})
        stored_pin = row[0]
        if stored_pin is None:
            # Legacy account (no PIN yet) — let them claim it
            c.execute('UPDATE characters SET pin=? WHERE name=?', (pin, name))
            return jsonify({'ok': True, 'status': 'pin_set'})
        if stored_pin == pin:
            return jsonify({'ok': True, 'status': 'ok'})
        return jsonify({'ok': False, 'error': 'wrong_pin'})

# ── Game routes ───────────────────────────────────────────────
@app.route('/')
def index():
    return render_template('index.html', levels=LEVELS, cosmetic_xp=COSMETICS,
                           unit_groups=UNIT_GROUPS_JS, sub_topics=SUB_TOPICS_JS,
                           items=ITEMS, avatars=AVATARS,
                           diff_balance={'xp_mult': DIFF_XP_MULT,
                                         'top_acc': DIFF_TOP_ACC,
                                         'mid_acc': DIFF_MID_ACC,
                                         'labels':  DIFF_LABELS})

@app.route('/favicon.ico')
def favicon():
    """Render an emoji as a 32×32 PNG favicon using Pillow (already installed for qrcode)."""
    try:
        from PIL import Image, ImageDraw, ImageFont
        img = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
        draw = ImageDraw.Draw(img)
        # Try to use the system Apple Color Emoji font; fall back gracefully
        font = None
        for path in [
            '/System/Library/Fonts/Apple Color Emoji.ttc',
            '/System/Library/Fonts/Supplemental/Apple Color Emoji.ttc',
        ]:
            if os.path.exists(path):
                try:
                    font = ImageFont.truetype(path, 52)
                    break
                except Exception:
                    pass
        if font:
            draw.text((2, 2), '⚔️', font=font, embedded_color=True)
        else:
            draw.text((4, 4), '?', fill=(168, 85, 247))
        buf = io.BytesIO()
        img.save(buf, 'PNG')
        buf.seek(0)
        from flask import Response
        return Response(buf.read(), mimetype='image/png',
                        headers={'Cache-Control': 'public, max-age=86400'})
    except Exception:
        from flask import abort
        abort(404)

# ── Settings API ──────────────────────────────────────────────
@app.route('/api/settings')
def api_settings():
    with sqlite3.connect(DB) as c:
        rows = c.execute(
            "SELECT key, value FROM settings WHERE key LIKE 'u%'"
        ).fetchall()
    result = {}
    for k, v in rows:
        result[k] = (v == '1')
    return jsonify(result)

@app.route('/teacher/toggle', methods=['POST'])
@require_teacher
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

@app.route('/api/question_result', methods=['POST'])
def question_result():
    d       = request.get_json(force=True)
    # Client sends the sub-topic actually played ('u1a'). Class and teacher stats
    # are kept per parent unit; the student's own practice targeting needs the
    # sub-topic, so keep both.
    sub_id  = str(d.get('unit', ''))
    uid     = parent_unit(sub_id)
    diff    = str(d.get('difficulty', ''))
    correct = bool(d.get('correct', False))
    name    = clean_name(d.get('name', ''))
    if uid not in set(IM_UNITS) or diff not in ('easy', 'medium', 'hard'):
        return jsonify({'ok': False, 'error': 'invalid'}), 400
    if d.get('name') and not name:
        # A name was supplied but is not one we would ever have stored.
        return jsonify({'ok': False, 'error': 'invalid name'}), 400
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
            if re.match(r'^u\d+[a-z]$', sub_id):
                c.execute('''
                    INSERT INTO student_topic_stats (name, sub_id, difficulty, attempts, misses)
                    VALUES (?,?,?,1,?)
                    ON CONFLICT(name,sub_id,difficulty) DO UPDATE SET
                        attempts  = attempts + 1,
                        misses    = misses + ?,
                        last_seen = CURRENT_TIMESTAMP
                ''', (name, sub_id, diff, miss, miss))
    return jsonify({'ok': True})

# ── Character API ─────────────────────────────────────────────
@app.route('/api/character/<name>')
def get_character(name):
    with sqlite3.connect(DB) as c:
        maybe_reset_week(c)     # this route reads week_xp, so it must rotate first
        row = c.execute(
            "SELECT xp, level, items, rounds_played, COALESCE(cosmetics,'{}'), COALESCE(unit_xp,'{}'), COALESCE(week_xp,0), COALESCE(unit_rounds,'{}'), COALESCE(difficulty,2) FROM characters WHERE name=?", (name,)
        ).fetchone()
        if not row:
            # Read-only: characters are created via /api/auth (which enforces the
            # name rules and a PIN) or on the first /reward write. Creating them
            # here let any unauthenticated GET inject arbitrary roster entries.
            return jsonify({'name': name, 'xp': 0, 'level': 1,
                            'items': [], 'rounds_played': 0, 'new': True,
                            'cosmetics': {}, 'unit_xp': {}, 'week_xp': 0, 'unit_rounds': {},
                            'difficulty': 2})
        xp, level, items_json, rounds, cosmetics_json, unit_xp_json, week_xp, unit_rounds_json, difficulty = row
        return jsonify({'name': name, 'xp': xp, 'level': level,
                        'items': json.loads(items_json or '[]'),
                        'rounds_played': rounds, 'new': False,
                        'cosmetics': json.loads(cosmetics_json or '{}'),
                        'unit_xp': json.loads(unit_xp_json or '{}'),
                        'week_xp': week_xp, 'difficulty': difficulty,
                        'unit_rounds': json.loads(unit_rounds_json or '{}')})

@app.route('/api/character/<name>/equip', methods=['POST'])
def equip_cosmetic(name):
    name = clean_name(name)
    if not name:
        return jsonify({'ok': False, 'error': 'invalid name'}), 400
    d     = request.get_json(force=True)
    ctype = str(d.get('type', ''))
    cid   = str(d.get('id', ''))
    if ctype not in COSMETICS or cid not in COSMETICS[ctype]:
        return jsonify({'ok': False, 'error': 'invalid'}), 400
    with sqlite3.connect(DB) as c:
        row = c.execute(
            "SELECT COALESCE(cosmetics,'{}'), xp FROM characters WHERE name=?", (name,)
        ).fetchone()
        if not row:
            return jsonify({'ok': False, 'error': 'not found'}), 404
        # Enforce the unlock here, not just in the wardrobe UI. A locked item is
        # refused however the request was made.
        required = COSMETICS[ctype][cid]
        if row[1] < required:
            return jsonify({'ok': False, 'error': 'locked', 'required_xp': required}), 403
        cosmetics        = json.loads(row[0] or '{}')
        cosmetics[ctype] = cid
        c.execute('UPDATE characters SET cosmetics=? WHERE name=?', (json.dumps(cosmetics), name))
    return jsonify({'ok': True, 'cosmetics': cosmetics})

@app.route('/api/character/<name>/use_item', methods=['POST'])
def use_item(name):
    name = clean_name(name)
    if not name:
        return jsonify({'ok': False, 'error': 'invalid name'}), 400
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

# A sub-topic needs this many attempts before its accuracy means anything.
PRACTICE_MIN_ATTEMPTS = 6
# At or below this accuracy a sub-topic is worth coming back to.
PRACTICE_WEAK_ACC     = 0.75

@app.route('/api/character/<name>/practice')
def practice_targets(name):
    """What this student keeps getting wrong, so the app can steer them back.

    Only sub-topics with enough attempts to be meaningful are called weak — a
    single unlucky miss should not brand a topic.
    """
    name = clean_name(name)
    if not name:
        return jsonify({'ok': False, 'error': 'invalid name'}), 400
    with sqlite3.connect(DB) as c:
        rows = c.execute(
            'SELECT sub_id, SUM(attempts), SUM(misses) FROM student_topic_stats '
            'WHERE name=? GROUP BY sub_id', (name,)
        ).fetchall()
    out = []
    for sub_id, att, miss in rows:
        att = att or 0
        acc = (att - (miss or 0)) / att if att else 0
        out.append({
            'sub_id':   sub_id,
            'attempts': att,
            'accuracy': round(acc, 3),
            'weak':     att >= PRACTICE_MIN_ATTEMPTS and acc <= PRACTICE_WEAK_ACC,
        })
    out.sort(key=lambda r: (not r['weak'], r['accuracy']))
    return jsonify({'ok': True, 'topics': out,
                    'weak': [r['sub_id'] for r in out if r['weak']]})

@app.route('/api/character/<name>/difficulty', methods=['POST'])
def set_difficulty(name):
    """Students choose their own challenge level; the teacher sees what they picked."""
    name = clean_name(name)
    if not name:
        return jsonify({'ok': False, 'error': 'invalid name'}), 400
    try:
        level = int(request.get_json(force=True).get('difficulty'))
    except (TypeError, ValueError):
        return jsonify({'ok': False, 'error': 'invalid difficulty'}), 400
    if level not in (0, 1, 2):
        return jsonify({'ok': False, 'error': 'invalid difficulty'}), 400
    with sqlite3.connect(DB) as c:
        if not c.execute('SELECT 1 FROM characters WHERE name=?', (name,)).fetchone():
            return jsonify({'ok': False, 'error': 'not found'}), 404
        c.execute('UPDATE characters SET difficulty=? WHERE name=?', (level, name))
    return jsonify({'ok': True, 'difficulty': level, 'label': DIFF_LABELS[level]})

@app.route('/api/character/<name>/reward', methods=['POST'])
def give_reward(name):
    # This route creates the character row, so it has to apply the same name
    # rules as /api/auth. Without this the roster could be seeded with names
    # that NAME_RE exists to keep out.
    name = clean_name(name)
    if not name:
        return jsonify({'ok': False, 'error': 'invalid name'}), 400
    d = request.get_json(force=True)
    try:
        xp_earned = max(0, int(d.get('xp', 0)))
    except (TypeError, ValueError):
        return jsonify({'ok': False, 'error': 'invalid xp'}), 400
    xp_earned = min(xp_earned, MAX_ROUND_XP)
    new_items = [i for i in d.get('items', []) if i in ITEMS][:MAX_ROUND_ITEMS]
    unit_id   = str(d.get('unit', ''))   # topic played (sub-topic like 'u1a', parent 'u1'–'u9', or 'mix')
    lang      = 'es' if d.get('lang') == 'es' else 'en'

    # Map sub-topic ID (e.g. 'u1a') to parent unit ID (e.g. 'u1') for XP credit
    credit_unit = parent_unit(unit_id)

    with sqlite3.connect(DB) as c:
        maybe_reset_week(c)
        row = c.execute(
            'SELECT xp, items, rounds_played, COALESCE(week_xp,0), COALESCE(unit_xp,"{}"), '
            'COALESCE(rounds_en,0), COALESCE(rounds_es,0), COALESCE(unit_rounds,"{}"), '
            'COALESCE(week_rounds,0) FROM characters WHERE name=?',
            (name,)
        ).fetchone()
        if row:
            old_xp, items_json, old_rounds, old_week_xp, unit_xp_json, \
                old_rounds_en, old_rounds_es, unit_rounds_json, old_week_rounds = row
            old_items   = json.loads(items_json or '[]')
            unit_xp     = json.loads(unit_xp_json or '{}')
            unit_rounds = json.loads(unit_rounds_json or '{}')
        else:
            old_xp, old_items, old_rounds, old_week_xp, unit_xp = 0, [], 0, 0, {}
            old_rounds_en, old_rounds_es, unit_rounds, old_week_rounds = 0, 0, {}, 0

        old_level      = calc_level(old_xp)
        total_xp       = old_xp + xp_earned
        new_level      = calc_level(total_xp)
        all_items      = old_items + new_items
        new_rounds     = old_rounds + 1
        new_week_xp    = old_week_xp + xp_earned
        new_week_rounds = old_week_rounds + 1
        new_rounds_en  = old_rounds_en + (1 if lang == 'en' else 0)
        new_rounds_es  = old_rounds_es + (1 if lang == 'es' else 0)

        if credit_unit in IM_UNIT_META:      # skip 'mix' — no single unit to credit
            unit_xp[credit_unit]     = unit_xp.get(credit_unit, 0) + xp_earned
            unit_rounds[credit_unit] = unit_rounds.get(credit_unit, 0) + 1

        c.execute('''
            INSERT INTO characters (name, xp, level, items, rounds_played, week_xp, unit_xp,
                                    rounds_en, rounds_es, unit_rounds, week_rounds, last_played)
            VALUES (?,?,?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
            ON CONFLICT(name) DO UPDATE SET
                xp=excluded.xp, level=excluded.level, items=excluded.items,
                rounds_played=excluded.rounds_played, week_xp=excluded.week_xp,
                unit_xp=excluded.unit_xp, rounds_en=excluded.rounds_en,
                rounds_es=excluded.rounds_es, unit_rounds=excluded.unit_rounds,
                week_rounds=excluded.week_rounds, last_played=CURRENT_TIMESTAMP
        ''', (name, total_xp, new_level, json.dumps(all_items), new_rounds,
              new_week_xp, json.dumps(unit_xp), new_rounds_en, new_rounds_es,
              json.dumps(unit_rounds), new_week_rounds))

        # Log events for the display board
        if old_rounds == 0:
            c.execute('INSERT INTO events (name,type,detail) VALUES (?,?,?)',
                      (name, 'first_quest', ''))
        if new_level > old_level:
            title = LEVEL_TITLES[min(new_level, len(LEVEL_TITLES) - 1)]
            c.execute('INSERT INTO events (name,type,detail) VALUES (?,?,?)',
                      (name, 'level_up', title))
        # Keep events table tidy
        c.execute('DELETE FROM events WHERE id NOT IN (SELECT id FROM events ORDER BY ts DESC LIMIT 300)')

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
        elif view == 'topic':
            # An unknown unit used to fall through to the `else` below, which
            # silently served the all-time leaderboard dressed up as a topic
            # ranking — wrong rows, and scores that were total XP rather than
            # unit XP. Answer with an empty board instead.
            all_rows = [] if unit_id not in IM_UNIT_META else c.execute(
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
@require_teacher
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
@require_teacher
def api_xp_history():
    limit = min(int(request.args.get('limit', 30)), 100)
    with sqlite3.connect(DB) as c:
        rows = c.execute(
            'SELECT name, delta, reason, ts FROM xp_history ORDER BY ts DESC LIMIT ?', (limit,)
        ).fetchall()
    return jsonify([{'name': r[0], 'delta': r[1], 'reason': r[2], 'ts': r[3][:16]} for r in rows])

# ── Classroom display board ───────────────────────────────────
@app.route('/display')
def display():
    with sqlite3.connect(DB) as c:
        maybe_reset_week(c)
        monday = this_monday()

        # Top 15 weekly leaderboard
        lb_rows = c.execute('''
            SELECT name, xp, week_xp, COALESCE(week_rounds,0), COALESCE(cosmetics,'{}')
            FROM characters WHERE week_xp > 0
            ORDER BY week_xp DESC LIMIT 15
        ''').fetchall()

        # Class stats
        s = c.execute('''
            SELECT COUNT(*),
                   SUM(CASE WHEN week_xp>0 THEN 1 ELSE 0 END),
                   COALESCE(SUM(week_xp),0),
                   COALESCE(SUM(COALESCE(week_rounds,0)),0),
                   COALESCE(SUM(rounds_played),0)
            FROM characters
        ''').fetchone()

        # Recent events this week
        ev_rows = c.execute('''
            SELECT name, type, detail, substr(ts,12,5)
            FROM events WHERE ts >= ? ORDER BY ts DESC LIMIT 10
        ''', (monday,)).fetchall()

        # Top 3 units by total attempts
        unit_rows = c.execute('''
            SELECT unit_id, SUM(attempts), SUM(misses)
            FROM question_stats GROUP BY unit_id
            ORDER BY SUM(attempts) DESC LIMIT 3
        ''').fetchall()

        # Hot this week — most quests
        hot_rows = c.execute('''
            SELECT name, COALESCE(week_rounds,0), xp, COALESCE(cosmetics,'{}')
            FROM characters WHERE week_rounds > 0
            ORDER BY week_rounds DESC LIMIT 5
        ''').fetchall()

    medals = ['🥇', '🥈', '🥉']
    max_wxp = lb_rows[0][2] if lb_rows else 1

    leaderboard = []
    for i, (name, xp, week_xp, week_rounds, cosm_json) in enumerate(lb_rows):
        cosm  = json.loads(cosm_json or '{}')
        lv    = min(calc_level(xp), len(LEVEL_TITLES) - 1)
        # Level L spans LEVEL_THRESHOLDS[L-1] .. LEVEL_THRESHOLDS[L]; the last
        # level has no band above it, so it always shows a full bar.
        if lv < len(LEVEL_THRESHOLDS):
            cur_t = LEVEL_THRESHOLDS[lv - 1]
            nxt_t = LEVEL_THRESHOLDS[lv]
            bar_pct = min(100, max(1, round((xp - cur_t) / (nxt_t - cur_t) * 100)))
            next_title = LEVEL_TITLES[min(lv + 1, len(LEVEL_TITLES) - 1)]
        else:
            bar_pct = 100
            next_title = None
        leaderboard.append({
            'rank':       i + 1,
            'medal':      medals[i] if i < 3 else str(i + 1),
            'name':       name,
            'emoji':      char_emoji(cosm, xp),
            'title':      LEVEL_TITLES[lv],
            'week_xp':    week_xp,
            'bar_pct':    bar_pct,
            'next_title': next_title,
        })

    stats = {
        'total':        s[0] or 0,
        'active':       s[1] or 0,
        'week_xp':      s[2] or 0,
        'week_quests':  s[3] or 0,
        'total_quests': s[4] or 0,
    }

    events = []
    for name, etype, detail, ts in ev_rows:
        if etype == 'level_up':
            events.append({'icon': '✨', 'msg': f'{name} reached {detail}!', 'time': ts})
        elif etype == 'first_quest':
            events.append({'icon': '🎮', 'msg': f'{name} joined Math Quest!', 'time': ts})

    units = []
    for uid, total, total_miss in unit_rows:
        if uid in IM_UNIT_META:
            _, uname, icon = IM_UNIT_META[uid]
            miss_rate = round(total_miss / total * 100) if total else 0
            units.append({'name': uname, 'icon': icon,
                          'attempts': total, 'miss_rate': miss_rate})

    hot = []
    for name, wr, xp, cosm_json in hot_rows:
        cosm = json.loads(cosm_json or '{}')
        hot.append({'name': name, 'emoji': char_emoji(cosm, xp), 'quests': wr})

    from datetime import datetime
    now = datetime.now().strftime('%-I:%M %p')

    return render_template('display.html',
        leaderboard=leaderboard, stats=stats, events=events,
        units=units, hot=hot, now=now, refresh=45)

# ── Teacher dashboard ─────────────────────────────────────────
@app.route('/teacher')
@require_teacher
def teacher():
    ip  = get_ip()
    url = f'http://{ip}:{PORT}'
    msg = request.args.get('msg', '')

    with sqlite3.connect(DB) as c:
        chars_raw = c.execute(
            'SELECT name, xp, level, items, rounds_played, last_played, '
            'COALESCE(rounds_en,0), COALESCE(rounds_es,0), COALESCE(pin,"—"), '
            'COALESCE(difficulty,2) '
            'FROM characters ORDER BY xp DESC LIMIT 30'
        ).fetchall()
        total_rounds = c.execute('SELECT COALESCE(SUM(rounds_played),0) FROM characters').fetchone()[0]
        spread_rows  = c.execute(
            'SELECT COALESCE(difficulty,2), COUNT(*) FROM characters '
            'WHERE rounds_played > 0 GROUP BY COALESCE(difficulty,2)'
        ).fetchall()
        char_count   = c.execute('SELECT COUNT(*) FROM characters').fetchone()[0]
        max_level    = max((calc_level(r[0]) for r in c.execute('SELECT xp FROM characters').fetchall()), default=1)
        settings_rows = c.execute(
            "SELECT key, value FROM settings WHERE key LIKE 'u%' ORDER BY key"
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
                 'rounds_en': r[6], 'rounds_es': r[7], 'pin': r[8],
                 'difficulty': r[9], 'difficulty_label': DIFF_LABELS[r[9]]}
                for r in chars_raw]
    spanish_count = sum(1 for c in chars if c['rounds_es'] > 0)
    _spread    = {d: n for d, n in spread_rows}
    diff_spread = [{'level': d, 'label': DIFF_LABELS[d], 'icon': DIFF_ICONS[d],
                    'count': _spread.get(d, 0)} for d in (0, 1, 2)]
    settings = {r[0]: r[1] == '1' for r in settings_rows}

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
        unit_groups=TEACHER_GROUPS,
        chars=chars, qr=make_qr(url), url=url, msg=msg,
        total_rounds=total_rounds, char_count=char_count, max_level=max_level,
        settings=settings, diag_data=diag_data, diff_spread=diff_spread,
        needs_attention=needs_attention, spanish_count=spanish_count)

@app.route('/teacher/delete_student', methods=['POST'])
@require_teacher
def delete_student():
    d    = request.get_json(force=True)
    name = str(d.get('name', ''))
    if not name:
        return jsonify({'ok': False, 'error': 'no name'}), 400
    with sqlite3.connect(DB) as c:
        # Table names come from the STUDENT_TABLES constant above, never from
        # the request, so interpolating them here is safe.
        removed = {t: c.execute(f'DELETE FROM {t} WHERE name=?', (name,)).rowcount
                   for t in STUDENT_TABLES}
    return jsonify({'ok': True, 'removed': removed})

@app.route('/teacher/reset', methods=['POST'])
@require_teacher
def teacher_reset():
    if request.form.get('password') == 'math':
        with sqlite3.connect(DB) as c:
            for t in STUDENT_TABLES:
                c.execute(f'DELETE FROM {t}')
            c.execute('DELETE FROM question_stats')
            # Re-seed settings defaults after reset
            for uid in IM_UNITS:
                c.execute('INSERT OR IGNORE INTO settings (key,value) VALUES (?,?)', (uid,'1'))
        return redirect('/teacher?msg=cleared')
    return redirect('/teacher?msg=wrong')

# ── Startup ───────────────────────────────────────────────────
# Run at import, not just under __main__. The schema creation, the column
# migrations and the settings defaults all live in init_db(), so any launcher
# that imports this module instead of executing it — gunicorn, uwsgi, mod_wsgi,
# `flask run` — used to serve a database with no tables at all and raise
# "no such table" on every route. It is idempotent, so running it here and on
# every restart is safe.
init_db()

# ── Entry point ───────────────────────────────────────────────
if __name__ == '__main__':
    ip = get_ip()
    print(f'\n  ┌────────────────────────────────────────┐')
    print(f'  │  🎮  Math Quest is running!             │')
    print(f'  ├────────────────────────────────────────┤')
    print(f'  │  Teacher:  http://{ip}:{PORT}/teacher  │')
    print(f'  │  Students: http://{ip}:{PORT}          │')
    print(f'  └────────────────────────────────────────┘\n')
    app.run(host='0.0.0.0', port=PORT, debug=False, threaded=True)
