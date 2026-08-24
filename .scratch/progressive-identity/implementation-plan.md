# Progressive Identity — Implementation Plan

**Status:** approved / published  
**Source:** `spec.md`  
**Ticket directory:** `issues/`

## 1. Implementation strategy

Deliver Progressive Identity through gated tracer bullets. Resolve the registered-identity race and
establish the central Actor/Experience seam first. Prove Visitor → Guest → persisted first Trip and
reload before layering onboarding, product capabilities, multi-Trip invitations, and conversion.
Build IdentityUpgrade behind a feature gate in parallel, then make it production-eligible only after
collision/provenance rules are complete. Add recovery and lifecycle behavior before a single final
enablement ticket activates the public journey.

Schema and API evolution follow expand → migrate → contract. Additive nullable facts and compatibility
adapters land with the behavior that owns them. Legacy routes remain adapters until the final ticket
validates migrated callers. Cleanup begins report-only; destructive purge is deferred.

## 2. Dependency graph

```text
01 ──┬── 03 ──┬── 04 ───────────────────────────────────────────┐
     │        ├── 05 ──┬── 06 ──┐                               │
     │        │        ├── 07 ──┴── 09 ──┐                      │
     │        │        ├── 08 ───────┐    │                      │
     │        │        └── 13 ── 14 ─┴─ 15                      │
     │        └── 10 ─────────── 11 ──────┴── 12                │
     │                                                          │
02 ──┴────────────────────────────────────────────────────────── 16
```

Parallel-safe frontiers:

- Initial: 01 and 02.
- After 01: 03 and 10 may progress in parallel with low overlap if ports/contracts are coordinated.
- After 05: 06, 07, and 13 are parallel-safe; 08 follows 07; 14 follows 13.
- After 10 and 08: 11 can proceed while lifecycle work continues.

## 3. Ticket index

| ID | Title | Goal | Hard dependencies | Risk | Complexity | Parallelizable? | Feature-gated? |
|---:|---|---|---|---|---|---:|---:|
| 01 | Materialize Registered User safely | Remove concurrent User creation blocker | None | High | M | Yes | No |
| 02 | Harden passwordless ingress and client IP | Close auth/rate-limit/proxy prerequisites | None | High | L | Yes | No |
| 03 | Resolve identity through ActorContext | Central Visitor/Guest/User projection | 01 | High | L | Yes | No |
| 04 | Recover identity uniformly and sign out Users | Uniform 401 and Registered logout | 03 | Medium | M | Yes | No |
| 05 | Persist the first Trip as Guest | Visitor → Guest → Trip → reload tracer | 03 | High | XL | No | Yes |
| 06 | Complete contextual onboarding | Versioned EntryIntent-specific onboarding | 05 | Medium | L | Yes | Yes |
| 07 | Drive shared surfaces with capabilities | Product policy, quota, AI/manual gates | 05 | High | L | Yes | Yes |
| 08 | Accept invitations across Guest Trips | Reuse identity and enforce one-person quota | 05, 07 | High | XL | Yes | Yes |
| 09 | Resume additional-Trip intent after registration | Preserve draft/action through auth gate | 04, 06, 07 | High | L | Yes | Yes |
| 10 | Replace claim with atomic IdentityUpgrade | Identity-wide, atomic, idempotent upgrade | 01, 03 | Critical | XL | Yes | Yes |
| 11 | Reconcile participant collisions with provenance | Complete safe upgrade semantics | 08, 10 | Critical | XL | No | Yes |
| 12 | Complete Guest → Registered journey | Wire auth callbacks, upgrade, and resume | 09, 11 | Critical | XL | No | Yes |
| 13 | Sign out the current Guest device | Revoke one GuestSession only | 03, 05 | Medium | M | Yes | Yes |
| 14 | Recover GuestIdentity securely | RecoveryCredential lifecycle | 05, 13 | High | L | Yes | Yes |
| 15 | Report Guest lifecycle cleanup candidates | Retention and report-only cleanup | 05, 14 | High | L | Yes | Yes |
| 16 | Enable Progressive Identity safely | Migration, full journeys, rollout gate | 02, 04, 06, 07, 08, 12, 13, 14, 15 | Critical | XL | No | Enablement |

## 4. Full ticket definitions

See `issues/01-materialize-registered-user-safely.md` through
`issues/16-enable-progressive-identity-safely.md`.

## 5. Critical path

The minimum safe path is:

```text
01 → 03 → 05 → 06/07 → 09
01 → 03 → 10
05 → 07 → 08 → 11
09 + 11 → 12
02 + 04 + 06 + 07 + 08 + 12 + 13 + 14 + 15 → 16
```

The journey exists behind a gate after 12. It is eligible for real users only after 16.

## 6. Parallel workstreams

1. **Identity foundation:** 01 → 03 → 10 → 11 → 12.
2. **Guest product experience:** 05 → 06/07 → 08/09.
3. **Session and lifecycle:** 13 → 14 → 15.
4. **Security perimeter:** 02 and 04, converging at 16.

Avoid concurrent edits to the central Trip command module between 08, 10, and 11; coordinate through
the new InvitationAcceptance and IdentityUpgrade seams instead. Avoid simultaneous shell/auth-client
changes between 04, 09, and 12 unless work is isolated behind additive contracts.

## 7. Enablement gate

Before enabling Progressive Identity for real users, all of the following must be green:

- both blockers resolved: concurrent User materialization and current Guest claim;
- uniform 401 recovery and Registered/Guest logout;
- every Magic Link issuance path equivalently protected;
- rate limits correct for the deployed topology and trusted-proxy configuration verified;
- ActorContext/ExperienceContext used by the product shell;
- first-Trip and invitation quotas enforced server-side under concurrency;
- onboarding, capabilities, EntryIntent, and both auth methods preserve context;
- IdentityUpgrade collision, provenance, rollback, replay, and multi-Trip tests pass on PostgreSQL;
- recovery credentials and retention boundaries pass negative security tests;
- cleanup remains report-only with reviewed candidate reports;
- migration/backfill is restartable and produces no unresolved invariant violations;
- logs/telemetry contain no prohibited secrets or private payloads;
- lint, typecheck, unit, integration, API, E2E, accessibility, build, and release smoke checks pass;
- valid production `AUTH_SECRET` and real Google/Magic Link configuration are verified without
  fabricated credentials.

## 8. Deferred work

- Identity-bound invitations.
- Cross-device Guest synchronization or account-like anonymous recovery.
- Better Auth Anonymous integration.
- Visible AI credits or advanced Guest AI allowance management.
- Destructive Guest purge; only report-only cleanup belongs to this plan.
- Password, SMS OTP, mandatory MFA, security questions, and enterprise SSO.
- Removing compatibility routes/contracts before usage and rollback evidence justify contract phase.

