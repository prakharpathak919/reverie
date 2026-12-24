-- ============================================================================
-- REVERIE — Initial Database Schema, Indexes, Triggers, Storage & RLS Policies
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  bio TEXT DEFAULT '',
  avatar_url TEXT DEFAULT '',
  instagram_url TEXT DEFAULT '',
  linkedin_url TEXT DEFAULT '',
  website_url TEXT DEFAULT '',
  theme TEXT NOT NULL DEFAULT 'vanilla-dreams'
    CHECK (theme IN (
      'vanilla-dreams',
      'midnight',
      'lavender-haze',
      'forest-mind',
      'rose-letters',
      'after-hours',
      'golden-hour'
    )),
  is_public BOOLEAN NOT NULL DEFAULT true,
  allow_anonymous_messages BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT username_format CHECK (username ~ '^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$')
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower ON public.profiles (LOWER(username));
CREATE INDEX IF NOT EXISTS idx_profiles_user_id ON public.profiles (user_id);

-- 2. ARTICLES (THOUGHTS)
CREATE TABLE IF NOT EXISTS public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 220),
  slug TEXT NOT NULL,
  excerpt TEXT DEFAULT '',
  content TEXT NOT NULL DEFAULT '',
  cover_image TEXT DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Reflection',
  tags TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'published', 'hidden', 'scheduled')),
  visibility TEXT NOT NULL DEFAULT 'public'
    CHECK (visibility IN ('public', 'private', 'password')),
  password_hash TEXT DEFAULT NULL,
  published_at TIMESTAMPTZ,
  scheduled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_articles_user_status ON public.articles (user_id, status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_slug ON public.articles (slug);
CREATE INDEX IF NOT EXISTS idx_articles_category ON public.articles (category);

-- 3. ANONYMOUS MESSAGES
CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nickname TEXT DEFAULT 'Anonymous' CHECK (char_length(nickname) <= 60),
  message TEXT NOT NULL CHECK (char_length(trim(message)) BETWEEN 2 AND 1000),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  visitor_fingerprint TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_messages_profile_status ON public.messages (profile_id, status, created_at DESC);

-- 4. REACTIONS
CREATE TABLE IF NOT EXISTS public.reactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  reaction_type TEXT NOT NULL CHECK (reaction_type IN ('love', 'inspired', 'relatable', 'thoughtful')),
  visitor_identifier TEXT NOT NULL CHECK (char_length(visitor_identifier) BETWEEN 8 AND 128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (article_id, reaction_type, visitor_identifier)
);

CREATE INDEX IF NOT EXISTS idx_reactions_article ON public.reactions (article_id);

-- 5. ARTICLE VIEWS (PRIVACY-PRESERVING ANALYTICS)
CREATE TABLE IF NOT EXISTS public.article_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id UUID NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  anonymous_session_id TEXT NOT NULL CHECK (char_length(anonymous_session_id) BETWEEN 8 AND 128)
);

CREATE INDEX IF NOT EXISTS idx_article_views_article_date ON public.article_views (article_id, viewed_at DESC);

-- 6. PROFILE VIEWS (PRIVACY-PRESERVING ANALYTICS)
CREATE TABLE IF NOT EXISTS public.profile_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  anonymous_session_id TEXT NOT NULL CHECK (char_length(anonymous_session_id) BETWEEN 8 AND 128)
);

CREATE INDEX IF NOT EXISTS idx_profile_views_profile_date ON public.profile_views (profile_id, viewed_at DESC);

-- 7. BOOKMARKS
CREATE TABLE IF NOT EXISTS public.bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  article_id UUID NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, article_id)
);

-- ============================================================================
-- TRIGGERS & HELPER FUNCTIONS
-- ============================================================================

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_articles_updated_at ON public.articles;
CREATE TRIGGER trg_articles_updated_at
  BEFORE UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile when a new user registers (email/password or Google OAuth)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  raw_name TEXT;
  raw_username TEXT;
  clean_username TEXT;
  candidate TEXT;
  suffix INT := 0;
BEGIN
  raw_name := COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    split_part(NEW.email, '@', 1),
    'Writer'
  );

  raw_username := LOWER(COALESCE(
    NEW.raw_user_meta_data->>'username',
    regexp_replace(split_part(NEW.email, '@', 1), '[^a-z0-9._-]', '', 'g'),
    'writer'
  ));

  clean_username := regexp_replace(raw_username, '^[^a-z0-9]+|[^a-z0-9]+$', '', 'g');
  IF char_length(clean_username) < 3 THEN
    clean_username := 'writer' || substr(replace(NEW.id::text, '-', ''), 1, 6);
  END IF;
  clean_username := left(clean_username, 24);
  candidate := clean_username;

  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE LOWER(username) = LOWER(candidate)) LOOP
    suffix := suffix + 1;
    candidate := left(clean_username, 22) || suffix::text;
  END LOOP;

  INSERT INTO public.profiles (user_id, username, display_name, avatar_url)
  VALUES (
    NEW.id,
    candidate,
    raw_name,
    COALESCE(NEW.raw_user_meta_data->>'avatar_url', '')
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Rate-limit anonymous messages: max 3 per 10 minutes per visitor_fingerprint -> profile_id
CREATE OR REPLACE FUNCTION public.enforce_message_rate_limit()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  recent_count INT;
BEGIN
  IF NEW.visitor_fingerprint IS NOT NULL AND NEW.visitor_fingerprint <> '' THEN
    SELECT COUNT(*) INTO recent_count
    FROM public.messages
    WHERE profile_id = NEW.profile_id
      AND visitor_fingerprint = NEW.visitor_fingerprint
      AND created_at > now() - INTERVAL '10 minutes';

    IF recent_count >= 3 THEN
      RAISE EXCEPTION 'Too many notes sent recently. Please wait a few minutes.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_messages_rate_limit ON public.messages;
CREATE TRIGGER trg_messages_rate_limit
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_message_rate_limit();

-- Secure password hashing helper for optional password-protected articles
CREATE OR REPLACE FUNCTION public.set_article_password(p_article_id UUID, p_plain_password TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.articles
  SET password_hash = CASE
      WHEN p_plain_password IS NULL OR trim(p_plain_password) = '' THEN NULL
      ELSE crypt(p_plain_password, gen_salt('bf'))
    END
  WHERE id = p_article_id AND user_id = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.verify_article_password(p_article_id UUID, p_plain_password TEXT)
RETURNS BOOLEAN LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  stored_hash TEXT;
BEGIN
  SELECT password_hash INTO stored_hash FROM public.articles WHERE id = p_article_id;
  IF stored_hash IS NULL THEN
    RETURN true;
  END IF;
  RETURN stored_hash = crypt(p_plain_password, stored_hash);
END;
$$;

-- Secure self-service account deletion (deletes auth.users and cascades everything)
CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;
  DELETE FROM auth.users WHERE id = auth.uid();
END;
$$;

-- Helper: check if an article is publicly viewable
CREATE OR REPLACE FUNCTION public.is_article_publicly_visible(art public.articles)
RETURNS BOOLEAN LANGUAGE sql STABLE AS $$
  SELECT
    (
      art.status = 'published'
      OR (art.status = 'scheduled' AND art.scheduled_at IS NOT NULL AND art.scheduled_at <= now())
    )
    AND art.visibility IN ('public', 'password')
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.user_id = art.user_id AND p.is_public = true
    );
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;

-- PROFILES POLICIES
CREATE POLICY "Public profiles are viewable by everyone"
  ON public.profiles FOR SELECT
  USING (is_public = true OR auth.uid() = user_id);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own profile"
  ON public.profiles FOR DELETE
  USING (auth.uid() = user_id);

-- ARTICLES POLICIES
CREATE POLICY "Public published articles are readable by everyone"
  ON public.articles FOR SELECT
  USING (
    auth.uid() = user_id
    OR public.is_article_publicly_visible(articles)
  );

CREATE POLICY "Users can create their own articles"
  ON public.articles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own articles"
  ON public.articles FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own articles"
  ON public.articles FOR DELETE
  USING (auth.uid() = user_id);

-- MESSAGES POLICIES
CREATE POLICY "Approved messages visible on public profiles; owners see all"
  ON public.messages FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = messages.profile_id
        AND (
          p.user_id = auth.uid()
          OR (p.is_public = true AND messages.status = 'approved')
        )
    )
  );

CREATE POLICY "Visitors can submit anonymous messages when enabled"
  ON public.messages FOR INSERT
  WITH CHECK (
    status = 'pending'
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = messages.profile_id
        AND p.is_public = true
        AND p.allow_anonymous_messages = true
    )
  );

CREATE POLICY "Profile owners can moderate messages"
  ON public.messages FOR UPDATE
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = messages.profile_id AND p.user_id = auth.uid())
  );

CREATE POLICY "Profile owners can delete messages"
  ON public.messages FOR DELETE
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = messages.profile_id AND p.user_id = auth.uid())
  );

-- REACTIONS POLICIES
CREATE POLICY "Anyone can view reactions on visible articles"
  ON public.reactions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = reactions.article_id
        AND (a.user_id = auth.uid() OR public.is_article_publicly_visible(a))
    )
  );

CREATE POLICY "Visitors can add reactions to public articles"
  ON public.reactions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = reactions.article_id AND public.is_article_publicly_visible(a)
    )
  );

CREATE POLICY "Visitors can remove their own reaction"
  ON public.reactions FOR DELETE
  USING (true);

-- ARTICLE VIEWS POLICIES
CREATE POLICY "Anyone can log a view on a public article"
  ON public.article_views FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.articles a
      WHERE a.id = article_views.article_id AND public.is_article_publicly_visible(a)
    )
  );

CREATE POLICY "Only article owners can read article views"
  ON public.article_views FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.articles a WHERE a.id = article_views.article_id AND a.user_id = auth.uid())
  );

-- PROFILE VIEWS POLICIES
CREATE POLICY "Anyone can log a view on a public profile"
  ON public.profile_views FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = profile_views.profile_id AND p.is_public = true
    )
  );

CREATE POLICY "Only profile owners can read profile views"
  ON public.profile_views FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = profile_views.profile_id AND p.user_id = auth.uid())
  );

-- BOOKMARKS POLICIES
CREATE POLICY "Users manage only their own bookmarks"
  ON public.bookmarks FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ============================================================================
-- STORAGE BUCKETS & POLICIES (Avatars & Article Cover Images)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('covers', 'covers', true, 8388608, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read access for avatars and covers"
  ON storage.objects FOR SELECT
  USING (bucket_id IN ('avatars', 'covers'));

CREATE POLICY "Authenticated users upload into their own folder"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id IN ('avatars', 'covers')
    AND auth.role() = 'authenticated'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can update their own uploaded images"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id IN ('avatars', 'covers')
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Users can delete their own uploaded images"
  ON storage.objects FOR DELETE
  USING (
    bucket_id IN ('avatars', 'covers')
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
