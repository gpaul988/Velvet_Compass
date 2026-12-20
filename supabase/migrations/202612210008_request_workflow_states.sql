alter type public.service_request_status add value if not exists 'confirmed_by_guest';
alter type public.service_request_status add value if not exists 'closed';
alter type public.service_request_status add value if not exists 'rescheduled';
alter type public.service_request_status add value if not exists 'rejected';
alter type public.service_request_status add value if not exists 'escalated';
