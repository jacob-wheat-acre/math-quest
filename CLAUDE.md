# Math Quest — Dev Notes

## File sync requirement

The Flask server runs from the **`.app` bundle**, not the root files.
After editing any of these root files, sync them to the bundle:

```bash
cp app.py      "Math Quest.app/Contents/Resources/app/app.py"
cp templates/* "Math Quest.app/Contents/Resources/app/templates/"
```

Copy all of `templates/` rather than naming files — the list went stale twice
(`display.html`, then `teacher_login.html`), and `templates/` now holds `.js`
and `.css` partials as well as `.html`, so an `*.html` glob is not enough.

## Layout of index.html

`index.html` is assembled at render time from partials in `templates/`:

| File | Contents |
|---|---|
| `index.html` | markup, app logic, screens, game loop (~1,890 lines) |
| `_generators.js` | question generators, `genQ`, math helpers (~2,080 lines) |
| `_i18n.js` | the `STRINGS` table, EN + ES |
| `_styles.css` | all CSS |

They are pulled in with `{% include %}`, so they are concatenated into the same
single `<script>`/`<style>` block. Global scope and load order are unchanged, and
the partials must stay free of Jinja syntax (`{{`, `{%`, `{#`).

Two values are injected from `app.py` and must stay in `index.html` itself:
`LEVELS` and `COSMETIC_XP`.

## Tests

```bash
node tests/fuzz_generators.js          # ~60k questions, a few seconds
node tests/fuzz_generators.js 2000     # slower, more thorough
```

Fuzzes every question generator for the bugs that have actually shipped:
duplicate options, a missing answer, float artifacts in distractors, and Spanish
labels that do not match the option they grade. To confirm the harness still
detects real bugs rather than passing vacuously, point it at an older copy:

```bash
GENERATORS_SRC=/tmp/old_generators.js node tests/fuzz_generators.js
```

**Always edit the root files** (they're the source of truth in git), then run the sync.
