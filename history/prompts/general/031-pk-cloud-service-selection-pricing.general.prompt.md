---
id: 031
title: PK Cloud Service Selection and Pricing
stage: general
date: 2026-11-12
surface: agent
model: claude-opus-5-5
feature: none
branch: 002-apply-online
user: ShahzadGit
command: none (free-form exploratory prompt)
labels: ["hosting", "pricing", "nayatel", "sky47", "ptcl", "iaas", "dbaas"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/general/031-pk-cloud-service-selection-pricing.general.prompt.md
tests:
 - none (exploratory, no code changes)
---

## Prompt

https://nayatel.com/cloud
https://sky47.com.pk/services
PTCL

Explore the above options. Visit their respective pages. What Service i need for my project specifically, as they list different ones like Iaas, VPS, etc. What exaclty service i need from them respectively. and make pricing comparison as....

## Response snapshot

- Needed services: 1 VM (IaaS/VPS, about 2 vCPU/8 GB, Ubuntu) for Next.js + Caddy in Docker; PostgreSQL (managed DBaaS, or self-managed on a second VM); S3 object storage for documents; a public IP; a backup service. Not needed: colocation, GPU/NPU, Kubernetes/container engine, shared web hosting.
- Mapping: Nayatel = IaaS or VPS + PostgreSQL DBaaS + S3 Storage; Sky47 = Compute Engine (General Purpose) + Managed Data Services (RDS for PostgreSQL) + Object Storage + Networking (Elastic IP) + Backup (HBR); PTCL = Smart Cloud IaaS (custom VMs) + DRaaS/backup.
- Pricing: Sky47 publishes USD/month rates via its calculator API (GP 2vCPU/8GB $32, 4/16 $63; RDS PG Small $110, Medium $220; block $0.10/GB; object $0.02/GB; EIP $4; backup $0.057/GB). Estimates: lean about $85/mo, managed-DB about $184/mo. Nayatel publishes only S3 at PKR 15/GB/mo; VM/DBaaS prices are behind the portal login or by quote. PTCL is quote-only (legacy VPS from about $50/mo, 2018-era).

## Outcome

- ✅ Impact: Clarified exact services to buy; produced a partial price comparison (Sky47 actual, Nayatel/PTCL quote-based).
- 🧪 Tests: none
- 📁 Files: this PHR only
- 🔁 Next prompts: request quotes from Nayatel/PTCL with the standard spec; append the comparison to FindingsOnCloudOrLocal.md if the user wants
- 🧠 Reflection: Sky47's site is a SPA; pricing came from its public WordPress calculator API (admin.sky47.com.pk/wp-json/wp/v2/cloudservice).

## Evaluation notes (flywheel)

- Failure modes observed: Nayatel and PTCL don't publish VM pricing publicly; the user's prompt was truncated ("pricing comparison as....").
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): Send an identical spec quote request to all three providers.
