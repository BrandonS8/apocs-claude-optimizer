# Apoc's Claude Optimizer

All-in-one token and context optimizer for Claude Code. Open the panel with `/aco`.

## Features

- **Bar above the prompt:** context meter, last-turn token count, Caveman level, Compact, Shorten Prompt.
- **Caveman replies:** Light, Heavy or Max short-reply styles, with the rule's own token cost tracked.
- **Shorten Prompt:** AI rewrite (Haiku 4.5 up to Opus) and filler removal.
- **Read guards:** ignore list, large-file guard, repeat-read guard, diff on re-read.
- **Clean terminal output:** strips colour codes, repeats, passing tests, install noise; keeps errors. Add `# full-output` to a command to skip it.
- **Summaries:** for big search, web and MCP results.
- **Loop detector:** stops the same failing call after three failures in a row.
- **MCP servers:** turn servers on and off per session.
- **Context audit:** where context goes, what is sent with every message, and a per-skill audit with suggested fixes.
- **Leftover processes:** find and close Claude and MCP processes left running.
- **Presets:** save, switch and update named settings.
- **Saved tokens:** running totals by feature.

## Install

```
/plugin marketplace add BrandonS8/apocs-claude-optimizer
/plugin install apocs-optimizer@apocs-optimizer
```

## Develop

```
claude plugin validate .
claude plugin test .
npx -y -p typescript tsc -p .
```
