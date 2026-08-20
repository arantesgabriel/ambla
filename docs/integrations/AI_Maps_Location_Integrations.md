# AMBLA — AI, Maps, Location & Integrations v0.1

**Status:** Approved  
**Phase:** 7 — AI, Maps, Location & Integrations  
**Product:** AMBLA — Collaborative Travel Companion  
**Version:** v0.1  
**Date:** 2026-08-20

---

# 1. Purpose

This document consolidates the architectural and product decisions for AMBLA's AI, maps, location, routing, road intelligence, external travel context, reliability, cost-control and provider integration strategy.

The central principle is:

> **External providers supply facts and capabilities. AMBLA owns the travel intelligence, domain rules and user experience.**

The architecture must remain useful without AI, useful when external providers partially fail, provider-aware without premature multi-provider complexity, privacy-conscious, cost-controlled, explainable, compatible with the existing AMBLA Domain Model, and safe for collaborative travel planning and active-trip usage.

---

# 2. Phase 7 Contexts

- **A — Integration Strategy & Provider Boundaries**
- **B — Ambla AI Architecture**
- **C — Maps, Places & Routing**
- **D — Location & Position Awareness**
- **E — Smart Stops & Road Intelligence**
- **F — External Travel Context**
- **G — Reliability, Caching, Cost & Privacy**
- **H — Integration Architecture v0.1**

All contexts are considered closed in this version.

---

# 3. Context A — Integration Strategy & Provider Boundaries

## 3.1 Decision

Use a:

> **Google-first geographic implementation behind AMBLA-owned capability interfaces.**

AMBLA will not build a multi-provider geo implementation in V1. The application owns the capability contracts; Google is the first implementation.

```text
AMBLA Domain
    ↓
Geo Capabilities
    ↓
Google Adapters
```

## 3.2 Provider boundary

The domain must not import Google-specific concepts directly.

```text
PlaceSearchProvider
PlaceDetailsProvider
RoutingProvider
MapPresentationProvider
```

Concrete V1 implementations:

```text
GooglePlacesAdapter
GoogleRoutesAdapter
GoogleMapsAdapter
```

## 3.3 Place identity

AMBLA owns its internal `Place`; external identity remains separate.

```text
Place
├── id
└── ExternalPlaceReference
    ├── provider = GOOGLE
    └── externalId = Google Place ID
```

External provider data enriches AMBLA entities but does not become core domain identity.

## 3.4 Routing

```text
TravelLeg
    ↓
RoutingProvider
    ↓
GoogleRoutesAdapter
    ↓
Google Routes API
    ↓
RoutePlan
```

## 3.5 Smart Stop distinction

Google supplies geospatial search, places, routing and route-relative information.

AMBLA supplies trip context, timing, group preferences, priorities, hard constraints, detour tolerance, budget, stop need, ranking and explanations.

> **Google supplies geospatial intelligence; AMBLA supplies travel intelligence.**

## 3.6 Security

Use separate credentials by execution context:

```text
Browser credential
→ Google Maps presentation only
→ strongly restricted

Server credential
→ Places
→ Routes
→ Weather
→ strongly restricted
```

Never expose an unrestricted all-purpose Google credential in the frontend.

---

# 4. Context B — Ambla AI Architecture

## 4.1 Decision

AMBLA uses a:

> **Hybrid Orchestrator architecture.**

Not LLM-centric. Not an autonomous multi-agent swarm.

## 4.2 Responsibility boundaries

```text
FACTS
→ Providers

CALCULATIONS
→ Code / Providers

RULES
→ Domain

JUDGMENT
→ Ambla

LANGUAGE
→ Ambla

TRADE-OFFS
→ Ambla

FINAL AUTHORITY
→ User
```

## 4.3 High-level architecture

```text
                 USER
                   │
                   ↓
               AMBLA UI
                   │
                   ↓
          AMBLA ORCHESTRATOR
                   │
       ┌───────────┴───────────┐
       │                       │
       ↓                       ↓
 CONTEXT ENGINE              LLM
       │                       │
       │                  understand
       │                  reason
       │                  propose
       │                       │
       └───────────┬───────────┘
                   ↓
                 TOOLS
                   │
     ┌─────────────┼──────────────┐
     ↓             ↓              ↓
   Places        Routes        Domain
                   │
                   ↓
            STRUCTURED RESULT
                   │
                   ↓
             DOMAIN VALIDATION
                   │
                   ↓
             PREVIEW / APPLY
```

## 4.4 Context Assembler

The model must not receive the entire database or full trip history by default.

AMBLA builds a scoped context from the existing `EffectiveTravelContext`, including only what is relevant:

- current Trip and TripDay;
- confirmed bookings;
- fixed/flexible fields;
- priorities;
- hard constraints;
- participant preferences;
- group context;
- route information;
- current position;
- relevant external observations.

## 4.5 LLM responsibilities

The LLM is suitable for:

- natural-language intent understanding;
- interpreting subjective goals;
- evaluating trade-offs;
- generating alternatives;
- contextual recommendations;
- explaining recommendations;
- group preference mediation;
- selecting required tools;
- converting language into structured proposals.

## 4.6 Deterministic responsibilities

Code/domain/providers own:

- permissions;
- fixed vs flexible semantics;
- confirmed booking state;
- dates and timezones;
- duration;
- distances and routes;
- traffic;
- price observations;
- state machines;
- hard constraints;
- domain invariants;
- ChangeSet validation.

The LLM never overrides these rules.

## 4.7 Structured proposals

```text
AmblaProposal
├── scope
├── operations[]
├── reasons[]
├── impact
└── baseRevision
```

Possible operations include:

- add item;
- move item;
- update schedule;
- update flexibility;
- add route stop;
- change route plan;
- update preference;
- update constraint.

## 4.8 Validation flow

```text
User request
    ↓
Ambla
    ↓
Structured proposal
    ↓
ChangeSet
    ↓
Domain validation
    ↓
Preview
    ↓
User approval
    ↓
Apply
```

The LLM does not write directly to the database.

## 4.9 Undo

```text
ChangeSet
↓
ChangeRecord
↓
TripRevision
```

Structured changes allow reliable reversal without relying on conversational memory.

## 4.10 Tool philosophy

Prefer high-level tools that speak AMBLA domain language:

```text
get_day_context
find_places_that_fit
calculate_trip_logistics
evaluate_schedule
propose_trip_changes
```

Avoid raw SQL, provider-specific endpoints, database tables and low-level infrastructure methods.

## 4.11 LLM provider architecture

The domain interacts with:

```text
AmblaModelProvider
```

Initial concrete implementation:

```text
AmblaModelProvider
    ↓
OpenRouterAdapter
```

## 4.12 Initial AI gateway

Official initial gateway:

> **OpenRouter**

Reasons:

- multi-model access;
- simple benchmarking;
- provider fallback;
- model flexibility;
- budget controls;
- privacy/routing policies;
- low integration cost while AMBLA validates model quality.

## 4.13 Default model

Official initial default:

> **DeepSeek V4 Flash**

Primary V1/alpha uses:

- Ask Ambla;
- classification;
- contextual explanations;
- day review;
- basic replanning;
- Smart Stop reasoning;
- initial trip planning;
- structured proposals.

## 4.14 Escalation model

Official escalation model:

> **DeepSeek V4 Pro**

The Pro model is not selected merely because a prompt is large. Escalation only happens when AMBLA evals demonstrate meaningful quality gains for specific capabilities.

Possible future Pro use:

- complex multi-city replanning;
- large ChangeSets;
- difficult group preference conflicts;
- complex journey restructuring;
- long-horizon planning.

## 4.15 Model routing policy

Initial production strategy:

```text
DEFAULT
DeepSeek V4 Flash
```

No sophisticated automatic router in V1.

Future:

```text
Flash
    ↓
capability proven insufficient by eval
    ↓
Pro
```

Model routing must be evidence-based.

## 4.16 Evals

AMBLA must maintain product-specific AI evals.

Examples:

```text
Preserve confirmed booking
Respect Fixed fields
Fit restaurant into day
Make day more relaxed
Resolve group preferences
Replan road journey
Choose appropriate tools
Produce valid ChangeSet
Avoid unsupported facts
```

## 4.17 No multi-agent swarm

V1 must not implement a swarm of Planner/Restaurant/Road/Critic/Supervisor agents.

Externally and conceptually, there is one intelligence:

> **Ambla**

Internal specialization comes from context, capabilities and tools.

---

# 5. Context C — Maps, Places & Routing

## 5.1 V1 geographic stack

```text
Google Maps Platform

1. Maps JavaScript API
2. Places API (New)
3. Routes API
```

## 5.2 Maps responsibility

Maps are presentation, not domain truth.

The map receives RoutePlan, TripItems, RouteStops, CurrentPositionContext, selection and viewport state, then renders pins, routes, current position, highlighting and geographic context.

## 5.3 Places capabilities

### Autocomplete

Use for interactive place entry.

```text
PlaceSearchProvider.autocomplete()
```

### Text Search

Use for open searches such as restaurants in Rome or coffee in Florence.

```text
PlaceSearchProvider.searchText()
```

### Nearby Search

Use when category and geographic area are known.

```text
PlaceSearchProvider.searchNearby()
```

### Search Along Route

Central to Road Journey.

Examples:

- Find lunch ahead;
- Find coffee ahead;
- Find fuel ahead;
- Find a rest stop ahead.

```text
PlaceSearchProvider.searchAlongRoute()
```

Inputs may include RoutePlan polyline, current position, remaining route and category/query.

## 5.4 Progressive enrichment

Official cost-control rule:

> **Never request expensive place fields before the candidate survives cheaper filtering stages.**

```text
Search
↓
minimal candidate data
↓
cheap AMBLA filtering
↓
top candidates
↓
useful enrichment
↓
finalists
↓
deep enrichment if needed
```

Possible discovery fields:

- provider place ID;
- display name;
- location;
- category.

Later enrichment:

- hours;
- price level;
- rating.

Deep enrichment only when necessary:

- restroom;
- fuel options;
- EV data;
- parking;
- richer atmosphere fields.

## 5.5 Route capabilities

```text
Compute Routes
Compute Route Matrix
```

Use Route Matrix only when multiple origins/destinations truly require it.

## 5.6 Routing summaries

Where supported, candidate place searches may use routing summaries to avoid unnecessary separate route-matrix calculations.

## 5.7 Traffic-aware decision

Official decision:

> **Traffic-aware contextual.**

### Planning

Use appropriate basic route estimates.

### Active Trip / Today

Use traffic-aware routing when it may change departure recommendation, arrival feasibility, delay awareness or next-activity logistics.

### Active Road Journey

Use traffic-aware routing when it materially affects ETA, replanning, Smart Stops or anchor feasibility.

> **Pay for precision when precision can change the traveler’s decision.**

---

# 6. Context D — Location & Position Awareness

## 6.1 V1 decision

Official strategy:

> **Adaptive Foreground Tracking.**

No continuous background location in V1.

## 6.2 Location source

```text
Device
↓
Web Geolocation API
↓
WebGeolocationAdapter
↓
CurrentPositionContext
```

## 6.3 CurrentPositionContext

```text
CurrentPositionContext
├── latitude
├── longitude
├── accuracy
├── observedAt
├── heading?
└── speed?
```

Current context is not persistent location history.

## 6.4 Tracking levels

### No active need

```text
Location OFF
```

### On-demand feature

Obtain current position once.

### Today

Foreground moderate tracking.

### Active Road Journey

Foreground active tracking.

### Precision-sensitive operation

Temporarily request higher accuracy.

## 6.5 Adaptive policy

```text
NO NEED
→ OFF

TODAY
→ MODERATE

ACTIVE JOURNEY
→ ACTIVE

PRECISION-SENSITIVE ACTION
→ HIGH ACCURACY TEMPORARILY
```

## 6.6 Permission timing

Do not request location during onboarding.

Request it contextually when the benefit is clear.

## 6.7 Accuracy-aware reasoning

Accuracy must affect what AMBLA claims.

If precision is poor, do not infer precise route state.

Avoid:

> You passed the restaurant.

Prefer:

> Your location is not precise enough to confirm whether you passed the stop.

## 6.8 Freshness

`observedAt` matters. Location-aware rules consider both accuracy and freshness.

## 6.9 Client-side throttling

Do not send every device location update to the backend.

```text
Device position updates
↓
Client context
↓
Meaningful change?
↓
Yes
↓
Backend / geo calculation
```

Meaningful changes include movement, elapsed time, proximity, possible delay or explicit user action.

## 6.10 Delay awareness

Current location can be combined with next commitment, route estimate, traffic and fixed/flexible state.

Location inference must not silently become factual user state.

## 6.11 Road Journey progress

Current position may be projected relative to the planned route to derive remaining route, passed areas, next relevant stop and approximate route progress.

AMBLA is not implementing turn-by-turn GPS navigation.

## 6.12 Location privacy

By default:

```text
CurrentPositionContext
= ephemeral
```

Do not build `LocationHistory` unless a future capability clearly justifies it.

Location is not automatically shared with trip participants.

## 6.13 LLM minimization

Whenever possible, the model receives derived context:

```text
Approximately 18 minutes from next stop
```

instead of raw coordinates.

## 6.14 V1+ location

Future native capabilities may add:

- background journey session;
- background ETA updates;
- leave-time notifications;
- location-aware notifications.

These are not V1 requirements.

---

# 7. Context E — Smart Stops & Road Intelligence

## 7.1 Core decision

Use a:

> **Hybrid Recommendation Pipeline.**

```text
Need detection        → deterministic
Candidate discovery   → Google
Detour/logistics      → Google + deterministic
Hard constraints      → Domain
Contextual ranking    → Ambla
Final authority       → User
```

## 7.2 Pipeline

```text
ACTIVE TRAVEL LEG
       ↓
1. NEED DETECTION
       ↓
2. STOP WINDOW
       ↓
3. SEARCH ALONG ROUTE
       ↓
4. CANDIDATE PREFILTER
       ↓
5. PROGRESSIVE ENRICHMENT
       ↓
6. HARD VALIDATION
       ↓
7. AMBLA RANKING
       ↓
8. USER DECISION
       ↓
9. ROUTE STOP
       ↓
10. NEW ROUTE PLAN
```

## 7.3 Need Detection

Possible needs:

- coffee;
- meal;
- rest;
- bathroom;
- fuel;
- EV charging;
- overnight future;
- scenic stop.

## 7.4 Stop Window

Smart Stops use windows rather than fake exact times.

```text
Need
Lunch

Preferred arrival
12:00–12:45

Acceptable
11:30–13:15

Detour tolerance
Balanced
```

## 7.5 Fuel safety

Vehicle consumption is enough to estimate route cost, but not remaining tank range.

V1 must not claim:

> You need fuel in 37 km.

unless AMBLA has actual current fuel/range information.

Fuel stops may instead come from explicit request, planned stop, user-provided context or combined stop recommendation.

## 7.6 Candidate generation

```text
RoutePlan.polyline
+
CurrentPosition
+
remaining route
+
need
```

→ Search Along Route.

## 7.7 Cheap prefilter

Initial candidates are filtered using inexpensive signals:

- category fit;
- route position;
- rough arrival window;
- basic detour fit.

Only finalists receive richer fields.

## 7.8 Hard validation

Deterministic rules eliminate candidates that:

- are closed;
- exceed detour tolerance;
- violate hard constraints;
- threaten a fixed Route Anchor;
- no longer fit the available time;
- are already behind the traveler;
- require significant backtracking.

## 7.9 Contextual ranking

Ambla evaluates valid candidates using:

- detour;
- time ahead;
- price;
- quality signals;
- group preferences;
- RoadJourneyProfile;
- next commitment;
- combined needs;
- budget context.

## 7.10 Combined needs

A single stop may satisfy Lunch + Fuel + Bathroom + Rest, but combining more needs does not automatically make it the best travel experience.

## 7.11 Route Anchors

Fixed or constrained Route Anchors always take priority.

## 7.12 Candidate lifecycle

```text
SmartStopCandidate
↓ user accepts
RouteStop
↓
RoutePlan recalculation
```

## 7.13 Replanning preview

When accepting a stop materially changes the route, show the impact before Apply when relevant.

## 7.14 Passed stops

Do not automatically mark a stop completed because the traveler passed its approximate location.

Prefer:

> You appear to have passed the planned stop.

Actions may include Find another ahead, Keep current plan or Skip stop.

## 7.15 Fuel observations

```text
FuelPriceObservation
├── type
├── amount
├── currency
├── unit
├── observedAt
├── source
└── confidence
```

## 7.16 Tolls

Toll estimation is used selectively:

- initial Road Journey cost;
- meaningful replan;
- route comparison;
- explicit cost request.

Do not recalculate tolls on every location update.

## 7.17 Route costs

V1 can estimate:

```text
Fuel estimate
+
Tolls when available
+
Known stop costs
```

Use provenance and confidence labels.

---

# 8. Context F — External Travel Context

## 8.1 Principle

Only integrate V1 external contexts with clear user value, reasonably reliable providers, acceptable cost and manageable implementation complexity.

Do not promise live data AMBLA cannot reliably source.

## 8.2 Weather

Official V1 provider:

> **Google Weather API**

Use current conditions, hourly forecast, daily forecast and route-relevant weather where useful.

Weather is contextual, not a separate main navigation area.

## 8.3 Weather horizon

Do not present weather as factual far outside useful forecast windows.

## 8.4 Transit planning

Official V1 provider:

> **Google Routes**

Support planning for relevant route modes, including transit where available.

Potential output:

- route duration;
- transit steps;
- lines;
- walking connections;
- estimated fare when returned.

## 8.5 Live transit status

V1 does not promise universal live train/bus delays, cancellations or incidents.

These require future dedicated providers.

## 8.6 Hotels

### V1

Use Google Places for hotel discovery and contextual data.

### Not V1

Do not promise live hotel offers.

Future candidate:

> **Booking.com Demand API**

subject to partnership/access requirements.

## 8.7 Fuel

V1 fuel provider:

> **Google Places where available**

If price exists, show amount, fuel type, timestamp and source. Otherwise show `Price unavailable`.

## 8.8 EV

V1 may find EV chargers as relevant places/Smart Stops.

Advanced EV routing remains Later.

## 8.9 Currency

Initial V1 FX source:

> **European Central Bank reference rates**

Use for indicative display only.

Rules:

- original amount/currency remains source of truth;
- conversion is derived;
- reference timestamp/source retained;
- do not present as settlement/execution FX rate.

## 8.10 Flights and trains live status

Not V1.

Bookings are supported, but automatic gate changes, delays, cancellations, live flight status and live rail status remain V1+.

## 8.11 Provider matrix

| Capability | V1 Provider / Status |
|---|---|
| Weather | Google Weather API |
| Transit route planning | Google Routes |
| Live transit status | V1+ |
| Flight status | V1+ |
| Fuel price | Google Places when available |
| EV charger discovery | Google Places |
| Hotel discovery | Google Places |
| Live hotel offers | V1+; Booking.com Demand candidate |
| Currency conversion | ECB reference rates |
| Places / opening hours | Google Places |

---

# 9. Context G — Reliability, Caching, Cost & Privacy

## 9.1 Reliability principle

> **No external provider may make the core Trip unusable.**

```text
OpenRouter down
→ manual planning still works

Google Places down
→ manual Trip Items still work

Google Routes down
→ existing itinerary remains usable

Weather down
→ weather insight disappears

FX down
→ show original currency
```

## 9.2 Graceful degradation

Prefer partial value over total failure.

## 9.3 Integration resilience

Adapters should support:

- timeout;
- cancellation;
- limited retry;
- error classification;
- circuit-breaking patterns where appropriate;
- graceful fallback.

Avoid uncontrolled retry storms.

## 9.4 Cache classification

### AMBLA-owned data

Persistent.

### User-confirmed data

Persistent.

### Provider-owned observations

Stored/cached according to provider licensing, freshness and retention requirements.

Do not permanently mirror external provider databases.

## 9.5 Google Place identity

Store provider identifiers where appropriate, but do not treat raw Google response dumps as permanent AMBLA-owned place data.

## 9.6 Field Masks

Field Masks are an architectural requirement, controlling requested data, Places SKU tier, response size and cost.

## 9.7 Google cost protection

From development onward configure:

- billing budgets;
- alerts;
- quotas;
- environment-specific limits;
- restricted credentials.

Track spend by capability where possible:

```text
Maps
Places discovery
Places enrichment
Routes
Traffic-aware routes
Weather
```

## 9.8 OpenRouter privacy policy

Recommended AMBLA production policy:

```text
Prompt logging
OFF

OpenRouter input/output data usage
OFF

Provider data collection
DENY

Zero Data Retention
REQUIRED
```

## 9.9 Fail closed on privacy

If no approved endpoint satisfies the required privacy policy:

```text
AI request
→ unavailable
```

Do not silently fall back to a less private provider.

> **Availability does not override privacy policy.**

## 9.10 Provider allowlist

OpenRouter must not route production traffic to arbitrary model hosts.

Create a vetted provider allowlist based on:

- ZDR;
- no training/data collection;
- tool calling quality;
- structured-output quality;
- latency;
- availability;
- cost;
- AMBLA eval performance.

Fallback is allowed only between approved endpoints.

## 9.11 OpenRouter guardrails

Use where supported:

- model allowlist;
- provider allowlist;
- hard monthly budget;
- ZDR requirements;
- data-policy restrictions;
- PII protection where appropriate.

## 9.12 Context minimization

Even with ZDR, avoid sending unnecessary data such as booking confirmation codes, vouchers, payment data, phone numbers, exact identity where nickname is sufficient or raw coordinates where derived context is enough.

## 9.13 Location minimization

Prefer:

```text
Approximately 22 minutes from next stop
```

instead of raw latitude/longitude when the model does not need coordinates.

## 9.14 Observability

Track operational metadata:

```text
requestId
capability
model
provider
latency
input tokens
output tokens
estimated cost
tools called
structured-output valid?
proposal accepted?
proposal applied?
error category
```

Avoid permanent prompt logging by default.

## 9.15 AI cost policy

```text
Default
→ DeepSeek V4 Flash

Escalation
→ DeepSeek V4 Pro
```

The application, not the model, controls escalation.

## 9.16 External data freshness

Volatile observations should preserve:

```text
source
observedAt
confidence
```

Especially traffic, weather, opening hours, fuel, FX, future hotel offers and future transport status.

## 9.17 Fallback matrix

| Failure | V1 Behavior |
|---|---|
| LLM | manual planning remains available |
| Places | manual entry + existing AMBLA data |
| Routing | previous plan remains; new ETA unavailable |
| Location | manual position/delay input |
| Weather | weather insight unavailable |
| Fuel price | show Unavailable |
| FX | keep original currency |
| Future hotel offer | existing links/bookings remain |

---

# 10. Context H — Integration Architecture v0.1

## 10.1 Provider-neutral domain

Domain objects must not depend on `GooglePlace`, `GoogleRoute`, `OpenRouterCompletion` or `DeepSeekMessage`.

Domain works with normalized objects such as:

```text
Place
RoutePlan
CurrentPositionContext
AmblaProposal
PriceObservation
WeatherObservation
FxQuote
```

## 10.2 Capability interfaces

```text
AI
└── AmblaModelProvider

MAP
└── MapPresentationProvider

PLACES
├── PlaceSearchProvider
└── PlaceDetailsProvider

ROUTING
└── RoutingProvider

LOCATION
└── LocationProvider

WEATHER
└── WeatherProvider

FX
└── FxProvider

FUTURE
├── HotelOfferProvider
├── FlightStatusProvider
└── TransportStatusProvider
```

## 10.3 V1 implementations

```text
AmblaModelProvider
└── OpenRouterAdapter
    ├── DeepSeek V4 Flash
    └── DeepSeek V4 Pro

MapPresentationProvider
└── GoogleMapsAdapter

PlaceSearchProvider
└── GooglePlacesAdapter

PlaceDetailsProvider
└── GooglePlacesAdapter

RoutingProvider
└── GoogleRoutesAdapter

LocationProvider
└── WebGeolocationAdapter

WeatherProvider
└── GoogleWeatherAdapter

FxProvider
└── ECBAdapter
```

## 10.4 Future provider boundaries

Define integration points conceptually, but do not overbuild abstractions before needed.

Not implemented in V1:

```text
HotelOfferProvider
FlightStatusProvider
TransportStatusProvider
```

## 10.5 Browser vs server

### Browser

- Google Maps presentation;
- Device Geolocation;
- client-side adaptive location tracking;
- UI state.

### Server

- Places;
- Routes;
- Weather;
- OpenRouter;
- external enrichment;
- privacy policies;
- provider allowlists;
- cost controls;
- normalized integration responses;
- observability.

## 10.6 SmartStopEngine

```text
SmartStopEngine
      │
      ├── NeedWindowCalculator
      ├── PlaceSearchProvider
      ├── PlaceDetailsProvider
      ├── RoutingProvider
      ├── ConstraintEvaluator
      └── Ambla Orchestrator
```

This is not an autonomous agent.

## 10.7 Ambla Orchestrator

```text
AMBLA ORCHESTRATOR
       │
       ├── Context Assembler
       ├── Model Provider
       ├── Tool Layer
       ├── Proposal Builder
       └── Domain Validator
```

Execution flow:

```text
User intent
↓
Context
↓
DeepSeek V4 Flash
↓
Tools
↓
Structured Proposal
↓
Domain Validation
↓
Preview
↓
Apply
```

V4 Pro may replace Flash only in eval-approved capabilities.

## 10.8 ExternalTravelContext

A composed service/capability may normalize external context such as weather, current routes, opening hours, fuel, FX and future live transport.

## 10.9 Provider call direction

Providers do not call each other directly.

Avoid:

```text
DeepSeek
→ Google
```

Use:

```text
AMBLA
↓
Tool / Capability
↓
Provider Adapter
```

AMBLA remains in control of orchestration.

---

# 11. Official V1 External Stack

```text
AI
OpenRouter
├── DeepSeek V4 Flash
└── DeepSeek V4 Pro


GEO
Google Maps Platform
├── Maps JavaScript API
├── Places API (New)
└── Routes API


LOCATION
Web Geolocation API


WEATHER
Google Weather API


FX
European Central Bank reference rates
```

---

# 12. End-to-End Architecture

```text
                        AMBLA CLIENT
                             │
               ┌─────────────┴─────────────┐
               │                           │
          Google Map                Device Location
               │                           │
               └─────────────┬─────────────┘
                             ↓
                         AMBLA API
                             │
               ┌─────────────┼────────────────┐
               │             │                │
               ↓             ↓                ↓
            DOMAIN     AMBLA ORCHESTRATOR   INTEGRATIONS
               │             │                │
               │        Context Engine        ├── Google Places
               │        ModelProvider         ├── Google Routes
               │        Tool Layer            ├── Google Weather
               │             │                └── ECB
               │             ↓
               │         OpenRouter
               │             │
               │      DeepSeek V4 Flash
               │             │
               │      V4 Pro if needed
               │
               └─────────────┬────────────────┘
                             ↓
                    NORMALIZED DOMAIN DATA
                             │
                             ↓
                        VALIDATION
                             │
                             ↓
                            UX
```

---

# 13. Core Architectural Rules

## 13.1 Providers observe; AMBLA decides

External providers return routes, places, weather, prices and location-derived information.

AMBLA combines them with commitments, constraints, priorities, preferences, group context and current trip state.

## 13.2 AI proposes; traveler decides

```text
Proposal
↓
Validation
↓
Preview
↓
User decision
```

## 13.3 Useful without AI

The product remains valuable when AI is unavailable, provider budgets are exhausted or external services temporarily fail.

## 13.4 Context over raw data

Do not overload LLM prompts with raw provider payloads. Normalize and derive useful context first.

## 13.5 Precision is contextual

Do not pay for maximum routing/location precision when it cannot change a decision.

## 13.6 External data never silently becomes truth

Maintain source, timestamp, confidence and distinction between user-confirmed, provider-derived, estimated and unavailable data.

## 13.7 Privacy beats availability

Never bypass privacy constraints merely to keep an AI request working.

## 13.8 No premature provider complexity

V1 uses one concrete provider per capability where practical. Adapters preserve future replaceability.

---

# 14. V1 vs V1+ Boundaries

## V1

- OpenRouter;
- DeepSeek V4 Flash;
- V4 Pro available for eval-driven escalation;
- Google Maps;
- Google Places;
- Google Routes;
- Search Along Route;
- Smart Stops;
- traffic-aware contextual routing;
- foreground location;
- Delay & Position Awareness;
- route progress;
- Google Weather;
- fuel prices where available;
- toll estimates selectively;
- ECB FX;
- transit route planning;
- privacy and budget guardrails.

## V1+

- background location;
- smart background notifications;
- live flight status;
- live train/bus status;
- live hotel offers;
- Booking.com Demand integration candidate;
- richer transport provider ecosystem;
- overnight Road Journey planning;
- more advanced EV journey intelligence.

## Later

- behavioral traveler learning;
- advanced EV routing;
- broader live travel provider ecosystem;
- sophisticated model routing;
- provider optimization at scale;
- public/shared discovery features as defined elsewhere in the roadmap.

---

# 15. Final Decision Summary

## Integration strategy

> Google-first geo implementation behind AMBLA capability adapters.

## AI architecture

> Hybrid Orchestrator.

## AI gateway

> OpenRouter.

## Default model

> DeepSeek V4 Flash.

## Escalation model

> DeepSeek V4 Pro, only where evals justify it.

## Maps

> Google Maps JavaScript API.

## Places

> Google Places API (New).

## Routing

> Google Routes API.

## Traffic

> Contextual traffic-aware routing.

## Location

> Adaptive foreground tracking via Web Geolocation API.

## Smart Stops

> Deterministic need/logistics + Google candidate discovery + Ambla contextual ranking + user authority.

## Weather

> Google Weather API.

## Fuel

> Google Places when available.

## Hotels

> Discovery through Google Places in V1; live offers deferred.

## Transit

> Google Routes for planning; live operational status deferred.

## FX

> ECB reference rates for indicative conversion.

## Privacy

> Minimized context, provider allowlist, ZDR required, data collection denied, fail closed.

## Reliability

> Graceful degradation and provider independence for core Trip functionality.

---

# 16. Phase 7 Completion

With this document, **Phase 7 — AI, Maps, Location & Integrations** is considered complete at product/architecture-definition level.

The next phase is:

> **Phase 8 — Tech Stack & Architecture**

The decisions in Phase 8 should treat this document, the Domain Model and the Product Definition as authoritative inputs.
