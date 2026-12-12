# Velvet Compass

**Thoughtful stays. Beautifully run.**

Velvet Compass is a hospitality operations platform concept for independent hotels and thoughtful stays. It brings the guest-facing hotel experience and the teams behind it into one calm, carefully considered product: reservations, rooms, guest service, CRM, people, finance, distribution, and reporting.

The repository currently contains a responsive product preview, an initial Supabase data/security foundation, authentication, and a live reservation workflow. The other workspace modules are clearly identified as preview experiences until their production data workflows are connected.

## Brand system

The supplied Velvet Compass identity is used throughout the product:

- `public/favicon.svg` — browser and device icon
- `public/brand/velvet-compass-dark.svg` — warm ivory/gold mark on dark forest surfaces
- `public/brand/velvet-compass-light.svg` — deep green mark on light surfaces

The visual system pairs forest green, warm ivory, and muted brass with restrained typography and spacious, editorial layouts. The public hotel experience and staff workspace share the same identity while serving different needs.

## Product surfaces

- **Hotel website:** separate home, about, rooms, restaurant, spa, gallery, guest stories, journal, location, booking, and contact pages with responsive navigation.
- **Operations workspace:** overview, reservations, rooms and rates, guest experience, CRM, people and HR, finance, channels, reports, and settings.
- **Supabase foundation:** authentication, hotel membership and roles, reservation data, audit events, hotel-scoped row-level security, room/date overlap prevention, and private/public storage buckets.
- **Live reservation workflow:** when Supabase is configured and the signed-in user belongs to a hotel, reservation records load from that hotel and front-desk reservations are written to the database.

See [the product blueprint](docs/PRODUCT_BLUEPRINT.md) for the product principles, feature map, integration boundaries, and delivery plan.

## Run locally

Requirements: Node.js 20+ and npm.

```powershell
npm ci
npm run dev
```

In a second terminal, start the API:

```powershell
npm run dev:api
```

The app opens on the **public hotel website**. Use **Hotel team** to open the protected operations sign-in, or **My stay** to sign in or create a guest account. Secure staff and guest authentication requires Supabase; without it, the sign-in screens explain that account access is unavailable and the operations workspace stays locked. The public website uses clearly labelled preview room data until a published hotel and inventory are connected.

## Connect Supabase

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the browser, and set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `PUBLIC_HOTEL_ID` for the API. The service-role key is backend-only: never use a `VITE_*` prefix or expose it to browser code.
3. Apply all migrations in `supabase/migrations/` using the Supabase CLI (`supabase db push`) or run them in filename order in the SQL Editor.
4. Create an owner account, then provision the hotel's `hotels` record and initial `hotel_members` owner membership through a trusted administrator/SQL Editor workflow. The application intentionally does not allow users to grant themselves hotel roles.
5. Start the app again. Use **Hotel team** to sign in; staff accounts need an active hotel membership provisioned by an owner. Guests use **My stay** to sign in or create an account and must verify their email. Reservations store the guest email, and a secure database function links unclaimed bookings to the matching authenticated guest after verification. Create room types and rooms through the database/admin provisioning workflow; the front-desk reservation form will use rooms in the signed-in user's hotel.

The migrations create the core hotel, inventory, reservation, guest request, CRM, HR, finance, channel, audit, and public hotel enquiry structures. They also install RLS policies and the booking overlap constraint. Review and test the migrations against a non-production project before any production rollout.

## Public website API

The Node API listens on `127.0.0.1:3001`; Vite proxies `/api` requests to it during development. For production, route `/api` to the Node service and configure the frontend host to serve the SPA routes (`/about`, `/rooms`, `/restaurant`, `/spa`, `/services`, `/facilities`, `/careers`, `/faqs`, `/gallery`, `/testimonials`, `/news`, `/location`, `/booking`, and `/contact`) through the app entry point. The brand logo links back to the home page; Home is intentionally not a menu item.

- `GET /api/health` — API and database configuration status.
- `GET /api/public/site-content` — published hotel identity and public navigation.
- `GET /api/public/services`, `/api/public/facilities`, `/api/public/careers`, and `/api/public/faqs` — page-specific content for the Services, Facilities, Careers, and FAQs pages. Each response is explicitly marked `preview` until hotel-published editorial content is connected.
- `GET /api/public/rooms` — published room types, or clearly marked preview rooms when no backend is configured.
- `GET /api/public/availability?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD&adults=2&children=0&rooms=1` — checks live inventory and reservation overlaps when configured; otherwise returns an explicit preview result.
- `POST /api/public/enquiries` — validates and saves booking enquiries and contact messages to `public_hotel_enquiries`, atomically creating a matching website lead for the hotel CRM. A booking enquiry is not a confirmed reservation and does not take payment.

Enquiry submission requires the third migration, a published hotel matching `PUBLIC_HOTEL_ID`, and a server-only Supabase service-role key. The database function used by the API is executable only by `service_role`; the public browser roles cannot read or write the enquiry table. The API rate-limits public submissions and does not expose database credentials to the browser. Do not configure the service-role key in a `VITE_*` variable.

## Current implementation boundary

This is an actively developed foundation, not a claim that every hotel workflow or third-party integration is production-ready. **The public hotel website is the default entry point. Staff and guest account routes require Supabase authentication; staff also require an active hotel membership. Guest reservation listing and active-stay guest service request listing/creation are wired to Supabase, and verified guest accounts can securely claim matching unlinked reservations by email.** Other workspace charts and operational modules use clearly disclosed preview data. Public availability checks use live room inventory only when configured; public submissions are booking enquiries for staff review and do not create or confirm reservations.

Airbnb and OTA synchronization, payment processing, outbound messaging, payroll, hotel-staff request queue actions, reporting aggregates, and the full CRUD workflows for HR, CRM, housekeeping, room/rate management, and finance require additional implementation and any relevant provider access. Do not enter real guest, employee, or financial information into preview mode.

## Quality checks

```powershell
npm run typecheck
npm run build
```
