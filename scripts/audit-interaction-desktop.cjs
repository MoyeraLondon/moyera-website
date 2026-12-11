#!/usr/bin/env node
const fs=require('fs'),path=require('path');
const puppeteer=require('/home/ubuntu/.npm/_npx/0f94ee7615faf582/node_modules/puppeteer-core');
const routes=JSON.parse(fs.readFileSync(path.join(__dirname,'../public/manus-routes.json'))).routes;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await puppeteer.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage();const desktop=[];const missingAssets=[];const errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 for(const route of routes){const snapshots=[];
  await page.setViewport({width:1350,height:940,deviceScaleFactor:1,isMobile:false,hasTouch:false});
  for(const origin of ['http://127.0.0.1:3002','http://127.0.0.1:3001']){
   await page.goto(origin+route.path,{waitUntil:'domcontentloaded'});await page.evaluate(()=>document.fonts.ready);await pause(80);
   snapshots.push(await page.evaluate(()=>[...document.querySelectorAll('header,header a,main>section,main h1,main h2,main h3,.pillar-card,.service-panel,.flagship-offer,.contact-message-card,.site-footer,.footer-top,.footer-sitemap')].map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {tag:e.tagName,cls:e.className,text:e.matches('h1,h2,h3,a')?e.textContent.trim():'',x:+r.x.toFixed(1),y:+r.y.toFixed(1),w:+r.width.toFixed(1),h:+r.height.toFixed(1),font:s.fontSize,family:s.fontFamily,weight:s.fontWeight,color:s.color,background:s.backgroundColor,display:s.display,gap:s.gap};})));
  }
  const differences=[];for(let i=0;i<Math.max(...snapshots.map(s=>s.length));i++){if(JSON.stringify(snapshots[0][i])!==JSON.stringify(snapshots[1][i]))differences.push({index:i,before:snapshots[0][i],after:snapshots[1][i]});}
  desktop.push({page:route.path,elements:snapshots[0].length,differences});
 }
 const interactions=[];
 for(const [width,height] of [[375,812],[768,1024],[1366,1024]]){
  await page.setViewport({width,height,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await page.goto('http://127.0.0.1:3001/contact',{waitUntil:'domcontentloaded'});await pause(180);
  await page.keyboard.press('Tab');await page.keyboard.press('Enter');
  const skip=await page.evaluate(()=>({focused:document.activeElement.id,hash:location.hash}));
  await page.click('.menu-toggle');await pause(100);
  const opened=await page.evaluate(()=>{const h=document.querySelector('header'),r=h.getBoundingClientRect();return {role:h.getAttribute('role'),modal:h.getAttribute('aria-modal'),mainInert:document.querySelector('main').inert,footerInert:document.querySelector('footer').inert,rect:[r.x,r.y,r.width,r.height],focused:document.activeElement.textContent};});
  const focus=[];for(let i=0;i<9;i++){await page.keyboard.press('Tab');focus.push(await page.evaluate(()=>({tag:document.activeElement.tagName,text:document.activeElement.textContent.trim(),withinHeader:Boolean(document.activeElement.closest('header')),outline:getComputedStyle(document.activeElement).outlineStyle})));}
  await page.keyboard.press('Escape');await pause(80);
  const closed=await page.evaluate(()=>({expanded:document.querySelector('.menu-toggle').getAttribute('aria-expanded'),focused:document.activeElement.className,mainInert:document.querySelector('main').inert}));
  await page.focus('.contact-enquiry-form input[name="email"]');const fieldFocus=await page.evaluate(()=>({type:document.activeElement.type,inputMode:document.activeElement.inputMode,font:getComputedStyle(document.activeElement).fontSize,outline:getComputedStyle(document.activeElement).outlineStyle}));
  await page.click('.contact-faq-item button');const accordion=await page.evaluate(()=>({expanded:document.querySelector('.contact-faq-item button').getAttribute('aria-expanded')}));
  interactions.push({width,height,skip,opened,focus,closed,fieldFocus,accordion});
 }
 await browser.close();
 fs.writeFileSync('/tmp/moyera-desktop-interaction.json',JSON.stringify({desktop,interactions,errors},null,2));
 console.log(JSON.stringify({desktopPages:desktop.length,different:desktop.filter(p=>p.differences.length).map(p=>p.page),interactionCases:interactions.length,errors}));
})().catch(e=>{console.error(e);process.exit(1);});
