// ============================================================================
// ClipHive — platform + URL logic (pure, no I/O)
// ============================================================================
// Decides which platform a link belongs to, pulls out the canonical video id /
// account handle, and builds a "normalized key" used for duplicate detection so
// that youtu.be/X, youtube.com/watch?v=X and youtube.com/shorts/X all collapse
// to the same clip. These rules were verified against the live URL formats.
// ============================================================================

/** Tracking / share junk we drop so it never defeats duplicate detection. */
const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'si', 'igsh', 'igshid', 'fbclid', 'gclid', 'ref', 'ref_src', 'ref_url',
  'source', 'feature', '_r', '_t', '_u', 'is_from_webapp', 'sender_device',
  'web_link_time', 'lang', 'spm', 'checksum',
]);

/** A valid YouTube video id is exactly 11 chars from this alphabet. */
const YT_ID = /^[A-Za-z0-9_-]{11}$/;

function safeUrl(raw) {
  if (typeof raw !== 'string') return null;
  let s = raw.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s; // tolerate "tiktok.com/..." with no scheme
  try {
    return new URL(s);
  } catch {
    return null;
  }
}

function bareHost(u) {
  return u.hostname.replace(/^www\./i, '').toLowerCase();
}

/**
 * detectPlatform(url) -> 'youtube'|'tiktok'|'instagram'|'twitter'|'other'|null
 * Returns null when the input is not a usable URL at all.
 */
export function detectPlatform(raw) {
  const u = safeUrl(raw);
  if (!u) return null;
  const host = bareHost(u);
  if (host === 'youtu.be' || host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) return 'youtube';
  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) return 'tiktok';
  if (host === 'instagram.com' || host.endsWith('.instagram.com')) return 'instagram';
  if (host === 'x.com' || host === 'twitter.com' || host.endsWith('.x.com') || host.endsWith('.twitter.com')) return 'twitter';
  if (host === 'facebook.com' || host.endsWith('.facebook.com') || host === 'fb.watch') return 'facebook';
  return 'other';
}

/** Extract the 11-char YouTube id from any standard URL shape, else null. */
export function extractYouTubeId(raw) {
  const u = safeUrl(raw);
  if (!u) return null;
  const host = bareHost(u);
  const ok = (id) => (id && YT_ID.test(id) ? id : null);

  if (host === 'youtu.be') return ok(u.pathname.slice(1).split('/')[0]);
  if (host.endsWith('youtube.com') || host.endsWith('youtube-nocookie.com')) {
    if (u.pathname === '/watch') return ok(u.searchParams.get('v'));
    const m = u.pathname.match(/^\/(?:shorts|embed|v|live)\/([^/?#]+)/);
    if (m) return ok(m[1]);
  }
  return null;
}

function stripHandle(h) {
  return h ? h.replace(/^@/, '').toLowerCase() : null;
}

/**
 * normalizeHandleInput(platform, raw) — turn whatever a manager pastes into a
 * clean handle, or '' when nothing usable is there. Accepts:
 *   "@Handle", " @handle ", "handle", full profile URLs
 *   (youtube.com/@h, tiktok.com/@h, instagram.com/h/, x.com/h?lang=en)
 * Always: trimmed, lowercased, no '@', no spaces, no trailing junk.
 */
export function normalizeHandleInput(platform, raw) {
  let s = String(raw ?? '').trim();
  if (!s) return '';
  // A pasted profile URL — pull the handle out of the path.
  if (/^(https?:\/\/|www\.)/i.test(s) || /^[a-z0-9.-]+\.[a-z]{2,}\//i.test(s)) {
    const u = safeUrl(s);
    if (u) {
      const parts = u.pathname.split('/').filter(Boolean);
      // Facebook pages WITHOUT a username: facebook.com/people/Name/61590…/ or
      // profile.php?id=61590… — the page's real identifier is the numeric ID.
      const qid = u.searchParams.get('id');
      if (qid && /^\d{5,}$/.test(qid)) {
        s = qid;
      } else if (parts[0]?.toLowerCase() === 'people') {
        s = parts.find((p) => /^\d{5,}$/.test(p)) || parts[parts.length - 1] || '';
      } else {
        // Skip non-profile path segments (e.g. instagram.com/reel/..., youtube.com/channel/...)
        const NOT_PROFILE = new Set(['reel', 'reels', 'p', 'watch', 'shorts', 'video', 'channel', 'c', 'user', 'embed', 'status']);
        s = parts.find((p) => !NOT_PROFILE.has(p.toLowerCase())) || parts[parts.length - 1] || '';
      }
    }
  }
  return s.replace(/^@+/, '').replace(/\/+$/, '').replace(/[?#].*$/, '').replace(/\s+/g, '').toLowerCase();
}

/**
 * parseClip(url) -> {
 *   valid, platform, id, handle, key, canonicalUrl
 * }
 * `key` is the duplicate-detection fingerprint. `handle` is the posting account
 * where the URL itself reveals it (TikTok, Twitter); for YouTube/Instagram it is
 * null here and resolved later from the fetch.
 */
export function parseClip(raw) {
  const platform = detectPlatform(raw);
  const u = safeUrl(raw);
  const base = { valid: false, platform, id: null, handle: null, key: null, canonicalUrl: null };
  if (!platform || !u) return base;

  const host = bareHost(u);
  const path = u.pathname.replace(/\/+$/, ''); // drop trailing slash

  if (platform === 'youtube') {
    const id = extractYouTubeId(raw);
    if (!id) return { ...base, canonicalUrl: canonical(u) };
    return { valid: true, platform, id, handle: null, key: `youtube:${id}`, canonicalUrl: `https://www.youtube.com/watch?v=${id}` };
  }

  if (platform === 'tiktok') {
    // Full form: tiktok.com/@handle/video/1234567890
    const full = path.match(/^\/@([\w.]+)\/video\/(\d+)/i);
    if (full) {
      const handle = stripHandle(full[1]);
      const id = full[2];
      return { valid: true, platform, id, handle, key: `tiktok:${id}`, canonicalUrl: `https://www.tiktok.com/@${handle}/video/${id}` };
    }
    // Short/redirect form: vm.tiktok.com/XXXX, /t/XXXX — id unknown until resolved.
    const short = path.match(/^\/(?:t\/)?([A-Za-z0-9]+)/);
    if (host !== 'tiktok.com' && short) {
      return { valid: true, platform, id: null, handle: null, key: `tiktok:short:${short[1].toLowerCase()}`, canonicalUrl: canonical(u) };
    }
    return { ...base, canonicalUrl: canonical(u) };
  }

  if (platform === 'instagram') {
    // /reel/CODE, /reels/CODE, /p/CODE, /tv/CODE
    const m = path.match(/^\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
    if (m) {
      const code = m[1];
      return { valid: true, platform, id: code, handle: null, key: `instagram:${code}`, canonicalUrl: `https://www.instagram.com/reel/${code}/` };
    }
    return { ...base, canonicalUrl: canonical(u) };
  }

  if (platform === 'facebook') {
    // /reel/123456, /watch?v=123456, /<page>/videos/123456 — numeric video id.
    // The /<page>/videos/ form also reveals the POSTING PAGE, so those clips
    // get the unknown-account check (and the "link it" button) at paste time.
    const withPage = path.match(/^\/([\w.-]+)\/videos\/(\d+)/i);
    const idm = withPage ? [null, withPage[2]]
      : path.match(/^\/reel\/(\d+)/i)
      || path.match(/^\/videos\/(\d+)/i)
      || (u.searchParams.get('v') && /^\d+$/.test(u.searchParams.get('v')) ? [null, u.searchParams.get('v')] : null);
    if (idm) {
      const id = idm[1];
      const handle = withPage && !['watch', 'reel', 'share'].includes(withPage[1].toLowerCase())
        ? withPage[1].toLowerCase() : null;
      return { valid: true, platform, id, handle, key: `facebook:${id}`, canonicalUrl: `https://www.facebook.com/reel/${id}` };
    }
    // Share links (facebook.com/share/r/SLUG, fb.watch/SLUG) — opaque slug key.
    const s = path.match(/^\/share\/[rvp]\/([A-Za-z0-9_-]+)/i)
      || (host === 'fb.watch' ? path.match(/^\/([A-Za-z0-9_-]+)/) : null);
    if (s) {
      return { valid: true, platform, id: null, handle: null, key: `facebook:share:${s[1].toLowerCase()}`, canonicalUrl: canonical(u) };
    }
    // Regular (non-video) posts: /<page>/posts/<id|pfbid…>, permalink.php /
    // story.php?story_fbid=…, photo?fbid=… — each names ONE post.
    const post = path.match(/^\/[\w.-]+\/posts\/([A-Za-z0-9]+)/i);
    const story = /^\/(permalink|story)\.php$/i.test(path) ? u.searchParams.get('story_fbid') : null;
    const photo = /^\/photo(\.php)?\/?$/i.test(path) ? u.searchParams.get('fbid') : null;
    const pid = post?.[1] || story || photo;
    if (pid && /^[A-Za-z0-9]{5,}$/.test(pid)) {
      return { valid: true, platform, id: /^\d+$/.test(pid) ? pid : null, handle: null, key: `facebook:post:${pid.toLowerCase()}`, canonicalUrl: canonical(u) };
    }
    // Anything else (a profile, a page's home or reels tab, a group…) is NOT
    // a post. Accepting it used to give every profile.php?id=… page the same
    // key, so unrelated pages collided as "duplicates" across campaigns.
    return { ...base, canonicalUrl: canonical(u), notAPost: true };
  }

  if (platform === 'twitter') {
    // /USER/status/ID
    const m = path.match(/^\/([A-Za-z0-9_]+)\/status\/(\d+)/i);
    if (m) {
      const handle = m[1].toLowerCase();
      const id = m[2];
      return { valid: true, platform, id, handle, key: `twitter:${id}`, canonicalUrl: `https://x.com/${handle}/status/${id}` };
    }
    return { ...base, canonicalUrl: canonical(u) };
  }

  // other: no known id scheme — key off the cleaned host+path.
  const cu = canonical(u);
  return { valid: true, platform: 'other', id: null, handle: null, key: `other:${host}${path}`.toLowerCase(), canonicalUrl: cu };
}

/** Rebuild a URL with tracking params and fragments stripped (for display/storage). */
function canonical(u) {
  const clean = new URL(u.toString());
  clean.hash = '';
  for (const p of [...clean.searchParams.keys()]) {
    if (TRACKING_PARAMS.has(p.toLowerCase())) clean.searchParams.delete(p);
  }
  let out = clean.toString().replace(/\/$/, '');
  return out;
}

/** normalizedKey(url) — the single value duplicate detection compares. */
export function normalizedKey(raw) {
  return parseClip(raw).key;
}

/** True when two links point at the same clip (same platform + same id). */
export function isSameClip(a, b) {
  const ka = normalizedKey(a);
  const kb = normalizedKey(b);
  return ka != null && ka === kb;
}

/** Most links one paste may add. */
export const MAX_BULK_LINKS = 300;

/**
 * extractClipLinks(text) -> [url]
 * Pull every link out of pasted text: one per line, separated by spaces or
 * commas, with or without numbering / bullets / chat timestamps around them.
 * Trailing punctuation is dropped; the same link twice counts once.
 */
export function extractClipLinks(text) {
  const out = [];
  const seen = new Set();
  for (const m of String(text || '').matchAll(/https?:\/\/[^\s<>"'`]+/gi)) {
    const url = m[0].replace(/[),.;:!?\]}>]+$/, '');
    const key = parseClip(url).key || url.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(url);
  }
  return out;
}
