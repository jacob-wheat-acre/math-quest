# Math Quest — Dev Notes

## File sync requirement

The Flask server runs from the **`.app` bundle**, not the root files.
After editing any of these root files, sync them to the bundle:

```bash
cp app.py         "Math Quest.app/Contents/Resources/app/app.py"
cp templates/*.html "Math Quest.app/Contents/Resources/app/templates/"
```

Copy the whole `templates/` glob rather than naming files — the list went stale
twice already (`display.html`, then `teacher_login.html`).

**Always edit the root files** (they're the source of truth in git), then run the sync.
