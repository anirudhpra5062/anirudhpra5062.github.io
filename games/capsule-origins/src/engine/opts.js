// Player settings, kept apart from the save: volume, look speed, text size, calmer effects.
const KEY = 'capsule-origins-opts';
export const OPT = { master: 0.8, music: 0.25, sens: 1, invert: false, text: 1, calm: !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) };
try { const o = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k in OPT) if (typeof o[k] === typeof OPT[k]) OPT[k] = o[k]; } catch (e) {}
export function setOpt(k, v) { OPT[k] = v; applyOpts(); try { localStorage.setItem(KEY, JSON.stringify(OPT)); } catch (e) {} }
export function applyOpts() { document.documentElement.style.setProperty('--ts', OPT.text); document.body.classList.toggle('calm', OPT.calm); }
applyOpts();
