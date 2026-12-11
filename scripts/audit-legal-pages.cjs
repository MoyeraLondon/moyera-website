#!/usr/bin/env node
const fs = require('fs');
const crypto = require('crypto');
const puppeteer = require('/home/ubuntu/.npm/_npx/0f94ee7615faf582/node_modules/puppeteer-core');
const origin = process.argv[2] || 'http://127.0.0.1:3000';
const output = process.argv[3] || '/tmp/moyera-legal-browser-audit.json';
const pause = ms => new Promise(r => setTimeout(r, ms));
(async () => {
 const browser = await puppeteer.launch({ executablePath:'/usr/bin/chromium', headless:true, args:['--no-sandbox','--disable-dev-shm-usage'] });
 const page = await browser.newPage(); const result = {cases:[], errors:[], cookieNames:[], protected:{}};
 page.on('pageerror', error => result.errors.push(String(error)));
 for (const path of ['/privacy-policy','/cookies']) {
  for (const width of [375,390,430,768,1024,1440]) {
   await page.setViewport({width,height:width===1440?900:1024,deviceScaleFactor:1,isMobile:width<=1024,hasTouch:width<=1024});
   const response = await page.goto(origin+path,{waitUntil:'networkidle0',timeout:45000});
   await page.evaluate(()=>document.fonts.ready); await pause(150);
   const sample = await page.evaluate(()=>{
    const visible = n => { const r=n.getBoundingClientRect(),s=getComputedStyle(n);return r.width>0&&r.height>0&&s.display!=='none'&&s.visibility!=='hidden'; };
    const photo=document.querySelector('.legal-hero-photo');
    const label=document.querySelector('.legal-eyebrow');
    const heading=document.querySelector('.legal-hero-title');
    const targetFailures=Array.from(document.querySelectorAll('.legal-policy-page a,.legal-policy-page summary')).filter(visible).map(n=>({text:n.textContent.trim(),w:n.getBoundingClientRect().width,h:n.getBoundingClientRect().height})).filter(n=>n.w<43.9||n.h<43.9);
    const grids={};for(const cls of ['legal-glance-grid','legal-rights-grid','legal-cookie-card-grid','legal-contact-panel']){const n=document.querySelector('.'+cls);if(n)grids[cls]=getComputedStyle(n).gridTemplateColumns;}
    return {overflow:document.documentElement.scrollWidth>innerWidth+1,h1s:document.querySelectorAll('h1').length,h1Size:getComputedStyle(heading).fontSize,labelSize:getComputedStyle(label).fontSize,photo:{complete:photo.complete,naturalWidth:photo.naturalWidth,currentSrc:photo.currentSrc,alt:photo.alt,width:photo.width,height:photo.height,loading:photo.loading,priority:photo.fetchPriority},glanceSize:document.querySelector('.legal-glance-heading')?getComputedStyle(document.querySelector('.legal-glance-heading')).fontSize:null,icons:Array.from(document.querySelectorAll('.legal-glance-icon img')).map(n=>({complete:n.complete,naturalWidth:n.naturalWidth,display:getComputedStyle(n).display,opacity:getComputedStyle(n).opacity})),grids,targetFailures,footerCurrent:Array.from(document.querySelectorAll('footer a[aria-current=page]')).map(n=>n.textContent),headings:Array.from(document.querySelectorAll('h1,h2,h3')).map(n=>({level:Number(n.tagName[1]),text:n.textContent.trim()}))};
   });
   sample.path=path;sample.width=width;sample.status=response.status();
   if(path==='/privacy-policy'&&width<=1024){
    await page.click('.legal-index-mobile summary');
    sample.dropdownOpen=await page.$eval('.legal-index-mobile',n=>n.open);
    await page.click('.legal-index-mobile a[href="#your-rights"]');await pause(500);
    sample.dropdownClosed=await page.$eval('.legal-index-mobile',n=>!n.open);
    sample.hash=await page.evaluate(()=>location.hash);
   }
   if(path==='/privacy-policy'&&width===1440){
    await page.click('.legal-index-desktop a[href="#your-rights"]');await pause(500);
    sample.sticky=await page.$eval('.legal-policy-index',n=>getComputedStyle(n).position);
    sample.currentSection=await page.$eval('.legal-index-desktop a[aria-current=location]',n=>n.getAttribute('href'));
   }
   result.cases.push(sample);
  }
 }
 const cookies=await page.cookies(); result.cookieNames=cookies.map(c=>({name:c.name,domain:c.domain,expiry:c.expires}));
 const protectedFile='/tmp/moyera-legal-protected.json';if(fs.existsSync(protectedFile)){for(const [name,hash]of Object.entries(JSON.parse(fs.readFileSync(protectedFile))))result.protected[name]=crypto.createHash('sha256').update(fs.readFileSync(name)).digest('hex')===hash;}
 await browser.close();fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({cases:result.cases.length,errors:result.errors,cookies:result.cookieNames,failures:result.cases.filter(c=>c.overflow||c.status!==200||c.h1s!==1||c.targetFailures.length||!c.photo.complete||!c.photo.naturalWidth).map(c=>({path:c.path,width:c.width,overflow:c.overflow,targets:c.targetFailures,photo:c.photo}))}));
})().catch(e=>{console.error(e);process.exit(1);});
