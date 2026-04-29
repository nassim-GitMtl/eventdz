-- ============================================
-- EVENT DZ — Complete Database Schema
-- ============================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- ============================================
-- ENUMS (idempotent — safe to re-run)
-- ============================================
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('user', 'organizer', 'verified_organizer', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE event_status AS ENUM ('draft', 'pending_approval', 'published', 'full', 'closed', 'cancelled', 'completed', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE participant_status AS ENUM ('pending', 'approved', 'rejected', 'waitlisted', 'payment_pending', 'paid', 'confirmed', 'checked_in', 'cancelled', 'refunded', 'no_show');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_method AS ENUM ('free', 'cash', 'bank_transfer', 'baridimob', 'ccp', 'stripe');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('pending', 'proof_uploaded', 'confirmed', 'rejected', 'refunded');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE gender_restriction AS ENUM ('any', 'male', 'female');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE pricing_type AS ENUM ('free', 'paid', 'deposit');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE organizer_plan AS ENUM ('free', 'pro');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE chat_type AS ENUM ('direct', 'group', 'event', 'support');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE report_status AS ENUM ('pending', 'reviewed', 'resolved', 'dismissed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE verification_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ============================================
-- WILAYAS
-- ============================================
CREATE TABLE IF NOT EXISTS wilayas (
  id SERIAL PRIMARY KEY,
  code VARCHAR(2) UNIQUE NOT NULL,
  name_fr VARCHAR(100) NOT NULL,
  name_ar VARCHAR(100) NOT NULL,
  name_en VARCHAR(100) NOT NULL
);

-- ============================================
-- CITIES
-- ============================================
CREATE TABLE IF NOT EXISTS cities (
  id SERIAL PRIMARY KEY,
  wilaya_id INTEGER REFERENCES wilayas(id) ON DELETE CASCADE,
  name_fr VARCHAR(100) NOT NULL,
  name_ar VARCHAR(100) NOT NULL,
  name_en VARCHAR(100) NOT NULL
);

-- ============================================
-- EVENT CATEGORIES
-- ============================================
CREATE TABLE IF NOT EXISTS event_categories (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(50) UNIQUE NOT NULL,
  name_fr VARCHAR(100) NOT NULL,
  name_ar VARCHAR(100) NOT NULL,
  name_en VARCHAR(100) NOT NULL,
  icon VARCHAR(10) NOT NULL,
  color VARCHAR(20) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- PROFILES (extends auth.users)
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  username VARCHAR(50) UNIQUE,
  phone VARCHAR(20),
  email VARCHAR(255) NOT NULL,
  city VARCHAR(100),
  wilaya_id INTEGER REFERENCES wilayas(id),
  gender VARCHAR(10),
  date_of_birth DATE,
  avatar_url TEXT,
  bio TEXT,
  languages TEXT[] DEFAULT '{}',
  interests TEXT[] DEFAULT '{}',
  emergency_contact_name VARCHAR(150),
  emergency_contact_phone VARCHAR(20),
  role user_role DEFAULT 'user',
  is_verified BOOLEAN DEFAULT false,
  is_banned BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- ORGANIZER PROFILES
-- ============================================
CREATE TABLE IF NOT EXISTS organizer_profiles (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE NOT NULL,
  organization_name VARCHAR(200),
  description TEXT,
  website VARCHAR(500),
  facebook VARCHAR(300),
  instagram VARCHAR(300),
  whatsapp VARCHAR(20),
  plan organizer_plan DEFAULT 'free',
  is_verified BOOLEAN DEFAULT false,
  verification_status verification_status DEFAULT 'pending',
  verification_docs TEXT[] DEFAULT '{}',
  average_rating DECIMAL(3,2) DEFAULT 0,
  total_events INTEGER DEFAULT 0,
  total_reviews INTEGER DEFAULT 0,
  badge_text VARCHAR(100),
  commission_rate DECIMAL(5,2) DEFAULT 5.00,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- EVENTS
-- ============================================
CREATE TABLE IF NOT EXISTS events (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  organizer_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  category_id INTEGER REFERENCES event_categories(id),
  title VARCHAR(200) NOT NULL,
  slug VARCHAR(250) UNIQUE NOT NULL,
  description TEXT NOT NULL,
  wilaya_id INTEGER REFERENCES wilayas(id),
  city_id INTEGER REFERENCES cities(id),
  address TEXT,
  meeting_point TEXT,
  maps_link TEXT,
  is_online BOOLEAN DEFAULT false,
  online_link TEXT,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  is_recurring BOOLEAN DEFAULT false,
  recurrence_rule TEXT,
  status event_status DEFAULT 'draft',
  is_featured BOOLEAN DEFAULT false,
  is_sponsored BOOLEAN DEFAULT false,
  is_recommended BOOLEAN DEFAULT false,
  pricing_type pricing_type DEFAULT 'free',
  price DECIMAL(10,2) DEFAULT 0,
  deposit_amount DECIMAL(10,2) DEFAULT 0,
  currency VARCHAR(3) DEFAULT 'DZD',
  payment_methods payment_method[] DEFAULT '{free}',
  payment_instructions TEXT,
  max_participants INTEGER,
  current_participants INTEGER DEFAULT 0,
  waitlist_enabled BOOLEAN DEFAULT false,
  waitlist_count INTEGER DEFAULT 0,
  requires_approval BOOLEAN DEFAULT false,
  gender_restriction gender_restriction DEFAULT 'any',
  min_age INTEGER,
  max_age INTEGER,
  is_family_friendly BOOLEAN DEFAULT false,
  is_women_only BOOLEAN DEFAULT false,
  requires_emergency_contact BOOLEAN DEFAULT false,
  what_to_bring TEXT,
  rules TEXT,
  cancellation_policy TEXT,
  safety_notes TEXT,
  what_is_included TEXT,
  language VARCHAR(5) DEFAULT 'fr',
  tags TEXT[] DEFAULT '{}',
  views_count INTEGER DEFAULT 0,
  saves_count INTEGER DEFAULT 0,
  is_public BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Full-text search index
CREATE INDEX IF NOT EXISTS events_search_idx ON events USING GIN(
  to_tsvector('french', title || ' ' || COALESCE(description, ''))
);
CREATE INDEX IF NOT EXISTS events_status_idx ON events(status);
CREATE INDEX IF NOT EXISTS events_organizer_idx ON events(organizer_id);
CREATE INDEX IF NOT EXISTS events_category_idx ON events(category_id);
CREATE INDEX IF NOT EXISTS events_wilaya_idx ON events(wilaya_id);
CREATE INDEX IF NOT EXISTS events_start_date_idx ON events(start_date);
CREATE INDEX IF NOT EXISTS events_featured_idx ON events(is_featured) WHERE is_featured = true;

-- ============================================
-- EVENT IMAGES
-- ============================================
CREATE TABLE IF NOT EXISTS event_images (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  url TEXT NOT NULL,
  is_cover BOOLEAN DEFAULT false,
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- EVENT AGENDA ITEMS
-- ============================================
CREATE TABLE IF NOT EXISTS event_agenda_items (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  start_time VARCHAR(5) NOT NULL,
  end_time VARCHAR(5),
  order_index INTEGER DEFAULT 0
);

-- ============================================
-- EVENT PARTICIPANTS
-- ============================================
CREATE TABLE IF NOT EXISTS event_participants (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  status participant_status DEFAULT 'pending',
  payment_status payment_status,
  payment_method payment_method,
  amount_paid DECIMAL(10,2),
  notes TEXT,
  emergency_contact_name VARCHAR(150),
  emergency_contact_phone VARCHAR(20),
  checked_in_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(event_id, user_id)
);

CREATE INDEX IF NOT EXISTS participants_event_idx ON event_participants(event_id);
CREATE INDEX IF NOT EXISTS participants_user_idx ON event_participants(user_id);
CREATE INDEX IF NOT EXISTS participants_status_idx ON event_participants(status);

-- ============================================
-- EVENT TICKETS
-- ============================================
CREATE TABLE IF NOT EXISTS event_tickets (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  price DECIMAL(10,2) NOT NULL,
  quantity INTEGER,
  sold_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- PAYMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS payments (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  participant_id UUID REFERENCES event_participants(id) ON DELETE CASCADE NOT NULL,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  currency VARCHAR(3) DEFAULT 'DZD',
  payment_method payment_method NOT NULL,
  status payment_status DEFAULT 'pending',
  stripe_payment_intent_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- PAYMENT PROOFS
-- ============================================
CREATE TABLE IF NOT EXISTS payment_proofs (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  payment_id UUID REFERENCES payments(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  file_url TEXT NOT NULL,
  notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  status payment_status DEFAULT 'proof_uploaded',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- CHATS
-- ============================================
CREATE TABLE IF NOT EXISTS chats (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  type chat_type DEFAULT 'direct',
  name VARCHAR(200),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- CHAT MEMBERS
-- ============================================
CREATE TABLE IF NOT EXISTS chat_members (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  chat_id UUID REFERENCES chats(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  is_muted BOOLEAN DEFAULT false,
  joined_at TIMESTAMPTZ DEFAULT now(),
  last_read_at TIMESTAMPTZ,
  UNIQUE(chat_id, user_id)
);

-- ============================================
-- MESSAGES
-- ============================================
CREATE TABLE IF NOT EXISTS messages (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  chat_id UUID REFERENCES chats(id) ON DELETE CASCADE NOT NULL,
  sender_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content TEXT NOT NULL,
  image_url TEXT,
  is_system_message BOOLEAN DEFAULT false,
  is_announcement BOOLEAN DEFAULT false,
  read_by UUID[] DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS messages_chat_idx ON messages(chat_id);
CREATE INDEX IF NOT EXISTS messages_created_idx ON messages(created_at);

-- ============================================
-- NOTIFICATIONS
-- ============================================
CREATE TABLE IF NOT EXISTS notifications (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  type VARCHAR(50) NOT NULL,
  title VARCHAR(200) NOT NULL,
  body TEXT NOT NULL,
  data JSONB DEFAULT '{}',
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications(user_id);
CREATE INDEX IF NOT EXISTS notifications_unread_idx ON notifications(user_id, is_read) WHERE is_read = false;

-- ============================================
-- REVIEWS
-- ============================================
CREATE TABLE IF NOT EXISTS reviews (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  reviewer_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  reviewee_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  rating INTEGER CHECK (rating >= 1 AND rating <= 5) NOT NULL,
  comment TEXT,
  tags TEXT[] DEFAULT '{}',
  is_organizer_review BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(event_id, reviewer_id, is_organizer_review)
);

-- ============================================
-- REPORTS
-- ============================================
CREATE TABLE IF NOT EXISTS reports (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  reporter_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  message_id UUID REFERENCES messages(id) ON DELETE SET NULL,
  reason VARCHAR(200) NOT NULL,
  description TEXT,
  status report_status DEFAULT 'pending',
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- SAVED EVENTS
-- ============================================
CREATE TABLE IF NOT EXISTS saved_events (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, event_id)
);

-- ============================================
-- EVENT ANNOUNCEMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS event_announcements (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  organizer_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- CHECKINS
-- ============================================
CREATE TABLE IF NOT EXISTS checkins (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  event_id UUID REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  checked_in_by UUID REFERENCES auth.users(id),
  checked_in_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(event_id, user_id)
);

-- ============================================
-- ADMIN ACTIONS (AUDIT LOG)
-- ============================================
CREATE TABLE IF NOT EXISTS admin_actions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  admin_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  action_type VARCHAR(100) NOT NULL,
  target_type VARCHAR(50) NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- USER BLOCKS
-- ============================================
CREATE TABLE IF NOT EXISTS user_blocks (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  blocker_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  blocked_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(blocker_id, blocked_id)
);

-- ============================================
-- PLATFORM SETTINGS
-- ============================================
CREATE TABLE IF NOT EXISTS platform_settings (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  key VARCHAR(100) UNIQUE NOT NULL,
  value TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- ORGANIZER SUBSCRIPTION PLANS
-- ============================================
CREATE TABLE IF NOT EXISTS organizer_subscription_plans (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(50) UNIQUE NOT NULL,
  price_monthly DECIMAL(10,2) DEFAULT 0,
  price_yearly DECIMAL(10,2) DEFAULT 0,
  features TEXT[] DEFAULT '{}',
  max_events_per_month INTEGER,
  commission_rate DECIMAL(5,2) DEFAULT 5.00,
  can_publish_directly BOOLEAN DEFAULT false,
  has_analytics BOOLEAN DEFAULT false,
  has_featured_placement BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ============================================
-- TRIGGERS — Auto-create profile on signup
-- ============================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Utilisateur'),
    NEW.email,
    'user'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- TRIGGERS — Update updated_at
-- ============================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
DROP TRIGGER IF EXISTS update_events_updated_at ON events;
CREATE TRIGGER update_events_updated_at BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION update_updated_at();
DROP TRIGGER IF EXISTS update_organizer_profiles_updated_at ON organizer_profiles;
CREATE TRIGGER update_organizer_profiles_updated_at BEFORE UPDATE ON organizer_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
DROP TRIGGER IF EXISTS update_payments_updated_at ON payments;
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at();
DROP TRIGGER IF EXISTS update_participants_updated_at ON event_participants;
CREATE TRIGGER update_participants_updated_at BEFORE UPDATE ON event_participants FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================
-- TRIGGERS — Update organizer total_events
-- ============================================
CREATE OR REPLACE FUNCTION update_organizer_stats()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'completed' AND OLD.status != 'completed' THEN
    UPDATE organizer_profiles
    SET total_events = total_events + 1
    WHERE user_id = NEW.organizer_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_event_completed ON events;
CREATE TRIGGER on_event_completed
  AFTER UPDATE ON events
  FOR EACH ROW EXECUTE FUNCTION update_organizer_stats();

-- ============================================
-- EXTRA FOREIGN KEYS for PostgREST joins
-- ============================================
-- Allow `profiles!organizer_id` join in PostgREST queries.
-- events.organizer_id → profiles.user_id (in addition to → auth.users.id)
DO $$ BEGIN
  ALTER TABLE events
    ADD CONSTRAINT fk_events_organizer_profile
    FOREIGN KEY (organizer_id) REFERENCES profiles(user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Same for event_announcements, event_participants, event_tickets, payments,
-- payment_proofs, checkins so their user_id joins work with profiles too.
DO $$ BEGIN
  ALTER TABLE event_participants
    ADD CONSTRAINT fk_participants_profile
    FOREIGN KEY (user_id) REFERENCES profiles(user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE payments
    ADD CONSTRAINT fk_payments_profile
    FOREIGN KEY (user_id) REFERENCES profiles(user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE reviews
    ADD CONSTRAINT fk_reviews_reviewer_profile
    FOREIGN KEY (reviewer_id) REFERENCES profiles(user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE reviews
    ADD CONSTRAINT fk_reviews_reviewee_profile
    FOREIGN KEY (reviewee_id) REFERENCES profiles(user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE saved_events
    ADD CONSTRAINT fk_saved_events_profile
    FOREIGN KEY (user_id) REFERENCES profiles(user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE notifications
    ADD CONSTRAINT fk_notifications_profile
    FOREIGN KEY (user_id) REFERENCES profiles(user_id) ON DELETE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
