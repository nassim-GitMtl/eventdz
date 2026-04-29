-- ============================================
-- EVENT DZ — Row Level Security Policies
-- ============================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_agenda_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_proofs ENABLE ROW LEVEL SECURITY;
ALTER TABLE chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE platform_settings ENABLE ROW LEVEL SECURITY;

-- Helper function to check if user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles WHERE user_id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- Helper function to check if user is organizer or admin
CREATE OR REPLACE FUNCTION is_organizer_or_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE user_id = auth.uid()
    AND role IN ('organizer', 'verified_organizer', 'admin')
  );
$$ LANGUAGE SQL SECURITY DEFINER STABLE;

-- ============================================
-- PROFILES
-- ============================================
DROP POLICY IF EXISTS "Profiles: public read" ON profiles;
CREATE POLICY "Profiles: public read" ON profiles
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Profiles: own update" ON profiles;
CREATE POLICY "Profiles: own update" ON profiles
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Profiles: admin update" ON profiles;
CREATE POLICY "Profiles: admin update" ON profiles
  FOR UPDATE USING (is_admin());

DROP POLICY IF EXISTS "Profiles: system insert" ON profiles;
CREATE POLICY "Profiles: system insert" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = user_id OR is_admin());

-- ============================================
-- ORGANIZER PROFILES
-- ============================================
DROP POLICY IF EXISTS "OrganizerProfiles: public read" ON organizer_profiles;
CREATE POLICY "OrganizerProfiles: public read" ON organizer_profiles
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "OrganizerProfiles: own upsert" ON organizer_profiles;
CREATE POLICY "OrganizerProfiles: own upsert" ON organizer_profiles
  FOR ALL USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "OrganizerProfiles: admin all" ON organizer_profiles;
CREATE POLICY "OrganizerProfiles: admin all" ON organizer_profiles
  FOR ALL USING (is_admin());

-- ============================================
-- EVENTS
-- ============================================
DROP POLICY IF EXISTS "Events: public read" ON events;
CREATE POLICY "Events: public read" ON events
  FOR SELECT USING (
    (status IN ('published', 'pending_approval') AND is_public = true)
    OR organizer_id = auth.uid()
    OR is_admin()
  );

DROP POLICY IF EXISTS "Events: organizer insert" ON events;
CREATE POLICY "Events: organizer insert" ON events
  FOR INSERT WITH CHECK (
    auth.uid() = organizer_id AND is_organizer_or_admin()
  );

DROP POLICY IF EXISTS "Events: organizer update" ON events;
CREATE POLICY "Events: organizer update" ON events
  FOR UPDATE USING (
    auth.uid() = organizer_id OR is_admin()
  );

DROP POLICY IF EXISTS "Events: admin delete" ON events;
CREATE POLICY "Events: admin delete" ON events
  FOR DELETE USING (is_admin());

-- ============================================
-- EVENT IMAGES
-- ============================================
DROP POLICY IF EXISTS "EventImages: public read" ON event_images;
CREATE POLICY "EventImages: public read" ON event_images
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM events WHERE id = event_id AND status IN ('published', 'pending_approval'))
    OR EXISTS (SELECT 1 FROM events WHERE id = event_id AND organizer_id = auth.uid())
    OR is_admin()
  );

DROP POLICY IF EXISTS "EventImages: organizer manage" ON event_images;
CREATE POLICY "EventImages: organizer manage" ON event_images
  FOR ALL USING (
    EXISTS (SELECT 1 FROM events WHERE id = event_id AND organizer_id = auth.uid())
    OR is_admin()
  );

-- ============================================
-- EVENT AGENDA ITEMS
-- ============================================
DROP POLICY IF EXISTS "AgendaItems: public read" ON event_agenda_items;
CREATE POLICY "AgendaItems: public read" ON event_agenda_items
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "AgendaItems: organizer manage" ON event_agenda_items;
CREATE POLICY "AgendaItems: organizer manage" ON event_agenda_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM events WHERE id = event_id AND organizer_id = auth.uid())
    OR is_admin()
  );

-- ============================================
-- EVENT PARTICIPANTS
-- ============================================
DROP POLICY IF EXISTS "Participants: own read" ON event_participants;
CREATE POLICY "Participants: own read" ON event_participants
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM events WHERE id = event_id AND organizer_id = auth.uid())
    OR is_admin()
  );

DROP POLICY IF EXISTS "Participants: user insert" ON event_participants;
CREATE POLICY "Participants: user insert" ON event_participants
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Participants: update" ON event_participants;
CREATE POLICY "Participants: update" ON event_participants
  FOR UPDATE USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM events WHERE id = event_id AND organizer_id = auth.uid())
    OR is_admin()
  );

-- ============================================
-- PAYMENTS
-- ============================================
DROP POLICY IF EXISTS "Payments: own read" ON payments;
CREATE POLICY "Payments: own read" ON payments
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM events WHERE id = event_id AND organizer_id = auth.uid())
    OR is_admin()
  );

DROP POLICY IF EXISTS "Payments: user insert" ON payments;
CREATE POLICY "Payments: user insert" ON payments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Payments: organizer/admin update" ON payments;
CREATE POLICY "Payments: organizer/admin update" ON payments
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM events WHERE id = event_id AND organizer_id = auth.uid())
    OR is_admin()
  );

-- ============================================
-- PAYMENT PROOFS
-- ============================================
DROP POLICY IF EXISTS "PaymentProofs: restricted read" ON payment_proofs;
CREATE POLICY "PaymentProofs: restricted read" ON payment_proofs
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (
      SELECT 1 FROM payments p
      JOIN events e ON e.id = p.event_id
      WHERE p.id = payment_id AND e.organizer_id = auth.uid()
    )
    OR is_admin()
  );

DROP POLICY IF EXISTS "PaymentProofs: user upload" ON payment_proofs;
CREATE POLICY "PaymentProofs: user upload" ON payment_proofs
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "PaymentProofs: organizer/admin review" ON payment_proofs;
CREATE POLICY "PaymentProofs: organizer/admin review" ON payment_proofs
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM payments p
      JOIN events e ON e.id = p.event_id
      WHERE p.id = payment_id AND e.organizer_id = auth.uid()
    )
    OR is_admin()
  );

-- ============================================
-- CHATS
-- ============================================
DROP POLICY IF EXISTS "Chats: member read" ON chats;
CREATE POLICY "Chats: member read" ON chats
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM chat_members WHERE chat_id = id AND user_id = auth.uid())
    OR is_admin()
  );

DROP POLICY IF EXISTS "Chats: insert" ON chats;
CREATE POLICY "Chats: insert" ON chats
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- ============================================
-- CHAT MEMBERS
-- ============================================
DROP POLICY IF EXISTS "ChatMembers: member read" ON chat_members;
CREATE POLICY "ChatMembers: member read" ON chat_members
  FOR SELECT USING (
    auth.uid() = user_id
    OR EXISTS (SELECT 1 FROM chat_members cm WHERE cm.chat_id = chat_id AND cm.user_id = auth.uid())
    OR is_admin()
  );

DROP POLICY IF EXISTS "ChatMembers: insert" ON chat_members;
CREATE POLICY "ChatMembers: insert" ON chat_members
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

DROP POLICY IF EXISTS "ChatMembers: own update" ON chat_members;
CREATE POLICY "ChatMembers: own update" ON chat_members
  FOR UPDATE USING (auth.uid() = user_id);

-- ============================================
-- MESSAGES
-- ============================================
DROP POLICY IF EXISTS "Messages: member read" ON messages;
CREATE POLICY "Messages: member read" ON messages
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM chat_members WHERE chat_id = messages.chat_id AND user_id = auth.uid())
    OR is_admin()
  );

DROP POLICY IF EXISTS "Messages: member send" ON messages;
CREATE POLICY "Messages: member send" ON messages
  FOR INSERT WITH CHECK (
    auth.uid() = sender_id AND
    EXISTS (SELECT 1 FROM chat_members WHERE chat_id = messages.chat_id AND user_id = auth.uid())
  );

-- ============================================
-- NOTIFICATIONS
-- ============================================
DROP POLICY IF EXISTS "Notifications: own read" ON notifications;
CREATE POLICY "Notifications: own read" ON notifications
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Notifications: own update" ON notifications;
CREATE POLICY "Notifications: own update" ON notifications
  FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Notifications: own delete" ON notifications;
CREATE POLICY "Notifications: own delete" ON notifications
  FOR DELETE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Notifications: system insert" ON notifications;
CREATE POLICY "Notifications: system insert" ON notifications
  FOR INSERT WITH CHECK (true);

-- ============================================
-- REVIEWS
-- ============================================
DROP POLICY IF EXISTS "Reviews: public read" ON reviews;
CREATE POLICY "Reviews: public read" ON reviews
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Reviews: user submit" ON reviews;
CREATE POLICY "Reviews: user submit" ON reviews
  FOR INSERT WITH CHECK (
    auth.uid() = reviewer_id AND
    EXISTS (
      SELECT 1 FROM event_participants
      WHERE event_id = reviews.event_id
      AND user_id = auth.uid()
      AND status IN ('checked_in', 'confirmed')
    )
  );

-- ============================================
-- REPORTS
-- ============================================
DROP POLICY IF EXISTS "Reports: own/admin read" ON reports;
CREATE POLICY "Reports: own/admin read" ON reports
  FOR SELECT USING (
    auth.uid() = reporter_id OR is_admin()
  );

DROP POLICY IF EXISTS "Reports: user submit" ON reports;
CREATE POLICY "Reports: user submit" ON reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "Reports: admin update" ON reports;
CREATE POLICY "Reports: admin update" ON reports
  FOR UPDATE USING (is_admin());

-- ============================================
-- SAVED EVENTS
-- ============================================
DROP POLICY IF EXISTS "SavedEvents: own all" ON saved_events;
CREATE POLICY "SavedEvents: own all" ON saved_events
  FOR ALL USING (auth.uid() = user_id);

-- ============================================
-- EVENT ANNOUNCEMENTS
-- ============================================
DROP POLICY IF EXISTS "Announcements: participant read" ON event_announcements;
CREATE POLICY "Announcements: participant read" ON event_announcements
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM event_participants
      WHERE event_id = event_announcements.event_id AND user_id = auth.uid()
    )
    OR EXISTS (SELECT 1 FROM events WHERE id = event_id AND organizer_id = auth.uid())
    OR is_admin()
  );

DROP POLICY IF EXISTS "Announcements: organizer insert" ON event_announcements;
CREATE POLICY "Announcements: organizer insert" ON event_announcements
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM events WHERE id = event_id AND organizer_id = auth.uid())
  );

-- ============================================
-- CHECKINS
-- ============================================
DROP POLICY IF EXISTS "Checkins: organizer/admin manage" ON checkins;
CREATE POLICY "Checkins: organizer/admin manage" ON checkins
  FOR ALL USING (
    EXISTS (SELECT 1 FROM events WHERE id = event_id AND organizer_id = auth.uid())
    OR is_admin()
  );

-- ============================================
-- ADMIN ACTIONS
-- ============================================
DROP POLICY IF EXISTS "AdminActions: admin all" ON admin_actions;
CREATE POLICY "AdminActions: admin all" ON admin_actions
  FOR ALL USING (is_admin());

-- ============================================
-- USER BLOCKS
-- ============================================
DROP POLICY IF EXISTS "UserBlocks: own all" ON user_blocks;
CREATE POLICY "UserBlocks: own all" ON user_blocks
  FOR ALL USING (auth.uid() = blocker_id);

-- ============================================
-- PLATFORM SETTINGS
-- ============================================
DROP POLICY IF EXISTS "PlatformSettings: public read" ON platform_settings;
CREATE POLICY "PlatformSettings: public read" ON platform_settings
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "PlatformSettings: admin all" ON platform_settings;
CREATE POLICY "PlatformSettings: admin all" ON platform_settings
  FOR ALL USING (is_admin());

-- ============================================
-- STATIC TABLES (no RLS needed)
-- ============================================
ALTER TABLE wilayas DISABLE ROW LEVEL SECURITY;
ALTER TABLE cities DISABLE ROW LEVEL SECURITY;
ALTER TABLE event_categories DISABLE ROW LEVEL SECURITY;
ALTER TABLE organizer_subscription_plans DISABLE ROW LEVEL SECURITY;
