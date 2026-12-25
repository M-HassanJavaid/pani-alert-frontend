# Paani Alert: website

Order a water tanker in Karachi, share the trip with neighbours and split the delivery charge. Live at https://pani-alert-frontend.vercel.app/. The API is in [Pani-alert-backend](https://github.com/M-HassanJavaid/Pani-alert-backend).

Built with React, Vite, React Router, TanStack Query, React Hook Form, Zod, Tailwind CSS, Radix and Leaflet.

## Who it is for

- **Customers** order alone or share a trip, follow the tanker, give the driver a code and confirm what arrived.
- **Tanker owners** accept trips, deliver stop by stop, see who is likely to run out next and send reminders.
- **Admins** settle disputes and manage owners, areas and message templates.

## Run it

You need Node.js 22 or newer and the backend running on http://localhost:4000.

1. Run `npm install`.
2. Run `npm run dev` and open http://localhost:5173.

`.env.example` lists the optional settings: the map provider, the support phone number and the API address.

| Command                           |                                                                                                      |
| --------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `npm test`, `npm run lint`        | Component tests, code checks                                                                         |
| `npm run build`, `npm run budget` | Production build, then a size check                                                                  |
| `npm run e2e`                     | Browser tests of the whole system. They need the backend in a folder named `backend` beside this one |

## Deploy on Vercel

Import this repository. `vercel.json` holds the settings. It also forwards `/api` to the backend, so sign-in works as on one site. If the backend moves, change its address there. `VITE_API_URL` is ignored on Vercel, because browsers drop the sign-in cookie of another site.

Set `VITE_TILE_URL` and `VITE_TILE_ATTRIBUTION` to a map provider that allows production traffic. Without them, maps show pins but no streets.
