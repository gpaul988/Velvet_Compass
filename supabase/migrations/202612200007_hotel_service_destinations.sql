alter table public.hotel_service_pages
  drop constraint if exists hotel_service_pages_cappa_destinations;

alter table public.hotel_service_pages
  add constraint hotel_service_pages_cappa_destinations
  check ((
    jsonb_typeof(features) = 'array'
    and (
      (
        jsonb_array_length(features) = 4
        and features #>> '{0,eyebrow}' = 'DISCOVER'
        and features #>> '{0,title}' = 'The Restaurant & Bar'
        and features #>> '{0,link}' = '/restaurant'
        and features #>> '{1,eyebrow}' = 'EXPERIENCES'
        and features #>> '{1,title}' = 'Spa Center'
        and features #>> '{1,link}' = '/spa'
        and features #>> '{2,eyebrow}' = 'MODERN'
        and features #>> '{2,title}' = 'Fitness Center'
        and features #>> '{2,link}' = '/enquiry?topic=fitness'
        and features #>> '{3,eyebrow}' = 'EXPERIENCES'
        and features #>> '{3,title}' = 'The Health Club & Pool'
        and features #>> '{3,link}' = '/enquiry?topic=pool'
      )
      or (
        jsonb_array_length(features) = 8
        and features #>> '{0,eyebrow}' = 'DISCOVER'
        and features #>> '{0,title}' = 'The Restaurant & Bar'
        and features #>> '{0,link}' = '/restaurant'
        and features #>> '{1,eyebrow}' = 'EXPERIENCES'
        and features #>> '{1,title}' = 'Spa Center'
        and features #>> '{1,link}' = '/spa'
        and features #>> '{2,eyebrow}' = 'MODERN'
        and features #>> '{2,title}' = 'Fitness Center'
        and features #>> '{2,link}' = '/enquiry?topic=fitness'
        and features #>> '{3,eyebrow}' = 'EXPERIENCES'
        and features #>> '{3,title}' = 'The Health Club & Pool'
        and features #>> '{3,link}' = '/enquiry?topic=pool'
        and features #>> '{4,eyebrow}' = 'PERSONAL SERVICE'
        and features #>> '{4,title}' = 'Concierge & Local Guidance'
        and features #>> '{4,link}' = '/enquiry?topic=concierge'
        and features #>> '{5,eyebrow}' = 'ARRIVE WITH EASE'
        and features #>> '{5,title}' = 'Airport Transfers'
        and features #>> '{5,link}' = '/enquiry?topic=transfers'
        and features #>> '{6,eyebrow}' = 'THOUGHTFUL DETAILS'
        and features #>> '{6,title}' = 'Housekeeping & In-Room Care'
        and features #>> '{6,link}' = '/enquiry?topic=housekeeping'
        and features #>> '{7,eyebrow}' = 'AT YOUR DOOR'
        and features #>> '{7,title}' = 'In-Room Dining'
        and features #>> '{7,link}' = '/enquiry?topic=room_service'
      )
    )
  ) is true) not valid;
