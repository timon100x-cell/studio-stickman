# Story-writing skills (installed 2026-11-04)

Free, MIT-licensed add-ons that Claude loads automatically in any Claude Code session on this repo.
They are copied in (not linked), so they stay the same until someone updates them on purpose.
Licences: `.claude/skills-licenses/`.

| Tool | Source (commit) | What we use it for |
|---|---|---|
| Calliope writing skills (13 skills) | github.com/Calliope-Editor/writing-skills (`2fad031`) | Critique only, never writes: `beta-reader-panel` (pretend viewers react), `developmental-editor`, `line-editor`, `continuity-editor`, `agent-first-pages` (is the opening strong?), `prose-rhythm`, `dialogue-gym`, ... Its optional Calliope connector (writecalliope.ink) is NOT used. |
| Humanizer | github.com/blader/humanizer (`0ef9fe5`) | `humanizer`: finds and rewrites AI-sounding narration (26 patterns). |
| Story Skills (24 skills + `story` checker) | github.com/danjdewhurst/story-skills (`87cb389`) | Story bible + continuity (`series-continuity`, `revision-continuity`, `plot-structure`, `genre-craft`, `interactive-fiction`, `reader-panel`, ...). Checker: `node .claude/skills/story-maintenance/scripts/story.js check <project>`. Book-publishing skills (`publishing`, `submission`, `verse-craft`) came with it and can be ignored. |
| slop-guard | github.com/eric-tramel/slop-guard, PyPI `slop-guard==0.5.0` | Scores spoken lines 0-100 for AI-sounding writing, locally, no API: `python3 -I tools/slopcheck.py story/<episode>/script.json`. Also available to Claude as a tool via `.mcp.json`. |

## How they fit the script gate
See the "Tool pass" lines at the end of the pre-gate checklist in `story/storytelling-guide.md`.
Our own guide still wins where they disagree (for example, the tools are built for novels; our scripts are
~170 spoken words and second person).

## Updating
Re-clone the repo, copy the skill folders over these, and update the commit in the table above.
