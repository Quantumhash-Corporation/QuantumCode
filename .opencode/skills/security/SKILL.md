---
name: security
description: Security review, safety guards, and verification loop distilled from ECC (affaan-m/ECC). Use before completing code edits, auth/API changes, or risky shell commands.
---

# Security & Quality Gates (`ECC`)

QuantumCode integrates core engineering guardrails from [ECC](https://github.com/affaan-m/ECC).

## Security Checklist

- **Secrets:** Never hardcode, log, print, or commit API keys, tokens, passwords, private keys, or `.env` files.
- **Input & Injection:** Validate untrusted input at system boundaries; prevent SQL, shell, command, and XSS injection.
- **Auth & Access Control:** Enforce server-side authorization checks; never bypass access controls or sandbox/permission boundaries.
- **Dependencies & Scripts:** Inspect untrusted scripts before running; avoid piping remote scripts directly to a shell.
- **Destructive Actions:** Never delete production data, force-push, or reset uncommitted work without explicit user approval.

## Verification Loop (Self-Heal Before Done)

After every non-trivial code edit:
1. Run the affected package's typecheck (`bun run typecheck` or `cargo check`).
2. Run relevant tests or build checks when available.
3. Fix any errors or new warnings before reporting completion.
4. Review `git diff` to ensure only intended changes are included.
