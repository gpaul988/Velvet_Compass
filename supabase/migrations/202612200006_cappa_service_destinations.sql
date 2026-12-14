alter table public.hotel_service_pages
  add constraint hotel_service_pages_cappa_destinations
  check ((
    jsonb_typeof(features) = 'array'
    and jsonb_array_length(features) = 4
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
  ) is true) not valid;
