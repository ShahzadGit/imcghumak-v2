---
id: 032
title: Split Deployment Vercel Public Local Portal
stage: general
date: 2026-11-13
surface: agent
model: claude-opus-5-5
feature: none
branch: 002-apply-online
user: ShahzadGit
command: none (discussion only)
labels: ["deployment", "hosting", "vercel", "self-hosted", "architecture", "discussion"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/general/032-split-deployment-vercel-public-local-portal.general.prompt.md
tests:
 - none (discussion, no code changes)
---

## Prompt

This is only a disscussion session.
Since i am still undecided on the deployement aspect.
Can or should i continue the development with consideration that the public side of the app will stay on vercel while the portal be on a local server initially and if required we may switch to a cloud server later on.

## Response snapshot

Yes, continue. Verified that app/(public) pages have no Prisma/auth dependency, so the split is clean.
Recommended: one codebase, two deployments (Vercel = public pages only; local server = full app incl. portal,
via `output: "standalone"` + Docker/Nginx + Postgres). Key guardrails: keep public pages DB-free (or
static/ISR from a public-only source), put the apply-online form on the portal host (links from public site
to portal subdomain), keep everything env-driven (DATABASE_URL, AUTH_URL, file storage behind an adapter,
no Vercel-only APIs like Blob/KV/Edge Config/Cron in portal code), and avoid serverless-only patterns.
Moving later from local to a Pakistani cloud VM is then a lift-and-shift (same Docker image, pg_dump/restore).
Main risks: local uptime/power/internet, exposing the local server publicly (needs domain, TLS, tunnel/static IP),
and backups.

## Outcome

- ✅ Impact: Deployment direction clarified; development can proceed without blocking on hosting decision
- 🧪 Tests: none
- 📁 Files: this PHR only
- 🔁 Next prompts: decide portal subdomain/exposure method; optionally ADR for split deployment
- 🧠 Reflection: public route group already isolated from DB, which makes the split low-cost

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): add `output: "standalone"` and a Dockerfile when portal deployment starts
