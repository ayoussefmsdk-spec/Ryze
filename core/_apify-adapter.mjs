// TEST HELPER (not a test file). The fetchers run Apify actors as async runs:
// start the run, poll it, read its dataset. Most tests only care that "actor X
// answered with these items", so they stub globalThis.fetch with ONE response
// per actor call. This adapter keeps those simple stubs working: it serves the
// three async-run endpoints on top of whatever function a test assigns to
// globalThis.fetch (the stub sees a run-sync-style URL for that actor).
export function installApifyAdapter() {
  const real = globalThis.fetch;
  let inner = real;
  const datasets = new Map();
  let seq = 0;
  const adapter = async (url, init) => {
    const u = String(url);
    let m = u.match(/api\.apify\.com\/v2\/acts\/([^/]+)\/runs\?/);
    if (m) {
      const res = await inner(`https://api.apify.com/v2/acts/${m[1]}/run-sync-get-dataset-items?${u.split('?')[1] || ''}`, init);
      if (!res.ok) return res; // start refused (bad input, usage limit, …)
      const id = `run${++seq}`;
      datasets.set(id, await res.text());
      return new Response(JSON.stringify({ data: { id, status: 'SUCCEEDED', defaultDatasetId: id } }), { status: 201 });
    }
    m = u.match(/api\.apify\.com\/v2\/actor-runs\/([^?/]+)/);
    if (m) return new Response(JSON.stringify({ data: { id: m[1], status: 'SUCCEEDED', defaultDatasetId: m[1] } }), { status: 200 });
    m = u.match(/api\.apify\.com\/v2\/datasets\/([^/]+)\/items/);
    if (m) return new Response(datasets.get(m[1]) ?? '[]', { status: 200 });
    return inner(url, init);
  };
  Object.defineProperty(globalThis, 'fetch', {
    configurable: true,
    get: () => adapter,
    // Tests restore with `globalThis.fetch = realFetch` (which IS the adapter):
    // treat that as "back to the real fetch", never as self-recursion.
    set: (fn) => { inner = fn === adapter ? real : fn; },
  });
}
