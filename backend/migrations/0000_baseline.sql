-- Baseline: the tables created over time by one-off scripts (backend/*.sql,
-- phases 8-9, badges, reciters, translations, circles…) that the versioned
-- migrations never created. With it, a new database built from init.sql +
-- these migrations has the same schema as the running one. Every statement is
-- idempotent, so on an existing database this migration changes nothing.
-- Generated from pg_dump --schema-only of the live schema (2026-10-03).

-- Columns added by the same scripts to tables that init.sql creates.
ALTER TABLE users ADD COLUMN IF NOT EXISTS journey_public BOOLEAN DEFAULT false;
ALTER TABLE ayahs ADD COLUMN IF NOT EXISTS juz_number INTEGER DEFAULT 1;
ALTER TABLE ayahs ADD COLUMN IF NOT EXISTS audio_timestamp_start INTEGER DEFAULT 0;
ALTER TABLE ayahs ADD COLUMN IF NOT EXISTS audio_timestamp_end INTEGER DEFAULT 0;
ALTER TABLE ayahs ADD COLUMN IF NOT EXISTS word_timings JSONB;
ALTER TABLE audio_metadata ADD COLUMN IF NOT EXISTS reciter_id INTEGER;
ALTER TABLE user_favorites ADD COLUMN IF NOT EXISTS last_index INTEGER DEFAULT 0;

-- Tables
CREATE TABLE IF NOT EXISTS public.ayah_audio_sync (
    ayah_id integer NOT NULL,
    reciter_id integer NOT NULL,
    timestamp_start integer,
    timestamp_end integer,
    word_timings jsonb
);

CREATE TABLE IF NOT EXISTS public.badges (
    id character varying(50) NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    icon character varying(255),
    criteria jsonb
);

CREATE TABLE IF NOT EXISTS public.circle_activities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    circle_id uuid,
    user_id uuid,
    activity_type character varying(50),
    metadata jsonb,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.circle_badges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    circle_id uuid,
    badge_name character varying(100),
    icon character varying(50),
    awarded_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.circle_goals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    circle_id uuid,
    goal_type character varying(50),
    target_value integer,
    frequency character varying(20),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    current_streak integer DEFAULT 0,
    max_streak integer DEFAULT 0,
    last_completed_at timestamp without time zone
);

CREATE TABLE IF NOT EXISTS public.circle_members (
    circle_id uuid NOT NULL,
    user_id uuid NOT NULL,
    joined_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.circle_reflections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    circle_id uuid,
    user_id uuid,
    content text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.circles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    owner_id uuid,
    invite_code character varying(10) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    theme character varying(50) DEFAULT 'default'::character varying
);

CREATE TABLE IF NOT EXISTS public.habit_logs (
    id integer NOT NULL,
    habit_id integer NOT NULL,
    user_id uuid NOT NULL,
    value integer NOT NULL,
    date date NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE SEQUENCE IF NOT EXISTS public.habit_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.habit_logs_id_seq OWNED BY public.habit_logs.id;

CREATE TABLE IF NOT EXISTS public.habits (
    id integer NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    description text,
    frequency text NOT NULL,
    goal_value integer NOT NULL,
    unit text,
    icon text,
    color text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE SEQUENCE IF NOT EXISTS public.habits_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.habits_id_seq OWNED BY public.habits.id;

CREATE TABLE IF NOT EXISTS public.pulse_events (
    id integer NOT NULL,
    type text NOT NULL,
    value integer DEFAULT 1,
    country text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE SEQUENCE IF NOT EXISTS public.pulse_events_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.pulse_events_id_seq OWNED BY public.pulse_events.id;

CREATE TABLE IF NOT EXISTS public.reciters (
    id integer NOT NULL,
    name character varying(255) NOT NULL,
    slug character varying(100) NOT NULL,
    style character varying(100),
    avatar_url text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    audio_url_template text DEFAULT ''::text NOT NULL,
    audio_offset_ms integer DEFAULT 0,
    audio_offset_ms_s1 integer DEFAULT 0,
    audio_offset_ms_sn integer DEFAULT 0
);

CREATE SEQUENCE IF NOT EXISTS public.reciters_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.reciters_id_seq OWNED BY public.reciters.id;

CREATE TABLE IF NOT EXISTS public.tafsir_insights (
    id integer NOT NULL,
    surah_number integer NOT NULL,
    ayah_number integer NOT NULL,
    user_id uuid NOT NULL,
    prompt text,
    insight text NOT NULL,
    source text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE SEQUENCE IF NOT EXISTS public.tafsir_insights_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tafsir_insights_id_seq OWNED BY public.tafsir_insights.id;

CREATE TABLE IF NOT EXISTS public.tajweed_analyses (
    id integer NOT NULL,
    user_id uuid NOT NULL,
    surah_num integer NOT NULL,
    ayah_num integer NOT NULL,
    score double precision NOT NULL,
    feedback text,
    audio_url text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE SEQUENCE IF NOT EXISTS public.tajweed_analyses_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.tajweed_analyses_id_seq OWNED BY public.tajweed_analyses.id;

CREATE TABLE IF NOT EXISTS public.translations (
    id integer NOT NULL,
    ayah_id integer,
    language_code character varying(10) NOT NULL,
    translation_text text NOT NULL,
    resource_name character varying(255),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE SEQUENCE IF NOT EXISTS public.translations_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

ALTER SEQUENCE public.translations_id_seq OWNED BY public.translations.id;

CREATE TABLE IF NOT EXISTS public.user_badges (
    user_id uuid NOT NULL,
    badge_id character varying(50) NOT NULL,
    awarded_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.user_bookmarks (
    user_id uuid NOT NULL,
    entity_type character varying(20) NOT NULL,
    entity_id character varying(50) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.user_goals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    goal_type character varying(50),
    target_value integer,
    frequency character varying(20),
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    current_streak integer DEFAULT 0,
    max_streak integer DEFAULT 0,
    last_completed_at timestamp without time zone
);

CREATE TABLE IF NOT EXISTS public.user_quran_progress (
    user_id uuid NOT NULL,
    surah_number integer,
    ayah_number integer,
    juz_number integer,
    updated_at timestamp with time zone DEFAULT now(),
    audio_position integer DEFAULT 0
);

ALTER TABLE ONLY public.habit_logs ALTER COLUMN id SET DEFAULT nextval('public.habit_logs_id_seq'::regclass);

ALTER TABLE ONLY public.habits ALTER COLUMN id SET DEFAULT nextval('public.habits_id_seq'::regclass);

ALTER TABLE ONLY public.pulse_events ALTER COLUMN id SET DEFAULT nextval('public.pulse_events_id_seq'::regclass);

ALTER TABLE ONLY public.reciters ALTER COLUMN id SET DEFAULT nextval('public.reciters_id_seq'::regclass);

ALTER TABLE ONLY public.tafsir_insights ALTER COLUMN id SET DEFAULT nextval('public.tafsir_insights_id_seq'::regclass);

ALTER TABLE ONLY public.tajweed_analyses ALTER COLUMN id SET DEFAULT nextval('public.tajweed_analyses_id_seq'::regclass);

ALTER TABLE ONLY public.translations ALTER COLUMN id SET DEFAULT nextval('public.translations_id_seq'::regclass);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ayah_audio_sync_pkey' AND conrelid = 'public.ayah_audio_sync'::regclass) THEN
    ALTER TABLE ONLY public.ayah_audio_sync ADD CONSTRAINT ayah_audio_sync_pkey PRIMARY KEY (ayah_id, reciter_id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'badges_pkey' AND conrelid = 'public.badges'::regclass) THEN
    ALTER TABLE ONLY public.badges ADD CONSTRAINT badges_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_activities_pkey' AND conrelid = 'public.circle_activities'::regclass) THEN
    ALTER TABLE ONLY public.circle_activities ADD CONSTRAINT circle_activities_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_badges_circle_id_badge_name_key' AND conrelid = 'public.circle_badges'::regclass) THEN
    ALTER TABLE ONLY public.circle_badges ADD CONSTRAINT circle_badges_circle_id_badge_name_key UNIQUE (circle_id, badge_name);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_badges_pkey' AND conrelid = 'public.circle_badges'::regclass) THEN
    ALTER TABLE ONLY public.circle_badges ADD CONSTRAINT circle_badges_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_goals_circle_id_goal_type_key' AND conrelid = 'public.circle_goals'::regclass) THEN
    ALTER TABLE ONLY public.circle_goals ADD CONSTRAINT circle_goals_circle_id_goal_type_key UNIQUE (circle_id, goal_type);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_goals_pkey' AND conrelid = 'public.circle_goals'::regclass) THEN
    ALTER TABLE ONLY public.circle_goals ADD CONSTRAINT circle_goals_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_members_pkey' AND conrelid = 'public.circle_members'::regclass) THEN
    ALTER TABLE ONLY public.circle_members ADD CONSTRAINT circle_members_pkey PRIMARY KEY (circle_id, user_id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_reflections_pkey' AND conrelid = 'public.circle_reflections'::regclass) THEN
    ALTER TABLE ONLY public.circle_reflections ADD CONSTRAINT circle_reflections_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circles_invite_code_key' AND conrelid = 'public.circles'::regclass) THEN
    ALTER TABLE ONLY public.circles ADD CONSTRAINT circles_invite_code_key UNIQUE (invite_code);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circles_pkey' AND conrelid = 'public.circles'::regclass) THEN
    ALTER TABLE ONLY public.circles ADD CONSTRAINT circles_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'habit_logs_habit_id_date_key' AND conrelid = 'public.habit_logs'::regclass) THEN
    ALTER TABLE ONLY public.habit_logs ADD CONSTRAINT habit_logs_habit_id_date_key UNIQUE (habit_id, date);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'habit_logs_pkey' AND conrelid = 'public.habit_logs'::regclass) THEN
    ALTER TABLE ONLY public.habit_logs ADD CONSTRAINT habit_logs_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'habits_pkey' AND conrelid = 'public.habits'::regclass) THEN
    ALTER TABLE ONLY public.habits ADD CONSTRAINT habits_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'pulse_events_pkey' AND conrelid = 'public.pulse_events'::regclass) THEN
    ALTER TABLE ONLY public.pulse_events ADD CONSTRAINT pulse_events_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reciters_pkey' AND conrelid = 'public.reciters'::regclass) THEN
    ALTER TABLE ONLY public.reciters ADD CONSTRAINT reciters_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reciters_slug_key' AND conrelid = 'public.reciters'::regclass) THEN
    ALTER TABLE ONLY public.reciters ADD CONSTRAINT reciters_slug_key UNIQUE (slug);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reciters_slug_unique' AND conrelid = 'public.reciters'::regclass) THEN
    ALTER TABLE ONLY public.reciters ADD CONSTRAINT reciters_slug_unique UNIQUE (slug);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tafsir_insights_pkey' AND conrelid = 'public.tafsir_insights'::regclass) THEN
    ALTER TABLE ONLY public.tafsir_insights ADD CONSTRAINT tafsir_insights_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tajweed_analyses_pkey' AND conrelid = 'public.tajweed_analyses'::regclass) THEN
    ALTER TABLE ONLY public.tajweed_analyses ADD CONSTRAINT tajweed_analyses_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'translations_ayah_id_language_code_key' AND conrelid = 'public.translations'::regclass) THEN
    ALTER TABLE ONLY public.translations ADD CONSTRAINT translations_ayah_id_language_code_key UNIQUE (ayah_id, language_code);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'translations_pkey' AND conrelid = 'public.translations'::regclass) THEN
    ALTER TABLE ONLY public.translations ADD CONSTRAINT translations_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_badges_pkey' AND conrelid = 'public.user_badges'::regclass) THEN
    ALTER TABLE ONLY public.user_badges ADD CONSTRAINT user_badges_pkey PRIMARY KEY (user_id, badge_id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_bookmarks_pkey' AND conrelid = 'public.user_bookmarks'::regclass) THEN
    ALTER TABLE ONLY public.user_bookmarks ADD CONSTRAINT user_bookmarks_pkey PRIMARY KEY (user_id, entity_type, entity_id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_goals_pkey' AND conrelid = 'public.user_goals'::regclass) THEN
    ALTER TABLE ONLY public.user_goals ADD CONSTRAINT user_goals_pkey PRIMARY KEY (id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_goals_user_id_goal_type_key' AND conrelid = 'public.user_goals'::regclass) THEN
    ALTER TABLE ONLY public.user_goals ADD CONSTRAINT user_goals_user_id_goal_type_key UNIQUE (user_id, goal_type);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_quran_progress_pkey' AND conrelid = 'public.user_quran_progress'::regclass) THEN
    ALTER TABLE ONLY public.user_quran_progress ADD CONSTRAINT user_quran_progress_pkey PRIMARY KEY (user_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON public.user_bookmarks USING btree (user_id);

CREATE INDEX IF NOT EXISTS idx_pulse_created ON public.pulse_events USING btree (created_at);

CREATE INDEX IF NOT EXISTS idx_pulse_type ON public.pulse_events USING btree (type);

CREATE INDEX IF NOT EXISTS idx_translation_lang ON public.translations USING btree (language_code);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ayah_audio_sync_ayah_id_fkey' AND conrelid = 'public.ayah_audio_sync'::regclass) THEN
    ALTER TABLE ONLY public.ayah_audio_sync ADD CONSTRAINT ayah_audio_sync_ayah_id_fkey FOREIGN KEY (ayah_id) REFERENCES public.ayahs(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ayah_audio_sync_reciter_id_fkey' AND conrelid = 'public.ayah_audio_sync'::regclass) THEN
    ALTER TABLE ONLY public.ayah_audio_sync ADD CONSTRAINT ayah_audio_sync_reciter_id_fkey FOREIGN KEY (reciter_id) REFERENCES public.reciters(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_activities_circle_id_fkey' AND conrelid = 'public.circle_activities'::regclass) THEN
    ALTER TABLE ONLY public.circle_activities ADD CONSTRAINT circle_activities_circle_id_fkey FOREIGN KEY (circle_id) REFERENCES public.circles(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_activities_user_id_fkey' AND conrelid = 'public.circle_activities'::regclass) THEN
    ALTER TABLE ONLY public.circle_activities ADD CONSTRAINT circle_activities_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_badges_circle_id_fkey' AND conrelid = 'public.circle_badges'::regclass) THEN
    ALTER TABLE ONLY public.circle_badges ADD CONSTRAINT circle_badges_circle_id_fkey FOREIGN KEY (circle_id) REFERENCES public.circles(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_goals_circle_id_fkey' AND conrelid = 'public.circle_goals'::regclass) THEN
    ALTER TABLE ONLY public.circle_goals ADD CONSTRAINT circle_goals_circle_id_fkey FOREIGN KEY (circle_id) REFERENCES public.circles(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_members_circle_id_fkey' AND conrelid = 'public.circle_members'::regclass) THEN
    ALTER TABLE ONLY public.circle_members ADD CONSTRAINT circle_members_circle_id_fkey FOREIGN KEY (circle_id) REFERENCES public.circles(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_members_user_id_fkey' AND conrelid = 'public.circle_members'::regclass) THEN
    ALTER TABLE ONLY public.circle_members ADD CONSTRAINT circle_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_reflections_circle_id_fkey' AND conrelid = 'public.circle_reflections'::regclass) THEN
    ALTER TABLE ONLY public.circle_reflections ADD CONSTRAINT circle_reflections_circle_id_fkey FOREIGN KEY (circle_id) REFERENCES public.circles(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circle_reflections_user_id_fkey' AND conrelid = 'public.circle_reflections'::regclass) THEN
    ALTER TABLE ONLY public.circle_reflections ADD CONSTRAINT circle_reflections_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'circles_owner_id_fkey' AND conrelid = 'public.circles'::regclass) THEN
    ALTER TABLE ONLY public.circles ADD CONSTRAINT circles_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'habit_logs_habit_id_fkey' AND conrelid = 'public.habit_logs'::regclass) THEN
    ALTER TABLE ONLY public.habit_logs ADD CONSTRAINT habit_logs_habit_id_fkey FOREIGN KEY (habit_id) REFERENCES public.habits(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'habit_logs_user_id_fkey' AND conrelid = 'public.habit_logs'::regclass) THEN
    ALTER TABLE ONLY public.habit_logs ADD CONSTRAINT habit_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'habits_user_id_fkey' AND conrelid = 'public.habits'::regclass) THEN
    ALTER TABLE ONLY public.habits ADD CONSTRAINT habits_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tafsir_insights_user_id_fkey' AND conrelid = 'public.tafsir_insights'::regclass) THEN
    ALTER TABLE ONLY public.tafsir_insights ADD CONSTRAINT tafsir_insights_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tajweed_analyses_user_id_fkey' AND conrelid = 'public.tajweed_analyses'::regclass) THEN
    ALTER TABLE ONLY public.tajweed_analyses ADD CONSTRAINT tajweed_analyses_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'translations_ayah_id_fkey' AND conrelid = 'public.translations'::regclass) THEN
    ALTER TABLE ONLY public.translations ADD CONSTRAINT translations_ayah_id_fkey FOREIGN KEY (ayah_id) REFERENCES public.ayahs(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_badges_badge_id_fkey' AND conrelid = 'public.user_badges'::regclass) THEN
    ALTER TABLE ONLY public.user_badges ADD CONSTRAINT user_badges_badge_id_fkey FOREIGN KEY (badge_id) REFERENCES public.badges(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_badges_user_id_fkey' AND conrelid = 'public.user_badges'::regclass) THEN
    ALTER TABLE ONLY public.user_badges ADD CONSTRAINT user_badges_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_bookmarks_user_id_fkey' AND conrelid = 'public.user_bookmarks'::regclass) THEN
    ALTER TABLE ONLY public.user_bookmarks ADD CONSTRAINT user_bookmarks_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'user_goals_user_id_fkey' AND conrelid = 'public.user_goals'::regclass) THEN
    ALTER TABLE ONLY public.user_goals ADD CONSTRAINT user_goals_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Constraints and indexes the scripts added to init.sql tables.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'audio_metadata_reciter_id_fkey' AND conrelid = 'public.audio_metadata'::regclass) THEN
    ALTER TABLE ONLY public.audio_metadata ADD CONSTRAINT audio_metadata_reciter_id_fkey FOREIGN KEY (reciter_id) REFERENCES public.reciters(id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'unique_entity_audio_reciter' AND conrelid = 'public.audio_metadata'::regclass) THEN
    ALTER TABLE ONLY public.audio_metadata ADD CONSTRAINT unique_entity_audio_reciter UNIQUE (entity_type, entity_id, reciter_id);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_ayahs_juz ON public.ayahs USING btree (juz_number);
