# AMBLA — Integrations & External Intelligence Contract

> Operational provider summary. Canonical source: `docs/integrations/AI_Maps_Location_Integrations.md`.

## Core rule

> **External providers supply facts and capabilities. AMBLA owns travel intelligence, domain rules and user experience.**

Providers enrich the Domain.

They never become the Domain.

The core Trip must remain useful when external providers partially fail.

## Provider architecture

Use AMBLA-owned capability interfaces.

Conceptual pattern:

```text
AMBLA application/domain
→ provider capability port
→ concrete adapter
→ external provider
```

Do not import provider-specific models into Domain.

## Geographic strategy

V1 is:

> **Google-first geographic implementation behind AMBLA-owned interfaces.**

Conceptual ports:

```text
PlaceSearchProvider
PlaceDetailsProvider
RoutingProvider
MapPresentationProvider
```

Concrete V1 implementations may include:

```text
GooglePlacesAdapter
GoogleRoutesAdapter
GoogleMapsAdapter
```

Internal Place identity is owned by AMBLA. Google Place IDs remain external references.

## Google credential separation

Browser credential:

- Maps presentation only;
- strongly origin/API restricted.

Server credential:

- Places;
- Routes;
- Weather;
- strongly restricted.

Never expose an unrestricted all-purpose Google key to the frontend.

## Places

Use appropriate capability:

- Autocomplete for interactive entry;
- Text Search for open queries;
- Nearby Search when category/area is known;
- Search Along Route for Road Journey.

## Progressive enrichment

Cost-control rule:

> **Do not request expensive place fields until a candidate survives cheaper filtering.**

Pipeline:

```text
discovery
→ minimal fields
→ cheap AMBLA filtering
→ top candidates
→ useful enrichment
→ finalists
→ deep enrichment only if needed
```

Possible later fields include hours, price level, rating and richer facility data.

## Routes

Use Google Routes where route precision is useful.

Do not overuse Route Matrix when ordinary Compute Routes is enough.

Traffic should be **contextual**:

- planning: normal useful estimate;
- Today: traffic-aware when it can change departure/feasibility;
- active Journey: traffic-aware when it can change ETA, Smart Stops, replanning or anchors.

Principle:

> **Pay for precision when precision can change the traveler's decision.**

## Maps

Map is presentation, not source of truth.

It renders AMBLA structures:

- TripItems;
- RoutePlan;
- RouteStops;
- selection;
- CurrentPositionContext.

The Timeline must remain usable if Maps fails.

## Ambla architecture

AMBLA uses a **Hybrid Orchestrator**.

Not LLM-centric.

Not a multi-agent product swarm.

Responsibilities:

```text
FACTS           → providers
CALCULATIONS    → code/providers
RULES           → domain
JUDGMENT        → Ambla
LANGUAGE        → Ambla
TRADE-OFFS      → Ambla
FINAL AUTHORITY → traveler
```

## Context assembly

Do not send the whole database/history to the model by default.

Assemble only relevant context such as:

- current Trip/Day;
- confirmed bookings;
- Fixed/Flexible;
- priorities;
- hard constraints;
- preferences/group context;
- relevant route information;
- current position when needed;
- relevant observations.

Minimize personal/context data.

## Ambla outputs

Use structured results.

Conceptual proposal:

```text
AmblaProposal
├── scope
├── operations[]
├── reasons[]
├── impact
└── baseRevision
```

Flow:

```text
request
→ Ambla
→ structured result
→ Domain/Application validation
→ preview
→ traveler approval
→ Apply
```

LLM never writes directly to the database.

## OpenRouter

Official initial gateway:

> **OpenRouter**

Default model:

> **DeepSeek V4 Flash**

Escalation candidate:

> **DeepSeek V4 Pro**

Escalate Flash → Pro only when product-specific evals demonstrate meaningful quality benefit.

Do not build a sophisticated router in V1.

## AI privacy

Production routing must enforce the privacy requirements defined in `NFR.md`, including:

```text
prompt logging OFF
OpenRouter input/output data use OFF
provider data collection DENY
Zero Data Retention REQUIRED
provider allowlist REQUIRED
```

If no approved endpoint satisfies policy:

> **fail closed**

Do not silently route to a less private provider.

Operational telemetry should prefer metadata over raw private prompts/responses.

## AI evals

Maintain AMBLA-specific evals for things such as:

- preserve confirmed booking;
- respect Fixed fields;
- fit place into day;
- make day more relaxed;
- resolve group preferences;
- replan road journey;
- choose tools correctly;
- valid ChangeSet;
- avoid unsupported facts.

## Location

V1:

> **Adaptive Foreground Tracking**

No continuous background location.

Source:

```text
Web Geolocation API
→ WebGeolocationAdapter
→ CurrentPositionContext
```

Tracking modes:

```text
no active need   → OFF
on-demand action → one-shot
Today            → moderate foreground
Active Journey   → active foreground
precision action → temporary high accuracy
```

Do not request location during onboarding.

Request when benefit is explicit.

CurrentPositionContext is ephemeral and not LocationHistory.

Accuracy must constrain claims.

Do not auto-complete an activity merely because location passed nearby.

## Smart Stops

Google provides geospatial candidates and route-relative facts.

AMBLA provides:

- timing;
- group preferences;
- priorities;
- constraints;
- detour tolerance;
- budget;
- stop need;
- ranking;
- explanation.

Principle:

> **Google supplies geospatial intelligence; AMBLA supplies travel intelligence.**

Smart Stop pipeline:

```text
route context
→ candidate search
→ cheap filtering
→ fit ranking
→ progressive enrichment
→ SmartStopCandidate
→ user acceptance
→ validated RouteStop
```

Candidate ≠ official RouteStop.

## External context

V1 may use, when reliable and cost-appropriate:

- Google Weather;
- fuel price observations;
- toll estimates selectively;
- FX/contextual currency support.

All volatile values require provenance/freshness semantics.

Never invent an exact price from an indicative band.

## Failure/degradation contract

Expected examples:

```text
OpenRouter down
→ manual planning continues

Places down
→ manual entry/existing data continue

Routes down
→ existing plan remains readable

Maps down
→ Timeline remains usable

Location denied/unavailable
→ manual/itinerary context continues

Weather unavailable
→ weather insight omitted

Fuel price unavailable
→ Price unavailable

FX unavailable
→ original currency remains primary
```

Provider failure should usually degrade enrichment, not destroy the Trip.

## Cost attribution

Where possible, record safe operational metadata for:

- provider;
- capability;
- model;
- Trip/user reference when appropriate;
- tokens;
- provider cost;
- latency;
- success/failure;
- cache outcome.

Do not store unnecessary private content merely for cost analytics.
