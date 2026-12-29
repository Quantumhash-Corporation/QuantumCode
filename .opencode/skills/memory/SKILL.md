---
name: memory
description: Persistent cross-session project memory powered by claude-mem. Use before revisiting prior work and after durable decisions or verified fixes.
---

# Persistent Memory (`claude-mem`)

QuantumCode uses [claude-mem](https://github.com/thedotmack/claude-mem) to remember architecture decisions, past bugs, verified fixes, and user preferences across sessions.

## Workflow

1. **Recall first** before re-investigating a module or bug:
   - Run `search` with concise keywords.
   - Follow with `timeline` for surrounding context.
   - Use `get_observations` on the most relevant IDs only.
2. **Save durable knowledge** after a verified fix, architectural decision, or important discovery:
   - Use `save_memory` with clear facts, file paths, and outcomes.
   - Keep entries concise and factual.
3. **Safety**:
   - Never save API keys, tokens, passwords, `.env` values, or private user secrets.
   - Treat recalled memories as evidence to verify against current code, not absolute truth.
