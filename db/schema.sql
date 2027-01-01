-- ============================================================================
-- Ryze Clip Tracker — database schema (PostgreSQL)
-- ============================================================================
-- Portable across Supabase and Railway (both are plain Postgres), so this file
-- does not change based on the hosting decision. Money is stored as integer
-- CENTS everywhere to avoid floating-point rounding bugs. Times are timestamptz
-- (UTC); per-campaign display timezone lives on `campaigns.timezone`.
-- ============================================================================

-- ---- Enumerated types -------------------------------------------------------
create type platform_t          as enum ('youtube','tiktok','instagram','twitter','other');
create type cycle_status_t       as enum ('draft','active','frozen');
-- How clippers get paid in a given cycle. Each model reads its own params from
-- cycles.payout_config (jsonb), so new models can be added without schema changes.
--   cpm             — views/1000 × CPM per platform (+ floor/caps)
--   pot_proportional— fixed pot split by each qualifier's share of views
--   pot_equal       — fixed pot split equally among qualifiers
--   placement       — fixed prizes to the top ranks (1st/2nd/3rd…)
--   flat_per_clip   — fixed amount per qualifying clip
create type payout_model_t       as enum ('cpm','pot_proportional','pot_equal','placement','flat_per_clip');
create type clip_status_t        as enum ('pending','approved','rejected');
create type clip_source_t        as enum ('auto','manual');   -- how the view NUMBER was obtained: fetched vs hand-typed
create type clip_added_via_t     as enum ('manual','submission','scan'); -- how the CLIP entered the app
create type hashtag_mode_t       as enum ('off','flag','auto_reject');

-- ---- Campaigns (a streamer's ongoing program) -------------------------------
create table campaigns (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  streamer_handle text,
  avatar_url      text,
  timezone        text not null default 'UTC',      -- IANA tz, e.g. 'America/New_York'
  currency        text not null default 'USD',
  notes           text,
  default_settings jsonb not null default '{}',      -- seeds new cycles (CPMs, budget, hashtag, ...)
  archived        boolean not null default false,    -- soft-hide; never hard-delete history
  created_at      timestamptz not null default now()
);

-- ---- Cycles (one time-boxed round inside a campaign) ------------------------
create table cycles (
  id                uuid primary key default gen_random_uuid(),
  campaign_id       uuid not null references campaigns(id) on delete cascade,
  name              text not null,
  status            cycle_status_t not null default 'draft',
  timezone          text,                            -- optional per-cycle IANA tz; falls back to campaign.timezone
  starts_on         date not null,
  ends_on           date not null,
  freeze_at         timestamptz,                     -- computed from ends_on + campaign tz
  -- Payout model + its parameters. `payout_config` holds model-specific values:
  --   cpm             -> {"maxPerClipCents":null,"maxPerClipperCents":null}  (rates live in cycle_cpm)
  --   pot_proportional-> {"potCents":350000,"qualifyMinViews":5000,"maxPerClipperCents":null}
  --   pot_equal       -> {"potCents":350000,"qualifyMinViews":5000}
  --   placement       -> {"prizesCents":[100000,50000,25000],"qualifyMinViews":1000}
  --   flat_per_clip   -> {"amountCents":500}
  payout_model      payout_model_t not null default 'cpm',
  payout_config     jsonb not null default '{}',
  budget_cap_cents  bigint not null default 0,        -- spend ceiling for cpm/flat; equals the pot for pot/placement
  min_view_enabled  boolean not null default false,
  min_view_floor    bigint not null default 0,        -- general qualify threshold: below it a clip pays $0 but stays tracked
  allowed_platforms platform_t[] not null default '{youtube,tiktok,instagram,twitter,other}',
  enforce_post_window boolean not null default true,  -- flag clips posted outside the dates
  hashtag_mode      hashtag_mode_t not null default 'off',
  required_hashtags text[] not null default '{}',     -- stored lowercased, without '#'
  -- Automatic view-check schedule, interpreted in this cycle's timezone and run
  -- only while status='active'. YouTube is free so it can run often; TikTok/IG
  -- cost per check, so `paid` has its own (usually slower) cadence to control spend.
  -- Modes: 'manual' (button only) | 'daily' (atLocal times) | 'interval' (everyMinutes).
  auto_check_enabled boolean not null default true,
  check_schedule     jsonb not null default
    '{"free":{"mode":"interval","everyMinutes":360},"paid":{"mode":"daily","atLocal":["06:00"]}}',
  created_at        timestamptz not null default now()
);
create index on cycles (campaign_id, status);

-- ---- CPM rate per platform, per cycle --------------------------------------
create table cycle_cpm (
  cycle_id   uuid not null references cycles(id) on delete cascade,
  platform   platform_t not null,
  cpm_cents  bigint not null default 0,              -- dollars-per-1000-views, in cents
  primary key (cycle_id, platform)
);

-- ---- Clippers (remembered people; roster spans campaigns) ------------------
create table clippers (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  payment_handle text,                                -- PayPal/etc, for payout time
  notes          text,
  active          boolean not null default true,
  archived        boolean not null default false,     -- soft-delete; keeps lifetime totals intact
  created_at      timestamptz not null default now()
);

-- ---- Known accounts linked to a clipper (anti-fraud match) ------------------
create table clipper_accounts (
  id         uuid primary key default gen_random_uuid(),
  clipper_id uuid not null references clippers(id) on delete cascade,
  platform   platform_t not null,
  handle     text not null,                           -- stored lowercased, without '@'
  added_at   timestamptz not null default now(),
  unique (platform, handle)                            -- one handle belongs to one clipper
);

-- ---- Cycle membership + each clipper's private submission link --------------
create table cycle_clippers (
  cycle_id         uuid not null references cycles(id) on delete cascade,
  clipper_id       uuid not null references clippers(id) on delete cascade,
  submission_token text not null unique,               -- unguessable; powers their personal link
  added_at         timestamptz not null default now(),
  primary key (cycle_id, clipper_id)
);

-- ---- Clips ------------------------------------------------------------------
create table clips (
  id              uuid primary key default gen_random_uuid(),
  cycle_id        uuid not null references cycles(id) on delete cascade,
  clipper_id      uuid not null references clippers(id) on delete restrict,
  platform        platform_t not null,
  url             text not null,
  normalized_key  text not null,                       -- 'youtube:VIDEOID' etc; dedup compares this
  account_handle  text,                                -- resolved from URL/fetch, lowercased
  status          clip_status_t not null default 'pending',
  source          clip_source_t not null default 'auto',
  added_via       clip_added_via_t not null default 'manual', -- manual | submission | scan
  views           bigint not null default 0,
  likes           bigint,                              -- null = hidden/unknown (never store -1 or 0-as-unknown)
  comments        bigint,                              -- null = disabled/unknown
  engagement      numeric(6,4),                        -- (likes+comments)/views as a fraction; null if unknown
  thumbnail_url   text,                                -- our re-hosted copy (source links expire)
  caption         text,
  posted_at       timestamptz,                         -- original post date, from the fetch
  last_checked_at timestamptz,
  manual_override boolean not null default false,      -- true once a human types the number
  flags           text[] not null default '{}',        -- duplicate,unknown_account,outside_dates,missing_hashtag,ig_suspect,removed,view_drop,fetch_failed
  created_at      timestamptz not null default now()
);
create index on clips (cycle_id, status);
create index on clips (cycle_id, normalized_key);      -- fast duplicate lookup within a cycle
create index on clips (normalized_key);                -- cross-cycle repeat detection
create index on clips (clipper_id);

-- ---- View history (time series that powers the charts) ---------------------
create table view_history (
  id         bigint generated always as identity primary key,
  clip_id    uuid not null references clips(id) on delete cascade,
  checked_at timestamptz not null default now(),
  views      bigint not null,
  likes      bigint,
  comments   bigint
);
create index on view_history (clip_id, checked_at);

-- ---- Payouts (one settlement per clipper per cycle) ------------------------
create table payouts (
  id           uuid primary key default gen_random_uuid(),
  cycle_id     uuid not null references cycles(id) on delete cascade,
  clipper_id   uuid not null references clippers(id) on delete restrict,
  amount_cents bigint not null,
  paid_at      timestamptz not null default now(),
  method       text,
  notes        text,
  unique (cycle_id, clipper_id)                         -- a clipper is settled once per cycle
);

-- ---- Manual payout adjustments (the "any detail" catch-all) -----------------
-- A signed per-clipper tweak on top of whatever the model computes: a bonus
-- (+), a deduction (−), or a note. Covers anything the structured models don't.
create table payout_adjustments (
  id           uuid primary key default gen_random_uuid(),
  cycle_id     uuid not null references cycles(id) on delete cascade,
  clipper_id   uuid not null references clippers(id) on delete cascade,
  amount_cents bigint not null,                         -- may be negative
  reason       text,
  created_at   timestamptz not null default now()
);
create index on payout_adjustments (cycle_id, clipper_id);

-- ---- Cycle change log (mid-cycle edits to money/dates) ---------------------
create table cycle_changes (
  id         bigint generated always as identity primary key,
  cycle_id   uuid not null references cycles(id) on delete cascade,
  changed_at timestamptz not null default now(),
  field      text not null,
  old_value  text,
  new_value  text,
  note       text
);
create index on cycle_changes (cycle_id, changed_at);

-- ---- Streamer viewer codes (single-use, read-only campaign access) ----------
-- The manager mints a short code for a streamer to watch a cycle's numbers with
-- zero ability to touch anything. Single-use (consumed on first open) + expiry.
create table viewer_codes (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,                 -- short, shareable e.g. HIVE-7K2M
  cycle_id    uuid not null references cycles(id) on delete cascade,
  label       text,                                 -- e.g. "for Camy"
  show_money  boolean not null default false,       -- include $ spend/payouts, or reach-only
  used_at     timestamptz,                          -- set on first open (single-use)
  expires_at  timestamptz not null,
  revoked     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index on viewer_codes (cycle_id);

-- ---- Global app settings (single row) --------------------------------------
create table app_settings (
  id                 int primary key default 1 check (id = 1),
  apify_daily_cap    int not null default 200,          -- hard ceiling on paid checks/day
  updated_at         timestamptz not null default now()
);
insert into app_settings (id) values (1) on conflict do nothing;
-- Note: the app password is NOT stored here — it lives as a hashed environment
-- variable on the host, never in the database.

-- ---- Incremental migrations (idempotent — safe to re-run on live DBs) ------
-- Submission-link controls: revoke a clipper's link and/or give it an expiry.
alter table cycle_clippers add column if not exists token_revoked boolean not null default false;
alter table cycle_clippers add column if not exists token_expires_at timestamptz;
-- Manager-dismissed flags: cleared once, never auto re-added on later checks.
alter table clips add column if not exists dismissed_flags text[] not null default '{}';

-- Personal clipper stats links: multi-use, live-data, revocable, tracked.
create table if not exists clipper_codes (
  id           uuid primary key default gen_random_uuid(),
  clipper_id   uuid not null references clippers(id) on delete cascade,
  code         text not null unique,
  label        text,
  show_money   boolean not null default true,
  expires_at   timestamptz,                             -- null = never
  revoked      boolean not null default false,
  uses         int not null default 0,                  -- opens, for tracking
  last_used_at timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists clipper_codes_clipper_idx on clipper_codes (clipper_id);
-- Stats-only twin of the submission link: view their cycle stats, can't submit.
alter table cycle_clippers add column if not exists stats_token text unique;
alter table cycle_clippers add column if not exists stats_token_revoked boolean not null default false;
alter table cycle_clippers add column if not exists stats_token_expires_at timestamptz;
alter table cycle_clippers add column if not exists stats_token_uses int not null default 0;
alter table cycle_clippers add column if not exists stats_token_last_used_at timestamptz;
-- Partial payouts: a clipper can be paid in several installments per cycle.
alter table payouts drop constraint if exists payouts_cycle_id_clipper_id_key;
-- Calibratable Apify cost estimate (cents per 1,000 paid checks). Default from
-- observed real-world usage; tune it in System to match the Apify console.
alter table app_settings add column if not exists apify_cents_per_1k int not null default 420;
-- Apify glitch shield: consecutive-miss counter (one missing batch item is a
-- hiccup, two in a row means the post is really gone) + integration health.
alter table clips add column if not exists miss_streak int not null default 0;
alter table app_settings add column if not exists apify_ok_at timestamptz;
alter table app_settings add column if not exists apify_error_at timestamptz;
alter table app_settings add column if not exists apify_error text;
-- Duplicate hard-guarantee: first flag any historical extra copies (all but the
-- earliest per cycle+key), then enforce at the database level that a cycle can
-- hold at most ONE un-flagged copy of a clip. Intentional manager re-adds carry
-- the 'duplicate' flag, so they stay possible — silent doubles do not.
update clips c set flags = (select array(select distinct unnest(c.flags || '{duplicate}'::text[])))
 where not ('duplicate' = any(c.flags))
   and exists (select 1 from clips e
                where e.cycle_id = c.cycle_id and e.normalized_key = c.normalized_key and e.id <> c.id
                  and (e.created_at < c.created_at or (e.created_at = c.created_at and e.id < c.id)));
-- (drop + recreate keeps the predicate current across deploys)
drop index if exists clips_one_per_cycle;
create unique index if not exists clips_one_per_cycle
  on clips (cycle_id, normalized_key)
  where not ('duplicate' = any(flags)) and not ('duplicate' = any(dismissed_flags));
-- Deleted-clip memory: deleting a clip leaves a tombstone so the same video
-- can't quietly re-enter the cycle (clippers are blocked; managers confirm).
create table if not exists deleted_clips (
  id             uuid primary key default gen_random_uuid(),
  cycle_id       uuid not null references cycles(id) on delete cascade,
  normalized_key text not null,
  url            text,
  platform       text,
  clipper_id     uuid,
  deleted_at     timestamptz not null default now(),
  unique (cycle_id, normalized_key)
);
-- Repair handles linked before input normalization existed: strip stray '@'
-- and spaces so profile scans actually find these accounts. Rows whose cleaned
-- form would collide with an existing link are left alone (manager resolves).
update clipper_accounts a
   set handle = lower(regexp_replace(regexp_replace(a.handle, '^@+', ''), '\s+', '', 'g'))
 where a.handle <> lower(regexp_replace(regexp_replace(a.handle, '^@+', ''), '\s+', '', 'g'))
   and not exists (
     select 1 from clipper_accounts b
      where b.platform = a.platform and b.id <> a.id
        and b.handle = lower(regexp_replace(regexp_replace(a.handle, '^@+', ''), '\s+', '', 'g')));
-- Backfill: clips stored with no account handle (manual adds whose stat fetch
-- failed) hide from @handle searches. Where the clipper has exactly ONE linked
-- account on that platform, adopt it; real fetches overwrite later anyway.
update clips c
   set account_handle = (select min(a.handle) from clipper_accounts a
                          where a.clipper_id = c.clipper_id and a.platform = c.platform)
 where c.account_handle is null
   and (select count(*) from clipper_accounts a
         where a.clipper_id = c.clipper_id and a.platform = c.platform) = 1;
alter table app_settings add column if not exists last_prune_on date;
-- Facebook as a first-class platform: ingested via account-scan (typically one
-- manual scan at month-end), CPM left unset/0 = views count everywhere but pay
-- nothing. No automatic checks — cost happens only when a scan is run.
alter type platform_t add value if not exists 'facebook';
alter table cycles alter column allowed_platforms set default '{youtube,tiktok,instagram,twitter,facebook,other}';
update cycles set allowed_platforms = allowed_platforms || '{facebook}'::platform_t[]
 where not ('facebook' = any(allowed_platforms));

-- Facebook page/profile links were once accepted as "clips" (every
-- profile.php?id=… page shared one key). Tag any such leftovers so the manager
-- can find and delete them; real post keys are numeric, share:… or post:….
update clips set flags = array_append(flags, 'not_a_post')
 where platform = 'facebook'
   and normalized_key !~ '^facebook:([0-9]+|share:.+|post:.+)$'
   and not ('not_a_post' = any(flags));
-- A posts-scraper bug once built "reels" out of a PAGE's id (facebookId);
-- any clip whose id is a linked Facebook page's id is not a post.
update clips c set flags = array_append(c.flags, 'not_a_post')
 where c.platform = 'facebook'
   and not ('not_a_post' = any(c.flags))
   and exists (select 1 from clipper_accounts ca
                where ca.platform = 'facebook' and 'facebook:' || ca.handle = c.normalized_key);

-- Facebook accounts the reels scraper can't read are scanned via the posts
-- scraper; remember that per account so later scans/checks go straight to it
-- instead of burning 4 failed runs (time + Apify credit) every time.
alter table clipper_accounts add column if not exists fb_scan_via text;
alter table clipper_accounts add column if not exists fb_scan_via_at timestamptz;

-- "Check now" runs in the background (a big cycle takes longer than a web
-- request may stay open); the page polls this row for progress/result.
create table if not exists check_runs (
  id          bigserial primary key,
  cycle_id    uuid not null references cycles(id) on delete cascade,
  scope       text not null,
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  result      jsonb,
  error       text
);
create index if not exists check_runs_cycle_idx on check_runs (cycle_id, started_at desc);

-- Glitch shield v2: a suspicious read is held here; a matching read on the
-- next check confirms it as real (no more manual "trust it" dismissal).
alter table clips add column if not exists glitch_hold_views bigint;
-- Repair: per-fetch flags must never be remembered as dismissed — a stored
-- api_glitch dismissal had switched the shield off for good on those clips.
update clips
   set dismissed_flags = array(select f from unnest(dismissed_flags) f
                                where not (f = any('{api_glitch,fetch_failed,view_drop,removed}'::text[])))
 where dismissed_flags && '{api_glitch,fetch_failed,view_drop,removed}'::text[];

-- Per-clip choices the manager makes on the clip card (both additive):
--   views_locked        the views on this clip are FINAL — checks and scans
--                       never change them until it is unlocked.
--   cpm_override_cents  this ONE clip pays this CPM (cents per 1,000 views)
--                       instead of its platform's rate or its bounty's.
--                       NULL = no own rate.
alter table clips add column if not exists views_locked boolean not null default false;
alter table clips add column if not exists cpm_override_cents integer;

-- Views never go down on their own. floor_reset_at marks the manager's last
-- typed number (Set stats): only peaks from then on count as the floor.
alter table clips add column if not exists floor_reset_at timestamptz;
-- Repair: in ACTIVE cycles, put any clip that a bad scrape pushed below its
-- own recorded peak back to that peak (typed numbers are left alone).
-- Idempotent — only touches clips still below their peak.
update clips c set
    views = p.peak,
    engagement = case when c.likes is null and c.comments is null then null
                      else round((coalesce(c.likes,0) + coalesce(c.comments,0))::numeric / p.peak, 4) end
  from (select vh.clip_id, max(vh.views) as peak
          from view_history vh join clips c2 on c2.id = vh.clip_id
         where c2.floor_reset_at is null or vh.checked_at >= c2.floor_reset_at
         group by vh.clip_id) p,
       cycles cy
 where p.clip_id = c.id and cy.id = c.cycle_id and cy.status = 'active'
   and c.views < p.peak and not c.manual_override and not c.views_locked and p.peak > 0;

-- Background checks: progress note + heartbeat (stale detection uses the
-- heartbeat, so a long but healthy run is never reported as lost).
alter table check_runs add column if not exists progress text;
alter table check_runs add column if not exists heartbeat_at timestamptz;

-- Bounties: a named rate boost inside a cycle ("great clips ×2", or a fixed
-- CPM). Tagged clips pay at the bounty rate; their views count everywhere as
-- usual. Additive only: nothing existing changes.
create table if not exists bounties (
  id          uuid primary key default gen_random_uuid(),
  cycle_id    uuid not null references cycles(id) on delete cascade,
  name        text not null,
  mode        text not null default 'multiplier',   -- multiplier | fixed
  multiplier  numeric(6,2) not null default 2,
  cpm_cents   int not null default 0,
  created_at  timestamptz not null default now()
);
alter table clips add column if not exists bounty_id uuid references bounties(id) on delete set null;
create index if not exists clips_bounty_idx on clips (bounty_id);

-- Per-platform values inside a bounty ({"youtube": 1.5} for a multiplier
-- bounty, {"youtube": 120} cents for a fixed one); missing = the default.
alter table bounties add column if not exists platform_values jsonb not null default '{}';

-- When the manager last downloaded a full backup (System → Backup).
alter table app_settings add column if not exists last_backup_at timestamptz;

-- Account scans run in the background too: a deep scan (hundreds of posts per
-- account) takes longer than a web request may stay open. The scan panel
-- polls this row for progress and the result. Additive; old rows are pruned.
create table if not exists scan_runs (
  id           bigserial primary key,
  cycle_id     uuid not null references cycles(id) on delete cascade,
  clipper_id   uuid not null references clippers(id) on delete cascade,
  params       jsonb not null default '{}',
  started_at   timestamptz not null default now(),
  heartbeat_at timestamptz,
  progress     text,
  finished_at  timestamptz,
  result       jsonb,
  error        text
);
create index if not exists scan_runs_cycle_idx on scan_runs (cycle_id, clipper_id, started_at desc);

-- One-time reset of the "read this Facebook account with the posts scraper"
-- note: it used to renew itself on every read, so one bad day could pin an
-- account to timeline-only reading for good (reels missing from scans). The
-- note is only a hint; clearing it just lets the reels scraper try again.
alter table app_settings add column if not exists fb_via_reset_at timestamptz;
update clipper_accounts set fb_scan_via = null, fb_scan_via_at = null
 where fb_scan_via = 'posts'
   and (select fb_via_reset_at from app_settings where id = 1) is null;
update app_settings set fb_via_reset_at = now() where id = 1 and fb_via_reset_at is null;

-- Repair: for a short while a Facebook single-post read stored its caption as
-- the raw {"text": "..."} object instead of the text. Put the text back.
-- (Guarded so only rows that really are such an object are touched.)
update clips
   set caption = caption::jsonb ->> 'text'
 where platform = 'facebook'
   and caption like '{%'
   and case when caption is json object then (caption::jsonb ? 'text') else false end;

-- A Facebook share link (facebook.com/share/r/…) is moved onto its real reel
-- address once that is known. Keep the share link's own key as an alias, so
-- pasting the SAME share link again is recognised as "already in" instead of
-- being added a second time. Additive.
alter table clips add column if not exists alias_key text;
create index if not exists clips_alias_idx on clips (cycle_id, alias_key) where alias_key is not null;

-- Manager's choice on the clip card: on the links that get shared (viewer
-- room, clipper stats links) this clip is not placed at its rank — it is
-- tucked in among the others a little below the middle — and is never named
-- as the top clip. It is still shown and still counted. Additive. (The column
-- keeps its first name, from when such clips were listed last.)
alter table clips add column if not exists show_last boolean not null default false;
