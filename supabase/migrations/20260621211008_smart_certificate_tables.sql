/*
# Smart Certificate — single-tenant storage

1. New Tables
   - `templates`           — saved certificate templates (the detected field layout)
     - id (uuid), name, language, image_width, image_height,
       fields (jsonb), version, created_at, updated_at
   - `field_mappings`      — saved mappings between a template's fields and
     Excel columns (serves as the "learning memory")
     - id (uuid), template_id (fk), mappings (jsonb), created_at, updated_at
   - `settings`            — app-wide settings (one row per template)
     - id (uuid), template_id (fk), settings (jsonb), updated_at
   - `learning_corrections` — user manual overrides feeding the learning engine
     - id (uuid), template_id (fk), field_label, mapped_column,
       confidence, created_at

2. Security
   - Single-tenant (no auth) — every table gets anon+authenticated full CRUD.
   - RLS enabled on all tables; policies use `USING (true)` because the data
     is intentionally public/shared (no multi-user isolation).
*/