-- Atomic increment functions to avoid race conditions on counter columns.
-- Run these in your Supabase SQL editor (Dashboard → SQL Editor).

create or replace function increment_event_views(event_id uuid)
returns void
language sql
security definer
as $$
  update events set views_count = views_count + 1 where id = event_id;
$$;

create or replace function increment_event_saves(event_id uuid)
returns void
language sql
security definer
as $$
  update events set saves_count = saves_count + 1 where id = event_id;
$$;

create or replace function decrement_event_saves(event_id uuid)
returns void
language sql
security definer
as $$
  update events set saves_count = greatest(saves_count - 1, 0) where id = event_id;
$$;
