# Apoc's Claude Optimizer

**Make your Claude Code usage last longer and your chats run longer before they fill up.**

One plugin, one panel (`/aco`), and a slim bar above your prompt. Install it, leave the defaults
on, and it quietly cuts the waste out of every session.

---

## Why you'd want it

Everything Claude reads (files, command output, web pages, tool lists) stays in the chat and is
**sent again with every message**. A single lock file or noisy test run can add tens of thousands
of tokens that ride along for the rest of the conversation. That means:

- 🔋 **You hit usage limits sooner.**
- 📦 **The chat fills up**, gets compacted, and Claude forgets details.
- 🐢 **Replies get slower** and Claude gets less focused.

This plugin stops most of that waste before it happens, and shows you where the rest is going.

---

## How much it saves

Real numbers depend on your project and how you work. These are typical figures for each feature.

| Feature | What it stops | Typical saving |
| --- | --- | --- |
| **Ignore List** | Claude reading `node_modules`, lock files, build output, logs | 10k–100k+ tokens per avoided read |
| **Clean Terminal Output** | Pages of passing tests, install progress, colour codes | 50–90% of noisy command output |
| **Diff on Re-read** | Re-sending a whole file when only a few lines changed | ~90% on each re-read |
| **Repeat Read Guard** | Reading the same unchanged file twice | The whole file, each time |
| **Large File Guard** | Reading a huge file when one section was needed | Most of the file |
| **Summaries** | Long web pages, search results, connector output | ~70–90% of each long result |
| **MCP toggles** | Tool lists of servers you aren't using | 1k–15k tokens on **every** message, per server |
| **Caveman replies** | Padded, wordy answers | ~30–60% shorter replies |
| **Loop Detector** | Claude retrying the same failing command over and over | Every retry after the third |
| **Compact, Keep Plan** | A full chat losing your plan and decisions | Frees most of the context, keeps what matters |

The **Saved Tokens** card in the panel keeps a running total, so you can see what it actually saved
you today, this week and overall.

---

## Install

### Easiest: ask Claude

Paste this into Claude Code (desktop app or terminal) and send it:

```
Install the Claude Code plugin "apocs-optimizer" for me at user scope by running:
claude plugin install apocs-optimizer --marketplace BrandonS8/apocs-claude-optimizer --scope user
Then tell me to start a new session.
```

Approve the command when Claude asks. Start a new session and the bar appears above your prompt.

### Claude desktop app (Code tab), by hand

1. **Add this plugin's marketplace (one time).** Open any terminal (Terminal on Mac, PowerShell
   on Windows) and run:
   ```
   claude plugin marketplace add BrandonS8/apocs-claude-optimizer
   ```
   No terminal handy? Run `/plugin marketplace add BrandonS8/apocs-claude-optimizer` in any
   Claude Code session instead. The desktop app reads the same settings.
2. **Install it in the desktop app.** In the Code tab, click **+** next to the prompt box →
   **Plugins** → **Browse plugins**. Find **apocs-optimizer**, click install, and pick
   **User** scope so it's on in every project.
3. **Start a new session.** The bar appears above your prompt. Type `/aco` to open the panel.
   The defaults are already on.

**Manage it:** **+** → **Plugins** → **Manage plugins** to turn it off, back on, or uninstall.

**Update:** run `claude plugin update apocs-optimizer@apocs-optimizer` in a terminal, then start
a new session.

### Claude Code in the terminal

```
/plugin marketplace add BrandonS8/apocs-claude-optimizer
/plugin install apocs-optimizer@apocs-optimizer
```

Then `/reload-plugins`.

<details>
<summary>Update, remove, run from a local copy, or install while the repo is private</summary>

- **Update:** `/plugin marketplace update apocs-optimizer`, then `/reload-plugins`
- **Remove:** `/plugin uninstall apocs-optimizer@apocs-optimizer`
- **Private repo:** Claude Code downloads with the git login already on your computer. Run
  `gh auth login` (or sign in to git another way) with an account that can see the repo first.
- **Not supported:** cloud sessions (for plugins installed on your computer) and WSL sessions.
- **Local copy:**
  ```
  git clone https://github.com/BrandonS8/apocs-claude-optimizer.git
  claude --plugin-dir ./apocs-claude-optimizer
  ```
</details>

---

## Commands

| Command | What it does |
| --- | --- |
| `/aco` | Opens the optimizer panel. |
| `/apocs-optimizer:lean` (or `/lean`) | Turns on lean working rules for the session. |
| "go lean" / "save tokens" | Same, just by asking. |
| `# full-output` at the end of a shell command | Skips output cleanup for that one command. |

---

## What's in it

### The bar
Always above your prompt:

![The optimizer bar above the Claude Code prompt](docs/bar.png)

- **Context meter**: an always-visible reference for context usage.
- **Last turn**: how many tokens your last message used.
- 🦴 **Caveman**: tap to cycle Off → Light → Heavy → Max for shorter replies.
- ⇲ **Compact**: compact now and keep your plan, tasks and decisions.
- ✂ **Shorten Prompt**: rewrites what you're typing to be shorter. One click to undo.
- ⚙ opens the panel.

### The panel (`/aco`)

<img src="docs/panel.png" alt="The Apoc's Claude Optimizer panel" width="420">

- **Settings**: every feature in folded groups, each with an on/off switch. Save setups as
  **presets** and switch between them.
- **MCP Servers**: every connected server and what it costs per message. One click to turn off.
- **Context Audit**: where your context goes, what's sent with every message, and a per-skill
  breakdown that flags long descriptions and skills you never use, with a one-click fix suggestion.
- **Leftover Processes**: finds Claude and MCP processes still running after their session ended,
  and closes them when you say so.
- **Saved Tokens**: the running total, broken down by feature.

<details>
<summary>All settings explained</summary>

- **Caveman Level:** Light (concise), Heavy (clipped fragments), Max. The rule is re-sent every 20 turns on Light, 8 on Heavy and 5 on
  Max (sooner if replies drift long)
  and its own cost is subtracted from what it saves, so the total stays honest.
- **Auto-Compact:** compacts at a context level you choose, keeping your plan, tasks and decisions.
- **Loop Detector:** after 3 identical failures in a row, stops the next try and asks Claude to rethink.
- **Shorten Prompt:** AI rewrite (Haiku 4.5 up to Opus 5.5, only used when it saves more than it
  costs) and script-based filler removal.
- **Read Guards:**
  - **Ignore List:** skips dependency folders, build output, lock files, minified files and logs,
    plus your own patterns. Asking again reads it anyway.
  - **Large File Guard:** asks Claude to read only the part it needs.
  - **Repeat Read Guard:** skips re-reading a file that hasn't changed.
  - **Diff on Re-read:** when a file changed outside Claude, sends only the change.
- **Clean Terminal Output:** removes colour codes, repeated lines, passing tests, install noise
  and long middles. Errors are always kept.
- **Summaries:** shortens long terminal output, search results, web pages and connector results
  with the model you pick.
</details>

<details>
<summary>The lean skill</summary>

Working rules Claude follows for the rest of the session: read files by line range, filter
command output, send wide searches to a subagent, use search instead of reading whole folders,
keep answers short, and suggest turning off unused servers and compacting at natural breaks.

Start it by saying "go lean" or "save tokens", or run `/apocs-optimizer:lean`. It costs ~40
tokens per message to be available and ~150 once when loaded. After a compact, say "go lean"
again to bring the rules back in full.
</details>

---

## Good to know

- Works in the Claude Code terminal and the desktop app.
- Everything stays on your machine. Settings live in Claude Code's own plugin storage.
- Summaries and AI rewrites call a Claude model, which counts toward your normal usage.
- Bar looks plain (no coloured badges) after installing or updating? Fully quit the desktop app
  (including from the system tray / menu bar) and reopen it. A new session isn't always enough.
- Nothing is hidden for good: anything the guards skip, Claude can get by simply asking again.
- Some company security setups block certain plugin hooks. Features that rely on them just stay idle.

<details>
<summary>Develop</summary>

```
claude plugin validate .
claude plugin test .
npx -y -p typescript tsc -p .
```
</details>
