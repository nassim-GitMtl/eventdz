-- Fresh Supabase projects require explicit Data API privileges in addition to RLS.
BEGIN;
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON public.wilayas, public.cities, public.event_categories,
  public.organizer_subscription_plans TO anon, authenticated;
GRANT SELECT ON public.events, public.event_images, public.event_agenda_items,
  public.reviews, public.platform_settings TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles, public.organizer_profiles,
  public.events, public.event_images, public.event_agenda_items,
  public.event_participants, public.event_tickets, public.payments,
  public.payment_proofs, public.chats, public.chat_members, public.messages,
  public.notifications, public.reviews, public.reports, public.saved_events,
  public.event_announcements, public.checkins, public.admin_actions,
  public.user_blocks, public.platform_settings TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated, service_role;
COMMIT;
