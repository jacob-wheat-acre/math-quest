# Math Quest — Dev Notes

## File sync requirement

The Flask server runs from the **`.app` bundle**, not the root files.
After editing any of these root files, sync them to the bundle:

```bash
cp templates/index.html   "Math Quest.app/Contents/Resources/app/templates/index.html"
cp templates/teacher.html "Math Quest.app/Contents/Resources/app/templates/teacher.html"
cp app.py                 "Math Quest.app/Contents/Resources/app/app.py"
```

**Always edit the root files** (they're the source of truth in git), then run the sync.
