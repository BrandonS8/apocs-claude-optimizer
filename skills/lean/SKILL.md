---
name: lean
description: Apoc's Claude Optimizer lean mode, token-saving working rules. Use when the user says "go lean", "save tokens", "I'm low on tokens", or asks why context is filling up.
---

Work in lean mode for the rest of this session:

- Read files by line range once you know where the relevant part is; never re-read a file you just edited.
- Filter command output (`| tail -40`, `| grep -E "FAIL|Error"`); never dump full logs.
- Send searches that span more than ~3 files to the Explore subagent and work from its summary.
- Use Grep/Glob instead of reading whole directories.
- Answer briefly; no restating the plan, no recaps of what tools returned.
- If an MCP server is unused this session, suggest switching it off in Apoc's Claude Optimizer (`/aco`).
- At a natural break (feature done, topic change), suggest "Compact, Keep Plan" from Apoc's Claude Optimizer.
