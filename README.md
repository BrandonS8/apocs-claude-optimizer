# Apoc's Claude Optimizer

An all-in-one token and context optimizer for [Claude Code](https://claude.com/claude-code).
It shows where your context goes, trims what Claude reads and writes, and lets you switch
features on and off from one panel.

Open the panel any time with **`/aco`**.

---

## Install

In Claude Code, run:

```
/plugin marketplace add BrandonS8/apocs-claude-optimizer
/plugin install apocs-optimizer@apocs-optimizer
```

Then run `/reload-plugins` (or start a new session). The bar appears above your prompt.

**Update later:** `/plugin marketplace update apocs-optimizer`, then `/reload-plugins`.
**Remove:** `/plugin uninstall apocs-optimizer@apocs-optimizer`.

### Install from a local copy

```
git clone https://github.com/BrandonS8/apocs-claude-optimizer.git
claude --plugin-dir ./apocs-claude-optimizer
```

---

## What it does

### The bar above your prompt
A slim row that is always there:

| Item | What it does |
| --- | --- |
| Context meter | An always-visible reference for context usage. |
| Last turn | Tokens the last turn used (or freed, after a compact). |
| 🦴 Caveman | Cycles reply style: Off → Light → Heavy → Max. Shorter replies, fewer output tokens. |
| ⇲ Compact | Compact the chat now, keeping your plan, tasks and decisions in full. |
| ✂ Shorten Prompt | Rewrites the prompt you are typing to be shorter. Undo is one click. |
| ⚙ | Opens the full panel. |

### Settings
Grouped and folded so the panel stays short. Save any mix as a **preset** and switch between
them from a dropdown. The heading tells you if you are on a preset, the default, or unsaved changes.

- **Caveman Level:** Light (concise), Heavy (clipped fragments), Max. The rule is sent sparingly and its own cost is counted against what it saves.
- **Auto-Compact:** compacts at a context level you choose and keeps your plan, tasks and decisions.
- **Loop Detector:** stops the same failing tool call after 3 failures in a row and asks Claude to rethink.
- **Shorten Prompt:** AI rewrite (Haiku 4.5 up to Opus 5.5; only used when the saving beats the cost) and script-based filler removal.
- **Read Guards:**
  - **Ignore List:** skips `node_modules`, build output, lock files, minified files, logs, plus your own patterns. Asking again reads it anyway.
  - **Large File Guard:** asks Claude to read only the part it needs of a big file.
  - **Repeat Read Guard:** skips re-reading a file that hasn't changed.
  - **Diff on Re-read:** when a file changed outside Claude, sends only the change.
- **Clean Terminal Output:** strips colour codes, repeated lines, passing tests, install noise and long middles. Errors are always kept. Add `# full-output` to a command to skip cleanup.
- **Summaries:** summarizes long terminal output, search results, web pages and connector results with the model you pick.

### MCP servers
Every connected server with its token cost. Turn servers off for the session with one click,
per server or per group.

### Context audit
- **Where the context goes:** the biggest parts of your context.
- **Sent with every message:** instructions files (CLAUDE.md and friends), skill lists, agents and commands, with **Suggest Trims** for large files.
- **Skills:** each skill, grouped by source, with its token cost, when it was last used, and flags for long descriptions or skills you never use. **Shorten** drafts a fix in your prompt box for you to review.

### Leftover processes
Finds Claude and MCP server processes still running after their session ended, shows their memory,
and closes them on request (one at a time or all). Live sessions are never listed. Nothing is closed
without a click.

### Saved tokens
Running totals for today, the week and all time, broken down by feature, with the caveman rule's
own cost shown honestly as a net figure.

### Lean skill
A short set of token-saving working rules Claude follows for the rest of the session. Start it
either way:

- **Say it:** "go lean", "save tokens", "I'm low on tokens", or ask why context is filling up.
  Claude matches on meaning and loads the skill itself (it may occasionally miss).
- **Run it:** `/apocs-optimizer:lean` (or `/lean` if no other skill uses that name). Always works.

The rules: read files by line range, filter command output instead of dumping logs, send wide
searches to the Explore subagent, use Grep/Glob instead of reading whole folders, keep answers
short, and suggest switching off unused MCP servers and compacting at natural breaks.

Costs ~40 tokens per message to be available and ~150 once when loaded. It is guidance, not a
hook: after a compact, say "go lean" again to bring the rules back in full.

## Commands

| Command | What it does |
| --- | --- |
| `/aco` | Opens the Apoc's Claude Optimizer panel. |
| `/apocs-optimizer:lean` (or `/lean`) | Loads the lean working rules. |
| "go lean" / "save tokens" | Same, by asking in plain words. |
| `# full-output` at the end of a shell command | Skips terminal output cleanup for that command. |

---

## Notes

- Works in the Claude Code terminal and the desktop app.
- Settings are stored by Claude Code's plugin store on your machine. Nothing is sent anywhere else.
- Summaries and AI rewrites call a Claude model and use your normal usage.
- Some organization security plugins block certain hooks; features that rely on them simply stay idle.

## Develop

```
claude plugin validate .
claude plugin test .
npx -y -p typescript tsc -p .
```
