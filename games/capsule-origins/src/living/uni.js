// The shared universe profile (universe.js at the site root). Everything still works if it is missing.
const call = fn => { try { if (window.UNI) return fn(window.UNI); } catch (e) { console.warn(e); } };
export const UNI = { page: id => call(u => u.page(id)), feat: id => call(u => u.feat(id)), add: (k, n) => call(u => u.add('origins', k, n)), best: (k, v) => call(u => u.best('origins', k, v)), wear: (T, g, o) => call(u => u.wear(T, g, o)) };
