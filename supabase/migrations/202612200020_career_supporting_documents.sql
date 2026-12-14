alter table public.hotel_career_applications
  add column cover_letter_path text,
  add column supporting_document_paths text[] not null default '{}';
