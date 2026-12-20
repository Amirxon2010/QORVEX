# QORVEX — Architecture and Delivery Plan

## Product direction
QORVEX is a global AI-powered examination and education ecosystem. Brand promise: **The Core of Intelligence. The Future of Excellence.** Slogan: **INTELLIGENCE. WITHOUT LIMITS.**

## Repository baseline (observed)
- React 19 + TypeScript + Vite frontend.
- Supabase JS client uses browser-safe VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.
- Current app includes a home screen, a three-question local practice flow, and Supabase email/password sign-in/sign-up when environment variables are configured.
- Practice quiz is local demo content. It is not an official examination and does not persist results.
- Current UI has a dark/light theme toggle.

## Architecture decisions
1. Begin as a modular monolith. Do not introduce microservices until measured operational needs justify them.
2. Use Supabase Auth for identity, PostgreSQL for relational data, RLS for tenant data boundaries, Storage for approved media, and Edge Functions for trusted server-side operations.
3. Treat the browser as untrusted. Enforce role, organization, plan and resource authorization on the server/database. Never expose service-role keys or provider secrets in Vite variables.
4. Separate domains into identity, organizations, assessment, learning, content, analytics, credentials, billing, communications, centers, integrations and ai.
5. Use migrations for schema changes. Tenant-owned rows should carry organization scope where applicable, with explicit RLS policies and tests.
6. AI grading, proctoring signals and other high-impact outputs require human review and auditability. Model suspicion is not proof.
7. Offline assessment requires its own threat model, encrypted local persistence where appropriate, idempotent sync and conflict handling. Do not claim tamper-proof offline exams.

## Delivery phases and acceptance gates

### Phase 1 — Foundation
- [x] React/TypeScript/Vite application baseline
- [x] Responsive dark/light interface foundation
- [x] Supabase Auth client integration (requires project environment variables)
- [ ] Verify email confirmation, password recovery, session lifecycle and MFA settings against the actual Supabase project
- [ ] Profile, organization and membership schema with migrations and RLS
- [ ] Accessible authenticated application shell and role-aware navigation

### Phase 2 — Examination MVP
- [ ] Versioned question bank and content approval
- [ ] Blueprint-driven configurable stages (not hardcoded to three)
- [ ] Secure server-created exam sessions and server-validated submission
- [ ] Autosave, resume, timing and idempotent submission
- [ ] Deterministic scoring, grading review and result publication
- [ ] Unit, integration, authorization and end-to-end tests

### Phase 3 — Enterprise tenancy
- [ ] Organization, branch, membership, role and permission models
- [ ] Backend RBAC and PostgreSQL RLS
- [ ] Cross-tenant isolation tests and audit events
- [ ] Protected global administrator boundary

### Phase 4 — LMS
- [ ] Course → module → lesson → activity → assessment
- [ ] Enrollments, assignments, attendance and progress

### Phase 5 — AI Intelligence
- [ ] Server-side provider gateway and secret management
- [ ] Tutor, question authoring, translation and grading assistance
- [ ] Prompt/model versioning, quotas, cost ledger and human review

### Phase 6 — Offline-first
- [ ] PWA and service worker
- [ ] IndexedDB content and answer persistence
- [ ] Recovery, queued sync, conflict handling and server reconciliation

### Phase 7 — Analytics and credentials
- [ ] Item analysis with sample-size limitations
- [ ] Student, teacher and organization reports
- [ ] Certificate issuance, revocation and privacy-preserving verification

### Phase 8 — Commercial ecosystem
- [ ] Plan entitlements enforced server-side
- [ ] Payment provider abstraction, invoices and subscription lifecycle
- [ ] Examination centers, marketplace, APIs and webhooks

### Phase 9 — Production readiness
- [ ] Security and privacy review
- [ ] Load/performance and accessibility testing
- [ ] Backup restoration and disaster recovery exercise
- [ ] Observability, incident response and operational runbooks

## Environment
Only browser-safe Supabase URL and publishable key belong in .env.local. Never commit .env.local, service-role keys, database passwords or AI provider secrets.

## Definition of done
A module is complete only when its backend behavior, authorization, tests, observability and documentation are present. A screen or button alone is not a completed feature.