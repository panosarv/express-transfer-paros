# Window-seat redesign and Cal.com booking

Approved in conversation on 2026-12-25.

## Why
Visitors should feel the island, trust the company and book without a phone call. The owner wants an award-level, modern, much faster site that keeps its key aspects.

## Design
- **Hero:** keep the van-window sequence. Headline and a from/to booking bar are visible at once.
- **Hero, second pass:** scrolling drives the van to Naoussa harbour, then waves wash in Kolymbithres, Santa Maria and a 3D marble Paros with the chosen route in gold. The water ripples under the pointer or finger. Reduced motion, data saver or no WebGL shows the still photo.
- **Signature:** the van-window shape frames photos; a gold road line follows real roads on a map of Paros as you scroll; choosing a tour redraws its stops.
- **Look:** Aegean blue, whitewash, van leather, logo gold. One typeface, Commissioner (Greek-designed, flared display cut). Place labels follow Greek road signs: Greek name in yellow above English in white, on blue.
- **Keep:** five tours, six services, two vehicles, prices, stats, Google reviews, chat widget, WhatsApp, phone, analytics events, every existing URL.
- **Booking:** trip details first, then a time in Cal.com inside the site with details carried over. Bookings need the owner's approval, and the copy says "request" rather than "confirmed". One event type per tour plus one for transfers. The existing Formspree form is the fallback when Cal is not configured, fails or is slow.
- **Quality:** phone layouts, keyboard access, reduced motion, search and share metadata, conversion tracking on completed Cal bookings.
- **Budget:** hero at most 3 MB on phones and 6 MB on desktop.

## Non-goals
Online payment, vehicle allocation, translations.

## Approaches
1. **Redesign on the existing Vue setup (picked):** keeps URLs, hosting and tracking.
2. Rebuild in another framework: better pre-rendering, but a migration with little visible gain.
3. Restyle only: cheap, but leaves the weight and template layout.

Cal inline embed was picked over linking out to cal.com, which would lose the trip details and the visit.

## Builder's calls
Tailwind, GSAP and other libraries that nothing uses after the redesign are removed. Original image files stay in the repo but are not shipped.
