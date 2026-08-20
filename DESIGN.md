# AMBLA — Design & UI Contract

> Operational design summary. Canonical source: `docs/design/Design_System_UI_Specification.md`.

## Visual thesis

> **Warm editorial travel × precise operational UI.**

AMBLA should feel calm, warm, refined and human while remaining precise about:

- time;
- bookings;
- routes;
- changes;
- confidence;
- commitments;
- next actions.

## Core design principles

```text
Context before completeness
Content before containers
Not everything should be a card
Timeline is a signature primitive
Responsive recomposition, not compression
Color never carries critical meaning alone
Motion communicates meaning
Calm ≠ weak hierarchy
Travel better, not faster is structural
```

Mobile:

> **focus**

Desktop:

> **simultaneity**

## Brand usage

Primary visual signature:

> **ambla**

Wordmark direction:

> **Refined Custom**

Preferred symbol territory:

> abstract A / two converging paths.

Avoid literal travel clichés.

Ambla has **no AI avatar/persona**.

## Typography

Official product family:

> **Instrument Sans**

Weights:

```text
400 Regular
500 Medium
600 Semibold
700 Bold only exceptionally
```

Core type scale:

```text
text-xs     12/16
text-sm     14/20
text-md     16/24
text-lg     18/26
title-sm    20/28
title-md    24/32
title-lg    30/38
display-sm  36/44
display-lg  48/56
```

Use tabular numerals for:

- times;
- ETAs;
- durations;
- prices;
- route metrics.

## Core colors

Canvas:

```text
#FAF7F2
```

Primary text:

```text
#262522
```

Primary brand/action Terracotta:

```text
#B84E35
```

Supporting Sage:

```text
#526C43
```

Key semantic colors:

```text
Success  #3F6B50 / bg #E7EEE2
Warning  #9A651F / bg #FFF1D6
Danger   #A7443D / bg #FBE7E4
Info     #456C7A / bg #E7F0F2
```

Never use color as the only semantic differentiator.

## Spacing

4px base scale:

```text
4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96
```

Avoid arbitrary spacing unless there is a real optical/structural reason.

## Radius

```text
4
8
12
16
20
full only when semantically appropriate
```

Avoid giant-radius/bubble UI.

## Elevation

Prefer:

> surface + border + spacing

over heavy shadows.

## Controls

```text
36px  dense desktop only
44px  default
52px  Today/Journey primary low-attention actions
```

## Motion

Functional only.

Typical durations:

```text
120ms  small controls
180ms  selection/menu
260ms  sheet/drawer
320ms  meaningful rearrangement
```

Respect `prefers-reduced-motion`.

No decorative continuous AI motion.

## Component foundation

Official:

```text
React Aria Components
CSS Custom Properties
CSS Modules
Lucide React
AMBLA-owned wrappers/patterns
```

Do not use Radix/Base UI/shadcn visuals as a second default component foundation.

A second primitive foundation requires a demonstrated gap and documented exception.

## Iconography

Lucide:

- outline;
- consistent;
- functional;
- approximately 16/20/24px depending context.

Icon-only controls need accessible names.

## Layout modes

Breakpoints:

```text
compact < 768
medium  768–1023
wide    1024–1439
large   ≥ 1440
```

Mobile design reference: 390px.

Mandatory responsive checks include:

```text
320
360
390
430
768
1024
1280
1440
1600
```

## Application shells

Conceptual shells:

```text
GlobalShell
TripShell
TodayShell
JourneyShell
FocusShell
```

Global mobile navigation:

```text
Home
Trips
New Trip
```

Trip navigation:

```text
Overview
Itinerary
Ideas
Inbox
Bookings
```

Do not make Ambla a tab.

## Timeline

Timeline is not a generic card list.

It must visually articulate:

- time;
- order;
- place;
- travel;
- state;
- commitments;
- Free Time.

Typical items should be structured rows, not oversized cards.

## Map + Timeline

Mobile:

> Timeline first; Map Mode on demand.

Desktop:

> Timeline + Map simultaneously.

Preferred desktop Timeline width:

```text
~400–520px
```

Map uses the remaining workspace.

Large desktop may add an optional inspector when useful.

Timeline is always a non-map accessible equivalent of critical itinerary structure.

## Domain semantics in UI

Never visually equate:

```text
Confirmed = Fixed
Flexible = Unspecified
Estimated = Suggested by Ambla
Booking = TripItem
SmartStopCandidate = RouteStop
TripItem status = Confidence
```

Fixed/Flexible should use explicit words/icons, not color alone.

## Priority language

Use:

```text
❤️ Must-see
👍 Interested
🤔 If there's time
```

Keep individual priorities understandable.

## Free Time

Free Time is legitimate planned content.

Do not show “incomplete day” warnings merely because the day is less full.

No productivity score.

## Source/confidence language

Preferred labels:

```text
Confirmed by you
Source-based
Estimated
Unverified
Suggested by Ambla
```

Price/provenance examples:

```text
R$ 120 · Confirmed
~R$ 340 · Estimated
$$ · Indicative
Price unavailable
```

## Ambla UI

Ambla interaction strength:

```text
Answer
Insight
Suggestion
Proposed Change
```

Proposal anatomy:

```text
Recommendation/outcome
Why
Kept
Changed
Impact
Uncertainty when relevant
Apply / Adjust / Dismiss
```

Do not show a magical AI visual universe.

No purple neon, glow, robot, brain, sparkle identity, or floating AI orb.

## Today

Hierarchy:

```text
NOW
NEXT
IMPORTANT CHANGE
REST OF DAY
```

Today is a low-attention operational presentation, not merely normal Itinerary filtered to today.

## Road Journey

Principle:

> **Ahead, not nearby.**

Prioritize Smart Stop information:

1. time ahead;
2. detour;
3. fit;
4. open/status;
5. price;
6. rating secondary.

Road Journey is not turn-by-turn GPS.

## Accessibility baseline

Design target:

> **WCAG 2.2 AA**

Critical actions must work with:

- keyboard;
- screen reader;
- touch;
- enlarged text;
- reduced motion.

Drag-and-drop must have non-drag alternatives.

## Explicit anti-patterns

Avoid:

### Travel clichés

- airplane logo;
- suitcase;
- passport;
- globe;
- generic map pin as brand.

### AI clichés

- purple neon;
- glow;
- robot;
- digital brain;
- sparkle loaders;
- AI orb.

### SaaS clichés

- dashboarditis;
- meaningless KPI cards/charts;
- glassmorphism;
- endless pill/chip UI;
- blue-purple startup gradient.

### Productivity framing

- completion percentage;
- efficiency score;
- activity-count goals;
- rewarding filled Free Time.

### Mobile

- tiny controls;
- hover-only meaning;
- drag-only actions;
- nested scroll traps;
- permanent map dominance;
- permanent Ambla chat panel.
