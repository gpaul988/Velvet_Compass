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

This starts both the Vite frontend and hotel API together. Stop both services with `Ctrl+C`.

The app opens on the **public hotel website**. Use **Hotel team** for employee sign-in or to submit an employee access request; use **My stay** to sign in to a hotel-created guest account. Guests cannot self-register: an account is created only after the hotel accepts their reservation. Secure staff and guest authentication requires Supabase. To preview the dashboards without creating users, open **Open a demo dashboard** on either sign-in page and select the General Manager, Managing Director, guest, Spa & Wellness, or a department manager profile. Demo profiles are local simulations, do not authenticate or access hotel data, and keep preview changes separate from hotel systems. The public website uses clearly labelled preview room data until a published hotel and inventory are connected.

## Connect Supabase

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the browser, and set `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `PUBLIC_HOTEL_ID` for the API. Configure `RESEND_API_KEY` and `HOTEL_EMAIL_FROM` with a verified sender to deliver public enquiry and review receipts, career and employee-application acknowledgements, employee invitations, and booking confirmations; set `PUBLIC_SITE_URL` to the guest/staff website origin used in secure sign-in links. The service-role key and email API key are backend-only: never use a `VITE_*` prefix or expose either to browser code.
3. Apply all migrations in `supabase/migrations/` using the Supabase CLI (`supabase db push`) or run them in filename order in the SQL Editor.
4. Provision the hotel and initial staff membership through a trusted administrator workflow. Apply the 202612140001 migration before granting operational access. To designate the hotel's single general manager, update one existing membership as a trusted database administrator:

   ```sql
   update public.hotel_members
   set access_level = 'general_manager', department = null, subsection = null, permissions = '{}'
   where hotel_id = '<hotel-uuid>' and user_id = '<general-manager-user-uuid>';
   ```

   General-manager assignment is deliberately blocked to browser-authenticated clients. The migrations seed the 12 core hotel departments, Spa & Wellness, and their subsections. Department managers have access only within their assigned department; subsection staff require explicit permission codes. The GM can assign existing authenticated profiles from the Departments workspace.
5. Start the app again. Use **Hotel team** to sign in; staff accounts require an active membership and department assignment. Only the GM can configure and publish room listings. Guest Services managers and subsection staff with `services.content.manage` can prepare Hotel Services drafts; only the GM can publish. Food & Beverage managers and subsection editors with `content.manage` can prepare Restaurant & Bar drafts; only the GM can publish. Spa & Wellness managers and subsection editors with `spa.content.manage` can prepare their permitted experience and guest-guidance sections; only the GM can publish. Sales & Marketing managers and digital-marketing subsection editors with `gallery.manage` can upload gallery media as private drafts; only the GM can publish it. Guests use **My stay** to sign in only after the hotel accepts and links their booking.
6. Employees submit an access request through **Hotel team**. Only the GM or authorized HR can approve it and provision a department-scoped account. The employee receives a one-time email code, verifies it on first sign-in, then completes private onboarding and referee confirmation before workspace access is unlocked. Department managers and subsection supervisors can assign tasks within their team; HR leadership, the Managing Director, and the GM can assign tasks across departments. Employees acknowledge and complete assigned work, while authorized leaders confirm completion.

## Guest and employee onboarding

- **Guest enquiries:** The Cappa-inspired Contact page collects a department, subject, contact details, preferred reply method, optional booking reference, and message. Its department selector routes messages to the corresponding active team and leadership; authorized department dashboards include the matching public-enquiry inbox and reply links. Room, dining, spa, wellness, housekeeping, facilities, careers, location, and other service enquiries use their configured department routes. Public submissions receive a separate acknowledgement attempt, and staff-notification and guest-receipt outcomes are reported independently.
- **Guest booking:** The public booking form collects the primary guest’s legal/contact details, identification document details, and next-of-kin contact information. It does not accept ID images. A submission creates a pending enquiry and immediately holds the requested rooms for those dates; it is not a confirmed reservation. Authorized reservation staff can accept the request to confirm the held rooms or decline it to release them. Acceptance links or provisions the guest account and sends a unique secure sign-in link by email. Guests cannot create accounts directly.
- **Guest identity:** Pending booking identity details are available only to authorized reservation staff. After acceptance, the document number is removed from the enquiry record and stored with the reservation; staff enquiry responses mask it to the last four characters. Review retention and deletion requirements with the hotel’s privacy/legal lead before using real guest data.
- **Employee authorization:** Public employee applications create requests only; they do not create an account. GM/HR approval assigns the department, level, and subsection, provisions the employee account, and emails a one-time code. The employee verifies the code and submits a profile photo, legal name, date of birth, address, personal phone, qualifications, next-of-kin details, and referee details. Profile photos are stored in the private `staff-onboarding` bucket.
- **Career applications:** The Careers page opens the talent-introduction form only after the visitor selects **Introduce Yourself**. Applicants can attach a required CV and optional cover-letter PDF and up to three certificate/supporting PDFs (5 MB each, 20 MB total). Files are stored privately and accessible to authorized HR/GM reviewers; applicants receive a receipt email with a non-guaranteed 5–7 business-day review estimate when transactional email is configured. Apply the career talent-pool and supporting-document migrations before accepting submissions.
- **Hotel FAQs:** The public FAQ page groups searchable answers across reservations, rooms, dining, wellness, facilities, arrival, guest support, careers, and privacy. The GM and hotel IT staff can manage the page from **FAQs content** in the hotel workspace; FAQ changes are validated and published through the RLS-protected `hotel_faq_pages` table. Apply `202612200021_hotel_faq_pages.sql` before saving or publishing FAQ content.
- **Hotel journal:** The Cappa-inspired Journal presents approved articles with weekly, monthly, and annual editions and individual story pages. Sales & Marketing department managers and staff assigned `news.manage` can prepare and submit drafts from **Hotel journal** in their workspace; only the General Manager can approve, schedule, publish, or archive. The Node API publishes approved scheduled stories every minute while its long-running service is running. Social auto-publishing is deliberately disabled until the hotel connects and authorizes its social accounts; website approval does not imply a social post was sent. Apply `202612200023_hotel_news_journal.sql` before using the editor.
- **Guest reviews:** Authenticated guests can review a checked-out reservation from their dashboard and explicitly consent to publication. `POST /api/guest/reviews` records the review and `GET /api/guest/reviews` returns only that guest’s submission statuses. Submissions enter the Guest Services approval modal through `GET /api/staff/reviews` and `PATCH /api/staff/reviews/:id`; only the GM, Guest Services managers, or staff assigned `reviews.manage` can approve or decline them. `GET /api/public/testimonials` returns approved, consented stories for **Guest Stories**. Apply `202612200022_guest_review_approval.sql` to enable this workflow.
- **Guest service requests:** Authenticated guests can track requests from **Submitted** through **Acknowledged**, **Assigned**, **In Progress**, **Completed**, **Confirmed by Guest**, and **Closed**, with on-hold, escalated, rescheduled, cancelled, and rejected outcomes. The server and database enforce allowed transitions; audit entries and guest/staff notifications are recorded with each submission or status change. Rejections include a reason and alternative offer. Apply `202612210008_request_workflow_states.sql` and `202612210009_request_workflow_enforcement.sql` after the request-routing and staff-board migrations.
- **Referee confirmation:** The nominated referee receives a single-use, time-limited link to confirm identity and consent to be contacted. Email link scanners do not complete verification automatically; the referee must submit the confirmation form. Employee workspace access remains blocked until this step is complete.
- **Email configuration:** Set `RESEND_API_KEY`, `HOTEL_EMAIL_FROM` to a verified sender, and `PUBLIC_SITE_URL` to the public site origin. These backend-only values are used for public enquiry and guest-review receipts, career and employee-application acknowledgements, employee OTP delivery, referee confirmation, and guest reservation emails. Receipt delivery is tracked separately from staff notification delivery; a saved submission remains saved if an acknowledgement email cannot be sent, and the frontend reports that outcome without claiming delivery. Never expose service-role or email API keys to browser code.

Apply `202612170001_guest_and_employee_onboarding.sql`, `202612200024_public_submission_acknowledgements.sql`, and `202612210001_public_booking_inventory_holds.sql` after the earlier hotel and reservation migrations. Test the complete guest and employee onboarding flows in a disposable Supabase project before production use. Configure the hotel’s privacy notice, lawful basis, data retention/deletion schedule, and access-review process before collecting real identity, next-of-kin, or employee information.

The migrations create the core hotel, inventory, reservation, guest request, review approval, CRM, HR, finance, channel, audit, public hotel enquiry, department, room publication, dining profile, Spa & Wellness editorial, public gallery, Hotel Services editorial, and public FAQ structures. Hotel Services drafts are restricted to authorized Guest Services editors; public reads return only published service-page content. Gallery images and videos are stored in the public `hotel-public-media` bucket; uploaded drafts are private in the gallery listing until the GM publishes them. Images are limited to 15 MB, videos to 100 MB, with JPG, PNG, WebP, MP4, and WebM supported. The department dashboard migration restricts staff to their own department catalog, provides tailored department dashboards, and adds Spa & Wellness treatment/appointment tables with subsection-aware RLS. The latest staff workflow migration adds scoped task assignment, hotel leadership access, and a booking-confirmation outbox. Reservation acceptance is limited to the GM, Managing Director, and authorized Guest Services staff; the API provisions a secure guest sign-in link and sends booking details after acceptance. Failed email delivery is recorded for retry from the staff reservation interface. Spa accounts do not query or see reservations, room inventory, other department queues, hotel settings, or other departments' directory data. Review and test the migrations against a non-production project before any production rollout.

Permission codes for subsection staff are stored on their membership and should be granted sparingly by the GM. Current module gates include `overview.view`, `reservations.view`, `reservations.manage`, `enquiries.view` (department-routed public enquiry inbox), `rooms.view`, `rooms.status.update`, `requests.view`, `requests.manage`, `reviews.view`, `reviews.manage`, `leads.view`, `leads.manage`, `campaigns.manage`, `news.manage` (Sales & Marketing journal drafts), `hr.records.view`, `hr.records.manage`, `accounts.transactions.view`, `accounts.transactions.manage`, `channels.view`, `channels.manage`, `gallery.manage` (digital-marketing gallery uploads), `reports.hotel.view`, `content.manage` (Restaurant & Bar), `services.content.manage` (Hotel Services), `spa.dashboard.view`, `spa.content.manage`, `spa.catalog.manage`, and `spa.appointments.manage`. Department managers receive access only within their own department; no department manager receives GM or cross-department privileges.

## Public website API

The Node API listens on `127.0.0.1:3001`; Vite proxies `/api` requests to it during development. For production, route `/api` to the Node service and configure the frontend host to serve the SPA routes (`/about`, `/rooms`, `/restaurant`, `/spa`, `/services`, `/facilities`, `/careers`, `/faqs`, `/gallery`, `/testimonials`, `/news`, `/news/:slug`, `/location`, `/booking`, `/enquiry`, and `/contact`) through the app entry point. Keep the Node API running for scheduled journal publication. The brand logo links back to the home page; Home is intentionally not a menu item.

- `GET /api/health` — API and database configuration status.
- `GET /api/public/site-content` — published hotel identity and public navigation.
- `GET /api/public/restaurant` and `GET /api/public/spa` — published Restaurant & Bar and Spa & Wellness profiles, or explicit preview profiles until the General Manager publishes verified content.
- `GET /api/public/gallery` — published hotel gallery images and videos, or representative preview imagery while the hotel profile is unpublished/not configured. The `/gallery` page presents separate Cappa-inspired Image Gallery and Video Gallery sections from this shared endpoint; authorized Sales & Marketing digital-marketing staff upload through the Gallery Images / Gallery Videos workspace modals, and only the General Manager can publish.
- `GET /api/public/services` — published Hotel Services page from `hotel_service_pages`, or the Cappa-inspired “Discover / Our Services” banner and four alternating Restaurant & Bar, Spa Center, Fitness Center, and Health Club & Pool panels. Guest Services editors configure the four descriptions and images in the Hotel services content workspace; links are fixed to the relevant restaurant, spa, fitness-enquiry, and pool-enquiry routes. Only the General Manager can publish.
- `GET /api/public/facilities`, `/api/public/careers`, and `/api/public/faqs` — page-specific preview content for those pages.
- `GET /api/public/news` and `GET /api/public/news/:slug` — published hotel journal articles and article details; list results may be filtered by `?edition=weekly|monthly|yearly`.
- `GET /api/staff/news?hotelId=...`, `POST /api/staff/news`, `PATCH /api/staff/news/:id`, and `POST /api/staff/news/:id/{submit,approve,reject,archive}` — department-scoped article editing and GM-only publication workflow. Scheduled publishing is performed by the running Node API; external social publishing remains disabled until account integrations are configured.
- `GET /api/public/rooms` — published room types, or clearly marked preview rooms when no backend is configured.
- `GET /api/public/availability?checkIn=YYYY-MM-DD&checkOut=YYYY-MM-DD&adults=2&children=0&rooms=1` — checks live inventory and reservation overlaps when configured; otherwise returns an explicit preview result.
- `POST /api/public/enquiries` — validates and saves booking and categorized service enquiries to `public_hotel_enquiries`, atomically creating a matching website lead for the hotel CRM. Booking submissions also hold the required rooms in the selected hotel's inventory; those room/date combinations are unavailable until staff accept or decline the request. The Contact page offers a department selector; messages notify the selected active department and hotel leadership, and appear in that department's authorized dashboard inbox. General messages are also available in the Guest Services Reservations workspace. Public submissions receive a separate acknowledgement email, with delivery status returned independently; a booking enquiry is not confirmed and does not take payment.
- `POST /api/public/staff-account-requests` — accepts an employee access request for GM/HR review and sends a separate applicant receipt when email is configured; it does not provision an account.
- `GET /api/staff/enquiries` and `GET /api/staff/guest-identities` — authenticated, reservation-scoped review data; document numbers are masked in responses. `POST /api/staff/enquiries/:id/accept` confirms held inventory; `POST /api/staff/enquiries/:id/reject` closes the request and releases its holds. The enquiries endpoint also returns pending general Contact-page messages for authorized Guest Services and hotel leadership staff.
- `GET /api/staff/department-enquiries` — returns only active contact enquiries routed to the authenticated employee's department; department managers and employees with `enquiries.view` can access the department-scoped inbox.
- `POST /api/guest/reviews` — records a checked-out guest’s review for moderation and attempts a receipt email; receipt delivery does not imply publication.
- Authenticated employee onboarding routes — GM/HR request review and approval, employee profile submission, and referee confirmation are server-authorized and require the onboarding migration plus configured Supabase and email services.

Enquiry submission requires the third migration, a published hotel matching `PUBLIC_HOTEL_ID`, and a server-only Supabase service-role key. The database function used by the API is executable only by `service_role`; the public browser roles cannot read or write the enquiry table. The API rate-limits public submissions and does not expose database credentials to the browser. Do not configure the service-role key in a `VITE_*` variable.

## Single- and multi-hotel locations

The public `/location` page lists every published hotel and maps each one with verified coordinates. Apply `202612200025_hotel_location_coordinates.sql`, then have each hotel's General Manager save its verified latitude and longitude in the hotel profile; locations without coordinates remain in the address list and are explicitly counted as unpinned rather than shown in the wrong place. With one published hotel, the site uses that property automatically. With multiple hotels, visitors choose a branch from the location page or header; the selected property is carried through booking and public content requests. Set `PUBLIC_HOTEL_ID` to provide a default branch, or leave it unset to require a branch selection when several hotels are published.

## Current implementation boundary

This is an actively developed foundation, not a claim that every hotel workflow or third-party integration is production-ready. **The public hotel website is the default entry point. Guest accounts are hotel-created after reservation acceptance; employee accounts require GM/HR approval, first-login OTP verification, and verified referee onboarding.** Staff and guest account routes require Supabase authentication; staff also require an active, department-scoped hotel membership and completed onboarding. General Manager views remain hotel-wide, while each of the 12 core departments has its own named dashboard and workstreams. Spa & Wellness has a separate, subsection-aware dashboard and a published editorial profile for its treatment, fitness, pool, wellness, hours, and etiquette content. Restaurant & Bar also has a staff-managed editorial profile. Room, dining, and spa publication checks are enforced by database triggers and GM-only RPCs; staff drafts remain private. Guest reservation listing and active-stay guest request listing/creation are also wired to Supabase. Department dashboards clearly identify workflows that still require live data integration.

Airbnb and OTA synchronization, payment processing, payroll, hotel-staff request queue actions, reporting aggregates, and the full CRUD workflows for HR, CRM, housekeeping, room/rate management, and finance require additional implementation and any relevant provider access. Employee invitations and reservation confirmation emails require a configured Resend account and verified sender. Do not enter real guest, employee, or financial information into preview mode.

## Quality checks

```powershell
npm run typecheck
npm run build
```

Booking enquiries hold room inventory for their stay dates as soon as they are submitted. Staff acceptance confirms those held rooms; declining the enquiry releases them. Apply `202612210001_public_booking_inventory_holds.sql` to enable this workflow.
