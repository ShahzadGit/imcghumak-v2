# Findings: Cloud vs. Local Hosting for IMCG Humak Student Data

> **Date:** 2026-11-12
> **Branch:** 002-apply-online
> **Type:** Exploratory analysis (no code changes)
> **Disclaimer:** This is a technical and policy analysis, not legal advice. Confirm the legal points with FDE's legal section or MoITT before committing to a hosting decision.

---

## TL;DR

- **Hosting student data on international providers:** Not illegal for private bodies today, but **not advisable**. It is most likely **non-compliant with federal policy** for a government college like IMCG Humak.
- **Local archive server:** The architecture **can support it** without a major redesign. But the proposed split (current students on cloud, graduated students local) is **inverted from a risk standpoint**.

---

## 1. Current Project Architecture

| Area | Finding | Implication |
|---|---|---|
| Stack | Next.js 15 (App Router), Prisma 6, PostgreSQL, NextAuth v5 | Fully portable. Runs anywhere Node and Postgres run |
| DB | Single Prisma datasource (`prisma/schema.prisma:10-14`). `.env` points to `localhost:5432` | No production host chosen yet, so all options are open |
| Auth | JWT session strategy (`lib/auth.ts:44-46`) | Auth doesn't hit the DB per request, which makes multi-instance deployment easy |
| Constitution | "Deployment: Vercel or self hosted" (`.specify/memory/constitution.md:120`) | Undecided |
| Student PII | `Student`: CNIC, DOB, gender, phone/WhatsApp, address, guardian name/CNIC/phone/occupation/address, board reg, prior marks (`AcademicRecord`) | **Sensitive/Confidential** class under the Cloud First Policy. Many students are **minors** (HSSC girls, about 15–18) |
| Lifecycle | `StudentStatus.GRADUATED`, `graduationDate`, `EnrollmentStatus`, `completedAt` | Archive selection criteria already exist |
| Documents | `AdmissionApplication.documents` is just `Text`. No file storage yet | Storage location for CNIC/B-form scans and photos is still undecided |

### Hidden international data flows already in the code (whatever the DB location)

- **Vercel Analytics** (`app/layout.tsx:96`): visitor telemetry goes to a US company.
- **Google OAuth** (`lib/auth.ts:117`): identity data is shared with Google.
- **Gmail SMTP** (`lib/email.ts`): student names and emails transit Google.
- **Cloudinary** (`next.config.ts`): fine for public images, **not** for student photos.
- **Vercel hosting:** Vercel has no Pakistan region (the nearest is Mumbai). If the portal runs on Vercel, all PII is *processed* in India, the EU or the US even if the DB sits in Pakistan.

---

## 2. Pakistan's Legal and Policy Landscape (as of Nov 2026)

| Instrument | Status | Relevance |
|---|---|---|
| **Personal Data Protection Bill (2023, updated "2025" draft)** | Cabinet-approved, **not enacted** by Parliament (sources up to May 2026 confirm no enacted law) | Drafts require **sensitive personal data to be stored on servers in Pakistan** and restrict cross-border transfer. **Design for it now.** Retrofitting after enactment is costly |
| **Pakistan Cloud First Policy (MoITT, 2022)** | In force; binds public-sector entities | Five data classes: Open, Public, Restricted, **Sensitive/Confidential**, Secret. "Sensitive" explicitly includes PII (names, addresses, ID numbers, phone numbers) and must go on a **Government Cloud via an accredited CSP**. The CSP accreditation criteria require **all data processing within Pakistan** except Open/Public data. MoITT began accrediting CSPs in 2026 (6 applications under assessment as of May 2026) |
| **PECA 2016 (amended 2025)** | In force (the 2025 amendment is under challenge in the Peshawar High Court) | Criminalises unauthorised access and disclosure of data. No breach-notification duty, but a breach is a criminal matter |
| **Constitution, Art. 14** | In force | Privacy right; invoked in litigation after data leaks |
| **National Data Security Policy (2023)** | Status and content not confirmed in research | Confirm with MoITT/NITB |

### The deciding factor

IMCG Humak is a **government college under the Federal Directorate of Education (FDE)**, which makes it a **public-sector entity**. The Cloud First Policy therefore applies directly, and student CNIC, address and guardian data is "Sensitive". **Hosting it on AWS, Vercel, Neon or Supabase abroad goes against federal policy.** It is not a criminal offence, but it could block official approval or adoption, and it creates personal accountability after a breach.

Additional points:

- **Data controller:** The legal data owner is the college/FDE, not the developer. If this isn't yet an officially sanctioned project, get **written authorisation from the principal/FDE** before loading real student data.
- **Foreign jurisdiction:** US providers can be compelled under the US CLOUD Act, which is a reputational risk for a girls' government college.

---

## 3. Critique of the Proposed Split (Current → Cloud, Graduated → Local)

The idea is sound in principle (hot data online, cold data on-prem), but **the risk is inverted**:

- **Current students** hold the live CNICs, phones, addresses and guardian data, and are mostly minors. This is exactly what the Cloud First Policy and the draft PDP law target.
- **Graduated students** are lower-risk. Moving them local does nothing to make a foreign cloud compliant.

The real question isn't "cloud vs. local". It's **"cloud inside Pakistan vs. outside"**. Any PII should stay in Pakistan; only the public website can go global.

---

## 4. Does the Architecture Support a Local Archive?

**Yes. The cleanest pattern needs no redesign: deploy the same codebase twice.**

```
  Internet users                         College LAN only
┌──────────────────────┐            ┌──────────────────────────┐
│ ACTIVE instance      │  archival  │ ARCHIVE instance         │
│ Next.js + Postgres   │ ─────────▶ │ same app, same schema    │
│ (Pakistan-hosted)    │  job (ETL) │ Postgres on local server │
│ current students     │            │ graduated / alumni       │
└──────────────────────┘            └──────────────────────────┘
        ▲ reference tables (programs, sessions, courses) replicated one-way
```

### What already helps

- `cuid` string IDs on Student, Enrollment, User and Application can be moved across databases without collisions.
- Lifecycle fields (`GRADUATED`, `graduationDate`, `completedAt`) give a clear archive predicate.
- Same schema on both sides, so Prisma migrations apply to both.
- JWT sessions let the archive instance run independently and offline from external services.

### Schema realities the archival job must handle

1. **Deep relation graph:** `Result → Assessment → Course / Section / AcademicSession / createdBy User` (`onDelete: Restrict`). The archive needs reference and faculty tables too, not just student tables.
2. **Autoincrement `Int` IDs** (`ProgramLevel`, `Discipline`, `Course`, `Section`, `AcademicSession`, `Assessment`, `AcademicRecord`) will collide if both DBs create rows. Make the cloud the single source of truth for reference data and replicate it one-way.
3. **Cascade deletes:** deleting a `User` wipes the `Student` and all child records (`schema.prisma:323`). The job must copy, verify, and only then delete, transactionally and with an audit log.
4. **Returning students:** IMCG offers HSSC and then ADP/BS. An archived HSSC graduate who applies for BS won't be found by the cloud's `cnic` / `boardOrUniReg` unique checks or by the profile-claim flow, which leads to duplicate identities. This needs a small "tombstone" lookup in the cloud (for example a hashed CNIC plus an archived flag) or a manual archive check.
5. **Parents with multiple children:** if one child has graduated and another is enrolled, the `Parent` and its `User` must exist in both DBs.
6. **Alumni access:** a LAN-only archive means graduates can't download transcripts remotely. That's probably acceptable (in-person service), but it should be a deliberate decision.

### Options to avoid

- A single app with two Prisma clients (cloud + local). The cloud app would need a tunnel into the college LAN, which defeats the purpose.
- Postgres logical replication with row filters. Fragile with this many relations.

---

## 5. Recommended Target Architecture

| Layer | Recommendation |
|---|---|
| Public website (no PII) | Vercel is OK (global CDN, SEO). Remove Analytics or limit it to public pages |
| Portal app + active DB | **Pakistan-hosted**: NTC/NITB Government Cloud if FDE can get access (best for compliance), or a local CSP (PTCL Smart Cloud, Jazz Garaj, Zong, Nayatel, Multinet; Sky47 opened an Islamabad DC in July 2026; Data Vault is in Karachi). Self-host via Docker, Next.js `output: "standalone"`, Nginx and Postgres |
| Archive | On-prem LAN server: Postgres + the same app; UPS/solar for load-shedding; encrypted disk; nightly encrypted backup to a second site (e.g. FDE) |
| Files (CNIC scans, photos) | Same Pakistani host (S3-compatible or disk). **Not Cloudinary** |
| Email | Moving to a local/official SMTP is cleaner, but low priority (it only carries names and links) |
| Auth | Google OAuth is acceptable (it holds only email and name), but don't make it mandatory |

**Simpler alternative:** host *everything* on-prem, including the active portal, exposed through the college's internet line or a Pakistani reverse proxy. It's the cheapest and most compliant option, but uptime then depends on the college's power, internet and IT staff, which is often the real weak point.

---

## 6. Decisions Needed

1. **Official status:** Is this sanctioned by FDE/IMCG? That decides whether the Cloud First Policy is mandatory or just strongly advised.
2. **Hosting tier:** NITB/Government Cloud, a commercial Pakistani CSP, or fully on-prem?
3. **Archive predicate:** `graduationDate + N months`? What about WITHDRAWN, EXPELLED and REJECTED applicants? What retention period applies before purge?
4. **Alumni access** to archived records: in person only, or remote?

> 📋 Architectural decision detected: data residency, hosting tier, and the active/archive split across two databases. Document it with `/sp.adr data-residency-and-archival-architecture`.

### Risks

- The PDP Bill could be enacted with localisation clauses. Migrating data later costs far more than choosing local now.
- The archival ETL is the riskiest code to write here, because cascade deletes can lose data. It needs a dry-run mode, checksums and a rollback plan.
- An on-prem server without reliable power and offsite backups is a bigger risk than any cloud.

---

## Sources

- [Global Legal Post – Pakistan data protection guide](https://www.globallegalpost.com/lawoverborders/data-protection-law-guide-1072382791/pakistan-1623790143)
- [RecordingLaw – Pakistan Data Privacy Laws (2026)](https://www.recordinglaw.com/world-laws/world-data-privacy-laws/pakistan-data-privacy-laws/)
- [Privacy International on PDP Bill](https://privacyinternational.org/news-analysis/5090/privacy-international-raises-concerns-regarding-pakistans-personal-data)
- [ProPakistani – 5 data types under Cloud First Policy](https://propakistani.pk/2022/03/14/5-data-types-and-security-arrangements-under-pakistans-cloud-first-policy/amp/)
- [MoITT – CSP Accreditation Criteria](https://moitt.gov.pk/SiteImage/Policies/AccreditationCriteriaCSP.pdf)
- [Cyber Policy Portal – Cloud First Policy text](https://database.cyberpolicyportal.org/api/files/166437741788153usg5wykge.pdf)
- [Digital Rights Monitor – Cabinet approves Cloud First Policy & PDP Bill](https://digitalrightsmonitor.pk/federal-cabinet-approves-cloud-first-policy-personal-data-protection-bill/)
- [Profit – Pakistan launches cloud provider accreditation (May 2026)](https://profit.pakistantoday.com.pk/2026/05/26/pakistan-launches-cloud-provider-accreditation-under-new-data-localization-push)
- [ProPakistani – Cloud First Policy attracts 6 providers (Feb 2026)](https://propakistani.pk/2026/02/03/govts-cloud-first-policy-attracts-6-service-providers/)
- [DLA Piper – Data Protection in Pakistan](https://www.dlapiperdataprotection.com/?c=PK)
- [The Friday Times – PECA 2025 and data protection](https://www.thefridaytimes.com/17-Mar-2025/peca-2025-digital-governance-or-a-missed-opportunity-for-data-protection)
- [NCHR Report on PECA 2025 Amendments](https://nchr.gov.pk/wp-content/uploads/2026/02/NCHR-Report-on-PECA-and-the-2025-Amendments-Act.pdf)
- [Tribune – PECA amendments challenged in PHC](https://tribune.com.pk/story/2534484/peca-amendments-challenged-in-phc)
- [Dawn – Sky47 data centre Islamabad](https://www.dawn.com/news/2018057)
- [DCD – Sky47 8.5MW data center](https://www.datacenterdynamics.com/en/news/pakistani-operator-sky47-inaugurates-85mw-data-center-in-islamabad/)
- [Chinook Strategy – Sovereign cloud in Pakistan](https://blog.chinookstrategy.com/local-cloud-pakistan-sovereign-digital-economy/)
- [Data Vault Pakistan](https://datavault.com.pk/)
- [Result.pk – IMCG Humak listing](https://www.result.pk/colleges/islamabad-model-college-for-girls-humak-fa-islamabad.html)
- [Wikipedia – Federal Directorate of Education](https://www.wikipedia.com/wiki/Federal_Directorate_of_Education)

---
---

# Addendum (2026-11-12): Full On-Prem Hosting and Pakistani-Cloud-Only Option

**Short answers:**

- **Full on-prem:** Technically feasible with the current stack. Operationally risky: power, internet uplink and IT staffing become the bottleneck.
- **Pakistani cloud only (no local archive):** **Yes. It is sufficient and recommended.**

---

## A1. Full On-Prem Hosting

### Will users face speed or accessibility issues?

| User | Experience | Why |
|---|---|---|
| Staff/faculty on campus LAN | Excellent, faster than any cloud | Direct LAN path, no internet hop |
| Students at home (Islamabad fibre/4G) | Usually fine | Geographically close |
| Applicants during admission season | **Can be slow** | All remote traffic shares the college's **upload** bandwidth |

The bottleneck is the **college's upstream bandwidth**, not the app or the server. A typical business fibre line has about 20–100 Mbps upstream, often asymmetric. A Next.js first page load is about 1–2 MB. A few hundred concurrent applicants near a deadline will saturate the line, while normal days are fine.

### "We won't need hosting" isn't quite true

You still need:

- A business internet line with a **static IP** (or a tunnel).
- A domain and TLS certificate (Let's Encrypt is free).
- An **online UPS plus generator/solar**. Every load-shedding cut takes the portal down.
- A **secondary ISP** for failover.
- **Offsite encrypted backups**, so a fire or theft at the college doesn't destroy the records.
- Someone accountable for patching, monitoring and restarting after outages.

Costs shift from hosting fees to capital expenditure plus staff time.

### Architecture

```
 Remote users ──Internet──▶ ISP business line (static IP)
                                   │
                         Firewall (OPNsense/pfSense)
                                   │
 LAN users ─(split DNS)──▶  Reverse proxy: Caddy/Nginx (TLS, gzip, rate limit)
                                   │
                ┌──────────────────┴──────────────────┐
                │ Server (Docker Compose)             │
                │  • Next.js (output: "standalone")   │
                │  • PostgreSQL 16 (encrypted disk)   │
                │  • File storage (disk or MinIO)     │
                │  • Uptime Kuma (monitoring)         │
                └──────────────────┬──────────────────┘
                     Nightly pg_dump → NAS + encrypted copy offsite (FDE)
        Power: online UPS + generator/solar  |  Secondary ISP for failover
```

**Hardware:** one server is plenty for a single college (about 1–3k students): 8 cores, 32 GB RAM, 2× SSD in RAID 1.

### Feasibility with the current stack

Nothing is tied to Vercel except one package.

| Tool | Self-host? | Note |
|---|---|---|
| Next.js 15 (middleware, server actions, ISR) | ✅ | `next start` or `output: "standalone"` |
| `next/image` optimisation | ✅ | Install `sharp` |
| NextAuth v5 | ✅ | `AUTH_URL` / `AUTH_TRUST_HOST` already configured |
| Prisma + PostgreSQL | ✅ | — |
| nodemailer, Google OAuth | ✅ | Outbound internet only |
| `@vercel/analytics` | ❌ | Silently no-ops off Vercel; remove it |

**Tunnel caveat:** Cloudflare Tunnel removes the need for a static IP and adds DDoS protection, but Cloudflare terminates TLS. PII would then transit a foreign provider again, which defeats the reason for going on-prem.

**Verdict:** Feasible, but the risk is operational rather than technical. It works well for LAN staff and is fragile for public admissions. If chosen, keep the public website on Vercel and put only the portal on-prem.

---

## A2. Pakistani-Cloud-Only (No Local Archive)

**Yes. It is sufficient and recommended.**

- **Compliance:** data stays in Pakistan under Pakistani jurisdiction, which satisfies the Cloud First Policy and the draft PDP localisation clauses.
- **Simplicity:** one database removes all six cross-database problems listed in Section 4 (ID collisions, returning students, duplicated parents, cascade deletes, and so on).
- **Archive inside the cloud:** keep graduated students in the same DB behind role-restricted access, or move them to a separate `archive` Postgres schema in the same DB (Prisma `multiSchema`).
- **Keep one local copy, as a backup only:** an encrypted nightly `pg_dump` to a disk at the college (3-2-1 backup rule). That's backup hygiene, not a second system to run.
- **Same deployment as on-prem:** PK providers are mostly IaaS (VMs), so the Docker Compose design above runs there unchanged. The cloud vs. on-prem choice stays reversible.

**Trade-off:** there is little PaaS (nothing like Vercel or Neon). You or a vendor manage the VMs, Postgres, patching and backups.

### Top 5 Pakistani Cloud Providers

| # | Provider | Data centres | Certifications (claimed) | Fit |
|---|---|---|---|---|
| 1 | **PTCL Smart Cloud** | Two Tier-3 DCs in Pakistan; Lahore DC has Uptime Tier-III design cert (2021) | Tier-3; PCI-DSS (2018, may have lapsed) | **Strong.** "Preferred partner for public sector"; state-linked, which eases government procurement. Legacy VPS from about $50/mo |
| 2 | **Jazz Garaj** | Jazz Digital Park, **Islamabad** (TIA-942 Rated-3) + Lahore | ISO 27001; aligning to ISO 27017/27018 | **Strong.** Islamabad DC means low latency for students; marketed for "data independence" |
| 3 | **Zong Z SAIS Cloud** | Tier-III DC at Zong HQ, **Islamabad**; reportedly Lahore | Tier-III; no ISO claim found | **Good.** Containers, e-governance bundles, "all data hosted locally" |
| 4 | **Nayatel Cloud** | Islamabad-based; OpenStack public cloud | Not stated | **Good on budget.** Self-service, PKR billing, pay-as-you-go, object storage; aimed more at SMEs than government |
| 5 | **Multinet Cloud** | Tier-3 DCs in Karachi, Lahore, Islamabad | ISO 27001, ISO 27017 | **Good.** Strongest certifications on paper; DRaaS/BaaS |

**Alternates:** Wateen (PaaS), Sky47 (new 8.5 MW Islamabad DC, July 2026), Data Vault (Karachi; not applied for accreditation).

**Caveats:**

- **No official approved list yet.** MoITT hasn't published its accredited-provider list (6 applications under assessment as of May 2026). Ask each provider for its accreditation status in writing.
- **Certifications are mostly self-reported or from older press.** Request current certificates.
- **No current managed-service pricing was found.** Ask for PKR quotes.

**Starting spec to quote:**

- App VM: 4 vCPU, 8 GB RAM.
- DB VM: 4 vCPU, 16 GB RAM, 200 GB SSD.
- About 100 GB object storage for documents.
- Daily snapshots, a static IP, and a 99.9%+ uptime SLA.

### Recommendation (in order)

1. **Best:** PTCL or Jazz Garaj, with the public site on Vercel and an encrypted nightly backup at the college. Ask FDE/NITB about Government Cloud access first.
2. **Budget:** Nayatel, with the same pattern.
3. **Only with reliable power, a secondary ISP and IT staff:** full on-prem.

> 📋 Architectural decision detected: PK cloud vs. on-prem hosting, and in-DB archive vs. a separate local DB. Document it with `/sp.adr data-residency-and-hosting`.

### Addendum Sources

- [Profit – Cloud provider accreditation launched (May 2026)](https://profit.pakistantoday.com.pk/2026/05/26/pakistan-launches-cloud-provider-accreditation-under-new-data-localization-push)
- [ProPakistani – Cloud First Policy attracts 6 providers](https://propakistani.pk/2026/02/03/govts-cloud-first-policy-attracts-6-service-providers/)
- [Dawn – MoITT registering cloud providers](https://www.dawn.com/news/amp/2003294)
- [PhoneWorld – 5 Best Cloud Providers in Pakistan 2025-26](https://www.phoneworld.com.pk/5-best-cloud-service-providers-in-pakistan-2025-26-updated-list/)
- [PTCL Smart Cloud Services](https://ptcl.com.pk/Home/PageDetail?ItemId=434&linkId=1016)
- [PTCL Smart Cloud Pricing](https://ptcl.com.pk/Home/PageDetail?ItemId=436)
- [ProPakistani – PTCL Smart Cloud certifications](https://propakistani.pk/2018/01/10/ptcl-smart-cloud-certified-international-security-standards/)
- [Nation – PTCL Tier-III Uptime certification](https://www.nation.com.pk/18-Nov-2021/ptcl-achieves-tier-iii-certification-from-uptime-institute-for-its-commercial-data-centre)
- [GarajCloud FAQ](https://garajcloud.com/Home/FAQs)
- [Intelligent Data Centres – Jazz launches Garaj](https://www.intelligentdatacentres.com/2022/02/15/jazz-launches-cloud-platform-garaj-to-ensure-pakistans-data-independence/)
- [INP – Zong Tier-III data center Islamabad](https://www.inp.net.pk/news-detail/pak-china/zong-inaugurates-pakistans-tier-iii-certified-data-center-in-islamabad)
- [Nayatel – Self-Service Cloud](https://nayatel.com/blog/self-service-cloud-pakistan)
- [Nayatel Web Hosting](https://nayatel.com/cloud/hosting/web-hosting)
- [Chinook Strategy – Sovereign cloud Pakistan](https://blog.chinookstrategy.com/local-cloud-pakistan-sovereign-digital-economy/)
- [Dawn – Sky47 Islamabad data centre](https://www.dawn.com/news/2018057)
- [Data Vault Pakistan](https://datavault.com.pk/)

---
---

# Addendum 2 (2026-11-12): Service Selection and Pricing — Nayatel vs. Sky47 vs. PTCL

**Short answer:** Only **Sky47** publishes real prices (USD, via its public pricing calculator). **Nayatel** and **PTCL** give VM and database prices only by quote, so a standard quote request is included below.

## B1. What the Project Needs

| # | Item | Why | Size for one college |
|---|---|---|---|
| 1 | **One virtual server (VM)** | Runs Next.js in Docker, with Caddy for HTTPS | 2 vCPU, 8 GB RAM, 50–100 GB SSD, Ubuntu |
| 2 | **PostgreSQL database** | Student data | Managed (provider handles patching, backups, failover) **or** self-installed on a second VM |
| 3 | **Object storage (S3)** | CNIC scans, photos, admission documents | 50–100 GB to start |
| 4 | **Public IP** | So users can reach the portal | 1 |
| 5 | **Backup service** | Daily backups at the provider | about 100–200 GB |
| 6 | *Optional:* WAF / DDoS protection | Protection during admission season | Add later if needed |

**What the service names mean:**

- **VPS:** a fixed-size rented server. Simple, and enough for this project.
- **IaaS:** build your own servers, private network and storage, and add managed databases. More flexible, and also enough.
- **DBaaS / managed database:** PostgreSQL run by the provider. Less work for you.

**Not needed:**

- **Colocation:** housing your own physical server in their building.
- **GPU / NPU:** for AI workloads.
- **Kubernetes / Container Engine:** far too big for one app.
- **Shared web hosting:** can't run a Next.js server properly.

## B2. What to Order From Each Provider

| Need | **Nayatel** | **Sky47** | **PTCL Smart Cloud** |
|---|---|---|---|
| Server | **VPS** (or **IaaS** for a private network). Skip "Cubes"; it's a container platform with no published details | **Compute Engine → General Purpose** | **Smart Cloud IaaS** (custom virtual server) |
| Database | **PostgreSQL DBaaS**: daily backups, automatic failover, TLS, encryption at rest | **Managed Data Services → RDS for PostgreSQL** | Not offered; install PostgreSQL yourself on a VM |
| File storage | **S3 Storage** | **Storage → Object Storage** | Not listed; ask them |
| Public IP | Comes with the VPS/IaaS (confirm) | **Networking → Elastic IP** | Ask them |
| Backup | Built into the VPS (details not published) | **Backup & DR → HCS Backup Recovery** | **DRaaS** / backup (ask) |
| Security add-ons | WAF, Anti-DDoS | Cloud Security (WAF, firewall, key management) | DDoS protection, encrypted tunnels |
| Data centre | "Hosted in Pakistan", Tier-3 | New Islamabad site (opened July 2026) | Karachi + Lahore, Tier-3 |
| Certifications | None published | None published; describes a "Tier III/IV ecosystem" being built | **ISO 27001, ISO 27017, PCI-DSS 3.2** (strongest) |

## B3. Price Comparison (Same Setup at Each Provider)

**Sky47** prices come from its public pricing calculator and are **in USD per month, before tax**:

| Item | Lean setup (you install PostgreSQL) | Managed-database setup |
|---|---|---|
| App server | 4 vCPU / 16 GB, runs app + DB: **$63** | 2 vCPU / 8 GB: **$32** |
| Boot disk | 100 GB: **$10** | 50 GB: **$5** |
| PostgreSQL | (on the same server) | RDS Small, 2 vCPU / 4 GB: **$110** + SSD option **$10** + 100 GB × $0.10 = **$130** |
| Object storage, 100 GB | **$2** | **$2** |
| Public IP | **$4** | **$4** |
| Backup, 100 / 200 GB | **≈$6** | **≈$11** |
| **Total per month** | **≈ $85** | **≈ $184** |

Other Sky47 rates for reference: managed PostgreSQL Medium (4 vCPU / 8 GB) $220; Large (8 / 16) $440; block storage $0.10/GB; object storage $0.02/GB; backup $0.057/GB; DDoS-protected bandwidth $8 per Mbps; WAF from $850 per 100 Mbps (too expensive for this project).

**Side by side:**

| | **Nayatel** | **Sky47** | **PTCL** |
|---|---|---|---|
| Server (2 vCPU / 8 GB) | Quote only (visible after signing up at cloud.nayatel.com) | **$32/mo** | Quote only (an old price page started at about $50/mo; ignore it now) |
| Managed PostgreSQL | Quote only | **$110–220/mo** | Not offered |
| Object storage, 100 GB | **PKR 1,500/mo** (PKR 15 per GB) | **$2/mo** | Quote only |
| Currency | **PKR** ✅ | USD ⚠️ (exchange-rate risk; government purchasing usually prefers PKR) | Usually PKR for enterprise customers |
| Estimated total | Get a quote | **$85–184/mo** | Get a quote |

## B4. Quote Request (Send the Same Spec to Nayatel and PTCL)

> Requesting a monthly PKR quote (with taxes) for a government college web portal, all data hosted in Pakistan:
> 1. VM: 2 vCPU, 8 GB RAM, 100 GB SSD, Ubuntu 22.04/24.04, 1 public IP
> 2. Managed PostgreSQL 16: 2 vCPU, 4–8 GB RAM, 100 GB SSD, daily backups, 7–30 day retention (or a second VM of the same size if not offered)
> 3. 100 GB S3-compatible object storage
> 4. Daily VM snapshots / backup (100–200 GB)
> 5. Please confirm: uptime SLA, data-centre city and tier, ISO 27001 status, **MoITT Cloud First Policy accreditation status**, data-transfer charges, and support hours.

## B5. Assessment

- **Sky47:** cheapest *published* prices and has managed PostgreSQL. But it's new, prices are in USD, and it has no published certifications.
- **PTCL:** strongest certifications and the most government-friendly, but no managed database, so you run PostgreSQL yourself.
- **Nayatel:** PKR billing, managed PostgreSQL with failover, Islamabad-based support. A good middle option, but the price is unknown until quoted.

Decide once all three quotes for the same spec are in. Sky47's ~$85–184/month is the figure to compare against.

### Addendum 2 Sources

- [Nayatel Cloud](https://nayatel.com/cloud)
- [Nayatel IaaS](https://nayatel.com/cloud/compute/IAAS)
- [Nayatel VPS](https://nayatel.com/cloud/compute/VPS)
- [Nayatel Cubes](https://nayatel.com/cloud/compute/Cubes)
- [Nayatel PostgreSQL DBaaS](https://nayatel.com/cloud/hosting/postgresql-dbaas)
- [Nayatel S3 Storage](https://nayatel.com/cloud/storage/s3-object-storage)
- [Nayatel Web Hosting](https://nayatel.com/cloud/hosting/web-hosting)
- [Sky47 Services](https://sky47.com.pk/services)
- Sky47 pricing calculator data: `admin.sky47.com.pk/wp-json/wp/v2/cloudservice`
- [PTCL Smart Cloud](https://ptcl.com.pk/Home/PageDetail?ItemId=434&linkId=1016)
- [TechJuice – PTCL Smart Cloud](https://www.techjuice.pk/ptcl-visualizes-digital-pakistan-by-providing-smart-cloud-solutions-hosted-in-its-rated-3-certified-data-centers/)
- [Wateen – virtualization packages](https://wateen.com/?p=149398)
- [Nation Bytes – Nayatel hosting plans](https://nationbytes.pk/nayatel-affordable-web-hosting-pakistan)

---

## 7. Addendum (2026-11-13): Interim Split Deployment (Public on Vercel, Portal on Local Server)

**Question:** Can development continue on the assumption that the public site stays on Vercel while the portal runs on a local server first, with a possible later move to a (Pakistani) cloud server?

**Answer: Yes.** It matches the target architecture in §5, and the codebase already supports it.

### Verified facts

- `app/(public)/*` has **no Prisma or `auth()` imports**, so the public site can be deployed with no database connection and no PII.
- The stack (Next.js, Prisma, Postgres, NextAuth with JWT sessions) is portable. Moving local → cloud VM is a lift-and-shift.

### Deployment shape: one codebase, two deployments

| | Vercel | Local server (later a PK cloud VM) |
|---|---|---|
| Serves | Public pages only | Login, signup, dashboard, apply-online, `/api/auth` |
| Domain | `imcghumak.edu.pk` | e.g. `portal.imcghumak.edu.pk` |
| Database | None | Postgres |
| Runtime | Standard Vercel build | `output: "standalone"` + Docker + Nginx |

An env flag (e.g. `DEPLOY_TARGET=public|portal`) in the middleware redirects `/login`, `/signup` and `/dashboard/*` on the Vercel deployment to the portal domain, so no portal code runs on Vercel.

### Development guardrails (apply from now on)

1. **Public pages stay DB-free.** Any future dynamic public content (news, faculty) must be static/ISR or come from a public-only source. Vercel must never get `DATABASE_URL`.
2. **The apply-online form lives on the portal host.** It collects CNIC and guardian data. The public site only links to it.
3. **No Vercel-only APIs in portal code.** That rules out Blob, KV, Edge Config, Vercel Cron and edge-only runtime code. File uploads go through a storage adapter (local disk now, S3-compatible later).
4. **All environment-specific values come from env vars:** `DATABASE_URL`, `AUTH_URL`, storage path and SMTP.
5. **Auth on the portal domain:** `AUTH_URL` and the Google OAuth redirect URI point to the portal subdomain.

### Deferred implementation items (do them close to go-live, not now)

- [ ] `output: "standalone"` in `next.config.ts`
- [ ] `Dockerfile` + `docker-compose.yml` (app, Postgres, Nginx)
- [ ] `DEPLOY_TARGET` middleware redirect
- [ ] Storage adapter for application documents

### Operational risks of the local phase

- **Exposure:** a public portal needs a static IP or a tunnel (e.g. Cloudflare Tunnel), TLS and the subdomain DNS.
- **Uptime:** load-shedding or an internet outage takes the portal down, which is worst during admission season. Plan for a UPS and a backup line.
- **Backups:** set up automated, encrypted, offsite backups **before** any real student data goes in.

> 📋 Architectural decision detected: split deployment (public on Vercel, portal self-hosted). Document with `/sp.adr split-deployment-public-vercel-portal-selfhosted`.
