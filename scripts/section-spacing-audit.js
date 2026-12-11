/* Read-only SSR layout audit. Pass the existing compiledCSS helper from mobile-audit.js. */
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const selector = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().replace(/\s+/g, '.') : '');
function visibleBounds(el, boundary) {
  const r = el.getBoundingClientRect();
  let top = r.top, bottom = r.bottom;
  if (r.width < 1 || r.height < 1) return null;
  for (let p = el; p; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return null;
    if (p !== el && /hidden|clip|scroll|auto/.test(cs.overflowY)) {
      const pr = p.getBoundingClientRect();
      top = Math.max(top, pr.top); bottom = Math.min(bottom, pr.bottom);
    }
    if (p === boundary) break;
  }
  return bottom > top + 0.5 ? { top, bottom } : null;
}
function contentBounds(section) {
  const sr = section.getBoundingClientRect();
  if (section.matches('.page-hero,.cinematic-hero,.cinematic-homepage,.programme-jump-nav,.merged-services-nav,.business-shortcuts')) return { top: sr.top, bottom: sr.bottom };
  let top = Infinity, bottom = -Infinity;
  for (const el of section.querySelectorAll('h1,h2,h3,h4,p,li,a,button,img,video,canvas,table,form,figure,.section-label,.eyebrow,.sample-label,.programme-duration,article,[class*="-card"],[class*="-tile"],.london-method-panel,.founder-placeholder,.value-list,.approach-steps,.studio-focus-art,.stock-story-image,.delivery-content,.contact-grid > div:first-child')) {
    if (el.closest('svg,.contours,[hidden],.page-hero-photo,.page-hero-gradient,.photo-banner-media')) continue;
    const r = visibleBounds(el, section);
    if (r) { top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom); }
  }
  if (!Number.isFinite(top)) return null;
  return { top: Math.max(top, sr.top), bottom: Math.min(bottom, sr.bottom) };
}
async function measure(html, route, width, compileCSS) {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:0;top:0;width:${width}px;height:1000px;opacity:0;pointer-events:none;z-index:-1000;overflow:hidden`;
  const shadow = host.attachShadow({ mode: 'open' }), style = document.createElement('style');
  style.textContent = compileCSS(width, 1000);
  const body = document.createElement('div'); body.className = 'audit-body';
  const main = parsed.querySelector('main');
  for (const script of main.querySelectorAll('script')) script.remove();
  body.append(document.importNode(main, true)); shadow.append(style, body); document.body.append(host);
  try {
    await document.fonts.ready; await pause(15);
    const sections = [...shadow.querySelectorAll('main section,main .end-cta,main nav')].filter(s => !s.parentElement.closest('section,.end-cta,nav'));
    const records = sections.map(s => ({ selector: selector(s), rect: s.getBoundingClientRect(), bounds: contentBounds(s) })).filter(x => x.bounds && x.rect.height > 1);
    const gaps = [];
    for (let i = 1; i < records.length; i++) {
      const a = records[i - 1], b = records[i];
      const gap = b.bounds.top - a.bounds.bottom;
      if (gap > (width < 768 ? 56 : 96) + 1) gaps.push({ before: a.selector, after: b.selector, gap: Math.round(gap * 10) / 10, beforePadding: Math.round(a.rect.bottom - a.bounds.bottom), afterPadding: Math.round(b.bounds.top - b.rect.top), boxGap: Math.round(b.rect.top - a.rect.bottom) });
    }
    return { route, width, sections: records.length, gaps };
  } finally { host.remove(); }
}
export async function auditSectionSpacing(routes, widths, compileCSS) {
  const results = [];
  for (const route of routes) {
    const response = await fetch(route);
    if (!response.ok) { results.push({ route, error: response.status }); continue; }
    const html = await response.text();
    for (const width of widths) results.push(await measure(html, route, width, compileCSS));
  }
  return results;
}
