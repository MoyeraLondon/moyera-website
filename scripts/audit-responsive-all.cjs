#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const puppeteer = require('/home/ubuntu/.npm/_npx/0f94ee7615faf582/node_modules/puppeteer-core');
const args = process.argv.slice(2);
const origin = args[0] || 'http://127.0.0.1:3002';
const outfile = args[1] || '/tmp/moyera-responsive-before.json';
const routes = JSON.parse(fs.readFileSync(path.join(__dirname,'../public/manus-routes.json'))).routes;
const devices = [[375,812],[390,844],[430,932],[768,1024],[1024,1366]].flatMap(([width,height])=>[{width,height,orientation:'portrait'},{width:height,height:width,orientation:'landscape'}]);
(async()=>{
 const browser = await puppeteer.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page = await browser.newPage(); const results=[]; let logs=[];
 page.on('pageerror',error=>logs.push(String(error)));
 page.on('console',message=>{if(message.type()==='error')logs.push(message.text());});
 for(const route of routes){
  logs=[];
  for(let index=0;index<devices.length;index++){
   const device=devices[index];
   await page.setViewport({...device,deviceScaleFactor:2,isMobile:true,hasTouch:true});
   if(index===0) await page.goto(origin+route.path,{waitUntil:'domcontentloaded',timeout:30000});
   await page.evaluate(()=>document.fonts.ready);
   await new Promise(r=>setTimeout(r,90));
   const data = await page.evaluate(()=>{
    const name=e=>e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).join('.'):'');
    const text=e=>e.textContent.trim().replace(/\s+/g,' ').slice(0,110);
    const visible=e=>{const r=e.getBoundingClientRect();if(r.width<1||r.height<1)return false;for(let p=e;p;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return false;}return true;};
    const lines=e=>{const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT),tops=[];let n;while(n=w.nextNode()){if(!n.textContent.trim())continue;const range=document.createRange();range.selectNodeContents(n);for(const r of range.getClientRects())if(r.width>0&&!tops.some(t=>Math.abs(t-r.top)<7))tops.push(r.top);}return tops.length;};
    const overflow=[],small=[],headings=[],taps=[],clipped=[],gutters=[];
    for(const e of document.querySelectorAll('main *,footer *')){
     if(!visible(e)||e.closest('svg,[aria-hidden="true"],.seo-section-heading'))continue;
     const r=e.getBoundingClientRect(),s=getComputedStyle(e);let left=r.left,right=r.right;
     for(let p=e.parentElement;p;p=p.parentElement)if(['hidden','clip'].includes(getComputedStyle(p).overflowX)){const q=p.getBoundingClientRect();left=Math.max(left,q.left);right=Math.min(right,q.right);}
     if(left<-.9||right>innerWidth+.9)overflow.push({element:name(e),text:text(e),left,right});
     const label=e.matches('small,.eyebrow,.section-label,.section-label>span,.cinematic-identity,.programme-duration,.insights-topic-label,.insights-article-meta,.footer-motto,.sample-label,.pill,.course-coming-soon-label');
     const ownsText=[...e.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
     if(e.matches('p,li,label,dd,small,.eyebrow,.section-label,.section-label>span')&&ownsText&&parseFloat(s.fontSize)<(label?11.9:15.9)&&!e.closest('.seo-section-heading'))small.push({element:name(e),text:text(e),font:s.fontSize,label});
     if(e.matches('h1,h2,h3')&&lines(e)>3)headings.push({element:name(e),text:text(e),lines:lines(e),font:s.fontSize});
     if(e.matches('h1,h2,h3,p')&&e.scrollWidth>e.clientWidth+1&&['hidden','clip'].includes(s.overflowX))clipped.push({element:name(e),text:text(e)});
    }
    for(const e of document.querySelectorAll('a,button,input,select,textarea')){
     if(!visible(e)||e.classList.contains('skip-link'))continue;const r=e.getBoundingClientRect();
     if(e.matches('input[type="checkbox"],input[type="radio"]')){const label=e.closest('label');if(label){const q=label.getBoundingClientRect();if(q.width>=44&&q.height>=44)continue;}}
     if(r.width<43.9||r.height<43.9)taps.push({element:name(e),text:text(e),width:r.width,height:r.height});
    }
    for(const e of document.querySelectorAll('main>.wrap,main>section>.wrap,footer>.wrap,.cream-hero .wrap')){if(visible(e)){const r=e.getBoundingClientRect(),s=getComputedStyle(e),left=r.left+parseFloat(s.paddingLeft),right=innerWidth-r.right+parseFloat(s.paddingRight);if(left<19.8||right<19.8)gutters.push({element:name(e),left,right});}}
    const menu=document.querySelector('.menu-toggle');
    return {layoutWidth:innerWidth,scrollWidth:document.documentElement.scrollWidth,sideways:document.documentElement.scrollWidth>innerWidth+1,overflow:overflow.slice(0,12),small:small.slice(0,14),headings,taps:taps.slice(0,16),clipped,gutters,menuVisible:menu&&visible(menu),coarse:matchMedia('(pointer:coarse)').matches,bodyText:(document.querySelector('main')?.innerText||'').replace(/\S+@\S+/g,'').match(/\bMoyera\b|\bmoyera\b/g)||[],emailAddresses:[...new Set((document.body.innerText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g)||[]))],missingAlt:[...document.images].filter(i=>!i.hasAttribute('alt')).map(i=>i.src),formFields:[...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(visible).map(e=>({name:e.name,type:e.type,inputMode:e.inputMode,font:getComputedStyle(e).fontSize,label:Boolean(e.closest('label')||document.querySelector(`label[for="${e.id}"]`))}))};
   });
   results.push({page:route.path,...device,...data,consoleErrors:[...new Set(logs)]});
  }
  fs.writeFileSync(outfile,JSON.stringify(results,null,2));
  console.log(`Viewport audit ${results.length}/${routes.length*devices.length} ${route.path}`,true);
 }
 await browser.close();
 console.log(JSON.stringify({cases:results.length,sideways:results.filter(r=>r.sideways).length,small:results.filter(r=>r.small.length).length,headings:results.filter(r=>r.headings.length).length,taps:results.filter(r=>r.taps.length).length,console:results.filter(r=>r.consoleErrors.length).length}));
})().catch(error=>{console.error(error);process.exit(1);});
