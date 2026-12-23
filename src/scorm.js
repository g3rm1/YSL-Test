// Version SCORM 1.2 seulement : signale à la plateforme « commencé », puis « terminé » quand le sac est révélé. Rien d'autre n'est transmis.
const find = w => { try { for (let i = 0; w && i < 12; i++) { if (w.API) return w.API; if (w.parent === w) break; w = w.parent; } } catch {} return null; };
let api = null; try { api = find(window) || (window.top.opener && find(window.top.opener)); } catch {}
if (api) {
  const t0 = Date.now(), set = (k, v) => { try { api.LMSSetValue(k, v); } catch {} }, save = () => { try { api.LMSCommit(''); } catch {} };
  let done = false, over = false; try { api.LMSInitialize(''); done = /completed|passed/.test(api.LMSGetValue('cmi.core.lesson_status')); } catch {}
  if (!done) { set('cmi.core.lesson_status', 'incomplete'); save(); }
  new MutationObserver(() => { if (!done && document.body.dataset.stage === 'result') { done = true; set('cmi.core.lesson_status', 'completed'); save(); } }).observe(document.body, { attributes: true, attributeFilter: ['data-stage'] });
  addEventListener('pagehide', () => { if (over) return; over = true; const s = (Date.now() - t0) / 1000 | 0, p = n => String(n).padStart(2, '0'); set('cmi.core.session_time', `${p(s / 3600 | 0)}:${p((s / 60 | 0) % 60)}:${p(s % 60)}`); save(); try { api.LMSFinish(''); } catch {} });
}
