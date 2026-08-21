# Closed Alpha — manual smoke checklist

Automated gates cover Chromium, Firefox, and WebKit critical flows, axe Critical/Serious, 320px reflow, 640px (200% of 1280) reflow, reduced motion, bundle budgets, and directional API/DB reads.

The checks below need a human with the named device or assistive technology. They are **not** blocked on CI. Record the date, environment, and result when executing.

## Accessibility

- [ ] Keyboard-only: Create Trip, guest join, Trip navigation, Timeline reorder (Move up/down), Booking, Ambla proposal Apply/Undo, Today, Directions, Road Journey, Smart Stop, sharing.
- [ ] No keyboard trap; focus visible; overlays restore focus.
- [ ] VoiceOver + Safari: Timeline, Today, Journey, join, and proposal preview announce useful names and live updates (item moved).
- [ ] Color is not the only status signal (Planned/Confirmed/Skipped remain in text).
- [ ] 200% zoom on a 1280px window: no clipped critical actions.
- [ ] 320px width: no horizontal overflow on Home, Create Trip, Today, Journey.
- [ ] Reduced motion: no nonessential animation; focus still visible.

## Browsers and devices

- [ ] Safari iPhone (current major)
- [ ] Safari iPad (current or previous major)
- [ ] Chrome Android (current major)
- [ ] Safari macOS (current major) beyond the WebKit Playwright smoke
- [ ] Firefox ESR if used by an invited traveler

## Performance (field)

- [ ] LCP ≤ 2.5 s p75 once real-user monitoring exists
- [ ] INP ≤ 200 ms p75
- [ ] CLS ≤ 0.10 p75

Synthetic/Lighthouse remains a development proxy until enough field traffic exists.

## Notes

- Maps stay optional; Timeline is the textual equivalent.
- Core Trip must remain usable without Ambla, Maps, or location.
- Do not treat this file as WCAG certification.
