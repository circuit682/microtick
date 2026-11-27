# MicroTick — Engineering Handoff

**Baseline date:** 27 November 2026  
**Repository:** `microtick`  
**Branch:** `main`  
**Baseline commit:** `68e84d7` — `feat(customer): implement OTP request form`  
**Document location:** `docs/HANDOFF.md`  
**Status:** Draft, pending review and commit  
**Current milestone:** P0 — Engineering handoff  
**Next milestone:** P1 — PhoneNumber integration

> This downloadable edition reconstructs the earlier handoff from the inspected evidence. It is a consolidated edition, not a verbatim export of the earlier chat response. No application code was changed or tests rerun in preparing it.

## 1. Purpose and evidence hierarchy

MicroTick is an existing production-oriented codebase under active TDD development. Continue the established project rather than redesigning it. The repository is the source of truth; this handoff is its interpretation within the inspected scope.

Use current executable source, composition, configuration and schema first; verified runtime and test results second; Git history third; ADRs and documentation fourth; historical discussions last. Distinguish implemented, verified, historical, proposed and unverified behaviour. Resolve discrepancies by inspection. Passing tests establish conformity to tested expectations, not production readiness.

## 2. Project overview

MicroTick powers Wamacani WiFi, a payment-first hotspot billing and internet access management platform for affordable connectivity in Kenya. Separate customer authentication, commercial transactions and network access. Objectives include OTP authentication, plan discovery and purchase, mobile payment, customer ownership, hotspot provisioning, usage accounting, expiry and customer visibility.

A historical test example is Quiky: KES 5 (500 minor units), 30 minutes, USAGE consumption, SESSION access, Residential service. This is not evidence of a seeded or available production plan. Pricing, durations and plan configuration remain business decisions.

## 3. Engineering principles

Follow the Engineering Handbook: domain-first, strict TypeScript, small reviewable changes, explicit invariants, application ports, infrastructure adapters and composition roots. Keep domain independent of frameworks and providers. Avoid speculative CQRS, event sourcing, mediators, generic repositories, domain events, specification patterns and DI frameworks. Introduce dependencies only when justified.

Workflow: requirement → specification → ADR if necessary → test plan → Red → Green → Refactor → regression checks → review → commit. Inspect existing source, tests, callers, persistence and boundaries before changing behaviour. Confirm Red fails for the intended reason; implement minimum Green; refactor only within scope. Separate test files from execution code. Preserve historical ADRs and supersede rather than rewrite decisions.

## 4. Repository baseline

Last verified clean and synchronized `main` / `origin/main`:

```text
68e84d7 feat(customer): implement OTP request form
8a3ea3a feat(customer): initialize API client and React test infrastructure
428891a chore(tooling): pin pnpm to 11.22.0
04725be feat(domain): introduce Kenyan PhoneNumber value object
b50798b fix(payment): attribute confirmed purchases to the customer, not the payer's phone
253de5d feat(session): decouple session hygiene from RouterOS, fix startup resilience, rename the poller
aacbdc6 feat(session): automate expiry of expired and dormant sessions
912ac34 fix(session): cap session lifetime at 30 days server-side
1a82bf6 fix(otp): consume challenges on successful verification
751b7b7 feat(auth): enforce session status on every authenticated request
3e7fc58 fix(purchase,plan): persist serviceLevel instead of discarding it on save
```

Condensed structure (not exhaustive):

```text
microtick/
  apps/api/
    prisma/schema.prisma
    prisma/migrations/
    prisma.config.ts
    src/{application,composition,config,domain,http,infrastructure,shared}/
    src/index.ts
    src/server.ts
    tests/
    package.json
    tsconfig.json
    vitest.config.ts
  apps/customer/
    src/customerApi.ts
    src/RequestOtpForm.tsx
    tests/customerApi.test.ts
    tests/RequestOtpForm.test.tsx
    tests/setup.ts
    package.json
    tsconfig.json
    vitest.config.ts
  docs/
  infrastructure/docker/docker-compose.yml
  README.md
  PROJECT_TREE.txt
  package.json
  pnpm-lock.yaml
  pnpm-workspace.yaml
  tsconfig.base.json
```

Do not rely on PROJECT_TREE.txt without checking current tracked files. Workspace packages are `@microtick/api` and `@microtick/customer`, with `apps/*` workspace glob.

## 5. Technology stack

Node 24.14.0 and pnpm 11.22.0 locally verified. Root private ESM workspace, strict TypeScript ES2023 / NodeNext. API manifests: TypeScript ^7.0.2, Fastify ^5.10.0, Prisma and @prisma/adapter-pg ^7.9.0, pg ^8.22.0, Zod ^4.4.3, jose ^6.2.9, Vitest ^4.1.10, @fibercom/routeros-api ^2.0.0, africastalking ^0.8.3, ulid ^3.0.2, tsx ^4.23.0. PostgreSQL 17 in local Docker. IntaSend active payment provider; Africa's Talking default SMS provider.

Customer manifests: React/React DOM ^19.3.0, Vite ^8.3.4, @vitejs/plugin-react ^6.1.2, TypeScript ^7.0.2, Vitest ^4.1.10, jsdom ^30.1.2, Testing Library React ^16.3.3, user-event ^14.6.7, jest-dom ^7.0.1. These are manifest ranges, not independently verified installed versions.

Use pnpm only. Exact pin 11.22.0 resolved previous 11.12.0 manager installation failure. Combined workspace frozen lockfile verification passed; isolated tooling commit not independently installed from clean checkout. Lockfile has two YAML documents; preserve both.

## 6. Code conventions

Preserve strict, noImplicitAny, noImplicitOverride, noUncheckedIndexedAccess, exactOptionalPropertyTypes, forceConsistentCasingInFileNames and isolatedModules. Use established ESM `.js` imports and aliases `@domain`, `@application`, `@infrastructure`, `@shared`, `@http`, `@config`, `@composition`, `@generated`. Prefer public domain barrel. Lowercase folders are handbook convention, but existing domain folders mix PascalCase and lowercase; do not rename wholesale. PascalCase classes, Props suffix, Given–When–Then tests, framework-independent error codes and metadata.

## 7. Architecture

Customer UI (integration pending) → Fastify HTTP controllers → application use cases → domain and application ports. Infrastructure implements ports for PostgreSQL, IntaSend, Africa's Talking and RouterOS. Composition roots construct dependencies.

Domain: Money, PhoneNumber, Plan, Purchase, Customer, PaymentIntent, InternetAccess, NetworkIdentity, NetworkProfile, Session, Validity, ServiceLevel, ConsumptionPolicy, AccessMethod, AuthenticationMethod. Application contexts: access, auth, customer, identity, otp, payment, plan, purchase, session, ports. Infrastructure includes Prisma repositories, JWT, HMAC OTP hashing, secure generators, ULIDs, AES-256-GCM encryption, RouterOS client and payment adapters.

Inspect `apps/api/src/composition/{access,auth,customer,identity,otp,payment,session}.ts` and `composition/infrastructure/intaSend.ts` before deciding which adapters are active. Memory repositories are intended for testing; inspected runtime uses Prisma. Express references are historical.

## 8. Local environment

Windows 11, Windows PowerShell 5.1, repository `C:\Users\me\Favorites\microtick`. Docker Desktop previously failed with `hypervisorlaunchtype Off`; restoring automatic startup and rebooting resolved it. Local container `microtick-postgres` was healthy on port 5432. Compose uses postgres:17, named postgres_data volume, restart unless-stopped and pg_isready healthcheck. Development credentials and exposed port are not production configuration.

PowerShell 5.1 does not support `utf8NoBOM` encoding option. Use `[System.IO.File]::WriteAllLines($Destination, [string[]]$Content, [System.Text.UTF8Encoding]::new($false))` when needed. Use filesystem objects and `-LiteralPath` for Unicode filenames.

## 9. Environment configuration

Source: `apps/api/src/config/env.ts`. Required getters validate lazily. Secret keys decode to 32 bytes; strict Base64 syntax validation is not established.

| Variable | Purpose/default |
|---|---|
| DATABASE_URL | PostgreSQL connection |
| PORT | 3000 |
| INTASEND_PUBLISHABLE_KEY | Checkout credential |
| INTASEND_BASE_URL | Provider base URL |
| APP_HOST | Application host |
| PAYMENT_REDIRECT_URL | Checkout redirect |
| OTP_PROVIDER | Declared, not used for provider selection in inspected composition |
| OTP_PROVIDER_USERNAME | SMS username |
| OTP_PROVIDER_API_KEY | SMS credential |
| OTP_PROVIDER_SENDER_ID | Optional |
| OTP_HASH_SECRET | Base64 32-byte key |
| JWT_SECRET | Base64 32-byte key |
| JWT_ISSUER | Token issuer |
| JWT_AUDIENCE | Token audience |
| NETWORK_IDENTITY_ENCRYPTION_KEY | Base64 32-byte key |
| ROUTEROS_HOST | Router address |
| ROUTEROS_USERNAME | Router account |
| ROUTEROS_PASSWORD | Router credential |
| ROUTEROS_PORT | 8728 |
| ROUTEROS_TIMEOUT | 5 |
| ROUTEROS_TLS | false; true only literal true |

No tracked sanitized .env.example identified. Never commit secrets or include them in diagnostic snapshots. `apps/api/src/infrastructure/database/prisma.ts` logs `Runtime DATABASE_URL:` and the connection URL. Remove through focused security change before live testing; assess rotation if real credentials were exposed.

## 10. Runtime lifecycle

`src/index.ts` constructs Fastify server and listens on 0.0.0.0, PORT default 3000. `createServer(otpDeliveryProvider?, routerOsClient?)` supports injected adapters. On ready, independent session hygiene starts at 60-second interval. RouterOS connection is attempted; on success access poller starts at 1-second interval. Initial failure is logged without preventing startup; no automatic retry in inspected startup path. On close stop pollers and close router.

Access poller processes active and completed intervals, records usage, expires access and activates from RouterOS. Session hygiene expires time-based and dormant sessions. No health/readiness or CORS registration identified. API has no dedicated start/dev/build scripts. Verify actual startup procedure and alias resolution outside Vitest before P5; do not invent commands.

## 11. Domain status

Money: immutable nonnegative finite integer minor units; no separate currency field or explicit serialization method; safe integer enforcement not established. Arithmetic, comparisons, equality, zero and invalid construction tests exist. Historical currency descriptions and Red-phase test plan are outdated.

PhoneNumber: `apps/api/src/domain/PhoneNumber/PhoneNumber.ts`, exported via @domain; canonical `254XXXXXXXXX` without plus. Accepts 07/01 mobile structures, bare national numbers, +254/254/00254, spaces/hyphens and redundant zero after country code. Structural validation only. Potential permissive prefix combinations (+712345678, +0712345678, 00712345678, +00254...) require explicit contract review. 29 focused tests passed. No inspected integration call sites.

Customer: id and phoneNumber strings, trim and reject empty on create; reconstitution preserves persistence. Exact string uniqueness/lookup means equivalent representations can be separate identities.

Plan: name, price, validity, consumption policy, service level, access method, active status. Create/find use cases exist; no registered listing endpoint. Purchase records plan snapshot and payment/customer/network identity associations. Ownership comes from authenticated customer, not payer phone.

PaymentIntent: id, customerId, planId, Money amount, payer phone, reference, status. CREATED → PENDING → COMPLETED or FAILED; transitions enforce state, not external settlement.

NetworkIdentity: generated hotspot username and credential, HOTSPOT method, customer association, encrypted persistence. InternetAccess: GRANTED, PROVISIONING, ACTIVE, EXPIRED, REVOKED, FAILED; grant, activation, usage and expiry use cases. Physical enforcement and recovery not verified in this audit. Authentication Session is distinct from hotspot sessions, purchased access and network credentials.

## 12. Authentication

OTP creation generates a six-digit code, hashes challenge ID/code, persists challenge before delivery, expires in five minutes, returns metadata without code. Africa's Talking default delivery adapter passes phone directly and checks recipient status Success. OTP_PROVIDER getter does not select adapter. Injected provider supported.

Verification rejects missing, consumed, mismatched phone, expired or invalid hash, then persists consumedAt. Repository read and unconditional upsert are separate; concurrent replay is a code-derived risk requiring reproduction and atomic consume-if-unused semantics. Rate limiting, resend/invalidation, attempt limits, enumeration resistance and SMS abuse prevention not established.

AuthenticateCustomer verifies latest challenge by exact phone (ordered by expiresAt descending), then finds existing customer, creates session and issues JWT. Missing customer explicitly rejected in existing tests, even after successful verification. Decide automatic registration after successful OTP (proposed) versus separate provisioning; do not silently change contract.

Frontend sequence: POST /otp/challenge → POST /auth/authenticate. Do not call /otp/verify first; successful standalone verification consumes the challenge.

## 13. PhoneNumber integration (P1)

Normalize consistently at customer creation/lookup, OTP creation/verification/authentication, persistence and payment boundaries. CustomerMapper preserves stored strings; Prisma customer and OTP lookups match exact strings. Frontend sends raw input. PaymentIntent stores payer string. Africa's Talking passes raw phone to provider. Internal canonical value proposed to remain 254XXXXXXXXX; verify provider-specific plus-sign requirements separately.

Before migrating data, inspect legacy records, invalid values and canonical collisions; establish explicit resolution policy, preserve identifiers and associations, back up and test in isolation. Never silently merge customers. Preserve customer/payer separation. Avoid intermediate changes that leave OTP creation and verification incompatible. Existing Customer tests expect raw local phone; update contracts deliberately, not incidentally.

## 14. Authentication sessions

Maximum lifetime 30 days; client supplies expiry, server rejects longer. Dormancy threshold 15 days, measured from later of session creation and latest purchase; ACTIVE sessions only. Fresh login resets dormancy reference. Poller scans sessions and queries purchases per active session; scaling unverified.

Middleware verifies Bearer token, loads session and requires ACTIVE, checks route customerId against claims. It does not itself compare session.customerId to claims or session expiry timestamp; inspect JWT and session contracts before hardening. Browser token persistence and logout decisions remain open.

## 15. Payment processing

IntaSend selected by active composition; TinyPesa and FakePaymentGateway exist but remaining consumers unverified. `application/plan/PurchasePlan.ts` validates active plan and initiates payment. `application/purchase/PurchasePlan.ts` separately constructs/persists purchase from existing identifiers and plan; inspect consumers before renaming/removing.

InitiatePayment saves intent, requests provider checkout, updates provider reference and URL. IntaSendGateway POSTs to `/api/v1/checkout/` with publishable key and returns checkout ID/URL. Checkout creation is not settlement.

**Critical confirmed defect:** public webhook accepts reference only. ReceivePaymentConfirmation forwards it to ConfirmPayment, which finds intent, returns if COMPLETED, otherwise confirms and saves then fulfils. No independent provider authenticity, settlement, amount, currency or transaction verification in inspected chain. Integration test explicitly expects reference-only confirmation to grant access. Do not expose to untrusted public traffic. Establish authoritative provider verification, reject mismatches/unsuccessful payments, test replay and concurrency before live payments.

**Recovery defect:** completed payment saved before fulfilment; retry returns early if already completed. FulfilPurchase checks existing purchase and returns if found, then reads plan, persists purchase, persists network identity, creates RouterOS hotspot user, grants access. Failure after purchase persistence can strand paid customers. These are code-derived scenarios, not observed incidents. Reproduce with failure injection; distinguish payment completion from fulfilment completion, establish retry/reconciliation and safe external side effects. Do not prematurely select outbox/queue/transaction architecture. Also assess mutable plan changes between initiation and fulfilment.

## 16. Persistence

PostgreSQL with PrismaPg and generated PrismaClient (`src/generated/prisma`), schema `apps/api/prisma/schema.prisma`, config `apps/api/prisma.config.ts`, 18 tracked migrations from July to September 2026. Eight models:

| Model | Key persisted attributes and constraints |
|---|---|
| Plan | id, name, priceMinor Int, TIME/USAGE type, allowanceMinutes, serviceLevel default Standard, active default true, timestamps |
| PaymentIntent | id, customerId string, planId FK, unique reference, phoneNumber, amountMinor Int, status string, optional providerReference/checkoutUrl, timestamps |
| Purchase | id, unique paymentIntentId string, customerId string, unique networkIdentityId string, planId FK, planName, planPriceMinor, planType, allowanceMinutes, serviceLevel, purchasedAt, timestamps |
| InternetAccess | id, unique purchaseId FK, customerId string, status enum, grantedAt/expiresAt, consumedMinutes Float default 0, optional usageSessionId/usageRecordedThrough, timestamps |
| NetworkIdentity | id, indexed customerId string, unique username, encryptedCredential, HOTSPOT authenticationMethod, timestamps |
| Customer | id, unique indexed phoneNumber, timestamps |
| Session | id, customerId FK, createdAt/expiresAt, ACTIVE/EXPIRED/REVOKED status, customerId and customerId/status indexes |
| OtpChallenge | id, phoneNumber, codeHash, expiresAt, nullable consumedAt, phoneNumber and phoneNumber/expiresAt indexes |

Do not assume conceptual relationships are enforced by foreign keys. Preserve purchased attributes, ownership and serviceLevel. Inspect migrations, backup, test in isolated database, review generated SQL and target environment before applying. Never run destructive operations against unidentified database.

## 17. HTTP contracts

Ten registered routes. Bearer routes require authenticated session and customer match where applicable. Dates serialize as ISO strings.

| Method and route | Auth | Success | Request / response |
|---|---|---|---|
| POST /otp/challenge | Public | 201 | {phoneNumber} → {challengeId,phoneNumber,expiresAt} |
| POST /otp/verify | Public | 200 | {challengeId,phoneNumber,code} → {verified:boolean} |
| POST /auth/authenticate | Public | 200 | {phoneNumber,verificationCode,sessionExpiresAt} → {customer:{id,phoneNumber},sessionId,accessToken} |
| GET /customers/:customerId | Bearer | 200 | {id,phoneNumber}; 404 if absent |
| GET /customers/:customerId/access | Bearer | 200 | {id,purchaseId,customerId,grantedAt,expiresAt,status,consumedMinutes}; 404 if absent |
| GET /customers/:customerId/purchases | Bearer | 200 | Array of {id,planId,planName,planPriceMinor,validity:{amount,unit},consumptionPolicy,serviceLevel,accessMethod,purchasedAt} |
| POST /customers/:customerId/session | Bearer | 201 | {expiresAt} → {id,customerId,createdAt,expiresAt,status} |
| GET /customers/:customerId/session | Bearer | 200 | Same session shape; 404 if absent |
| POST /payments/purchase | Bearer | 201 | {planId,phoneNumber} → {providerRequestId,checkoutUrl}; customer from claims |
| POST /payments/intasend/webhook | Public | 200 | {reference} → {message:"Payment confirmation received."}; unsafe current contract |

Inspect DTOs before implementing clients. Error handler maps DomainError AUTH_ prefix to 401, other domain errors to 400 with {code,message}; other errors to 500 {message:"Internal server error."}. Zod errors not explicitly mapped; malformed requests may return 500. Session creation schema and customer params schema exist but inspected controllers do not parse them. No registration, logout, plan listing, health/readiness or administrative route established.

## 18. Customer frontend

`apps/customer/src/customerApi.ts`: requestOtp(apiBaseUrl, phoneNumber) strips trailing slashes, POSTs JSON to /otp/challenge, rejects unsuccessful HTTP with status, casts parsed response to OtpChallenge {challengeId,phoneNumber,expiresAt}; runtime response validation not established.

`RequestOtpForm.tsx`: captures phone, pending guard, disables submit, accessible label/status/alert, success and generic error. Discards challenge response. No OTP entry/authentication client, root/browser entry, styling, routing, session/token management, plan selection, checkout, access UI or live integration yet. Tests cover API success/failure and form success/failure/pending. Red missing component import followed by Green 3/3. Do not add frameworks without requirements.

## 19. Testing

API Vitest config: node environment, globals, tests/**/*.test.ts, setupFiles tests/setup.ts, 15000ms timeout, fileParallelism false, maxWorkers 1. Shared PostgreSQL database requires sequential execution. Integration tests use deleteMany on customer/session/OTP and payment/purchase/plan/access tables. **Never run against production or irreplaceable data. Verify effective database configuration first.**

Last verified results (not rerun during P0): API 101 files / 415 tests passed, typecheck passed; PhoneNumber 29/29, Customer 5/5; customer frontend 2 files / 5 tests passed, typecheck passed. Backend full run preceded final frontend commits. Combined frozen lockfile check passed. Backend duration 186.96s versus earlier 113.07s; cause unknown.

Existing authentication integration test seeds customer, injects SMS provider, requests OTP, authenticates, checks persisted session and protected GET; invalid OTP rejected. Does not prove live SMS or browser communication. Payment integration test manually seeds pending intent and injects reference-only webhook; does not prove settlement.

Commands from root (verify DB isolation first):

```powershell
pnpm --filter @microtick/api test
pnpm --filter @microtick/api typecheck
pnpm --filter @microtick/api exec vitest run tests/domain/PhoneNumber/PhoneNumber.test.ts
pnpm --filter @microtick/customer test
pnpm --filter @microtick/customer typecheck
pnpm --filter @microtick/customer exec vitest run tests/customerApi.test.ts
pnpm --filter @microtick/customer exec vitest run tests/RequestOtpForm.test.tsx
pnpm install --lockfile-only --frozen-lockfile
```

## 20. Documentation reconciliation

README broadly aligned. Engineering Handbook principles retained; structure, Express and TinyPesa references dated. ADRs 0001 monorepo, 0002 pnpm, 0003 strict TS, 0005 Vitest aligned; 0004 private repo decision retained (visibility unverified); 0006 domain-first retained, technology references dated; 0007 public domain API broadly aligned (repo-wide compliance unverified); ADR-009 memory for tests/production PostgreSQL aligned with inspected composition. No ADR 0008 identified. Retain template and historical ADR filenames. Money decisions/spec currency drift, test plan Red indicators outdated. Field Readiness Checklist remains production gate; historical deterministic lifecycle acceptance claims are not fresh field verification. PROJECT_TREE accuracy unverified.

## 21. Findings register

| ID | Finding | Status / priority |
|---|---|---|
| F01 | Reference-only payment confirmation | Confirmed / critical |
| F02 | Partial fulfilment recovery | Code-derived / high |
| F03 | First-time customer rejected | Confirmed and tested / MVP blocker |
| F04 | Phone representation inconsistency | Confirmed / P1 |
| F05 | OTP non-atomic consumption | Confirmed implementation, race untested / high |
| F06 | Database URL logging | Confirmed / high |
| F07 | OTP abuse controls | Unverified / high |
| F08 | No initial RouterOS retry | Confirmed / high |
| F09 | RouterOS TLS false default | Confirmed / production concern |
| F10 | Shared destructive test database | Confirmed / high |
| F11 | Zod error mapping | Confirmed omission / verify response |
| F12 | OTP_PROVIDER not selecting adapter | Confirmed / medium |
| F13 | No plan listing route | Confirmed / P6 |
| F14 | No CORS registration | Confirmed / P4 |
| F15 | No API start/dev/build scripts | Confirmed |
| F16 | No tracked env example identified | Inventory finding |
| F17 | No health/readiness routes | Confirmed |
| F18 | Two PurchasePlan classes | Confirmed / inspect consumers |
| F19 | TinyPesa remains | Confirmed / consumers unverified |
| F20 | Mixed folder casing | Confirmed |
| F21 | Documentation drift | Confirmed |
| F22 | Form discards challenge | Confirmed / P2 |
| F23 | Isolated tooling commit install | Unverified |
| F24 | Malformed phone prefix acceptance | Code-derived / P1 |
| F25 | Provider phone format | Unverified |

## 22. Release gates

Proposed gates refine acceptance criteria, not a replacement roadmap. RG-01 remove database URL log before P5; RG-02 canonical phone P1; RG-03 onboarding P2; RG-04 atomic OTP and abuse controls before public auth; RG-05 provider formatting before P5; RG-06 authenticated independent payment verification and RG-07 recoverable idempotent fulfilment before live P7; RG-08 database isolation before deployment; RG-09 live RouterOS enforcement P8. Additionally production secrets, secure RouterOS TLS/permissions, migrations, backups/restore, monitoring/readiness, external failure recovery and HTTP validation/access controls must be verified before production.

Field checklist: HTTPS webhooks, private least-privilege PostgreSQL, TLS 8729 where appropriate and certificate trust, UTC router clock, login/logout, usage cursor replay, DB/router outage recovery, lost log limitations, no expired access reactivation, no credential logs. No production readiness claim.

## 23. Roadmap

### P0 — Engineering handoff
- [x] Clean synchronized baseline, inventory, docs, runtime/composition, API/schema inspection and reconciliation.
- [x] Draft handoff and document defects, gates and uncertainties.
- [ ] Owner review, save, commit, push and reconfirm clean synchronized Git.

### P1 — Integrate PhoneNumber into backend boundaries
- [ ] Review existing value object, edge cases and canonical contract.
- [ ] Establish legacy data/collision policy.
- [ ] Test and implement consistent customer, OTP, auth, persistence and payer normalization.
- [ ] Verify provider formatting, preserve ownership, run regression/typecheck and commit increments.

### P2 — Customer OTP authentication flow
- [ ] Approve onboarding decision; update existing rejection contract if needed.
- [ ] Complete authentication client, OTP entry, flow state, invalid/expired handling and duplicate submission tests.
- [ ] Preserve single-use semantics; establish session/token handling and public auth security gates.
- [ ] Regression/typecheck and commit.

### P3 — Customer frontend entry point
- [ ] Browser entry, root component, authentication composition and explicit configuration.
- [ ] Verify startup and browser rendering; regression/typecheck and commit.

### P4 — Frontend/backend communication
- [ ] Select same-origin proxy or explicit CORS architecture; configure base URL and origins.
- [ ] Verify browser requests, auth headers and network errors; test and commit.

### P5 — Live backend authentication testing
- [ ] Verify startup, safe DB, no credential logging, provider phone format and secure configuration.
- [ ] Live SMS, valid/invalid/consumed code, persisted session, protected endpoint, expired/invalid auth and onboarding.
- [ ] Document actual browser/provider results; commit.

### P6 — Customer plan selection
- [ ] Define plan discovery contract, active plan listing endpoint, display price/validity/consumption, selection state and loading/empty/error states.
- [ ] Test and commit.

### P7 — Payment initiation
- [ ] Verify contract, preserve customer ownership and separate payer, handle checkout response.
- [ ] Establish notification authenticity and independent settlement/amount/currency/identity verification.
- [ ] Test duplicate/concurrent notifications and failure-injection recovery; implement recoverable fulfilment.
- [ ] Verify unsuccessful payments do not grant access; live testing only after gates; test and commit.

### P8 — Internet access/session management UI
- [ ] Purchases, access state, validity/consumption, authentication state, credential exposure review and failure states.
- [ ] Verify RouterOS provisioning, activation, usage, expiry/termination, reconnection and recovery.
- [ ] Review field readiness, test and commit.

## 24. Outstanding decisions

D01 first-time onboarding (automatic registration proposed, not approved); D02 legacy phone normalization/collisions; D03 provider formatting; D04 browser token persistence/logout; D05 OTP atomicity/abuse; D06 payment trust model; D07 fulfilment recovery architecture; D08 frontend/backend origins; D09 RouterOS reconnect; D10 test DB isolation; D11 commercial plans; D12 production deployment/secrets/TLS/backup/monitoring. Do not silently decide these during unrelated work.

## 25. Git workflow

Before work: `git status`, `git --no-pager log --oneline -5`. Inspect `git diff`, `git diff --cached`, `git status --short`. Stage explicit paths, avoid `git add .` with unrelated changes. Conventional commits, one logical change. Never use destructive reset, clean, force push or indiscriminate restore without authorization and recovery plan. Previous accidental overwrite of customerApi.test.ts by proposed Customer tests was recovered from staged contents; backend Customer tests were not changed. Identify exact target paths before editing.

## 26. AI-assisted development instructions

Read handoff and current Git state; inspect relevant source, tests and callers. Do not assume installed dependency is active, use case is routed, proposed code was applied, provider format is accepted or tests prove security. Provide exact paths, new/existing distinction and full replacement contents when appropriate. Separate tests from execution code. Use compatible PowerShell commands in small steps. Stop at failed prerequisites. Never claim unexecuted tests, uninspected files, unconfirmed commits or unverified integrations. State uncertainty explicitly.

## 27. Immediate continuation

Baseline 68e84d7. P0 source collection complete within agreed scope. Review this file, save to `docs/HANDOFF.md`, inspect diff, stage only handoff, commit `docs: establish engineering handoff baseline`, push and confirm clean synchronized state. No application changes during P0. Then P1 begins by inspecting PhoneNumber and Customer contracts/tests, persistence and normalization edge cases before changing code or data.

## 28. Audit limitations

Not an exhaustive security audit. No fresh full-workspace test run, exhaustive caller inspection, clean-environment startup verification, legacy database inspection, live payment/SMS, physical RouterOS, production deployment or backup/restore verification during P0. Failure scenarios need reproduction. Proposed priorities and decisions require owner review. This file is a reconstructed consolidated handoff, not an exact transcript of the earlier draft.

## 29. Definition of done

Scope and acceptance criteria established; necessary decisions approved; implementation and tests complete; regression and typecheck pass; security/persistence implications addressed; limitations documented; diff reviewed; coherent commit and documentation updated. Production additionally requires release gates and field verification.

## 30. Maintenance

Update after milestones, approved decisions, resolved/new defects, API/schema/provider changes, operational procedure changes and material verification results. Preserve historical rationale. Do not allow handoff to become stale or supersede repository evidence.

## 31. Closing engineering principle

Inspect before assuming. Establish behaviour before changing it. Distinguish evidence from inference. Reproduce defects before fixing them. Preserve invariants. Document uncertainty. Verify every meaningful increment. Commit coherent changes.

**The repository remains the source of truth. This handoff is its verified interpretation within the documented audit scope.**
