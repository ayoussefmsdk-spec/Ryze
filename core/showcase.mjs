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

/**
 * sharedOrder(clips) -> clips, each with `o`: its position under every sort
 * choice ([by views, by engagement, by newest]).
 * A clip the manager marked `show_last` comes after all the others under
 * EVERY choice. The mark itself is not passed on — the page only receives
 * positions — so nothing on the shared page singles the clip out.
 * The returned list is in "most viewed" order.
 */
export function sharedOrder(clips) {
  const list = Array.isArray(clips) ? clips : [];
  const ranks = SHARED_SORTS.map((key) => {
    const idx = list.map((_, i) => i).sort((x, y) => (
      (list[x].show_last ? 1 : 0) - (list[y].show_last ? 1 : 0)
      || COMPARE[key](list[x], list[y])
      || x - y
    ));
    const pos = new Array(list.length);
    idx.forEach((i, at) => { pos[i] = at; });
    return pos;
  });
  return list
    .map((c, i) => {
      const { show_last: _mark, ...rest } = c;
      return { ...rest, o: ranks.map((r) => r[i]) };
    })
    .sort((a, b) => a.o[0] - b.o[0]);
}

/** The clip to name as "the top clip": the most viewed one that is not marked show_last. */
export function topClip(clips) {
  return (Array.isArray(clips) ? clips : [])
    .filter((c) => !c.show_last)
    .reduce((a, c) => (Number(c.views) > Number(a?.views || 0) ? c : a), null);
}
