# Window-seat redesign implementation plan

**Goal:** Ship the approved redesign with Cal.com booking.
**Architecture:** Vue 3 + Vite, plain CSS tokens, data modules in `src/data`, pure booking logic in `src/booking` tested with `node --test`.
**Spec:** `docs/superpowers/specs/2026-12-25-window-seat-redesign-design.md`

## Review focus
- Cal username missing, or Cal blocked: guest still reaches the request form.
- Same pickup and drop-off: cannot continue, with a reason.
- Typed or pinned location: carried into both Cal and Formspree.
- Double booking event from Cal: conversion counted once.
- Reduced motion or slow connection: hero is readable without the sequence.

## Tasks
- [x] 1. Assets: `scripts/optimize-images.mjs`, `scripts/build-map.mjs`, `src/data/{places,tours,services,site,map}`
- [x] 2. Booking logic, test first: `src/booking/trip.js` (`emptyTrip`, `tripProblems`, `tripSummary`, `formspreePayload`), `src/booking/cal.js` (`calTarget`, `calConfig`, `mountCal`)
- [x] 3. Route geometry, test first: `src/data/route.js` (`routeBetween`, `routeThrough`)
- [x] 4. Shell: tokens, nav, footer, router metadata, sticky bar
- [x] 5. Home: hero, services, tours map, fleet, about, reviews, contact
- [x] 6. Tour pages, `/vehicles`, `/booking`
- [x] 7. Booking dialog with Cal step and fallback
- [x] 8. Verify: tests, build, screenshots on phone and desktop, keyboard, reduced motion, transfer size
