# 🎮 Math Quest

A math RPG for 6th grade students (Illustrative Mathematics curriculum). Students answer questions, earn XP, collect items, and level up. Fully bilingual — toggle between English 🇺🇸 and Spanish 🇲🇽 at any time.

Runs on **your laptop** — students connect from their Chromebooks or phones over the classroom Wi-Fi. No internet required after setup.

---

## Quick Start

> **Which computer are you on?**  
> → [Mac instructions](#mac)  
> → [Windows instructions](#windows)

---

## Mac

### Step 1 — Install Python

Open **Terminal** (press `⌘ Space`, type `Terminal`, press Enter).

Check if Python is already installed:

```
python3 --version
```

If you see `Python 3.x.x` → you're good, skip to Step 2.  
If you get an error → download Python from **https://www.python.org/downloads/** and install it (click the big yellow Download button, open the `.pkg` file, follow the prompts). Then come back here.

---

### Step 2 — Download Math Quest

Download the project as a ZIP file from GitHub:

1. Go to **https://github.com/jacob-wheat-acre/math-quest**
2. Click the green **`< > Code`** button
3. Click **Download ZIP**
4. Open your **Downloads** folder and double-click the ZIP to unzip it
5. Move the unzipped folder (`math-quest-main`) to your Desktop or Documents

---

### Step 3 — Open Terminal in the project folder

In Terminal, type this (with a space after `cd`):

```
cd ~/Desktop/math-quest-main
```

> If you put it in Documents instead: `cd ~/Documents/math-quest-main`

---

### Step 4 — Install dependencies (one time only)

```
pip3 install -r requirements.txt
```

Wait for it to finish. You only need to do this once.

---

### Step 5 — Run the app

```
python3 app.py
```

You'll see something like:

```
  ┌────────────────────────────────────────┐
  │  🎮  Math Quest is running!             │
  ├────────────────────────────────────────┤
  │  Teacher:  http://192.168.1.42:5001/teacher  │
  │  Students: http://192.168.1.42:5001          │
  └────────────────────────────────────────┘
```

**Open the Teacher link** in your browser. Students open the Students link on their devices.

---

### Step 6 — Share with students

- Write the **Students URL** on the board (e.g. `http://192.168.1.42:5001`)
- Students type it into any browser on their Chromebook, phone, or tablet
- Students type their name to create a character and start playing

---

### To stop the app

Go back to Terminal and press **`Control + C`**.

---

### Next time you run it

Just repeat Step 5 — open Terminal, `cd` to the folder, and `python3 app.py`. Your student data is saved automatically in a file called `scores.db`.

---

## Windows

### Step 1 — Install Python

Open **Command Prompt** (press `Windows key`, type `cmd`, press Enter).

Check if Python is installed:

```
python --version
```

If you see `Python 3.x.x` → skip to Step 2.  
If you get an error:
1. Go to **https://www.python.org/downloads/**
2. Click the big yellow Download button
3. Run the installer — **important:** check the box that says **"Add Python to PATH"** before clicking Install

Restart Command Prompt after installing, then come back.

---

### Step 2 — Download Math Quest

1. Go to **https://github.com/jacob-wheat-acre/math-quest**
2. Click the green **`< > Code`** button
3. Click **Download ZIP**
4. Open your **Downloads** folder, right-click the ZIP → **Extract All**
5. Move the extracted folder (`math-quest-main`) to your Desktop

---

### Step 3 — Open Command Prompt in the project folder

In Command Prompt, type:

```
cd %USERPROFILE%\Desktop\math-quest-main
```

---

### Step 4 — Install dependencies (one time only)

```
pip install -r requirements.txt
```

Wait for it to finish. You only need to do this once.

---

### Step 5 — Run the app

```
python app.py
```

You'll see:

```
  ┌────────────────────────────────────────┐
  │  🎮  Math Quest is running!             │
  ├────────────────────────────────────────┤
  │  Teacher:  http://192.168.1.42:5001/teacher  │
  │  Students: http://192.168.1.42:5001          │
  └────────────────────────────────────────┘
```

**Open the Teacher link** in your browser. Students open the Students link.

---

### Step 6 — Share with students

- Write the **Students URL** on the board
- Students type it into any browser on their Chromebook, phone, or tablet
- Students type their name to begin

---

### Windows Firewall

The first time you run it, Windows may ask if you want to allow access. Click **Allow**.  
If students can't connect, open Windows Defender Firewall → "Allow an app through firewall" → find Python → check both boxes.

---

### To stop the app

Go back to Command Prompt and press **`Ctrl + C`**.

---

### Next time

Repeat Step 5 — open Command Prompt, `cd` to the folder, run `python app.py`. Data is saved automatically.

---

## Teacher Dashboard

Go to `http://[your-ip]:5001/teacher`

From there you can:
- 🔓 **Unlock/lock units** — students only see units you've opened
- 📊 **View scores** — XP, items, quests played per student
- 🏆 **Guild Hall rankings** — all-time, weekly, by topic
- 🗑️ **Delete students** or reset the leaderboard
- ⭐ **Award bonus XP** manually
- 🎯 **Set difficulty** — Easy / Medium / Hard cap

---

## Troubleshooting

**"Students can't connect"**
- Make sure your laptop and the students' devices are on the **same Wi-Fi network**
- Check the IP address shown in the terminal — it changes if you switch networks
- On Windows: make sure the firewall is allowing Python (see Step 6 above)

**"pip3 is not recognized" (Mac)**
- Try `python3 -m pip install -r requirements.txt` instead

**"pip is not recognized" (Windows)**
- Try `python -m pip install -r requirements.txt` instead

**"Address already in use"**
- Another copy of the app is running. Open Task Manager (Windows) or Activity Monitor (Mac) and quit the extra Python process, then try again.

**Lost the terminal window**
- Just open a new one and run `python3 app.py` (Mac) or `python app.py` (Windows) again from the project folder. Student data is safe in `scores.db`.

---

## How many students can play at once?

**30 students per class works great.** The app is designed for a single classroom running on local Wi-Fi. It handles 30 concurrent players comfortably — each question answer is a tiny, fast database write that completes in milliseconds.

General limits:
- **1 class at a time** (30–35 students) — runs fine on any modern laptop
- **2–3 classes simultaneously** — still fine, might notice very slight delays
- **100+ students** — would need a proper server setup (contact a developer)

The bottleneck is SQLite, which serializes writes. With 30 students playing simultaneously you'll have occasional bursts of 5–10 writes per second — well within SQLite's ~1,000 writes/second capacity.

---

## File layout

```
math-quest/
├── app.py                  ← Flask server (run this)
├── requirements.txt        ← Python dependencies
├── scores.db               ← Student data (auto-created, keep this — gitignored)
├── templates/
│   ├── index.html          ← Student game
│   ├── _generators.js      ← Question generators (included into index.html)
│   ├── _i18n.js            ← EN/ES strings (included into index.html)
│   ├── _styles.css         ← Styles (included into index.html)
│   ├── teacher.html        ← Teacher dashboard
│   ├── teacher_login.html  ← Teacher sign-in
│   └── display.html        ← Classroom projector board
└── tests/
    └── fuzz_generators.js  ← node tests/fuzz_generators.js
```

The database location can be overridden with the `MATHQUEST_DB` environment
variable; it defaults to the OS user-data folder.

---

*Built for 6th grade Illustrative Mathematics · Units 6.1–6.9 · EN/ES bilingual*
