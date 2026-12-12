# Velvet Compass — Product Blueprint

## Product intent

**Velvet Compass is the considered operating system for modern hospitality.** It gives guests an elegant, reassuring path to a stay and gives hotel teams one dependable operating picture from first enquiry through checkout.

The brand should feel quietly confident rather than flashy: modern and future-facing in its systems, warm and human in its service. The supplied forest, ivory, and gold identity is the source of truth. Avoid generic travel-marketplace visuals, loud gradients, excessive glass effects, and dark patterns.

## Who it serves

| Audience | Core need | Product promise |
|---|---|---|
| Guest / traveller | Find, book, and enjoy the right stay | Clear choices, a confident booking, and service access only for the active stay |
| Front desk / guest experience | Coordinate arrivals, changes, and requests | One reservation record across direct, walk-in, phone, and partner sources |
| Hotel manager / owner | Understand performance and stay in control | Hotel-scoped permissions, operational visibility, and actionable reporting |
| Hotel staff | Know the shift, task, and guest need | Relevant tools and private information limited to their role |
| Sales / marketing | Follow up with genuine prospects responsibly | A consent-aware pipeline from enquiry through reservation |
| Finance / HR | Manage confidential records accurately | Narrow access, auditability, and clear separation from guest-facing data |

## Product pillars

1. **A bookable hotel presence:** hotel discovery, room/rate detail, availability, direct booking, guest account, confirmation, and stay history.
2. **A dependable PMS:** rooms, inventory, rate calendar, reservations across online and offline channels, check-in/out, room readiness, housekeeping, and operational handoffs.
3. **A stay that is actively cared for:** guest service requests routed to kitchen, bar, front desk, housekeeping, and maintenance; every request belongs to a reservation and automatically loses guest write access at checkout.
4. **A capable hotel business:** lead management and follow-up, staff scheduling and HR, finance and reconciliation, channel distribution, reporting, and audit.
5. **Privacy by design:** hotel-scoped RLS, least-privilege roles, server-enforced stay windows, consent-aware outreach, and special handling for HR and finance data.

## Navigation and functional areas

- **Public hotel site:** home, search, hotel details, rooms/rates, availability, checkout, booking confirmation, contact, and policies.
- **Guest space:** active/upcoming/past stays, reservation detail, service conversations, profile, and notification preferences.
- **PMS:** arrivals/departures, reservations, room assignment, rate/inventory calendar, check-in/out, cancellations, no-shows, housekeeping, and maintenance.
- **Guest experience:** request queue, department assignment, response state, internal notes, guest-visible updates, and automatic stay-expiry enforcement.
- **CRM:** consent-aware contacts and leads, channel attribution, configurable pipeline, reminders, activity history, campaigns, conversion and revenue reporting.
- **People & HR:** employee lifecycle, role/department, onboarding/offboarding, schedules, attendance, time off, training, performance, and payroll-ready exports.
- **Finance:** charges, refunds, invoices, taxes, expenses, settlement status, balances, reconciliation, and exportable reports.
- **Distribution:** direct booking plus channel adapters for Airbnb, Booking.com, Expedia and future partners; availability/rate/reservation sync, conflict queues, and health monitoring.
- **Insights:** hotel- and role-scoped occupancy, ADR, RevPAR, revenue, cancellations, lead conversion, request response times, channel mix, and staffing indicators.
- **Administration:** hotel configuration, staff invitations, permissions, integrations, content, audit history, and privacy controls.

## Roles and security model

The operational model uses one trusted `general_manager` per hotel, plus `department_manager`, `subsection_manager`, and `department_staff` access levels on hotel memberships. The 12 core departments are Housekeeping, Guest Services, Event Planning, Sales & Marketing, Food Preparation, Food & Beverage Services, Purchasing, Accounts, Security, Information Technology, Maintenance, and Human Resources. Spa & Wellness is a dedicated thirteenth department with its own subsections and data domain. Memberships are scoped to a hotel and assigned to a department; subsection staff require explicit permission codes. Authentication by itself does not grant access to hotel records.

The GM has hotel-wide access and is the only role that can create room categories, create physical room inventory, or assign/change/remove department memberships. GM designation is reserved for a trusted administrator and is not available through client-facing membership workflows. Department managers can manage their own department only; subsection staff can perform only explicitly granted actions within their assigned subsection. Housekeeping and maintenance staff may update permitted room statuses without changing room identity or category. Staff queue visibility and updates are limited to the assigned department.

Guest service policies require a matching authenticated guest, a checked-in reservation, and the hotel's local checkout deadline. The room/date exclusion constraint prevents overlapping pending, confirmed, or checked-in reservations for the same room. Staff actions must be authorized in database policies/functions; interface hiding is never an access-control boundary.

Each core department opens a distinct dashboard with its own operational focus, workstreams, and shift signals; the GM retains the hotel-wide overview. Spa & Wellness uses a separate dashboard and only reads spa treatment and appointment tables. Its database policies enforce both the `spa_wellness` department and, for subsection staff, the assigned spa subsection. Spa staff do not load reservation, room inventory, general guest-request, HR, finance, or other-department data. The department and subsection directory is also restricted to the signed-in department (or GM).

Private employment documents and finance records must remain unavailable to guests and ordinary staff. Contact records and campaign delivery must honor consent and unsubscribe state. Payment status must reflect a verified provider response, not an optimistic UI state.

## Data foundation

The migrations include profiles, hotels, team membership, the department/subsection catalog, room types, rooms, amenities, rates, reservations, additional guests, reservation messages, service requests and conversations, housekeeping tasks, guest notifications, CRM leads/activities/campaigns, staff records/shifts/documents/training/performance/time off, financial transactions, channel connection metadata, audit events, spa treatments, and spa appointments. Room category and physical-room creation is performed together by the GM-only `create_hotel_room_inventory` RPC, so partial inventory creation is prevented.

Provider secrets must never be stored in public tables or exposed to the client. Keep credentials in server-side secret storage. Public room media and private HR documents use separate storage buckets and access rules. Audit events intentionally avoid copying sensitive row contents.

## Delivery status

| Capability | Current state | Production completion criteria |
|---|---|---|
| Brand, responsive design system, public website concept | Preview implemented | Content approval, real property data and licensed imagery |
| Staff workspace and module navigation | Preview implemented | Role-specific live data, forms, and operational actions for each module |
| Supabase auth and hotel membership | Connected foundation | Password recovery, invitation lifecycle, MFA policy, and production project validation |
| Reservation list and front-desk creation | Connected foundation | Rate/occupancy calculation, guest linkage, status-transition service, payments, receipts, and edge-case tests |
| RLS and core hotel schema | Initial migration | SQL review, project-local migration run, negative permission tests, storage policy validation |
| Public online booking and guest stay portal | Guest auth, reservation lookup, and active-stay requests connected; booking form remains preview-only | Server-side availability/price quote, idempotent public reservation creation, automatic guest-profile linkage, payment, confirmation, and end-to-end messaging |
| Hotel request queue, housekeeping, HR, CRM, finance, and analytics | Guest request create/list connected; staff queue and other modules are schema plus UI preview | Staff request workflow, live queries, validated CRUD, exports, audit requirements, and role-specific tests |
| OTA/channel distribution | Adapter design only | Partner/API access, credential vault, webhooks/polling, idempotency, conflict recovery, monitoring |
| Payments, email, SMS, payroll | Provider-dependent | Contracted provider, secure server-side implementation, reconciliation, consent, and operational monitoring |

## Measures of success

- No overlapping confirmed inventory and no lost or duplicated channel reservations.
- Every booking can be traced to its channel and creating/updating staff member.
- Guests can only see their own reservations and can only create stay requests inside the active stay window.
- Managers can understand occupancy, ADR, RevPAR, source mix, and outstanding service needs without exporting spreadsheets.
- HR/finance access follows role boundaries and creates a reviewable audit trail.
- CRM outreach is consent-aware and can be tied to enquiry-to-booking conversion.
- Mobile guest and front-desk flows remain usable with keyboard and assistive technology.

## Go-live gates

1. Run migrations on a disposable Supabase project and validate each RLS policy with anonymous, guest, staff, manager, HR, and finance test accounts.
2. Add API/Edge Function workflows for public booking, approval, check-in/out, guest service, channel synchronization, payment events, notifications, and audit-sensitive transitions.
3. Add database-backed reporting views and verify every chart against source records.
4. Complete responsive accessibility review, automated UI/unit tests, provider sandbox testing, backup/retention policy, and incident monitoring.
5. Load only approved hotel content and brand assets; configure production domains, privacy policy, cancellation terms, and guest communications.
