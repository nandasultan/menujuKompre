-- Seed 17 Bidang Kedokteran sesuai SRS 3.4.1
insert into public.fields (name, slug, icon, sort_order) values
  ('Kulit', 'kulit', 'sparkles', 1),
  ('Infeksi Tropis Respirasi', 'infeksi-tropis-respirasi', 'wind', 2),
  ('Psikiatri', 'psikiatri', 'brain', 3),
  ('Obgyn', 'obgyn', 'baby', 4),
  ('THT', 'tht', 'ear', 5),
  ('Kardiologi', 'kardiologi', 'heart-pulse', 6),
  ('GEH', 'geh', 'utensils', 7),
  ('Muskulo', 'muskulo', 'bone', 8),
  ('Bedah', 'bedah', 'scissors', 9),
  ('Saraf', 'saraf', 'activity', 10),
  ('Mata', 'mata', 'eye', 11),
  ('Hematologi', 'hematologi', 'droplets', 12),
  ('Forensik', 'forensik', 'scale', 13),
  ('Nefrologi', 'nefrologi', 'filter', 14),
  ('Pediatri', 'pediatri', 'smile', 15),
  ('Endokrin', 'endokrin', 'flask-conical', 16),
  ('IKM', 'ikm', 'users', 17)
on conflict (slug) do nothing;
