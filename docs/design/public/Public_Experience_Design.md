# AMBLA — Public Experience Design

> Derived design specification for Ambla's unauthenticated/public experience.
>
> This document does **not** replace the canonical Ambla Design System. It defines how the public experience should inherit Ambla's product identity while selectively adapting compositional principles from the STEEP style reference.

---

## 1. Status and authority

**Status:** Derived specification  
**Scope:** Public / unauthenticated Ambla experience  
**Primary implementation target:** `apps/web` public routes and public-facing shared UI

### Source hierarchy

This document inherits from and must remain compatible with:

1. Ambla product/context principles.
2. `docs/design/Design_System_UI_Specification.md` — canonical Ambla design source.
3. Ambla `design.md` / **Design & UI Contract** — operational summary.
4. This document — **Public Experience Design**.
5. Page-specific specifications such as Landing, Authentication, Join and Legal pages.
6. `DESIGN STEEP` — visual/compositional reference only.

### Conflict rule

When two documents disagree, the higher item in the hierarchy wins.

The STEEP reference may influence:

- composition;
- editorial rhythm;
- visual hierarchy;
- whitespace;
- product-artifact presentation;
- public-page storytelling.

It may **not silently override** Ambla's:

- brand colors;
- product typography foundation;
- accessibility requirements;
- semantic language;
- component foundation;
- motion principles;
- responsive philosophy;
- product domain semantics;
- anti-patterns.

Any intentional override must be documented in the canonical Ambla design system before it becomes a product-wide rule.

---

## 2. Purpose

The public experience is the layer that explains Ambla before the user enters the operational product.

It must support the journey:

```text
Discovery
→ Landing
→ Authentication / account creation
→ Invite entry when applicable
→ First activation
→ Product
```

This specification covers the design language for:

- public landing page;
- public navigation;
- login / authentication entry;
- Google OAuth handoff states;
- Magic Link request and return states;
- invite / guest entry;
- privacy / terms / legal pages;
- future public product storytelling pages;
- public error and fallback states;
- reusable public-facing product artifacts.

It does **not** redefine the authenticated product shells, Timeline, Today, Journey or other operational surfaces.

---

## 3. Public experience thesis

### Product thesis

Ambla's canonical visual thesis remains:

> **Warm editorial travel × precise operational UI.**

### Public thesis

For the unauthenticated experience, this becomes:

> **Warm editorial travel × product-led storytelling.**

The distinction is intentional.

Inside the product, Ambla optimizes for:

```text
time
state
confidence
route
commitment
change
next action
```

Outside the product, Ambla optimizes for:

```text
desire
understanding
trust
recognition
product comprehension
clear action
```

The public experience should feel like the same brand viewed through a more editorial lens — never like a separate marketing template attached to the application.

---

## 4. Core public principles

The following principles govern all unauthenticated surfaces.

### 4.1 Ambla first, STEEP second

STEEP is a compositional reference, not a second design system.

Use STEEP to answer:

- how much space should a section breathe?
- how can the product itself become the visual language?
- how can hierarchy feel editorial instead of dashboard-like?
- how can a page remain quiet while still feeling premium?

Use Ambla to answer:

- what colors are allowed?
- how should controls behave?
- what typography foundation is official?
- how do semantics appear?
- how should accessibility work?
- which component primitives are valid?
- what is recognizably Ambla?

### 4.2 Product before decoration

Public visuals should prioritize real or faithful product representations over generic decorative imagery.

Prefer:

- itinerary fragments;
- booking rows;
- Timeline segments;
- Map + Timeline relationships;
- Today hierarchy;
- Road Journey suggestions;
- collaboration states;
- source/confidence states;
- Ambla suggestions and proposed changes.

Avoid relying on:

- generic travel photography as the primary identity;
- literal airplane/suitcase/passport/globe motifs;
- generic map pins as branding;
- abstract AI imagery;
- decorative charts with no product meaning.

### 4.3 Editorial hierarchy, operational truth

The page may be editorial in composition, but every product representation must respect Ambla's real semantics.

Never visually imply:

```text
Confirmed = Fixed
Flexible = Unspecified
Estimated = Suggested by Ambla
Booking = TripItem
TripItem status = Confidence
```

Public storytelling must not simplify the product by making its domain language incorrect.

### 4.4 Content before containers

Do not turn every section into a card grid.

Use:

- open layouts;
- text-led sections;
- product artifacts;
- structured rows;
- quiet alternating surfaces;
- selective grouping.

Cards should exist because they clarify hierarchy, not because the page needs visual filler.

### 4.5 Calm does not mean flat

The public experience should be restrained but memorable.

Hierarchy should come from:

- type scale;
- composition;
- whitespace;
- contrast;
- alignment;
- product artifacts;
- selective accent use.

Not from:

- heavy gradients;
- constant shadows;
- decorative animation;
- excessive cards;
- neon AI motifs;
- multiple competing accent colors.

### 4.6 Responsive recomposition, not compression

The public experience inherits Ambla's responsive philosophy.

Desktop can use simultaneity and asymmetric editorial composition.

Mobile must recompose into focus-first sequences.

Do not simply scale a desktop hero down until it fits.

### 4.7 Motion is structural, not polish

The public experience must not be designed as a sequence of static screenshots with animation added at the end.

For every major public section, design and implementation must resolve four dimensions together:

```text
layout
→ typography
→ visual composition
→ motion choreography
```

A section is not visually complete merely because its static layout is correct.

Motion should create:

- hierarchy over time;
- continuity between ideas;
- spatial relationships between product artifacts;
- confidence in state changes;
- premium perceived quality without visual noise.

The intended feeling is:

> **alive, calm, editorial and fluid.**

Motion must remain meaningful. Ambla should never become theatrical, distracting or difficult to use in order to appear premium.

---

## 5. What is inherited from Ambla

The following remain authoritative.

### 5.1 Typography foundation

Official product family:

```text
Instrument Sans
```

Weights:

```text
400 Regular
500 Medium
600 Semibold
700 Bold only exceptionally
```

The public experience may use larger display sizes than the operational product, but it should initially preserve **Instrument Sans** as the brand foundation.

### Public display behavior

Borrow from STEEP's typographic restraint, not its font identity.

Recommended behavior:

- large display scale;
- regular or medium weight before bold;
- tighter tracking at large sizes;
- generous line spacing where editorially useful;
- italics only when they add meaning or rhythm;
- short line lengths;
- sentence case by default.

Suggested public display scale:

```text
public-display-xl   clamp(56px, 7vw, 88px)
public-display-lg   clamp(44px, 5.5vw, 72px)
public-display-md   clamp(36px, 4vw, 56px)
public-heading-lg   36–48px
public-heading-md   28–36px
```

These are public-layer recommendations and should map back to CSS custom properties rather than ad-hoc values in page code.

### Optional future editorial serif

A display serif must **not** be introduced merely because STEEP uses one.

If Ambla later adopts an editorial display serif for public surfaces, that decision must be promoted into the canonical design system and documented as:

```text
Display serif → public/brand editorial use
Instrument Sans → UI, body, controls, operational product
```

Until then, Instrument Sans remains authoritative.

---

## 6. Color system

### 6.1 Canonical Ambla colors

Public surfaces inherit the Ambla palette.

```text
Canvas                  #FAF7F2
Primary text            #262522
Primary brand/action    #B84E35
Supporting Sage         #526C43

Success                 #3F6B50
Success bg              #E7EEE2
Warning                 #9A651F
Warning bg              #FFF1D6
Danger                  #A7443D
Danger bg               #FBE7E4
Info                     #456C7A
Info bg                  #E7F0F2
```

### 6.2 Translating STEEP into Ambla

Do not copy STEEP's white/black/peach/brown palette literally.

Translate its **roles**:

| STEEP role | Ambla public translation |
|---|---|
| Paper White canvas | Ambla warm canvas `#FAF7F2` |
| Ink Black | Ambla primary text `#262522` |
| Peach editorial accent | Terracotta-derived warm accent surface |
| Sienna accent ink | Terracotta / primary ink depending contrast |
| Achromatic restraint | Restrained use of Ambla palette |
| Mist/Fog neutral bands | Warm neutral surface tokens derived from Ambla canvas |

### 6.3 Public color discipline

The public experience may use Ambla's complete semantic system, but not every viewport should show the entire palette.

Preferred section discipline:

```text
warm canvas + ink + terracotta
```

or:

```text
warm canvas + ink + sage
```

Semantic colors should appear only when they communicate real semantics.

Color must never be the only differentiator.

### 6.4 Derived public surfaces

Define public neutral/accent surfaces as derived tokens, not independent brand colors.

Example semantic roles:

```text
--public-surface-canvas
--public-surface-raised
--public-surface-muted
--public-surface-warm-accent
--public-surface-sage-accent
--public-border-subtle
```

Exact values should be chosen from or derived from the canonical system and verified for WCAG 2.2 AA where text is present.

---

## 7. Spacing, shape and elevation

### 7.1 Spacing

Inherit Ambla's 4px scale:

```text
4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96
```

Public pages may use larger section compositions by combining canonical units rather than creating an unrelated scale.

Recommended section rhythm:

```text
compact mobile section: 64px
standard mobile section: 80px
standard desktop section: 96px
major editorial break: 128–160px only when composition requires it
```

Large editorial gaps must remain systematic.

### 7.2 Radius

Canonical Ambla radius:

```text
4
8
12
16
20
full only when semantically appropriate
```

Public translation:

```text
small artifact        12px
standard artifact     16px
hero/editorial artifact 20px
inputs                 12–16px
buttons                existing Ambla control geometry
full radius            only for semantically appropriate compact actions
```

Do **not** import STEEP's `24px everywhere` and `9999px every button` rules.

### 7.3 Elevation

Ambla preference remains:

> surface + border + spacing over heavy shadows.

Visible elevation is reserved mainly for:

- floating product artifacts;
- modal/dialog surfaces;
- popovers/dropdowns;
- temporary overlays.

Normal feature/content containers should generally remain flat.

---

## 8. Public layout system

### 8.1 Breakpoints

Inherit Ambla layout modes:

```text
compact < 768
medium  768–1023
wide    1024–1439
large   ≥ 1440
```

Mandatory responsive checks:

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

### 8.2 Public container

Recommended public reading/container width:

```text
~1180–1240px max content width
```

Use narrower measures for long-form text.

Hero and product-artifact compositions may visually extend beyond the main reading column while remaining aligned to the page grid.

### 8.3 Desktop behavior

Desktop may use:

- overlapping product artifacts;
- asymmetric compositions;
- simultaneous text + product storytelling;
- off-grid visual emphasis inside a controlled container;
- two-column narrative sections;
- alternating horizontal emphasis.

### 8.4 Mobile behavior

Mobile must prioritize sequence and comprehension.

Preferred ordering:

```text
message
→ primary action
→ supporting explanation
→ product artifact
```

Do not preserve decorative overlap when it harms readability.

Floating artifacts should become:

- stacked;
- horizontally scrollable only when semantically useful and accessible;
- cropped into a single controlled composition;
- or replaced by one representative artifact.

Avoid nested scroll traps.

---

## 9. Public navigation

Create a dedicated public navigation pattern rather than reusing the authenticated `GlobalShell` navigation.

### Public navigation goals

- communicate brand immediately;
- keep acquisition friction low;
- provide a clear login path;
- avoid exposing authenticated product navigation to anonymous users;
- remain calm and low-chrome.

### Recommended anatomy

```text
ambla wordmark

optional public links
- Product
- How it works
- Privacy / Trust

right actions
- Log in
- Primary CTA
```

The exact public links depend on content that actually exists.

Do not add empty navigation destinations merely to imitate a SaaS marketing site.

### Navigation visual language

Borrow STEEP's low-chrome concept:

- no persistent heavy shadow;
- no decorative border when unnecessary;
- quiet links;
- clear primary action;
- strong responsive collapse.

But use Ambla typography, color, radius and components.

---

## 10. Public product artifact system

### 10.1 Purpose

A **Product Artifact** is a public-facing representation of Ambla product UI used for storytelling.

It is not necessarily the exact production component.

Its job is to communicate the product truth while allowing:

- editorial cropping;
- controlled scaling;
- overlap;
- simplified interaction chrome;
- staged examples;
- narrative sequencing.

### 10.2 Why artifacts are separate from product components

Do not distort operational components simply to make the landing page visually dramatic.

Prefer a separate public layer such as:

```text
ProductArtifact
TimelineArtifact
BookingArtifact
TodayArtifact
JourneyArtifact
SuggestionArtifact
CollaborationArtifact
```

These artifacts should reuse canonical tokens and domain semantics.

### 10.3 Artifact rules

Artifacts must:

- look recognizably like Ambla;
- respect real domain language;
- avoid fake metrics or meaningless analytics;
- use source/confidence language correctly;
- use fixed/flexible language correctly;
- avoid presenting decorative AI personas;
- remain readable at their intended breakpoint;
- have an accessible equivalent when carrying meaningful information.

### 10.4 Hero artifact direction

The STEEP hero collage can be adapted into a travel/product composition.

Possible artifacts:

```text
Timeline segment
Booking confirmation
Free Time block
Map + Timeline relationship
Today — NOW / NEXT
Road Journey smart stop
Ambla Proposed Change
Collaborator presence
```

Do not use generic analytics charts merely because they exist in the reference.

---

## 11. Landing page architecture

The landing page should tell one coherent story rather than enumerate every feature.

Recommended narrative structure:

### 11.1 Public header

Purpose:

- identify Ambla;
- provide login;
- provide one clear primary CTA.

### 11.2 Hero — Promise

Communicate the product's central promise before implementation detail.

Direction:

> travel better, not faster

The hero should combine:

- large editorial message;
- concise supporting copy;
- primary CTA;
- optional secondary CTA only if it has a real destination;
- one composed group of Ambla product artifacts.

Avoid generic stock travel hero photography.

### 11.3 Problem / fragmented travel planning

Show that trips currently live across:

- bookings;
- ideas;
- maps;
- messages;
- changing plans.

Keep the section human and travel-centered, not productivity-centered.

### 11.4 Ambla's model

Explain the conceptual value of Ambla:

- one place for the trip;
- bookings as anchors;
- fixed and flexible plans;
- context-aware suggestions;
- source/confidence clarity;
- human decision remains primary.

### 11.5 Product experience

Show selected high-value product experiences rather than every route/tab.

Potential story sequence:

```text
Plan → Itinerary + Map
Live → Today
Move → Road Journey
Adapt → Ambla suggestions/proposed changes
Share → collaboration
```

Use only capabilities supported by the current product direction.

### 11.6 Trust / privacy / control

Communicate:

- private trips;
- source awareness;
- Ambla suggests, the user decides;
- no magical autonomous AI framing.

Do not invent legal guarantees not supported by product/legal documentation.

### 11.7 Final CTA

Return to the primary promise and a single next action.

Potential CTA behavior should match the actual access model:

- Plan a trip;
- Get started;
- Request access;
- Join alpha;
- Log in.

The page must not promise open registration if access is actually gated.

### 11.8 Footer

Include only implemented destinations.

Minimum likely areas:

- Privacy;
- Terms when available;
- Login;
- product/brand information;
- contact/support when a real route/channel exists.

---

## 12. Authentication experience

Ambla's technical authentication is passwordless and should remain conceptually simple.

The public design layer must make it accessible independently of creating a trip.

### 12.1 Authentication entry

Create a reusable authentication surface reachable from the public experience.

It should support:

- Google OAuth when configured;
- email Magic Link;
- both existing and new users without requiring a separate password signup model.

Avoid account-enumeration language.

### 12.2 Suggested auth states

```text
Idle
Submitting email
Check your email
Resend available
OAuth redirecting
OAuth cancelled
OAuth error
Magic Link invalid
Magic Link expired
Magic Link already used
Authentication successful
Restoring original intent
```

### 12.3 Intent preservation

Authentication should preserve what the user was doing.

Examples:

```text
Landing CTA → /trips/new → auth → restore draft
Requested protected route → auth → return to route
Guest claim → auth → claim contributions → return to trip
```

### 12.4 Password behavior

Do not add:

- password creation;
- forgot password;
- reset password;
- password strength UI;

while password authentication remains deliberately disabled.

### 12.5 Copy principles

Prefer copy that describes the action rather than forcing a signup/login distinction that the backend does not need.

Examples of conceptual direction:

```text
Continue with Google
Continue with email
We'll send you a secure sign-in link.
```

Do not expose whether an email already has an account.

---

## 13. Invite / guest entry

The `/join` experience is a first-class public entry path.

It should remain possible to:

```text
invite link
→ choose nickname
→ enter as guest
→ use trip
→ authenticate later
→ keep contributions
```

Public experience improvements should provide:

- clear explanation of guest entry;
- valid/expired/revoked invite states;
- direct login/authentication route for existing users;
- clear path to authenticate and retain contributions;
- confirmation after guest → account claim;
- preserved destination after authentication.

Do not force account creation before collaboration if the guest model is intentionally supported.

---

## 14. Onboarding boundary

The public experience ends when the user successfully enters the product context.

Do not build a long marketing-style onboarding wizard by default.

Ambla should prefer **result-first activation**:

```text
intent / trip draft
→ authenticate only when needed
→ preserve work
→ enter first trip
→ contextual guidance inside real product states
```

Public design may own:

- authentication confirmation;
- transition/loading states;
- restoration of prior intent;
- first-entry acknowledgement.

The authenticated product should own:

- itinerary empty states;
- contextual first-run guidance;
- feature education;
- collaboration prompts at the appropriate moment.

---

## 15. Public legal and trust pages

Legal/public information should reuse the public shell but remain content-first.

Pages may include:

```text
/privacy
/terms
```

and future pages only when content exists.

Rules:

- readable text measure;
- strong heading hierarchy;
- no oversized marketing decoration around legal content;
- keyboard and screen-reader friendly;
- deep-linkable headings where useful;
- clearly displayed effective/update dates if provided by legal content.

Do not fabricate terms, privacy claims, pricing or compliance statements.

---

## 16. Component foundation

The public experience uses the same technical foundation as Ambla:

```text
React Aria Components
CSS Custom Properties
CSS Modules
Lucide React
AMBLA-owned wrappers/patterns
```

Do not introduce a second primitive foundation merely to reproduce STEEP more literally.

Potential public-owned wrappers/patterns:

```text
PublicShell
PublicNav
PublicFooter
EditorialHero
EditorialSection
PublicCTAGroup
ProductArtifact
TimelineArtifact
BookingArtifact
TodayArtifact
JourneyArtifact
SuggestionArtifact
PublicAuthPanel
PublicAuthStatus
PublicLegalLayout
```

Names are illustrative; implementation should follow repository conventions.

---

## 17. Controls and interaction

Inherit Ambla control sizing:

```text
36px dense desktop only
44px default
52px low-attention primary actions where appropriate
```

Public CTA rules:

- one primary CTA should dominate each section;
- secondary CTAs exist only when they lead somewhere real;
- full-pill geometry is optional, not mandatory;
- text links are valid low-emphasis actions;
- interactive affordances must remain visible without hover;
- keyboard focus must be explicit;
- icon-only controls require accessible names.

---

## 18. Motion, choreography and perceived quality

Motion is a **first-class part of the Public Experience language**.

Its purpose is not decoration. Its purpose is to shape how the user understands the page over time.

The public experience should feel intentionally choreographed from first paint through the transition into authentication and the product.

### 18.1 Core motion thesis

> **STEEP informs spatial composition. Ambla Public Experience defines temporal composition.**

The landing should not behave like a stack of static sections with generic `fade-up` effects.

Motion should help communicate:

```text
what appears first
what belongs together
what changes
what persists
what the user should notice next
how one state becomes another
```

### 18.2 Canonical timing foundation

Inherit Ambla's canonical timing guidance:

```text
120ms  small controls / press feedback
180ms  selection / menu / lightweight state change
260ms  sheet / drawer / composed UI transition
320ms  meaningful rearrangement
```

Public surfaces may introduce derived choreography timings for entrances, stagger and section-level composition, but they must remain disciplined and traceable to the canonical motion language.

Do not create arbitrary timing values independently in every component.

### 18.3 Public motion semantic roles

Define a small semantic layer rather than raw durations scattered through page code.

Conceptual roles:

```text
--motion-control
--motion-state
--motion-compose
--motion-rearrange
--motion-entrance
--motion-stagger
--motion-distance-sm
--motion-distance-md
--motion-ease-standard
--motion-ease-enter
--motion-ease-exit
```

Exact values should be implemented using existing repository tokens when available. If public-only aliases are needed, keep them derived from canonical Ambla values.

### 18.4 Hero choreography

The hero must be designed as a sequence, not a single static reveal.

Recommended narrative order:

```text
public navigation establishes the frame
→ headline resolves
→ supporting message appears
→ primary CTA becomes available
→ primary product artifact establishes product context
→ secondary artifacts complete the composition
```

This sequence should feel immediate and confident, not slow or cinematic.

Hero choreography may use:

- short opacity transitions;
- small spatial translations;
- masking/reveal where it improves editorial quality;
- controlled stagger;
- artifact scale/position settling;
- state transitions inside a product artifact when they demonstrate real product behavior.

Avoid making the user wait for essential copy or the primary action.

### 18.5 Section choreography

Each major section should define how it:

```text
enters
holds attention
communicates its central idea
hands off to the next section
```

A section should not automatically animate every child.

Prefer one composed motion idea per section.

Examples:

- fragmented bookings / ideas / maps visually converge into one Ambla trip context;
- a Timeline artifact moves from planning context into a Today representation;
- a proposed change demonstrates what is kept versus changed;
- collaboration presence enters only when the collaboration story becomes relevant;
- a Road Journey artifact emphasizes "ahead" by changing spatial focus rather than flashing a badge.

Motion should reinforce the narrative meaning already present in the copy and product artifact.

### 18.6 Scroll-linked storytelling

Scroll-linked behavior is allowed when it materially improves product storytelling.

Good uses include:

- controlled artifact emphasis as a section becomes active;
- restrained transform/opacity interpolation;
- sticky storytelling regions when reading order remains obvious;
- transitioning one product artifact between related states;
- changing visual focus between text and product UI.

Requirements:

- scrolling itself must remain native;
- no scroll-jacking;
- no forced snap unless the content independently justifies it;
- no essential information may exist only at one scroll position;
- keyboard and reduced-motion users must receive the same information;
- mobile must not inherit a desktop sticky/parallax composition when it harms readability.

### 18.7 Product artifact motion

Product Artifacts may demonstrate product behavior, not merely float decoratively.

Useful examples:

```text
booking becomes an itinerary anchor
flexible activity shifts while a fixed booking remains stable
NOW advances to NEXT
Ambla suggestion becomes a Proposed Change
source/confidence detail appears when relevant
journey stop shows time-ahead / detour relationship
collaborator contribution enters the shared trip context
```

Artifact animation must preserve real Ambla semantics.

Avoid fake activity, fake live cursors or simulated collaboration that implies unsupported real-time behavior.

### 18.8 Microinteractions

Public controls should feel responsive before large choreography is considered complete.

Required states where applicable:

```text
rest
hover
focus-visible
pressed
loading
success
error
disabled
```

Use motion for:

- CTA press/release;
- link arrow or underline behavior;
- nav transitions;
- input focus;
- auth state changes;
- artifact emphasis;
- disclosure / accordion behavior when used.

Microinteractions should be subtle enough that they remain pleasant after repeated use.

### 18.9 Spatial continuity and state transitions

When an interface element changes state, prefer continuity over abrupt replacement.

This is particularly important for:

```text
Landing → Auth
Magic Link form → Check email
Auth success → restoring intent
Join → Guest entry
Guest → authenticated claim
Public → Product
```

Use persistent framing, shared alignment, controlled replacement, loading continuity or related spatial cues so the user understands that the new state belongs to the same journey.

Do not create an entirely different visual universe for authentication.

### 18.10 Landing → product continuity

The public experience should prepare the user visually for the operational product.

Product Artifacts shown in the landing should resemble the real product strongly enough that entering the application feels like moving closer to the same interface, not switching brands.

Where technically and architecturally appropriate, transitions may preserve:

- hierarchy;
- surface color;
- artifact geometry;
- content alignment;
- loading state;
- destination intent.

Do not introduce complex shared-element transitions if they make routing brittle or impair performance. Continuity is the goal; technical spectacle is not.

### 18.11 Responsive choreography

Responsive motion must be recomposed, not merely disabled or copied from desktop.

Desktop may use:

- simultaneity;
- overlapping artifacts;
- sticky narrative sections;
- spatial handoffs between multiple elements.

Mobile should prefer:

```text
message
→ action
→ one visual focus
→ next narrative beat
```

On compact screens:

- reduce simultaneous moving elements;
- reduce displacement distances;
- avoid artifact collisions;
- avoid sticky regions that consume most of the viewport;
- preserve reading order;
- keep CTA access immediate.

### 18.12 Reduced motion is an alternate choreography

`prefers-reduced-motion` must be respected.

The reduced-motion experience should not be treated as a broken version of the page with all transitions abruptly removed.

Prefer alternate behavior such as:

```text
movement → opacity/state change
large displacement → minimal displacement
scroll-linked transform → static resolved state
stagger → near-immediate grouped reveal
automated product demonstration → explicit static before/after states
```

The hierarchy and story must remain understandable without motion.

### 18.13 Performance requirements

Perceived quality includes performance.

Motion that drops frames, delays interaction or destabilizes layout fails the design goal.

Prefer:

- `transform` and `opacity` for frequent animation;
- compositor-friendly properties;
- lazy activation of below-the-fold motion;
- CSS transitions/animations for straightforward interactions;
- small, justified JS animation logic only where choreography requires it;
- cleanup of observers/listeners;
- animation work scoped to visible/relevant elements.

Avoid:

- repeated layout reads/writes per frame;
- animating layout-heavy properties without a demonstrated need;
- large continuously animated blurred layers;
- excessive simultaneous observers;
- heavy animation dependencies for simple effects;
- animation that worsens LCP, CLS, INP or responsiveness.

### 18.14 Motion dependency policy

Do not add an animation library merely because animated landing pages often use one.

First inspect the repository and prefer the existing stack.

A new motion dependency requires a demonstrated need such as complex orchestration or stateful layout transition that cannot be implemented cleanly with the existing foundation.

Any new dependency must:

- have a clear bounded purpose;
- preserve accessibility;
- avoid becoming a second UI foundation;
- be documented;
- be evaluated for bundle/performance cost.

### 18.15 Explicit motion anti-patterns

Avoid:

- scroll-jacking;
- continuous decorative floating;
- aggressive parallax;
- cursor-following decoration;
- magnetic controls that reduce predictability;
- autoplay visual noise;
- AI glow/pulse/sparkle motion;
- animation whose only purpose is to look "modern";
- every section using the same generic reveal preset;
- motion that delays essential text or CTA access;
- infinite loops without functional meaning;
- excessive spring/bounce behavior inconsistent with Ambla's calm tone.

### 18.16 Motion completion criteria

A public section is motion-complete only when:

- entrance hierarchy is intentional;
- interaction states feel responsive;
- motion supports the section's narrative idea;
- transition into the next state/section is coherent;
- compact/mobile behavior has been separately resolved;
- reduced-motion behavior is defined;
- animation remains smooth under realistic device conditions;
- essential content is usable before animation completes;
- no motion contradicts Ambla semantics or accessibility.

---

## 19. Accessibility

Target:

> **WCAG 2.2 AA**

Public experiences must work with:

- keyboard;
- screen reader;
- touch;
- enlarged text;
- reduced motion;
- color-vision differences.

Additional public requirements:

- hero text must remain legible over/around artifacts;
- overlapping artifacts must not hide essential copy;
- mobile reordering must preserve logical DOM/reading order;
- product artifacts that communicate important content need text equivalents;
- all auth status/error states must be announced appropriately;
- focus must be restored intentionally after dialogs/redirect-like transitions;
- external OAuth state must provide clear return/error handling.

---

## 20. Content and copy principles

Public copy should sound like Ambla, not a generic SaaS company.

### Prefer

- travel language;
- calm confidence;
- concrete outcomes;
- clear uncertainty;
- user control;
- product truth;
- short editorial statements;
- human, non-hyped explanations.

### Avoid

- productivity optimization language;
- efficiency scores;
- “maximize every minute” framing;
- magical AI claims;
- “AI-powered everything” copy;
- fake social proof;
- invented usage metrics;
- unsupported privacy/compliance claims;
- travel clichés.

Core principle:

> **Travel better, not faster is structural.**

---

## 21. Anti-patterns

The public experience must not become a generic SaaS landing page.

Avoid:

### Brand / travel

- airplane logos;
- suitcase/passport/globe branding;
- generic pin icon as primary brand signature;
- cliché destination collages as identity.

### AI

- purple neon;
- glow;
- robot;
- brain;
- sparkle identity;
- floating AI orb;
- autonomous-agent theater.

### SaaS

- dashboarditis;
- meaningless KPI cards;
- decorative analytics charts;
- glassmorphism;
- endless pills/chips;
- blue-purple startup gradients;
- fake customer-logo walls;
- pricing sections before pricing is defined;
- feature grids that replace narrative.

### STEEP imitation

- copying Signifier/Sohne without a brand decision;
- copying STEEP peach/brown as Ambla brand colors;
- 24px radius on every card;
- 9999px radius on every button;
- forcing an achromatic palette that removes Ambla Terracotta/Sage;
- reproducing analytics artifacts unrelated to travel.

---

## 22. Route and shell architecture

The current application should conceptually separate public and authenticated experiences.

Recommended logical architecture:

```text
PUBLIC EXPERIENCE
/
├── landing
├── login / auth entry
├── auth status/return states
├── join
├── privacy
├── terms
└── future public pages

            ↓ authentication / guest entry

PRODUCT EXPERIENCE
├── home
├── trips
├── itinerary
├── today
├── journey
└── other authenticated/guest trip surfaces
```

This is a conceptual boundary, not a mandatory URL prefix.

Next.js route groups or equivalent architecture may keep clean URLs while separating layouts and shells.

### Critical rule

Anonymous users should not receive authenticated product navigation as their default marketing shell.

Likewise, authenticated users should not be forced through marketing surfaces when their intent is to return to the product.

---

## 23. Landing implementation boundaries

The landing implementation should be robust but should not invent unsupported business decisions.

Before adding the following, verify they are defined elsewhere:

```text
pricing
waitlist
closed alpha messaging
public signup availability
customer testimonials
customer logos
support/contact channel
legal terms
privacy/compliance claims
```

If not defined, keep the architecture extensible without fabricating content.

---

## 24. Public design token strategy

Do not fork the complete token system for public pages.

Preferred model:

```text
canonical Ambla tokens
        ↓
small set of public semantic aliases
        ↓
public components
```

Example:

```css
:root {
  --public-bg: var(--ambla-canvas);
  --public-text: var(--ambla-text-primary);
  --public-action: var(--ambla-brand-terracotta);
  --public-accent: var(--ambla-brand-terracotta);
  --public-support: var(--ambla-brand-sage);
  --public-radius-artifact: var(--radius-20);
  --public-section-gap: var(--space-96);
}
```

Use actual repository token names when implementing.

Public semantic aliases may exist to improve clarity, but values should remain traceable to the canonical Ambla design system.

---

## 25. STEEP → Ambla translation matrix

| STEEP concept | Keep? | Ambla public adaptation |
|---|---:|---|
| Editorial product-magazine composition | Yes | Core public composition principle |
| Oversized display hierarchy | Yes | Instrument Sans display behavior initially |
| Signifier serif | No, not by default | Requires explicit canonical Ambla brand decision |
| Sohne UI/body | No | Instrument Sans remains official |
| White paper canvas | Adapt | Ambla warm canvas `#FAF7F2` |
| Near-black ink | Adapt | Ambla primary text `#262522` |
| Peach accent | Adapt | Terracotta-derived warm accent |
| Sienna on peach | Adapt | Ambla Terracotta / ink based on contrast |
| Almost-achromatic palette | Adapt | Restrained Ambla palette, not monochrome-only |
| Large whitespace | Yes | Use canonical spacing rhythm, allow editorial section gaps |
| 24px cards | No | 16–20px depending artifact |
| Pill buttons everywhere | No | Full radius only when semantically appropriate |
| Quiet navigation | Yes | PublicNav with Ambla tokens/components |
| Floating product artifacts | Yes | Ambla itinerary/travel artifacts |
| Product-first imagery | Yes | Realistic Ambla product storytelling |
| Minimal elevation | Yes | Artifacts/overlays only |
| Analytics stat/chart cards | No | Replace with travel/product-semantic artifacts |
| Alternating quiet surfaces | Yes | Warm neutral Ambla-derived surfaces |
| One rare editorial accent | Yes | Use Terracotta/Sage-derived accent sparingly |

---

## 26. Initial public component inventory

The first implementation should aim for reusable primitives rather than landing-only markup.

### Foundation

```text
PublicShell
PublicContainer
PublicSection
PublicNav
PublicFooter
```

### Editorial

```text
EditorialHero
EditorialEyebrow
EditorialHeading
EditorialCopy
PublicCTAGroup
EditorialCallout
```

### Product storytelling

```text
ProductArtifact
TimelineArtifact
BookingArtifact
TodayArtifact
JourneyArtifact
SuggestionArtifact
CollaborationArtifact
```

### Authentication

```text
AuthEntry
GoogleAuthAction
MagicLinkForm
MagicLinkSent
AuthErrorState
AuthReturnState
```

### Public state

```text
PublicEmptyState
PublicErrorState
InviteState
LegalContentLayout
```

Exact naming should conform to repository conventions after code inspection.

---

## 27. Quality bar for the landing page

The first landing page should be considered complete only when:

### Brand

- unmistakably uses Ambla colors/tokens;
- uses canonical typography or a documented approved extension;
- avoids travel/AI/SaaS clichés;
- feels connected to the authenticated product.

### Narrative

- explains what Ambla is;
- communicates why it exists;
- demonstrates the product rather than describing features abstractly;
- communicates trust/control;
- ends in a clear next action.

### Product truth

- artifacts reflect actual Ambla concepts;
- fixed/flexible/confidence/source semantics are not distorted;
- unsupported capabilities are not invented.

### Engineering

- public shell is separate from authenticated product shell;
- components are reusable;
- auth entry is reusable outside `/trips/new`;
- responsive states are implemented intentionally;
- no second UI framework is introduced;
- CSS variables/tokens remain traceable to Ambla design sources.

### Motion and perceived quality

- the landing is not a static page with animation added as polish;
- hero entrance has intentional choreography;
- major sections define an entrance, narrative emphasis and handoff;
- product artifacts use motion only when it communicates product behavior or hierarchy;
- CTA, navigation, link, input and auth microinteractions are resolved;
- Landing → Auth → Product transitions preserve visual and intent continuity where appropriate;
- responsive choreography is explicitly designed for compact screens;
- reduced-motion has an intentional alternate presentation;
- motion remains smooth and does not materially worsen Core Web Vitals or interaction responsiveness;
- no generic repeated fade-up preset is used as a substitute for section-specific choreography.

### Accessibility

- keyboard complete;
- screen-reader understandable;
- focus visible;
- reduced motion supported with an intentional alternate choreography;
- WCAG 2.2 AA contrast;
- responsive text and touch targets validated.

### Responsive validation

Verify at minimum:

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

## 28. Change policy

Changes discovered while implementing public surfaces should be classified before modifying design foundations.

### Public-only change

If a rule is useful only for public storytelling, document it here.

Examples:

- hero composition;
- public artifact overlap;
- public section rhythm;
- landing-specific narrative patterns.

### Product-wide design change

If the change affects Ambla everywhere, update the canonical design system first.

Examples:

- new brand font;
- new primary color;
- new global radius scale;
- new component primitive foundation;
- new semantic meaning;
- new global motion behavior.

### Page-specific change

If a rule is unique to a single route, keep it in that page's specification rather than expanding this document unnecessarily.

---

## 29. Implementation principle

The goal is not:

> **Make Ambla look like STEEP.**

The goal is:

> **Use STEEP's editorial restraint and product-led composition to reveal Ambla more clearly.**

The expected result should feel like Ambla became more expressive before login — not like a STEEP template was recolored.

The quality bar is explicitly temporal as well as visual:

> **The public experience must remain recognizably Ambla while feeling alive, calm, editorial and fluid from Landing through Auth and into Product.**
