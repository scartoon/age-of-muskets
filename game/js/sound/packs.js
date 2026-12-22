// Many small sound files travel as one: sounds/<name>.pack.json holds { file name: base64 } for the folder sounds/<name>/.
// Everyone goes on asking for the single files with fetch(). Without a pack (when working on the game) the single files are used.
const PACKS = ['melee', 'drill', 'replies', 'impact'],
  packs = {},
  real = window.fetch.bind(window);
window.fetch = async (what, options) => {
  const m = typeof what === 'string' && what.match(/^sounds\/(\w+)\/([\w.]+)$/);
  if (!m || !PACKS.includes(m[1])) return real(what, options);
  const pack = await (packs[m[1]] ??= real(`sounds/${m[1]}.pack.json`)
      .then(r => (r.ok ? r.json() : {}))
      .catch(() => ({}))),
    data = pack[m[2]];
  return data ? new Response(Uint8Array.from(atob(data), c => c.charCodeAt(0))) : real(what, options);
};
