/* Deterministic SSR layout checks; actual viewport screenshots complement this audit. */
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const compact = el => el.textContent.trim().replace(/\s+/g, ' ').slice(0, 100);
const name = el => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : '');
function mediaMatches(query, width, height) {
  return query.split(',').some(part => {
    if (/\bprint\b/.test(part)) return false;
    for (const m of part.matchAll(/\((min|max)-(width|height):\s*([\d.]+)px\)/g)) {
      const value=m[2]==='width'?width:height;
      if (m[1]==='min' ? value<Number(m[3]) : value>Number(m[3])) return false;
    }
    if (/orientation:\s*portrait/.test(part) && width>=height) return false;
    if (/orientation:\s*landscape/.test(part) && width<height) return false;
    for (const m of part.matchAll(/\((prefers-[^)]+|hover:[^)]+|pointer:[^)]+)\)/g)) if (!matchMedia('('+m[1]+')').matches) return false;
    return true;
  });
}
function compiledCSS(width, height) {
  const units = value => value.replace(/([\d.]+)(dvw|svw|lvw|vw|dvh|svh|lvh|vh|rem)\b/g,(_,n,u)=>`${Number(n)*(u==='rem'?16:(u.endsWith('vw')?width:height)/100)}px`);
  const selector = s => s.replace(/:root\b/g, ':host').replace(/(^|[\s,>+~])html(?=[\s,>+~.#[:]|$)/g,'$1:host').replace(/(^|[\s,>+~])body(?=[\s,>+~.#[:]|$)/g,'$1.audit-body');
  function rules(list) {
    let output='';
    for (const rule of list) {
      if (rule.type===1) output+=selector(rule.selectorText)+'{'+units(rule.style.cssText)+'}\n';
      else if (rule.type===4) { if(mediaMatches(rule.conditionText,width,height)) output+=rules(rule.cssRules); }
      else if(rule.type===12) { if(CSS.supports(rule.conditionText)) output+=rules(rule.cssRules); }
      else if(rule.type===7) output+=units(rule.cssText)+'\n';
    }
    return output;
  }
  return [...document.styleSheets].map(sheet=>{try{return rules(sheet.cssRules);}catch{return '';}}).join('\n');
}
function shown(el) {
  for(let p=el;p;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return false;}
  const r=el.getBoundingClientRect();return r.width>0&&r.height>0;
}
function lineCount(el) {
  const walker=document.createTreeWalker(el,4),tops=[];let n;
  while((n=walker.nextNode()))if(n.textContent.trim()){
    const range=document.createRange();range.selectNodeContents(n);
    for(const r of range.getClientRects())if(r.width>0&&!tops.some(t=>Math.abs(t-r.top)<8))tops.push(r.top);
  }
  return tops.length;
}
async function measure(html, route, width, height) {
  const parsed=new DOMParser().parseFromString(html,'text/html');
  const host=document.createElement('div');
  host.style.cssText=`position:fixed;left:0;top:0;width:${width}px;height:${height}px;opacity:0;pointer-events:none;transform:translateZ(0);z-index:-1000;overflow:hidden`;
  const shadow=host.attachShadow({mode:'open'}),style=document.createElement('style');
  style.textContent=compiledCSS(width,height);
  const body=document.createElement('div');body.className='audit-body';
  for(const el of parsed.querySelectorAll('header.site-header,main,.site-footer')){
    for(const script of el.querySelectorAll('script'))script.remove();
    body.append(document.importNode(el,true));
  }
  shadow.append(style,body);document.body.append(host);
  try {
    await document.fonts.ready;await pause(30);
    const failures=[],overflow=[],small=[],headings=[],grids=[],clipped=[];
    for(const el of shadow.querySelectorAll('main *,.site-footer *')){
      if(!shown(el)||el.closest('svg,.contours,[aria-hidden="true"]'))continue;
      const r=el.getBoundingClientRect(),cs=getComputedStyle(el);
      let left=r.left,right=r.right;
      // The approved workshop crop overhang is hidden inside its photo frame.
      if(el.matches('img'))for(let p=el.parentElement;p&&p!==body;p=p.parentElement){
        if(['hidden','clip'].includes(getComputedStyle(p).overflowX)){
          const frame=p.getBoundingClientRect();left=Math.max(left,frame.left);right=Math.min(right,frame.right);
        }
      }
      if(left<-.8||right>width+.8)overflow.push({element:name(el),text:compact(el),left:+left.toFixed(1),right:+right.toFixed(1)});
      if(el.matches('p,li,dd,label')&&!el.matches('.eyebrow,.section-label,.cinematic-identity,.programme-duration,.sample-label')&&!el.closest('.footer-sitemap')&&parseFloat(cs.fontSize)<15.9)small.push({element:name(el),text:compact(el),font:cs.fontSize});
      if(el.matches('.footer-sitemap a')&&parseFloat(cs.fontSize)<11.9)small.push({element:name(el),text:compact(el),font:cs.fontSize,label:true});
      if(el.matches('.eyebrow,.section-label,.section-label>span,.programme-duration,.method-tab-index,.footer-motto')&&compact(el)&&parseFloat(cs.fontSize)<11.9)small.push({element:name(el),text:compact(el),font:cs.fontSize,label:true});
      const approvedLong=(el.matches('.cream-hero h1')&&compact(el).startsWith('Digital Transformation & Implementation'))||(el.matches('.contact-faq-item h3')&&compact(el)==='What does a digital transformation and implementation consultancy do?');
      if(el.matches('h1,h2,h3')&&!el.matches('.eyebrow')&&lineCount(el)>(approvedLong?4:3))headings.push({element:name(el),text:compact(el),lines:lineCount(el),font:cs.fontSize,width:r.width,parent:name(el.parentElement)});
      if(el.matches('p,h1,h2,h3')&&el.scrollWidth>el.clientWidth+1&&['hidden','clip'].includes(cs.overflowX))clipped.push({element:name(el),text:compact(el)});
    }
    const gridSelectors='.intro-grid,.editorial-split,.pillar-grid,.offer-grid,.why-grid,.service-panels,.flagship-offer,.london-method-tabs,.london-method-panel,.course-detail-grid,.article-layout,.contact-grid,.enquiry-form,.insight-grid,.experience-inline,.experience-grid,.stock-story,.leadership-grid,.home-strategy-grid,.footer-sitemap,.programme-jump-nav>.wrap,.delivery-note-columns,.programme-comparison-columns';
    for(const el of shadow.querySelectorAll(gridSelectors)){const cs=getComputedStyle(el);if(shown(el)&&cs.display==='grid'&&cs.gridTemplateColumns.split(' ').length>1)grids.push({element:name(el),columns:cs.gridTemplateColumns});}
    const gutters=[...shadow.querySelectorAll('main .wrap,.site-footer>.wrap')].filter(shown).map(el=>{const r=el.getBoundingClientRect();return {element:name(el),left:+r.left.toFixed(1),right:+(width-r.right).toFixed(1)};}).filter(r=>r.left<19.8||r.right<19.8);
    const taps=[...shadow.querySelectorAll('button,.action-link,.banner-diagnostic-button,.programme-enquiry-button,.cinematic-action,.programme-jump-nav a,.footer-sitemap a,.footer-social-links a,.programme-comparison a')].filter(shown).map(el=>({element:name(el),text:compact(el),height:+el.getBoundingClientRect().height.toFixed(1)})).filter(r=>r.height<43.9);
    const bullets=[...shadow.querySelectorAll('.square-list>li')].map(li=>{const cs=getComputedStyle(li),ps=getComputedStyle(li,'::before');return {size:ps.width,gap:cs.columnGap,position:ps.position,offset:+parseFloat(ps.marginTop).toFixed(2),lineHeight:cs.lineHeight,expected:+((parseFloat(cs.lineHeight)-6)/2).toFixed(2),itemGap:getComputedStyle(li.parentElement).rowGap};});
    for(const [key,list]of Object.entries({overflow,small,headings,grids,gutters,taps,clipped}))if(list.length)failures.push(key);
    if(bullets.some(b=>b.size!=='6px'||b.gap!=='12px'||b.position!=='static'||b.itemGap!=='12px'||Math.abs(b.offset-b.expected)>.2))failures.push('bullet-geometry');
    const hero=shadow.querySelector('.cinematic-homepage');let heroClearance=null;
    if(hero){const a=hero.querySelector('.cinematic-action').getBoundingClientRect(),p=hero.querySelector('.motion-toggle-icon').getBoundingClientRect();heroClearance=+(p.top-a.bottom).toFixed(1);if(heroClearance<16)failures.push('pause-overlap');}
    const cards=[...shadow.querySelectorAll('.service-panels-buttons>.service-panel')].map(c=>+c.getBoundingClientRect().height.toFixed(1));
    if(cards.length&&Math.max(...cards)-Math.min(...cards)>1)failures.push('unequal-service-cards');
    return {route,width,failures,overflow:overflow.slice(0,10),small:small.slice(0,10),headings,grids,gutters,taps,clipped,bullets:bullets.slice(0,2),heroClearance,cards};
  }finally{host.remove();}
}
export async function auditMobile({routes,widths=[375,390],height=812,concurrency=3}) {
  window.__mobileAuditCases=window.__mobileAuditCases||{};
  const results=[];let cursor=0;
  await Promise.all(Array.from({length:concurrency},async()=>{
    while(cursor<routes.length){const route=routes[cursor++];
      try{const response=await fetch(route);if(!response.ok)throw new Error('HTTP '+response.status);const html=await response.text();
        for(const width of widths){const result=await measure(html,route,width,height);results.push(result);window.__mobileAuditCases[route+'|'+width]=result;}
      }catch(e){results.push({route,error:String(e)});}
    }
  }));
  window.__mobileAudit=results;
  return {checked:results.length,passed:results.filter(r=>!r.error&&!r.failures.length).length,failures:results.filter(r=>r.error||r.failures.length)};
}
