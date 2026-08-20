# AMBLA — Product Contract

> Operational product summary. For full detail, read `docs/product/` and `docs/ux/User_Journey_UX.md`.

## Official positioning

**Name:** AMBLA  
**Category:** **Collaborative Travel Companion**  
**Tagline:** **Travel better, not faster.**  
**Supporting:** **Made for the way you travel.**

One-liner:

> **Turn your travel ideas, bookings and preferences into a trip that actually works.**

Older “Collaborative Travel Copilot” language is superseded.

## Core promise

AMBLA centralizes fragmented travel information and uses the full structured context to help travelers create a **realistic, collaborative, adaptable and usable trip**.

It is not merely:

- an itinerary manager;
- a calendar;
- an AI itinerary generator;
- a chatbot;
- an OTA;
- a travel agency;
- a social network.

Primary reference users when trade-offs conflict:

> couples and small groups.

## Product principles

### Result-first

Deliver value before long questionnaires. Ask only when an answer materially changes the result.

### Useful without AI

Users must be able to create, edit, navigate, collaborate, consult bookings, use Today and use basic Road Journey without Ambla.

### AI proposes; traveler decides

Ambla may understand, analyze, compare, explain and propose. It must not silently take control of important travel decisions.

### Structured truth over conversational state

Trips, TripItems, Bookings, constraints, preferences, proposals and route plans are truth. Chat is not.

### Confirmed commitments are anchors

Existing reservations and hard constraints shape the plan.

### Private-first

Trips are private unless explicitly shared.

### Travel better, not faster

Do not treat vacations as productivity schedules. Free Time is legitimate. More activities are not automatically better.

## V1 pillars

### 1. Trip Workspace

Includes:

- Trips;
- Destinations;
- Days;
- Trip Items;
- Ideas;
- Trip Inbox;
- Bookings;
- Travel Legs;
- Fixed × Flexible;
- notes/links;
- source/confidence;
- basic price/currency context.

### 2. Map + Timeline

Includes:

- daily Timeline;
- map;
- sequence;
- travel durations;
- time;
- manual editing;
- moving items between days;
- responsive Map + Timeline composition.

### 3. Collaborative Planning

Includes:

- share link;
- guest without account;
- nickname;
- View / Participate / Edit;
- participant priorities;
- suggestions;
- shared Inbox;
- participant preferences;
- guest identity persistence;
- guest → registered account without losing TripParticipant identity.

### 4. Ambla Intelligence

Primary operations:

```text
Build
Review
Change
Explain
```

Ambla considers:

- bookings;
- Fixed/Flexible;
- priorities;
- preferences;
- people;
- geography;
- timing;
- logistics.

Important interaction concepts:

- contextual Ask Ambla;
- Current × Suggested;
- Preserve what matters;
- Apply;
- Adjust;
- Dismiss;
- Undo;
- explicit uncertainty;
- conflict detection.

### 5. Active Trip / Today

Today hierarchy:

```text
Now
Next
Important Change
Rest of Day
```

Includes:

- day Timeline;
- Booking access;
- addresses;
- Directions;
- contextual Ambla;
- foreground position awareness when consented.

### 6. Journey / Road Trip

**Road Journey is V1 Core.**

Includes:

- Travel Legs;
- route;
- distance;
- driving time;
- expected journey time/arrival;
- driver/vehicle context;
- road preferences;
- Route Map + Timeline;
- Smart Stops;
- coffee/food/fuel/rest;
- detour awareness;
- stops ahead;
- combined needs;
- Route Anchors;
- basic fuel/toll/cost context;
- manual replan.

Principle:

> **Ahead, not nearby.**

## Creation entry intents

Conceptual entry:

```text
Plan with Ambla
Build it myself
Start from what I already have
```

These are intentions, not necessarily separate systems/pages.

“Start from what I already have” is a hero flow: bookings and commitments should be usable anchors for building the rest of the Trip.

## Information entry

V1 supports four primary input paths:

- manual;
- place search;
- URL/reference;
- Trip Inbox.

If structured extraction fails, preserve the source and allow manual completion.

## Navigation

Global:

```text
Home
Trips
New Trip
```

Trip main:

```text
Overview
Itinerary
Ideas
Inbox
Bookings
```

Secondary:

```text
Travelers
Search
Share
Settings
```

Ambla is contextual and transversal.

Home is contextual, **not a dashboard**.

Priority:

1. Active Road Journey
2. Active Trip / Today
3. Upcoming Trip
4. Trips being planned
5. Past Trips

## Collaboration model

Permissions:

```text
VIEW
PARTICIPATE
EDIT
```

Owner is an additional semantic responsibility.

Individual priorities:

```text
❤️ Must-see
👍 Interested
🤔 If there's time
```

Do not replace individual priorities with one opaque numeric group score.

## Explicit V1 non-goals

Do not silently implement V1+ / Later work such as:

- Overnight Journey Planning;
- full comments/activity feed/voting system;
- complete budget/settlement;
- advanced learned/global traveler profile;
- public itineraries/creator/social network;
- automatic email import;
- advanced PDF/screenshot parsing;
- intelligent packing;
- entry-document management;
- price tracking;
- advanced EV planning;
- CarPlay/Android Auto;
- full offline collaborative editing;
- background location history.

## V1 completion principle

V1 is not complete because chat, map or generated itineraries exist.

V1 must deliver the **complete cycle**:

> create → structure → collaborate → plan → review/revise → use during active trip → use on road journey.
