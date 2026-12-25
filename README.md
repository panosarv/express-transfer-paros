# Express Transfer Paros

Vue 3 + Vite site for expresstransferparos.com.

```
npm install
npm run dev      # local site
npm test         # booking and route tests
npm run build    # production build in dist/
npm run images   # rebuild web images from the originals in src/assets
```

## Bookings, prices and payment

- A pickup 24 hours or more away is confirmed straight away. The customer pays online, or after the ride.
- A pickup less than 24 hours away is a request. The email subject starts with "PLEASE REPLY", and nothing is paid online.
- Transfers cost €36 for the first 8 km by road, then €2 per km. Change this at the top of `src/booking/price.js`.
- Tours, weddings and hourly hire have no automatic price. You agree it with the customer.
- Every booking arrives through Formspree with a reference such as `ETP-MB2K7Q1X`. Stripe payments carry the same reference.
- If someone chooses to pay online but leaves the Stripe page, the booking stands and they pay after the ride. Check Stripe before collecting money.
- In Formspree, the form's own reCAPTCHA must be off (Settings, Spam protection). It blocks forms that stay on the page.
- Nothing checks for two bookings at the same time.

The live site is the Netlify project `guileless-starlight-c83c37`; `express-transfer-paros` is a copy without the keys. The server needs two environment variables in Netlify (Functions scope, for production and deploy previews). Redeploy after changing them.

| Variable | Where it comes from |
| --- | --- |
| `STRIPE_SECRET_KEY` | Stripe, Developers, API keys. `sk_test_` keys take test cards only |
| `GEOAPIFY_KEY` | geoapify.com, your project, API keys |

`npm run dev` doesn't run the server part, so search, custom-place prices and online payment only work on Netlify.

## Where things are

- `src/data`: tours, services, places, contact details
- `src/booking`: trip checks, prices, the 24-hour rule, sending
- `netlify/functions`: place search, prices for custom places, Stripe payment
- `src/hero`: the opening scene (van drive, water, 3D island). `timeline.js` sets when each part happens
- `scripts/build-distances.mjs`: rebuilds the driving distances behind the prices. Run it after changing a place in `src/data/places.js`
- `scripts/build-terrain.mjs`: rebuilds the island height map, `public/hero/terrain.png`, from Terrain Tiles (EU-DEM and SRTM elevation data)
- `scripts/build-map.mjs`: rebuilds the map from OpenStreetMap data (© OpenStreetMap contributors, ODbL)
