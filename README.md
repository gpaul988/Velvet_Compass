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

- **Hotel website:** a cinematic, editorial homepage with direct booking search, distinct room, restaurant, spa & wellness, hotel services, facilities, careers, FAQs, and guest information pages.
- **Operations workspace:** role-specific General Manager view and a distinct dashboard for each of the 12 core departments, plus a private Spa & Wellness schedule/menu dashboard.
- **Supabase foundation:** hotel-scoped roles and permissions, 12 core hotel departments plus Spa & Wellness, subsection-scoped access, GM-only room inventory creation, and spa-only treatment/appointment records.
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
2. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the browser, and set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `PUBLIC_HOTEL_ID` for the API. Configure `RESEND_API_KEY` and `HOTEL_EMAIL_FROM` with a verified sender to deliver employee invitations and booking confirmations, and set `PUBLIC_SITE_URL` to the guest/staff website origin used in secure sign-in links. The service-role key and email API key are backend-only: never use a `VITE_*` prefix or expose either to browser code.
3. Apply all migrations in `supabase/migrations/` using the Supabase CLI (`supabase db push`) or run them in filename order in the SQL Editor.
4. Provision the hotel and initial staff membership through a trusted administrator workflow. Apply the 202612140001 migration before granting operational access. To designate the hotel's single general manager, update one existing membership as a trusted database administrator:

   ```sql
   update public.hotel_members
   set access_level = 'general_manager', department = null, subsection = null, permissions = '{}'
   where hotel_id = '<hotel-uuid>' and user_id = '<general-manager-user-uuid>';
   ```

   General-manager assignment is deliberately blocked to browser-authenticated clients. The migrations seed the 12 core hotel departments, Spa & Wellness, and their subsections. Department managers have access only within their assigned department; subsection staff require explicit permission codes. The GM can assign existing authenticated profiles from the Departments workspace.
5. Start the app again. Use **Hotel team** to sign in; staff accounts require an active membership and department assignment. Only the GM can add room categories and physical room numbers, saved atomically by a database RPC; assigned housekeeping and maintenance staff can update only permitted room statuses. Guests use **My stay** to sign in or create an account and must verify their email. Reservations store the guest email, and a secure database function links unclaimed bookings to the matching authenticated guest after verification.
6. General Managers and authorized Human Resources managers create employee accounts from the protected staff workspace. Each employee receives a separate, one-time email invitation; employees do not self-register or receive passwords from hotel staff. Guest registration remains a separate public-facing flow. Department managers and subsection supervisors can assign tasks within their team; HR leadership, the Managing Director, and the GM can assign tasks across departments. Employees acknowledge and complete assigned work, while authorized leaders confirm completion.

The migrations create the core hotel, inventory, reservation, guest request, CRM, HR, finance, channel, audit, public hotel enquiry, and department structures. The department dashboard migration restricts staff to their own department catalog, provides tailored department dashboards, and adds Spa & Wellness treatment/appointment tables with subsection-aware RLS. The latest staff workflow migration adds scoped task assignment, hotel leadership access, and a booking-confirmation outbox. Reservation acceptance is limited to the GM, Managing Director, and authorized Guest Services staff; the API provisions a secure guest sign-in link and sends booking details after acceptance. Failed email delivery is recorded for retry from the staff reservation interface. Spa accounts do not query or see reservations, room inventory, other department queues, hotel settings, or other departments' directory data. Review and test the migrations against a non-production project before any production rollout.

Permission codes for subsection staff are stored on their membership and should be granted sparingly by the GM. Current module gates include `overview.view`, `reservations.view`, `reservations.manage`, `rooms.view`, `rooms.status.update`, `requests.view`, `requests.manage`, `leads.view`, `leads.manage`, `campaigns.manage`, `hr.records.view`, `hr.records.manage`, `accounts.transactions.view`, `accounts.transactions.manage`, `channels.view`, `channels.manage`, `reports.hotel.view`, `spa.dashboard.view`, `spa.catalog.manage`, and `spa.appointments.manage`. Department managers receive all access within their own department; no department manager receives GM or cross-department privileges.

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

This is an actively developed foundation, not a claim that every hotel workflow or third-party integration is production-ready. **The public hotel website is the default entry point. Staff and guest account routes require Supabase authentication; staff also require an active, department-scoped hotel membership.** General Manager views remain hotel-wide, while each of the 12 core departments has its own named dashboard and workstreams. Spa & Wellness has a separate, subsection-aware dashboard, and its staff fetch only Spa & Wellness treatment and appointment records. GM room category/physical room creation is atomic and enforced by RLS plus a checked RPC. Guest reservation listing and active-stay guest request listing/creation are also wired to Supabase. Department dashboards clearly identify workflows that still require live data integration.

Airbnb and OTA synchronization, payment processing, payroll, hotel-staff request queue actions, reporting aggregates, and the full CRUD workflows for HR, CRM, housekeeping, room/rate management, and finance require additional implementation and any relevant provider access. Employee invitations and reservation confirmation emails require a configured Resend account and verified sender. Do not enter real guest, employee, or financial information into preview mode.

## Quality checks

```powershell
npm run typecheck
npm run build
```
