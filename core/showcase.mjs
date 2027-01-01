// Ordering of clips on pages that are SHARED (viewer room, clipper links).
// Pure — no I/O.

const engOf = (c) => {
  if (c.engagement != null) return Number(c.engagement);
  if ((c.likes != null || c.comments != null) && Number(c.views) > 0) {
    return (Number(c.likes || 0) + Number(c.comments || 0)) / Number(c.views);
  }
  return null;
};
const dayOf = (c) => {
  const raw = c.posted_at || c.created_at;
  if (!raw) return '';
  const d = raw instanceof Date ? raw : new Date(raw);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10);
};

/** The gallery's sort choices, in the order their ranks are stored in `o`. */
export const SHARED_SORTS = ['views', 'engagement', 'newest'];
const COMPARE = {
  views: (a, b) => Number(b.views) - Number(a.views),
  engagement: (a, b) => (engOf(b) ?? -1) - (engOf(a) ?? -1),
  newest: (a, b) => dayOf(b).localeCompare(dayOf(a)),
};

/** A steady number in [0, 1) from a string (FNV-1a). "Random", but the same
 *  every time for the same clip — a card that moved on each refresh would
 *  draw the eye. */
function steady(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) % 100000) / 100000;
}

/**
 * Where a clip the manager marked (`show_last`) sits among `n` other clips:
 * a little below the middle — 55% to 70% of the way down — at a spot that
 * differs per clip and per sort choice but never changes between visits.
 * Never first; with a single other clip, after it.
 */
export function tuckedIndex(clip, sortKey, n) {
  if (n <= 0) return 0;
  const frac = 0.55 + steady(`${clip.id ?? clip.url ?? ''}:${sortKey}`) * 0.15;
  return Math.min(n, Math.max(1, Math.round(frac * n)));
}

/** `list` ordered by `compare`, with the marked clips tucked in below the middle. */
export function tuckInto(list, sortKey, compare) {
  const plain = list.filter((c) => !c.show_last).sort(compare);
  const marked = list.filter((c) => c.show_last)
    .map((c) => ({ c, at: tuckedIndex(c, sortKey, plain.length) }))
    .sort((x, y) => x.at - y.at || compare(x.c, y.c));
  const out = [...plain];
  // Insert from the lowest slot up; each earlier insert shifts the later ones by one.
  marked.forEach((m, k) => out.splice(Math.min(out.length, m.at + k), 0, m.c));
  return out;
}

/**
 * sharedOrder(clips) -> clips, each with `o`: its position under every sort
 * choice ([by views, by engagement, by newest]).
 * A clip the manager marked `show_last` is not placed by its numbers: it is
 * tucked in among the others a little below the middle, under EVERY choice
 * (see tuckedIndex). The mark itself is not passed on — the page only
 * receives positions — so nothing on the shared page singles the clip out.
 * The returned list is in "most viewed" order.
 */
export function sharedOrder(clips) {
  const list = (Array.isArray(clips) ? clips : []).map((c, i) => ({ ...c, __i: i }));
  const ranks = SHARED_SORTS.map((key) => {
    const ordered = tuckInto(list, key, (a, b) => COMPARE[key](a, b) || a.__i - b.__i);
    const pos = new Array(list.length);
    ordered.forEach((c, at) => { pos[c.__i] = at; });
    return pos;
  });
  return list
    .map((c) => {
      const { show_last: _mark, __i, ...rest } = c;
      return { ...rest, o: ranks.map((r) => r[__i]) };
    })
    .sort((a, b) => a.o[0] - b.o[0]);
}

/** One list in "most viewed" order with the marked clips tucked in — for
 *  pages that show a single fixed order (the clipper's own links). The mark
 *  is dropped from the result. */
export function tuckedByViews(clips) {
  const list = (Array.isArray(clips) ? clips : []).map((c, i) => ({ ...c, __i: i }));
  return tuckInto(list, 'views', (a, b) => COMPARE.views(a, b) || a.__i - b.__i)
    .map(({ show_last: _mark, __i, ...rest }) => rest);
}

/** The clip to name as "the top clip": the most viewed one that is not marked show_last. */
export function topClip(clips) {
  return (Array.isArray(clips) ? clips : [])
    .filter((c) => !c.show_last)
    .reduce((a, c) => (Number(c.views) > Number(a?.views || 0) ? c : a), null);
}
