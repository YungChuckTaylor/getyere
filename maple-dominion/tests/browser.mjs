import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(process.env.MAPLE_TOOLS?path.resolve(process.env.MAPLE_TOOLS,'package.json'):new URL('../package.json',import.meta.url));
const {chromium:playwright}=require('playwright-core');
const chromiumModule=require('@sparticuz/chromium');
const bundledChromium=chromiumModule.default||chromiumModule;
const {default:AxeBuilder}=await import(require.resolve('@axe-core/playwright'));
import {fixes} from '../data.mjs';
import {assess,serializeReport} from '../engine.mjs';
const base=process.env.MAPLE_BASE_URL||'http://127.0.0.1:4190';
const artifacts=process.env.MAPLE_QA_DIR||'/tmp/maple-qa';await fs.mkdir(artifacts,{recursive:true});
const browser=await playwright.launch({executablePath:process.env.CHROMIUM_PATH||await bundledChromium.executablePath(),args:bundledChromium.args.filter(a=>a!=='--single-process'),headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
const page=await context.newPage();const errors=[],external=[],accessibility=[],responsive=[];
page.on('pageerror',e=>errors.push(e.message));
page.on('request',r=>{if(/^https?:/.test(r.url())&&!r.url().startsWith(base))external.push(r.url());});
async function go(route='/'){await page.goto(`${base}/#${route}`);await page.locator('main h1').waitFor();await page.evaluate(()=>document.fonts.ready);}
async function axe(label){const results=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']).analyze();if(results.violations.length)console.log('AXE VIOLATIONS',label,JSON.stringify(results.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))));accessibility.push({label,violations:results.violations.map(v=>({id:v.id,impact:v.impact,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});}
try{
 await go();await page.evaluate(()=>history.replaceState(null,'','?previewToken=fictional'+location.hash));assert.equal(await page.locator('main h1').count(),1);await axe('Home, desktop');
 await page.screenshot({path:path.join(artifacts,'home-desktop.png'),fullPage:true});
 // Health Check: answer, go back, confirm the choice is retained, then finish with a mixed profile.
 await page.locator('a[href="#/health-check"]').first().click();
 await page.locator('[data-answer="1"]').click();
 assert.equal(await page.locator('[data-quiz-back]').isEnabled(),true);
 await page.locator('[data-quiz-back]').click();
 assert.equal(await page.locator('[data-answer="1"]').getAttribute('aria-pressed'),'true');
 await page.locator('[data-answer="3"]').click();
 await page.locator('[data-answer="3"]').click();
 await page.locator('[data-answer="3"]').click();
 for(let i=0;i<7;i++)await page.locator('[data-answer="0"]').click();
 assert.equal((await page.locator('.score-big').innerText()).trim(),'70');
 assert.equal(await page.locator('.prio').count(),3);
 assert.equal(await page.locator('#download-report').count(),1);
 await axe('Health Check results, desktop');
 await page.screenshot({path:path.join(artifacts,'results-desktop.png'),fullPage:true});
 const pdfPromise=page.waitForEvent('download');await page.locator('#download-report').click();const pdf=await pdfPromise;await pdf.saveAs(path.join(artifacts,'health-check-results.pdf'));
 assert.ok((await fs.readFile(path.join(artifacts,'health-check-results.pdf'),'ascii')).startsWith('%PDF-1.4'));
 await page.locator('[data-quiz-retake]').click();assert.ok(await page.locator('[data-answer="0"]').isVisible());
 await axe('Health Check question');
 // Shared results link from the earlier check format still renders.
 const sharedReport=assess({team:'2-10',pain:'tools',tools:'clear',backups:'tested',mfa:'all',email:'verified',files:'managed',records:'reconciled',ai:'guarded',budget:'unsure'});
 const shareURL=`${base}/#report?${serializeReport(sharedReport)}`;
 assert.ok(shareURL.includes('/report?v=1'));assert.ok(!shareURL.includes('previewToken'));
 await page.goto(shareURL);assert.equal(await page.locator('.prio').count(),3);assert.match(await page.locator('.score-explainer').innerText(),/editable/);
 await page.reload();assert.equal(await page.locator('.prio').count(),3);
 await page.locator('a[href="#/health-check"]').click();await page.locator('[data-answer="0"]').waitFor();
 await go('/report?v=1&s=999&w=bad&p=bad&d=bad');assert.match(await page.locator('main').innerText(),/incomplete or invalid/);
 await go('/fix-library');assert.equal(await page.locator('.fix-card').count(),10);
 await page.locator('#fix-search').fill('EXCEL');assert.equal(await page.locator('.fix-card').count(),1);
 await page.locator('#fix-search').fill('<script>alert(1)</script>');assert.equal(await page.locator('.fix-card').count(),0);assert.equal(await page.locator('main script').count(),0);
 await page.locator('#reset-library').click();assert.equal(await page.locator('.fix-card').count(),10);
 await page.locator('[data-category="Data & reporting"]').click();assert.equal(await page.locator('.fix-card').count(),3);
 await axe('Fix Library, filtered');
 for(const fix of fixes){await go(`/fix-library/${fix.id}`);assert.match(await page.locator('main').innerText(),/immediate action/);assert.equal(await page.locator('[data-download-fix]').count(),1);await axe(`Fix Library: ${fix.id}`);}

 const checklistPromise=page.waitForEvent('download');await page.locator('[data-download-fix]').click();const checklist=await checklistPromise;await checklist.saveAs(path.join(artifacts,'fix-checklist.txt'));
 await go('/pricing');await page.locator('#picker-pain').selectOption('stalled');await page.locator('#engagement-picker button').click();assert.match(await page.locator('#picker-result').innerText(),/Project Rescue/);
 await page.locator('#picker-pain').selectOption('incident');await page.locator('#engagement-picker button').click();assert.match(await page.locator('#picker-result').innerText(),/Do not wait/);assert.equal(await page.locator('#picker-result .amount').count(),0);
 await axe('Pricing and urgent referral');
 await go('/fix-log');assert.match(await page.locator('.honest-empty').innerText(),/No client evidence/);await axe('Honest Fix Log');
 await go('/products');assert.equal(await page.locator('a[href="https://getyere.com"]').count(),1);await axe('Products');
 await go('/question');await page.locator('#cf-name').fill('Fictional tester');await page.locator('#cf-message').fill('A fictional workflow question for testing only.');await page.locator('input[name="safe"]').check();await page.locator('#contact-form button[type="submit"]').click();assert.equal(await page.locator('.draft-fallback').isVisible(),true);
 await axe('Question request and draft fallback');
 for(const route of ['/about','/not-a-fit','/contact','/privacy','/business-intelligence','/software','/training','/missing']){await go(route);await axe(route);}
 const routes=['/','/health-check','/business-intelligence','/software','/training','/fix-library','/fix-library/sharepoint-move','/pricing','/products','/fix-log','/not-a-fit','/question','/contact','/about','/privacy','/products/cart-compare',new URL(shareURL).hash.slice(1)];
 for(const width of [320,390,768,1024,1440,1920]){
  await page.setViewportSize({width,height:900});
  for(const route of routes){await go(route);const overflow=await page.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth}));responsive.push({width,route,...overflow});assert.ok(overflow.scroll<=overflow.viewport+1,`Horizontal overflow at ${width}, ${route}: ${overflow.scroll}`);}
 }
 await page.setViewportSize({width:390,height:844});await go('/');await axe('Home, mobile');await page.screenshot({path:path.join(artifacts,'home-mobile.png')});
 await page.locator('.menu-toggle').click();assert.equal(await page.locator('#primary-nav').isVisible(),true);await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Fix Library'}).click();await page.locator('#fix-search').waitFor();assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'false');
 await axe('Fix Library, mobile');await page.locator('.menu-toggle').click();await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Fix Library'}).click();assert.equal(await page.locator('.menu-toggle').getAttribute('aria-expanded'),'false');
 await go('/health-check');await page.locator('[data-answer="0"]').waitFor();await axe('Health Check question, mobile');
 await page.goto(shareURL);await page.locator('.prio').first().waitFor();await axe('Shared results, mobile');
 await go('/question');await axe('Question, mobile');
 await go('/pricing');await axe('Pricing, mobile');
 await page.screenshot({path:path.join(artifacts,'pricing-mobile.png')});
 await context.close();
 const blocked=accessibility.filter(r=>r.violations.length);
 await fs.writeFile(path.join(artifacts,'browser-results.json'),JSON.stringify({errors,external,accessibility,responsive},null,2));
 console.log(JSON.stringify({browserErrors:errors,externalRequests:external,responsiveChecks:responsive.length,axeAudits:accessibility.length,axeFailures:blocked},null,2));
 assert.equal(errors.length,0,'Runtime exceptions');assert.equal(external.length,0,'Unexpected remote requests');assert.equal(blocked.length,0,'Accessibility violations');
}finally{await browser.close();}
