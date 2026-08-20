# AMBLA — Design System & UI Specification v0.1

**Status:** Approved  
**Phase:** 9 — Design System & UI Specification  
**Product:** AMBLA — Collaborative Travel Companion  
**Version:** v0.1  
**Date:** 2026-08-20

---

# 1. Purpose

This document consolidates the implementation-ready visual and interaction system for AMBLA V1.

It must be read together with:

1. Definição Oficial do Produto — v0.1
2. AMBLA — Brand Definition v0.1
3. AMBLA V1 Product Definition
4. AMBLA Product Evolution Roadmap
5. AMBLA User Journey & UX v0.1
6. AMBLA Domain Model v0.1
7. AMBLA AI, Maps, Location & Integrations v0.1
8. AMBLA Tech Stack & Architecture v0.1

Earlier product, domain, integration and architecture decisions remain authoritative.

This phase does not reopen Phases 1–8.

The official external category is:

> **Collaborative Travel Companion**

Inside the product, the intelligence is simply:

> **Ambla**

Examples:

- Ask Ambla
- Ambla suggestion
- Ambla found a conflict

There is no separate AI character.

---

# 2. Phase 9 contexts

```text
A — Design Philosophy & Visual Grammar          ✅
B — Brand Expression & Visual Assets            ✅
C — Foundations & Design Tokens                 ✅
D — Responsive Layout & Application Shells      ✅
E — Component Architecture & Library Strategy   ✅
F — Trip Planning Visual System                 ✅
G — Ambla Interaction & Proposal System         ✅
H — Active Trip / Today                         ✅
I — Road Journey & Smart Stops                  ✅
J — System States, Accessibility & Consolidation✅
```

---

# 3. Core UI thesis

> **Warm editorial travel × precise operational UI.**

AMBLA should combine:

### Warm editorial travel

- space;
- rhythm;
- calm;
- photography;
- sense of place;
- travel personality;
- human pacing.

### Precise operational UI

- time;
- bookings;
- changes;
- routes;
- confidence;
- commitments;
- clear next actions.

Planning can feel more editorial.

Active Trip and Road Journey become more operational as attention cost increases.

---

# 4. Design principles

## 4.1 Context before completeness

Show what matters now, not everything the system knows.

## 4.2 Content before containers

Visual hierarchy should prefer:

```text
Typography
↓
Whitespace
↓
Separators
↓
Section surfaces
↓
Cards when justified
```

Not:

```text
Card
inside card
inside rounded panel
inside dashboard
```

## 4.3 Not everything should be a card

A card is appropriate when content:

- represents an independent entity;
- is selectable;
- has its own actions;
- requires a clear grouped boundary.

Otherwise prefer:

- lists;
- timeline structure;
- sections;
- typography;
- whitespace;
- dividers.

## 4.4 Timeline is a signature primitive

Timeline represents the relationship between:

- time;
- order;
- place;
- travel;
- state;
- commitments;
- free time.

It is not a generic vertical list.

## 4.5 Responsive recomposition, not compression

Mobile:

> focus.

Desktop:

> simultaneity.

The mental model stays the same.

## 4.6 One visual signal must not collapse independent domain dimensions

Never visually equate:

```text
Confirmed = Fixed
Flexible = Unspecified
Estimated = Suggested by Ambla
Booking = TripItem
SmartStopCandidate = RouteStop
TripItem status = Confidence
```

These concepts must remain visually and semantically separate.

## 4.7 AI has no special visual universe

Ambla must not use:

- purple neon;
- glow;
- magic gradients;
- robots;
- digital brains;
- sparkles as identity;
- AI orbs.

Ambla is recognized through:

- context;
- language;
- proposal structure;
- signature;
- decision review.

## 4.8 Motion communicates meaning

Motion is used for:

- continuity;
- rearrangement;
- relationship;
- state change;
- progress.

Not decoration.

## 4.9 Calm does not mean weak hierarchy

Most of the interface should be visually calm.

Important decisions must still be unmistakable.

## 4.10 Travel better, not faster is structural

The UI must treat:

- Free Time as valid content;
- a less full day as potentially better;
- Completed as a state, not a productivity score.

No gamified itinerary completion.

---

# 5. Contextual density modes

These are design modes, not user settings.

## Explore / Entry

Low density.

Prioritize:

- desire;
- understanding;
- first action.

## Planning

Medium density.

Prioritize:

- structure;
- comparison;
- editing;
- collaboration.

## Active Trip / Today

Low density.

Prioritize:

- Now;
- Next;
- changes;
- booking access;
- directions.

## Active Road Journey

Minimal density.

Prioritize:

- next operational decision;
- route progress;
- ETA;
- next stop;
- low-attention actions.

No V1 compact/comfortable density toggle.

---

# 6. Brand expression

## 6.1 Logo architecture

AMBLA is:

> **wordmark-first**

Primary visual signature:

> **ambla**

Lowercase is the official visual direction.

Architecture:

```text
PRIMARY
ambla

SECONDARY
symbol + ambla

COMPACT
symbol

APP ICON
symbol adapted for small sizes
```

## 6.2 Wordmark direction

Official direction:

> **Refined Custom**

The wordmark should use a humanist / neo-grotesk base with subtle proprietary adjustments.

Recommended customization territory:

- `a`;
- `m`;
- rhythm / spacing.

Do not force literal travel illustrations inside the letters.

## 6.3 Symbol

Preferred symbol:

> **An abstract A formed by two converging paths.**

It may suggest:

- collaboration;
- different travelers;
- different preferences;
- movement;
- convergence.

It must not resemble:

- a road logo;
- a map pin;
- an airplane;
- a compass;
- a logistics company.

The symbol should remain independent from the wordmark.

Do not replace the `a` in `ambla` with the symbol by default.

## 6.4 App icon

Use:

> brand-accent field + warm light symbol.

The symbol must remain recognizable at:

```text
16 px
24 px
32 px
48 px
128 px
180 px
512 px
```

No wordmark text inside the app icon.

## 6.5 Photography

Photography should feel:

> **documentary / editorial**

Prefer:

- streets;
- architecture;
- cafés;
- markets;
- landscapes;
- restaurants;
- transport moments;
- natural human moments.

Avoid:

- staged tourists;
- airport clichés;
- passport imagery;
- generic backpacker ads;
- exaggerated sunset imagery.

Treatment:

> natural light, restrained contrast, warm-neutral color, believable saturation.

## 6.6 Illustration

AMBLA does not require a complete illustration system in V1.

Use illustration selectively for:

- conceptual onboarding;
- empty states when truly useful;
- route explanations;
- educational diagrams;
- marketing.

Preferred style:

> abstract editorial linework / shapes.

No mascot.

No Ambla avatar.

---

# 7. Typography

## 7.1 Product typeface

Official V1 product typeface:

> **Instrument Sans**

Use one main interface family.

Do not add a second decorative heading family for the product UI.

The custom wordmark carries additional brand personality.

## 7.2 Weights

```text
400 Regular    body
500 Medium     controls / emphasis
600 Semibold   headings / strong emphasis
700 Bold       exceptional / marketing use only
```

Avoid excessive bold.

## 7.3 Type scale

| Token | Size | Line height | Main use |
|---|---:|---:|---|
| `text-xs` | 12 | 16 | exceptional metadata |
| `text-sm` | 14 | 20 | secondary UI |
| `text-md` | 16 | 24 | default body |
| `text-lg` | 18 | 26 | emphasized content |
| `title-sm` | 20 | 28 | subsection |
| `title-md` | 24 | 32 | section/page |
| `title-lg` | 30 | 38 | primary screen title |
| `display-sm` | 36 | 44 | editorial moments |
| `display-lg` | 48 | 56 | landing / brand surfaces |

## 7.4 Operational numbers

Use tabular numerals for:

- times;
- ETAs;
- durations;
- prices;
- route metrics.

```css
font-variant-numeric: tabular-nums;
```

---

# 8. Color system

## 8.1 Neutral palette

| Token | HEX | Purpose |
|---|---|---|
| `ivory-50` | `#FAF7F2` | main canvas |
| `ivory-100` | `#F3EDE4` | subtle surface |
| `sand-200` | `#EAE1D5` | grouped / selected surface |
| `sand-300` | `#D8CEC0` | default border |
| `sand-400` | `#B8ADA0` | strong border |
| `charcoal-600` | `#6B655E` | secondary text |
| `charcoal-700` | `#4D4944` | strong secondary |
| `charcoal-800` | `#34312E` | heading support |
| `charcoal-900` | `#262522` | primary text |
| `charcoal-950` | `#191816` | maximum emphasis |

Primary canvas:

> `#FAF7F2`

Elevated surfaces may use:

- `#FFFDF9`;
- `#FFFFFF`.

## 8.2 Terracotta — primary brand accent

```text
50   #FFF5F1
100  #FDE8E1
200  #F7CFC2
300  #EEAF9C
400  #DE866E
500  #C96A52
600  #B84E35
700  #A94631
800  #773327
900  #612D25
```

Official primary accent:

> **`#B84E35`**

Use for:

- primary actions;
- active selection;
- brand emphasis;
- important interactive focus.

## 8.3 Sage — supporting accent

```text
50   #F4F7F1
100  #E7EEE2
200  #CBD9C1
300  #A9C09B
400  #839F72
500  #698657
600  #526C43
700  #425737
800  #36462E
```

Main supporting tone:

> `#526C43`

Sage does not automatically mean Confirmed.

## 8.4 Semantic colors

| State | Foreground | Background |
|---|---|---|
| Success | `#3F6B50` | `#E7EEE2` |
| Warning | `#9A651F` | `#FFF1D6` |
| Danger | `#A7443D` | `#FBE7E4` |
| Info | `#456C7A` | `#E7F0F2` |
| Brand | `#B84E35` | `#FDE8E1` |

Color must never be the sole carrier of meaning.

## 8.5 Key contrast pairs

Approximate WCAG contrast:

```text
#262522 on #FAF7F2 ≈ 14.34:1
#6B655E on #FAF7F2 ≈ 5.39:1
#B84E35 on #FFFFFF ≈ 5.02:1
#3F6B50 on #FFFFFF ≈ 6.12:1
#A7443D on #FFFFFF ≈ 5.94:1
#456C7A on #FFFFFF ≈ 5.71:1
```

---

# 9. Spacing

Base operational unit:

> **4 px**

Tokens:

```text
space-0      0
space-0.5    2px
space-1      4px
space-2      8px
space-3      12px
space-4      16px
space-5      20px
space-6      24px
space-8      32px
space-10     40px
space-12     48px
space-16     64px
space-20     80px
space-24     96px
```

`2px` is an exceptional optical adjustment token.

Avoid arbitrary spacing values when a system token works.

---

# 10. Shape

## Radius tokens

```text
radius-none   0
radius-xs     4px
radius-sm     8px
radius-md     12px
radius-lg     16px
radius-xl     20px
radius-full   999px
```

Typical usage:

```text
Button / Input      10–12px
Card                12px
Panel               16px
Bottom Sheet        20px top corners
Map overlay         12px
Chip / tag          full only when semantically appropriate
```

Avoid default 24px+ rounded rectangles.

Avoid bubble UI.

---

# 11. Borders and elevation

AMBLA is:

> **border + surface + spacing first**

not shadow-heavy.

## Borders

```text
border-default  1px #D8CEC0
border-strong   1px #B8ADA0
border-active   1px #B84E35
```

## Shadows

```text
shadow-xs
0 1px 2px rgba(38,37,34,.06)

shadow-sm
0 4px 12px rgba(38,37,34,.08)

shadow-md
0 12px 32px rgba(38,37,34,.12)
```

Use `shadow-md` mainly for:

- dialogs;
- floating panels;
- sheets;
- overlays.

Normal cards do not need default floating elevation.

---

# 12. Control sizing

```text
control-sm   36px
control-md   44px
control-lg   52px
```

Default:

> **44px**

Today / Active Journey:

> **52px preferred for primary low-attention actions.**

`36px` is acceptable only for dense desktop planning contexts.

---

# 13. Focus

Never remove focus indication without replacement.

Default visible focus pattern:

```text
2px surface separation
+
2px #456C7A outer focus ring
```

Focus must be visible on all backgrounds.

---

# 14. Motion

## Duration

```text
motion-instant       0ms
motion-fast        120ms
motion-base        180ms
motion-slow        260ms
motion-rearrange   320ms
```

## Easing

```text
ease-standard
cubic-bezier(0.2, 0, 0, 1)

ease-emphasized
cubic-bezier(0.2, 0.8, 0.2, 1)
```

Use:

```text
120ms → hover / pressed / small controls
180ms → menus / selection / opacity
260ms → drawer / sheet
320ms → Timeline reorder / proposal rearrangement
```

Avoid:

- bounce;
- elastic motion as default;
- perpetual animation;
- decorative AI animation.

## Reduced motion

With `prefers-reduced-motion: reduce`:

- remove rearrangement motion;
- minimize large translations;
- remove parallax;
- remove decorative motion;
- preserve state understanding through immediate visual changes.

---

# 15. Theme strategy

V1 is:

> **Light-first**

No full dark-mode requirement in V1.

Tokens must still be semantic to permit future themes.

Use:

```text
bg-canvas
bg-surface
text-primary
text-secondary
border-default
action-primary
status-danger
```

Do not hardwire component semantics directly to primitive color names.

---

# 16. Token hierarchy

```text
PRIMITIVE
terracotta-600
charcoal-900
space-4
radius-md

↓ 

SEMANTIC
text-primary
bg-canvas
action-primary
border-default
status-danger

↓

COMPONENT
button-primary-bg
timeline-line
sheet-radius
trip-item-selected-bg
```

Components should consume semantic/component tokens.

---

# 17. Responsive modes

| Mode | Viewport | Product intention |
|---|---:|---|
| `compact` | `<768px` | mobile / focus |
| `medium` | `768–1023px` | tablet / intermediate |
| `wide` | `1024–1439px` | desktop |
| `large` | `≥1440px` | maximum simultaneity |

Primary mobile design reference:

> **390px**

Mandatory testing widths:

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

---

# 18. Grid

## Compact

```text
4 columns
16px margin
12px gutter
```

## Medium

```text
8 columns
24px margin
16px gutter
```

## Wide / Large

```text
12 columns
32px margin
24px gutter
```

Map + Timeline is a workspace and may use its own split layout.

---

# 19. Content widths

```text
Readable   720px
Standard   1120px
Workspace  available width / no artificial max
```

Readable:

- forms;
- settings;
- proposal reasoning;
- onboarding.

Standard:

- Home;
- Trips;
- Overview;
- Bookings;
- Ideas.

Workspace:

- Itinerary;
- Map + Timeline;
- Road Journey.

---

# 20. Application shells

Official shells:

```text
GlobalShell
TripShell
TodayShell
JourneyShell
FocusShell
```

These are composition modes inside one product.

---

# 21. Global mobile navigation

V1 global navigation remains:

- Home
- Trips
- New Trip

`New Trip` is an action, not merely another tab.

Baseline navigation height:

```text
64px + safe-area-inset-bottom
```

No oversized floating action button.

---

# 22. Trip navigation

Main destinations:

- Overview
- Itinerary
- Ideas
- Inbox
- Bookings

Secondary destinations:

- Travelers
- Search
- Share
- Settings

Ambla is not a tab.

## Mobile

Use horizontal Trip Tabs below Trip Header.

Do not compress all five Trip destinations into a bottom navigation bar.

Do not truncate labels by default.

## Desktop

Trip navigation remains horizontal.

Do not add a permanent second sidebar for Trip navigation.

---

# 23. Desktop global navigation

## Wide

Compact global rail:

```text
76px
```

## Large

Expanded global sidebar:

```text
216px
```

Only Home, Trips and New Trip remain global.

---

# 24. Header dimensions

Desktop:

```text
app header    64px
trip tabs     48px
```

Mobile:

```text
trip header   56px
trip tabs     44px
```

Prefer surface + separator over default shadow.

---

# 25. Itinerary responsive composition

## Mobile

Timeline is primary.

Map is available on demand.

## Desktop

Preferred split:

```text
Timeline  400–520px
Map       flexible remainder
```

Do not force 50/50.

## Large desktop

Optional inspector:

```text
360px
```

Inspector exists only while useful.

---

# 26. Mobile map mode

Map may become fullscreen.

Selected content appears as a contextual sheet.

Bottom sheet behavioral detents:

```text
peek       ~28dvh
medium     ~58dvh
expanded   ~92dvh
```

These are targets, not rigid universal dimensions.

Sheets must always provide an explicit accessible close path.

Gestures may enhance the experience but must never be the only dismissal mechanism.

---

# 27. Scroll ownership

Mobile:

> one primary vertical scroll whenever possible.

Desktop Map + Timeline:

```text
Timeline   own scroll
Map        stable canvas
Inspector  own scroll
```

Avoid unnecessary nested scrolling.

---

# 28. Viewport handling

Fullscreen web/PWA layouts should use dynamic viewport behavior.

Prefer:

```css
min-height: 100dvh;
```

Use safe-area insets where relevant.

Landscape phone must not automatically become desktop architecture.

Use container queries for components where local available space matters.

---

# 29. Permission-aware layout

Permissions:

```text
View
Participate
Edit
```

Do not show disabled editing controls everywhere.

Recompose actions.

Examples:

```text
View        → no edit affordance
Participate → Suggest change
Edit        → Edit
```

---

# 30. Context E — Component Architecture & Library Strategy

## 30.1 Official decision

AMBLA V1 uses:

> **React Aria Components as the primary accessible behavior foundation.**

Supporting UI choices:

```text
React Aria Components
CSS Custom Properties
CSS Modules
Lucide React
AMBLA-owned wrappers and product patterns
```

Do not make Radix UI, Base UI and React Aria simultaneous default foundations.

A second primitive foundation may only be introduced when:

1. React Aria has a proven functional gap;
2. the gap materially affects the product;
3. native implementation would be riskier;
4. focus/portal/keyboard behavior has been tested;
5. the exception is documented.

## 30.2 Why React Aria is the preferred foundation

It aligns with AMBLA because it provides strong support for:

- keyboard interaction;
- screen readers;
- touch;
- mouse;
- focus management;
- internationalization;
- date/time interactions;
- accessible drag and drop;
- custom styling.

This is especially valuable for:

- Timeline reordering;
- international travel dates;
- mobile touch usage;
- collaborative planning;
- accessible overlays.

## 30.3 shadcn/UI strategy

AMBLA does not use the default shadcn visual language as its design system.

The useful principle to retain is:

> **Own the top layer of component code.**

AMBLA components live in `packages/ui`.

Do not copy a large prebuilt component set before a real use exists.

## 30.4 Styling strategy

Use:

> **CSS Custom Properties + CSS Modules**

Reasons:

- no additional visual framework dependency;
- direct mapping to AMBLA design tokens;
- predictable styles;
- local component ownership;
- clear product-specific visual grammar.

Utility CSS may be reconsidered only if implementation evidence shows a real benefit.

## 30.5 Icon library

Official functional icon library:

> **Lucide React**

Style:

- outline;
- lightly softened;
- consistent;
- functional.

Default visual sizes:

```text
16px metadata
20px standard UI
24px primary controls
```

Default stroke target:

```text
~1.75–2px
```

Decorative icons:

```text
aria-hidden="true"
```

Icon-only buttons require an accessible name.

## 30.6 Component layers

```text
packages/ui
├── foundations
├── primitives
├── composites
├── patterns
├── icons
└── utilities
```

### Foundations

- tokens;
- typography;
- spacing;
- color;
- motion;
- responsive utilities.

### Primitives

Examples:

- Button
- IconButton
- Link
- TextField
- TextArea
- Checkbox
- RadioGroup
- Switch
- Select
- ComboBox
- DateField
- DatePicker
- TimeField
- Tabs
- Menu
- Popover
- Tooltip
- Dialog
- AlertDialog
- Modal
- Sheet
- Separator
- Avatar
- Badge
- StatusLabel
- Skeleton
- Spinner

### Composites

Examples:

- FormField
- SearchField
- DateTimeField
- EmptyState
- InlineNotice
- ErrorNotice
- ConfirmationBar
- ParticipantStack
- SourceLabel
- ConfidenceLabel
- PriceLabel
- PermissionAction

### Product patterns

Examples:

- TripItemRow
- Timeline
- TimelineNode
- TravelLegRow
- FreeTimeBlock
- BookingSummary
- FlexibilityMatrix
- PrioritySummary
- MapMarker
- TripProposal
- ChangeDiff
- AmblaInsight
- TodayNow
- TodayNext
- ImportantChange
- JourneyHeader
- JourneyTimeline
- SmartStopCandidate
- RouteAnchor
- RouteCostSummary

Product patterns must not leak into generic primitive APIs.

## 30.7 Buttons

Variants:

```text
primary
secondary
tertiary
destructive
```

Avoid adding many stylistic variants.

States:

```text
default
hover
pressed
focus-visible
loading
disabled
```

Disabled controls must not be used as the primary way to explain unavailable actions.

If an action is unavailable for a meaningful reason, communicate the reason.

## 30.8 Forms

Rules:

- visible labels;
- placeholder is not a label;
- errors near the field;
- preserve user input after recoverable errors;
- required state explicit;
- help text when it prevents error;
- validation message explains correction;
- do not validate every keystroke when it creates noise.

## 30.9 Overlays

Use the least disruptive overlay appropriate to the decision.

```text
Popover → small contextual action
Sheet   → contextual detail / mobile inspection
Dialog  → focused task
AlertDialog → destructive / irreversible decision
```

Do not use modal dialogs for routine navigation.

## 30.10 Tooltips

Tooltips are supplementary.

They must never be the only way to understand:

- an icon;
- a required action;
- a warning;
- a status.

Touch devices must not depend on hover.

## 30.11 Drag and drop

Timeline reorder must support:

- mouse;
- touch;
- keyboard;
- screen reader.

Use an explicit drag handle where reorder is available.

Also provide non-drag alternatives such as:

- Move up;
- Move down;
- Move to another day.

Drag-and-drop is never the sole way to reorganize the itinerary.

## 30.12 Toasts

Use toasts for routine confirmation only.

Examples:

- Added to Tuesday.
- Booking saved.
- Invitation copied.

Do not put essential warnings exclusively inside disappearing toasts.

---

# 31. Context F — Trip Planning Visual System

## 31.1 Timeline anatomy

Preferred row structure:

```text
TIME
│
●  Trip item title
│  supporting metadata
│
│  Travel / transition
│
●  Next item
```

The time rail remains visually stable.

The content may expand under the item.

## 31.2 TripItemRow

A Trip Item is usually a structured row, not a large card.

Visible priority:

1. time;
2. title;
3. category / short context;
4. duration if useful;
5. priority/status only when useful;
6. travel relation.

Details remain progressive.

## 31.3 Timeline node language

Default planned item:

> solid neutral node.

Selected item:

> terracotta emphasis + outline/focus treatment.

Suggested candidate:

> hollow node / clearly provisional treatment.

Completed:

> reduced prominence + explicit completed indicator.

Skipped:

> reduced prominence + explicit `Skipped` label.

Fixed:

> lock icon/label beside the fixed dimension or concise summary.

Do not encode Fixed purely through node color.

## 31.4 Booking visual language

A Booking and a Trip Item remain distinct.

When a Trip Item is linked to a confirmed Booking, use language such as:

> **Booking confirmed**

Do not use a generic lock alone because:

> Confirmed ≠ Fixed.

Booking detail may show:

- provider;
- confirmation;
- date/time;
- source;
- price;
- related Trip Item;
- Fixed × Flexible dimensions.

## 31.5 Fixed × Flexible

Full flexibility information belongs in detail.

Example:

```text
Place       Fixed
Date        Fixed
Time        Flexible
Duration    Flexible
```

Use explicit words plus icons.

Recommended:

```text
Fixed       lock
Flexible    bidirectional / adjust icon
Unspecified neutral dash / "Not set"
```

Do not create a single global badge:

> `FIXED ITEM`

unless every relevant dimension is genuinely fixed and the wording remains accurate.

## 31.6 Unspecified

`Unspecified` is intentionally neutral.

It means:

> not decided / not known.

It must not visually imply flexibility.

## 31.7 Priorities

Individual priorities remain:

```text
❤️ Must-see
👍 Interested
🤔 If there's time
```

Timeline should show only a concise summary when useful.

Do not create a numerical group score.

## 31.8 Free Time

Free Time is first-class content.

Preferred presentation:

- open visual breathing room;
- clear start/end time;
- calm neutral styling;
- optional short guidance.

Example:

```text
15:00–18:00

Free time

Explore nearby, take a break,
or leave it open.
```

Do not show a warning for unfilled time.

## 31.9 Travel Legs

Travel Legs are structural.

Example:

```text
09:30
Train · Rome → Florence
1h32
Booking confirmed
```

Car Journey:

```text
06:00
Uberlândia → São Paulo
590 km
~7h30 driving
~9h journey
[ Open journey ]
```

Travel Legs may use a wider structural band than ordinary Trip Items.

## 31.10 Map markers

Use Google Advanced Markers with AMBLA visual treatment.

Map marker priorities:

- sequence number;
- selection state;
- provisional vs planned state;
- accessible name.

Do not use marker color to encode multiple domain dimensions.

Recommended visual distinctions:

```text
planned      solid marker
selected     terracotta outline/emphasis
candidate    hollow/provisional marker
route anchor anchor/lock treatment
completed    reduced emphasis
```

## 31.11 Map + Timeline synchronization

Selecting Timeline item:

> highlight corresponding map marker.

Selecting marker:

> focus corresponding Timeline item.

On mobile, opening Map Mode must preserve the selected day and item.

## 31.12 Map accessibility

The Timeline is always a non-map equivalent of itinerary structure.

The user must never need to visually interpret the map to access:

- stop name;
- sequence;
- time;
- status;
- action.

Interactive markers require:

- keyboard focus;
- accessible title/name;
- click/keyboard activation;
- focus restoration after overlays close.

## 31.13 Source and confidence

Trust hierarchy:

```text
User confirmed
↓
Trusted source
↓
Estimate
↓
Ambla inference
```

UX labels:

```text
Confirmed by you
Source-based
Estimated
Unverified
Suggested by Ambla
```

Avoid standalone ambiguous `Confirmed` where it could be confused with Trip Item or Booking status.

Source/confidence is usually visible in detail, not repeated on every Timeline row.

## 31.14 Prices

Price display must preserve provenance.

Examples:

```text
R$ 120 · Confirmed
~R$ 340 · Estimated
$$ · Indicative
Price unavailable
```

For FX:

```text
€100
≈ R$ 640 indicative
```

Original currency remains primary truth.

Never invent exact prices from price bands.

---

# 32. Context G — Ambla Interaction & Proposal System

## 32.1 Ambla response types

```text
Answer
Insight
Suggestion
Proposed Change
```

The visual treatment becomes stronger only as user decision weight increases.

## 32.2 Entry points

Ambla appears contextually:

```text
Ask Ambla
Review with Ambla
Fit with Ambla
Replan with Ambla
```

No permanent AI navigation tab.

No floating AI orb.

## 32.3 Answer

Simple information.

Keep compact.

## 32.4 Insight

A meaningful observation.

Pattern:

```text
Observation
Reason
Optional next action
```

Do not force an action when none is necessary.

## 32.5 Suggestion

Recommended structure:

```text
Recommendation
Reason
Impact
Action
```

Example:

```text
Consider moving the museum to Friday.

It keeps Thursday more relaxed and avoids
the afternoon rain forecast.

[ See updated plan ]
```

## 32.6 Proposed Change

A Proposed Change is a reviewable state.

The official Trip remains unchanged until Apply.

Required anatomy:

```text
Recommendation / outcome
Why
Kept
Changed
Impact
Uncertainty when relevant
Actions
```

Primary actions:

```text
Apply
Adjust
Dismiss
```

`Dismiss` means the official plan remains unchanged.

## 32.7 Current × Suggested

Only show material differences.

Example:

```text
CHANGED

Trevi
Tuesday → Wednesday

Lunch
13:00 → 13:45

Free time
+1h20
```

Mobile:

> stacked Current → Suggested.

Desktop:

> side-by-side when comparison materially improves understanding.

Do not render two complete itineraries when only three fields changed.

## 32.8 Preserve What Matters

Proposal preview should make protected anchors visible.

Example:

```text
KEPT
Vatican booking
Colosseum must-see
Dinner reservation

CHANGED
Trevi → Wednesday
Lunch +45 min
Added 1h20 free time

WHY
~48 min less travel
Less rushing before dinner
```

## 32.9 Fixed / confirmed protection

If a proposal would materially affect:

- a fixed property;
- a confirmed booking;
- a hard constraint;

the proposal must explicitly identify this.

Never hide such a change inside a generic Apply.

Changing itinerary representation must never imply the external booking was changed.

## 32.10 Stale proposals

If the Trip revision changed after the proposal was generated:

- disable blind Apply;
- explain that the Trip changed;
- revalidate or regenerate.

Recommended UX:

> **The trip changed since this suggestion.**  
> Review the updated proposal before applying it.

Do not expose internal `baseRevision` numbers to normal users.

## 32.11 Ambla confidence

Do not show pseudo-scientific AI confidence percentages.

Express uncertainty through factual language:

- Opening hours couldn't be verified.
- Travel time is estimated.
- Fuel price unavailable.
- This is based on current route data.

## 32.12 Explainability

Do not expose chain-of-thought.

Use concise reason categories:

- travel time;
- opening hours;
- booking;
- constraint;
- priority;
- preference;
- weather;
- cost;
- current position.

## 32.13 Apply

Apply is only enabled after:

- domain validation;
- permission validation;
- revision validation;
- required explicit confirmation.

## 32.14 Undo

After meaningful Ambla changes:

> **Trip updated. Undo**

Undo must not exist only inside a short-lived visual notification.

Provide at least one recoverable path for the current change context.

## 32.15 Ambla visual identity

No avatar.

No special AI gradient.

No animation spectacle.

Use:

- normal typography;
- clear title;
- small brand signature;
- structured sections;
- brand accent only where needed.

---

# 33. Context H — Active Trip / Today

## 33.1 Today hierarchy

Official order:

```text
1. NOW
2. NEXT
3. IMPORTANT CHANGE
4. REST OF DAY
5. OPTIONAL CONTEXT
```

Today is not simply the normal Itinerary filtered to the current date.

It is a low-attention presentation mode.

## 33.2 Now

Example:

```text
NOW

Colosseum
10:00–12:00

[ Details ]
[ Directions ]
[ Ask Ambla ]
```

If nothing is scheduled:

```text
NOW

Free time
until 15:30
```

Do not treat this as missing content.

## 33.3 Next

Next must answer:

- what;
- when;
- where;
- how long to get there;
- approximately when to leave;
- booking status if relevant.

Example:

```text
NEXT

Roscioli
Dinner · 19:30
Booking confirmed

Leave around 19:00
~22 min travel

[ Directions ]
[ Booking ]
```

## 33.4 Important Change

Use only for materially relevant changes.

Example:

```text
IMPORTANT

Your train is delayed by 45 min.
2 later plans may be affected.

[ Review day ]
```

Do not use this treatment for routine updates.

## 33.5 Rest of Day

Use simplified Timeline.

Less metadata than Planning mode.

Advanced editing stays secondary.

## 33.6 Primary action sizing

Today primary actions should normally use:

> `control-lg = 52px`.

## 33.7 Directions

AMBLA does not implement turn-by-turn GPS navigation.

`Directions` opens a supported navigation application such as:

- Google Maps;
- Apple Maps;
- other supported external navigation.

AMBLA owns:

> what the next destination is and why it matters.

The navigation app owns turn-by-turn guidance.

## 33.8 Location permission

Do not request location during onboarding.

Request it only when the benefit is clear.

Recommended permission pre-prompt:

```text
Use your current location?

It helps Ambla estimate how far you are
from the next stop and detect meaningful delays.

[ Use location ]
[ Not now ]
```

Then trigger the browser permission.

If denied:

- Today still works;
- manual status remains possible;
- do not repeatedly nag.

## 33.9 Location presentation

Prefer derived user value:

> `~22 min from next stop`

over raw coordinates.

Do not expose exact latitude/longitude unless a technical feature truly requires it.

## 33.10 Location inference

Never automatically mark an activity completed because the device passed near it.

Prefer:

> You appear to have passed this stop.

with explicit user choices.

## 33.11 Offline Today

When critical trip data is cached:

```text
You're offline.

Your saved trip information is still available.
Some live information may be unavailable.
```

Keep accessible when possible:

- itinerary;
- next items;
- addresses;
- booking metadata;
- confirmation numbers;
- critical notes.

Do not imply live information is current while offline.

## 33.12 Completed and skipped

Completed:

> visually reduced.

Skipped:

> explicitly labeled.

No points.

No streak.

No progress score.

---

# 34. Context I — Road Journey & Smart Stops

## 34.1 Journey principle

Road Journey is:

> part of the Trip.

It is not a separate product.

## 34.2 Road Journey is not GPS navigation

AMBLA does not provide turn-by-turn navigation in V1.

It provides:

- route understanding;
- journey timing;
- planned stops;
- Smart Stops;
- route cost context;
- contextual replanning;
- next stop;
- external Directions.

## 34.3 Active Journey hierarchy

Preferred mobile hierarchy:

```text
NEXT STOP
↓
TIME AHEAD
↓
ETA / JOURNEY STATUS
↓
PRIMARY ACTION
↓
JOURNEY TIMELINE
↓
OPTIONAL MAP / DETAILS
```

## 34.4 Key metrics

Distinguish:

```text
Driving time
Estimated journey time
Expected arrival
```

Never present them as one number.

## 34.5 Active Journey actions

Low-attention actions:

- Directions
- We need a break
- Find stop ahead
- Replan journey

Primary controls use large touch targets.

Complex filters remain secondary.

## 34.6 Smart Stop Candidate

A candidate is provisional.

It must not look like an official planned Route Stop.

Recommended visual anatomy:

```text
Café da Serra

Good stop in ~35 min

+4 min detour
Open now
$$ · Indicative

Coffee · Bathroom
Fuel nearby

[ Add stop ]
```

Information priority:

1. when / time ahead;
2. detour;
3. fit;
4. open/status;
5. price;
6. rating as secondary.

## 34.7 Ahead, not nearby

Recommendations are route-relative.

Prefer:

```text
~18 min ahead
+2 min detour
```

over:

```text
3.1 km away
```

when the route-relative information is more useful.

## 34.8 Combined needs

Show combined utility clearly:

```text
Lunch + Fuel + Rest
~50 min stop
+5 min detour
```

Do not overpack needs simply to increase recommendation score.

## 34.9 Accepting a Smart Stop

Flow:

```text
SmartStopCandidate
↓
user accepts
↓
impact preview when route changes materially
↓
RouteStop
↓
new RoutePlan
```

The visual treatment must change when the candidate becomes part of the official plan.

## 34.10 Route Anchors

Route Anchors are visually protected.

Example:

```text
13:00
Pick up Ana
Fixed time
```

Smart Stops adapt around the anchor.

## 34.11 Passed stops

Do not infer Completed.

Preferred message:

```text
You appear to have passed the planned stop.

[ Find another ahead ]
[ Keep current plan ]
[ Skip stop ]
```

## 34.12 Costs

Road Journey costs may show:

```text
Fuel estimate
Tolls when available
Known stop costs
```

Examples:

```text
Fuel
~R$ 340 · Estimated

Tolls
R$ 62 · Source-based

Stops
Not included
```

Fuel price:

```text
R$ 6.19/L
Source-based · observed recently
```

If unavailable:

> **Price unavailable**

Do not show false precision.

## 34.13 Safety principle

Road Journey UI must not encourage complex interaction while driving.

Default active interface:

- large targets;
- limited choices;
- minimal copy;
- readable hierarchy;
- no dense editing.

Do not attempt to infer driver vs passenger from unreliable heuristics and silently lock the UI.

Instead:

- design the active shell for low attention;
- keep complex editing behind secondary actions;
- clearly recommend stopping or passenger use for complex changes.

Future:

- voice;
- CarPlay;
- Android Auto.

## 34.14 Map during active Journey

Map may remain visible or available, but must not require continuous manipulation.

The Journey timeline and Next Stop remain usable without interacting with the map.

---

# 35. Context J — System States

## 35.1 State priority

System feedback should preserve:

1. context;
2. user input;
3. current plan;
4. recoverability.

Do not replace an entire screen with a generic error if only one provider capability failed.

## 35.2 Loading

Avoid loader flicker for very short operations.

Recommended behavior:

```text
< ~300ms
no intrusive loader

~300ms+
local busy state

long provider operation
progress/status explanation
```

Skeletons are appropriate only when the approximate content structure is known.

Do not use shimmering skeletons as decorative background.

## 35.3 Button loading

When an action is executing:

- preserve button width;
- keep action label understandable;
- prevent accidental duplicate execution;
- announce state when necessary.

Example:

```text
Apply changes
→ Applying…
```

## 35.4 Partial loading

Map, weather, route enrichment and Ambla may load independently.

The Trip should not wait for every provider before becoming usable.

## 35.5 Empty states

Empty states should:

- state what is empty;
- explain value briefly;
- offer one clear next action.

Examples:

### Itinerary

```text
Nothing planned yet.

Add an idea yourself or ask Ambla
to build a first plan.

[ Add something ]
```

### Bookings

```text
No bookings added yet.

Add anything already confirmed so
Ambla can plan around it.

[ Add booking ]
```

Avoid generic illustration-heavy empty states.

## 35.6 Errors

Errors should:

- say what failed;
- preserve context;
- provide a next action;
- avoid humor for meaningful problems.

Example:

```text
We couldn't verify opening hours for this place.

You can still keep it in the itinerary
and check the official source.
```

## 35.7 Error scope

```text
Field error     → near field
Component error → inside component
Capability error→ contextual notice
Page error      → only when page truly unavailable
```

## 35.8 Offline

Use a persistent but non-blocking state:

```text
Offline
Showing saved trip information.
Some live details may be unavailable.
```

Do not promise offline mutation unless implementation explicitly supports it.

If editing requires connection:

> **Changes need a connection.**

Preserve the user's intent/input when possible.

## 35.9 Realtime updates

Routine remote changes should be subtle.

Examples:

- item appears;
- priority updates;
- participant joins.

Do not show toast spam for every realtime event.

Important remote changes affecting the user's current edit require explicit conflict handling.

## 35.10 Concurrent edits

If another participant changes the same relevant state:

- do not silently overwrite;
- preserve local input;
- explain conflict;
- refresh/review safely.

## 35.11 Stale external data

When volatile data matters, expose recency when useful.

Examples:

```text
Updated 12 min ago
Observed today
Estimate based on current route
```

Do not clutter every row with timestamps when freshness is not decision-relevant.

## 35.12 Success feedback

Routine:

- Added to Tuesday.
- Booking saved.
- Invitation copied.

No excessive celebration.

---

# 36. Accessibility baseline

AMBLA V1 design target:

> **WCAG 2.2 AA baseline**

Critical Active Trip and Road Journey controls intentionally exceed minimum target-size requirements through 44px/52px control sizing.

Do not claim full conformance until Phase 10 testing criteria and implementation validation are complete.

---

# 37. Keyboard access

Every critical workflow must be keyboard-usable.

Includes:

- navigation;
- dialogs;
- sheets;
- menus;
- tabs;
- forms;
- itinerary selection;
- Timeline reorder;
- proposal Apply/Adjust/Dismiss;
- map marker interaction where interactive.

Do not create custom `div` buttons.

Prefer native semantics or accessible component primitives.

---

# 38. Focus management

Rules:

- focus visible for keyboard users;
- opening modal moves focus appropriately;
- closing overlay restores focus predictably;
- route changes move focus only when context truly changed;
- adding/removing items should not lose the user's place;
- destructive dialogs focus the safest meaningful action.

---

# 39. Screen reader announcements

Use polite live regions for meaningful non-focus state changes such as:

- item moved;
- proposal applied;
- trip updated;
- realtime item added;
- route recalculated;
- offline/online transition.

Use assertive announcements only for truly urgent information.

Avoid reading large Timeline contents after every update.

---

# 40. Accessible drag and drop

Timeline reordering must provide equivalent keyboard and screen reader interaction.

Explicit drag handle is preferred.

Screen reader announcement should identify:

- item;
- movement mode;
- target position;
- successful move/cancel.

Also retain direct menu alternatives.

---

# 41. Map accessibility

Use current Google Maps accessible marker capabilities.

Interactive markers must:

- be keyboard focusable;
- have descriptive title/name;
- respond to keyboard activation;
- use sufficiently large interaction targets;
- return focus appropriately after detail overlay.

The Timeline remains the primary textual equivalent.

No critical information may exist only as:

- marker color;
- route color;
- map shape;
- map position.

---

# 42. Color accessibility

Never communicate solely through color.

Pair color with:

- text;
- icon;
- shape;
- label;
- pattern;
- structural position.

Examples:

```text
Fixed
lock + label

Estimated
~ + label

Error
icon + text + semantic color

Suggested Stop
hollow marker + label
```

---

# 43. Text and reflow

Design must tolerate:

- browser zoom;
- increased text size;
- localized strings;
- 320px width;
- 400% reflow where applicable.

Avoid fixed-height text containers.

Avoid truncating critical information.

---

# 44. Touch and pointer

No critical action depends on:

- hover;
- precision mouse input;
- drag only;
- swipe only.

Default target:

> **44px**

Low-attention actions:

> **52px**

---

# 45. Motion accessibility

Respect:

```text
prefers-reduced-motion
```

Information must remain understandable without motion.

No flashing decorative effects.

---

# 46. Internationalization readiness

AMBLA is English-first but localized product experiences are expected.

UI components must support:

- longer translated strings;
- locale-aware dates;
- locale-aware numbers;
- locale-aware currency;
- timezone-aware travel dates;
- RTL-safe primitives where possible.

Avoid hardcoded English layout widths.

Date/time controls should use the accessible internationalized capabilities provided by the chosen component foundation rather than custom parsing.

---

# 47. Timezone presentation

A Trip does not have one universal timezone.

UI should show local time in context.

When ambiguity is possible, include:

- city;
- timezone abbreviation;
- local date.

Do not casually convert booking times into the device timezone.

---

# 48. Accessibility and cognitive load

Prefer:

- one obvious primary action;
- progressive disclosure;
- plain verbs;
- predictable Back behavior;
- persistent context;
- visible labels;
- reversible changes.

Avoid:

- hidden gesture-only UI;
- several equal primary CTAs;
- icon-only interfaces without labels;
- multi-step modal chains.

---

# 49. Destructive actions

Prefer reversible action over confirmation where practical.

Use Alert Dialog for actions such as:

- delete Trip;
- destructive removal with unrecoverable effect;
- revoke critical access where appropriate.

Do not ask:

> Are you sure?

for routine harmless changes.

---

# 50. Interaction-state matrix

Interactive components should define at least:

```text
default
hover
pressed
focus-visible
selected
disabled
loading
error where applicable
```

Product entities may additionally define:

```text
provisional
stale
offline
conflict
completed
skipped
```

Do not mix entity state and component interaction state into one prop.

---

# 51. Visual anti-patterns

## Travel clichés

Avoid:

- airplane primary logo;
- generic map-pin branding;
- suitcase branding;
- passport decoration;
- globe branding;
- compass cliché.

## AI clichés

Avoid:

- purple neon;
- AI glow;
- magic sparkle loaders;
- robot mascots;
- brain graphics;
- "AI powered" visual noise.

## SaaS clichés

Avoid:

- metric-card dashboards without travel value;
- charts because a dashboard feels empty;
- giant rounded cards everywhere;
- glassmorphism;
- endless pills/chips;
- blue-purple startup gradients.

## Productivity clichés

Avoid:

- trip completion percentage;
- efficiency score;
- activity count goals;
- reward for filling Free Time;
- "maximize your day" framing.

## Mobile anti-patterns

Avoid:

- tiny touch targets;
- five dense Trip destinations in bottom navigation;
- hover-only meaning;
- permanent map dominance;
- permanent Ambla chat panel;
- nested scroll traps.

## Road Journey anti-patterns

Avoid:

- dense filters while active;
- tiny map controls;
- turn-by-turn imitation;
- automatic "Completed" from location;
- fake fuel range precision;
- ratings dominating Smart Stop fit.

---

# 52. Exact semantic token baseline

Recommended CSS semantic baseline:

```css
:root {
  --bg-canvas: #FAF7F2;
  --bg-surface: #FFFDF9;
  --bg-surface-strong: #FFFFFF;
  --bg-subtle: #F3EDE4;
  --bg-selected: #EAE1D5;

  --text-primary: #262522;
  --text-secondary: #6B655E;
  --text-strong-secondary: #4D4944;
  --text-inverse: #FFFFFF;

  --border-default: #D8CEC0;
  --border-strong: #B8ADA0;
  --border-active: #B84E35;

  --action-primary: #B84E35;
  --action-primary-hover: #A94631;
  --action-primary-subtle: #FDE8E1;

  --status-success: #3F6B50;
  --status-success-bg: #E7EEE2;
  --status-warning: #9A651F;
  --status-warning-bg: #FFF1D6;
  --status-danger: #A7443D;
  --status-danger-bg: #FBE7E4;
  --status-info: #456C7A;
  --status-info-bg: #E7F0F2;

  --focus-ring: #456C7A;

  --radius-xs: 4px;
  --radius-sm: 8px;
  --radius-md: 12px;
  --radius-lg: 16px;
  --radius-xl: 20px;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;
  --space-20: 80px;
  --space-24: 96px;

  --control-sm: 36px;
  --control-md: 44px;
  --control-lg: 52px;

  --motion-fast: 120ms;
  --motion-base: 180ms;
  --motion-slow: 260ms;
  --motion-rearrange: 320ms;

  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
  --ease-emphasized: cubic-bezier(0.2, 0.8, 0.2, 1);

  --shadow-xs: 0 1px 2px rgba(38, 37, 34, 0.06);
  --shadow-sm: 0 4px 12px rgba(38, 37, 34, 0.08);
  --shadow-md: 0 12px 32px rgba(38, 37, 34, 0.12);
}
```

Implementation may expand tokens but should not silently replace the visual system.

---

# 53. Component acceptance checklist

Every reusable interactive component should be reviewed for:

```text
[ ] semantic HTML / ARIA pattern
[ ] keyboard behavior
[ ] visible focus
[ ] touch target
[ ] mobile behavior
[ ] screen reader name
[ ] disabled/unavailable behavior
[ ] loading behavior
[ ] error behavior
[ ] reduced motion
[ ] localization growth
[ ] high zoom/reflow
[ ] token-only styling
```

---

# 54. Product-pattern acceptance checklist

Every AMBLA-specific pattern must preserve domain semantics.

## Trip Item

```text
[ ] TripItem status is not confidence
[ ] Booking is not collapsed into TripItem
[ ] Fixed/Flexible remains dimensional
[ ] Unspecified is distinct from Flexible
```

## Ambla Proposal

```text
[ ] official plan unchanged before Apply
[ ] Kept visible when material
[ ] Changed visible
[ ] Why / Impact understandable
[ ] stale proposal cannot apply blindly
[ ] protected commitments explicit
[ ] Undo available
```

## Smart Stop

```text
[ ] candidate clearly provisional
[ ] time ahead prioritized
[ ] detour prioritized
[ ] rating secondary
[ ] source/confidence preserved
[ ] accepting may trigger route-impact preview
```

## Today

```text
[ ] Now first
[ ] Next second
[ ] Important Change only when material
[ ] Directions accessible
[ ] works without Ambla
[ ] works without location
[ ] offline critical data remains readable when cached
```

---

# 55. Research validation used in Phase 9

Current external design-system research was used only where materially useful.

Validated sources included:

- React Aria official documentation;
- React Aria accessible Drag and Drop documentation;
- Base UI official accessibility documentation;
- Radix UI official accessibility documentation;
- shadcn/ui official architecture documentation;
- Lucide React official documentation;
- Google Maps JavaScript accessibility guidance for Advanced Markers;
- W3C WCAG 2.2.

Research did not override AMBLA's existing product principles.

---

# 56. Phase 9 final decisions

## Visual direction

> **Warm editorial travel × precise operational UI**

## Primary typography

> **Instrument Sans**

## Brand accent

> **Terracotta `#B84E35`**

## Canvas

> **Warm Ivory `#FAF7F2`**

## Supporting color

> **Muted Sage**

## Component foundation

> **React Aria Components**

## Styling

> **CSS Custom Properties + CSS Modules**

## Icons

> **Lucide React**

## Mobile principle

> **Focus**

## Desktop principle

> **Simultaneity**

## Signature planning primitive

> **Map + Timeline**

## Ambla interaction

> **Contextual, structured, reviewable, reversible**

## Today

> **Low-attention operational view**

## Road Journey

> **Ahead, not nearby — not turn-by-turn GPS**

## Accessibility

> **WCAG 2.2 AA design baseline**

---

# 57. Phase 9 Definition of Done

Phase 9 is complete when:

1. design philosophy is explicit;
2. wordmark/symbol direction is defined;
3. exact palette is defined;
4. typography is defined;
5. spacing/radius/elevation/motion tokens are defined;
6. breakpoints and responsive recomposition are defined;
7. application shells are defined;
8. component foundation strategy is defined;
9. icon library is defined;
10. Trip Item visual semantics are defined;
11. Fixed × Flexible is visually safe;
12. source/confidence language is defined;
13. Map + Timeline behavior is defined;
14. Ambla proposals are visually structured;
15. stale/Apply/Undo behavior is defined;
16. Today hierarchy is defined;
17. Road Journey and Smart Stops are defined;
18. offline/loading/error/realtime/empty states are defined;
19. accessibility principles are implementation-ready;
20. visual anti-patterns are explicit;
21. semantic tokens are implementation-ready.

All conditions are satisfied in this document.

---

# 58. Status

## PHASE 9 — DESIGN SYSTEM & UI SPECIFICATION

> **STATUS: COMPLETE**

The next planning phase is:

> **Phase 10 — Non-functional Requirements**

Phase 10 should define measurable requirements for:

- performance;
- accessibility validation;
- browser/device support;
- security;
- privacy/LGPD;
- reliability;
- offline behavior;
- scalability assumptions;
- data retention;
- backups/recovery;
- observability/SLOs;
- provider resilience;
- cost controls;
- rate limiting;
- abuse protection.

Do not begin implementation until the remaining definition phases are complete unless the product strategy explicitly changes.
