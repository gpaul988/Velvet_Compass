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

- **Hotel website preview:** hotel story, room discovery, availability search, room enquiries, responsive layouts.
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

Without Supabase environment variables, the app opens in **Preview mode**. The sample reservations and create/update interactions are stored in that browser only. They are not real hotel records.

## Connect Supabase

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Never put a service-role key in a `VITE_*` variable or browser code.
3. Apply `supabase/migrations/202612110001_hospitality_core.sql` using the Supabase CLI (`supabase db push`) or the SQL Editor.
4. Create an owner account, then provision the hotel's `hotels` record and initial `hotel_members` owner membership through a trusted administrator/SQL Editor workflow. The application intentionally does not allow users to grant themselves hotel roles.
5. Start the app again. Sign in, then create room types and rooms through the database/admin provisioning workflow. The front-desk reservation form will use rooms in the signed-in user's hotel.

The migration creates the core hotel, inventory, reservation, guest request, CRM, HR, finance, channel, and audit structures. It also installs RLS policies and the booking overlap constraint. Review and test the migration against a non-production project before any production rollout.

## Current implementation boundary

This is an actively developed foundation, not a claim that every hotel workflow or third-party integration is production-ready. **Authentication, hotel membership discovery, reservation listing/creation, and active-stay guest service request listing/creation are currently wired to Supabase.** Other workspace charts and operational modules use clearly disclosed preview data. The public booking form is a visual/enquiry preview and does not create a real reservation. A guest reservation must be linked to that guest's authenticated profile before the guest portal can show it.

Airbnb and OTA synchronization, payment processing, outbound messaging, payroll, hotel-staff request queue actions, reporting aggregates, and the full CRUD workflows for HR, CRM, housekeeping, room/rate management, and finance require additional implementation and any relevant provider access. Do not enter real guest, employee, or financial information into preview mode.

## Quality checks

```powershell
npm run typecheck
npm run build
```
