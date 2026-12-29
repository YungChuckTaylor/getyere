import { COMPANY, PRICING_NOTICE, services, questions, fixes, libraryCategories } from './data.mjs';
import { money, serviceById, recommend, parseSharedReport, reportLines, createReportPDF, searchFixes, createMailDraft } from './engine.mjs';

const $ = s => document.querySelector(s);
const main = $('#main');
const escape = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const arrow = '<span class="arrow" aria-hidden="true">↗</span>';
const icon = (name, size = 24) => {
  const paths = {
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6l4 2"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
    book: '<path d="M12 6v15M12 6C9 3 5 3 2 4v15c3-1 7-1 10 2 3-3 7-3 10-2V4c-3-1-7-1-10 2Z"/>'
  };
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.check}</svg>`;
};
const button = (text, url, ghost = false) => `<a class="button${ghost ? ' ghost' : ''}" href="${url}">${text} ${arrow}</a>`;
const crumb = current => `<p class="crumb"><a href="#/">Home</a> / ${escape(current)}</p>`;
const price = s => `<span class="currency">CAD</span> ${money(s.low)}–${money(s.high)}`;
const checksList = items => `<ul class="checks">${items.map(i => `<li>${escape(i)}</li>`).join('')}</ul>`;
const plainList = items => `<ul class="plain-list">${items.map(i => `<li>${escape(i)}</li>`).join('')}</ul>`;
const notice = () => `<div class="route-box" style="margin-top:22px"><span class="route-label">Please note</span><p>${escape(PRICING_NOTICE)}</p></div>`;

const ctaBand = () => `<section class="band"><div class="container"><div><p class="eyebrow">A real conversation</p><h2>Let’s make the next<br>step a useful one.</h2><p>Tell us briefly what you’re trying to solve.<br>We’ll reply within one business day with clear next steps.</p></div><div class="cta"><a class="button" href="#/contact">Request a free first call ${arrow}</a><small>30 minutes. No obligation.</small></div></div></section>`;

/* ---------- Health Check data & state ---------- */
const AREAS = { bi: 'Business intelligence', sw: 'Software', tr: 'Team skills' };
const LINKS = { bi: '#/business-intelligence', sw: '#/software', tr: '#/training' };
const QUIZ = [
  { area: 'bi', q: 'When you need a key number, like this month’s revenue, margin or cash position, how quickly can you get it?',
    why: 'If key numbers take days to find, decisions are made on old information.',
    a: ['Instantly, from a dashboard', 'Within a day', 'It takes several days', 'We often can’t get it reliably'],
    fix: 'Put your key numbers on one dashboard', tip: 'Start with the five numbers you ask for most often and bring them into one place that updates itself.' },
  { area: 'bi', q: 'How much do you trust the numbers in your reports?',
    why: 'When different reports disagree, meetings become arguments about whose figure is right.',
    a: ['Completely. They’re checked and consistent', 'Mostly, with the odd error', 'We regularly find mistakes', 'Different reports give different answers'],
    fix: 'Create one trusted source for your numbers', tip: 'Agree which system is the source of truth for each figure, then build reports from that source only.' },
  { area: 'bi', q: 'How are your major business decisions usually made?',
    why: 'Experience matters, but decisions backed by evidence are easier to defend and repeat.',
    a: ['Backed by data every time', 'A mix of data and experience', 'Mostly on gut feel', 'We don’t have the data to use'],
    fix: 'Bring data into decision-making', tip: 'For your next big decision, write down the three numbers that would change your mind, and go and get them.' },
  { area: 'bi', q: 'Do you know which products, services or customers make you the most profit, not just the most revenue?',
    why: 'Your busiest product or biggest customer is not always your most profitable.',
    a: ['Yes, and we track it regularly', 'Roughly, from experience', 'We only see revenue, not profit', 'No'],
    fix: 'Understand where your profit really comes from', tip: 'Combine sales data with costs at product or customer level. The results often surprise people.' },
  { area: 'bi', q: 'How clear is your view of operations and supply chain: stock levels, suppliers, lead times and demand?',
    why: 'Poor visibility means tied-up cash in excess stock, or lost sales when items run out.',
    a: ['Clear and up to date', 'We get periodic reports', 'We only find out when something goes wrong', 'We have very little visibility'],
    fix: 'Get visibility of operations and supply chain', tip: 'Track stock, lead times and supplier performance in one view so you can act before problems reach customers.' },
  { area: 'bi', q: 'How many hours a week does your team spend preparing reports by hand?',
    why: 'Hours spent copying and pasting are hours not spent acting on what the numbers say.',
    a: ['Less than 1 hour', '1 to 5 hours', '5 to 15 hours', 'More than 15 hours'],
    fix: 'Cut the time spent building reports', tip: 'Find the report that takes longest each week and make it repeatable, so it refreshes rather than being rebuilt.' },
  { area: 'sw', q: 'How well do your current software and systems fit the way your business works?',
    why: 'When software doesn’t fit, people invent workarounds that cost time and cause errors.',
    a: ['They fit well', 'Mostly, with a few workarounds', 'Lots of workarounds and spreadsheets', 'We lack proper systems for core work'],
    fix: 'Get software that fits how you work', tip: 'List the workarounds your team uses every week. Each one is a sign of a system that could be better.' },
  { area: 'sw', q: 'Is there an app, system or product idea that could grow your business or serve customers better, which hasn’t been built yet?',
    why: 'Unbuilt ideas are often a business’s biggest missed opportunity.',
    a: ['No, our key ideas are already built and working', 'Yes, and it’s planned and in progress', 'Yes, but we haven’t started', 'Yes, and we don’t know where to begin'],
    fix: 'Turn your idea into a working product', tip: 'Write a one-page brief: who it’s for, the problem it solves and the three things it must do first.' },
  { area: 'tr', q: 'How confident is your team with data tools such as Excel, SQL or dashboards?',
    why: 'The best data and software are wasted if the team can’t use them with confidence.',
    a: ['Very confident, including advanced skills', 'Comfortable with the basics', 'Limited. A few people do everything', 'Very little confidence'],
    fix: 'Build your team’s data skills', tip: 'Pick one tool your team uses every day and train on real examples from their own work.' },
  { area: 'tr', q: 'If the person who produces your reports left tomorrow, what would happen?',
    why: 'When knowledge sits with one person, the business is exposed every time they’re away.',
    a: ['Others could take over easily', 'Some disruption, but we’d manage', 'Major disruption', 'Our reporting would stop'],
    fix: 'Spread data knowledge across the team', tip: 'Document how key reports are made and train a second person to produce them.' }
];
let quizAnswers = new Array(QUIZ.length).fill(null), quizStep = 0, quizDone = false, quizResult = null;
let libraryQuery = '', libraryCategory = 'All problems';
let picker = { team: '2-10', pain: 'manual', urgency: 'flexible' };
let lastDraft = null, sharedReport = null;

let statusTimer = null;
function status(text) {
  const el = $('#status'); if (!el) return;
  el.textContent = text; el.classList.add('show');
  clearTimeout(statusTimer); statusTimer = setTimeout(() => el.classList.remove('show'), 3500);
}
function downloadText(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function downloadPDF(lines, filename) {
  const url = URL.createObjectURL(new Blob([createReportPDF(lines)], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ---------- Shared components ---------- */
const fixCard = f => `<a class="fix-card" href="#/fix-library/${f.id}"><span class="fix-top"><span class="tag">${escape(f.category)}</span><span aria-hidden="true">↗</span></span><h3>${escape(f.title)}</h3><p>${escape(f.short)}</p><span class="text-link">Get a practical first step</span></a>`;
const productCards = () => `<div class="train"><div class="product-visual a"><span class="label">01 / Our product</span><span class="wordmark">yere.</span></div><div class="train-body"><h3>Yere</h3><p class="sub">Remember the times, together!</p><p>An interactive reminder app that helps people capture and remember the moments and tasks that matter.</p><p><a class="text-link" href="https://getyere.com" target="_blank" rel="noopener noreferrer">Explore Yere <span class="sr-only">(opens in a new tab)</span> ${arrow}</a></p></div></div><div class="train"><div class="product-visual b"><span class="label">02 / Our product</span><span class="wordmark c">C↔C</span></div><div class="train-body"><h3>Cart Compare</h3><p class="sub">Less comparing. Clearer buying decisions.</p><p>A straightforward price-comparison tool that helps people make faster, better-informed buying decisions.</p><p><a class="text-link" href="#/products/cart-compare">About Cart Compare ${arrow}</a></p></div></div>`;
function recommendationHTML(r) {
  const s = serviceById(r.serviceId);
  return `<p class="eyebrow">${r.mode === 'external' ? 'The safer route' : 'Your starting point'}</p><h2>${escape(r.title)}</h2>${s ? `<div class="amount">${price(s)}</div><p class="muted" style="font-size:13px">${escape(s.period)} · draft planning range</p>` : ''}<p>${escape(r.note)}</p><div class="route-box"><span class="route-label">Planning window</span><p>${escape(r.turnaround)}</p></div>${s ? `<h3 style="margin-top:24px">What is included</h3>${checksList(s.includes)}<h3>What is not</h3>${plainList(s.excludes)}<p class="muted small-text">${escape(s.boundary)}</p><p><a class="text-link" href="#/contact?engagement=${s.id}">Discuss the written scope ${arrow}</a></p>` : `<p><a class="text-link" href="#/${r.mode === 'diy' ? 'fix-library' : 'not-a-fit'}">${r.mode === 'diy' ? 'Use the free Fix Library' : 'Read the fit boundaries'} ${arrow}</a></p>`}`;
}

/* ---------- Pages ---------- */
function home() {
  return `<section class="container hero"><div>
      <p class="eyebrow">Business intelligence · Software development · Training</p>
      <h1>Know your numbers.<br>Build <span class="accent">what’s next.</span></h1>
      <p class="lead">Dashboards and analytics that show what’s really happening in your business, software built from your idea to a finished product, and training that makes your team confident with data.</p>
      <div class="actions"><a class="button" href="#/health-check">Take the 10-Minute Health Check ${arrow}</a><a class="button ghost" href="#/contact">Talk to us ${arrow}</a></div>
      <div class="ticks"><span>No email required</span><span>Results in 10 minutes</span></div>
      <div class="hero-sign"><span class="leaf-badge">✦</span><div>Direct answers. Practical results.<b>Independent consultancy, based in Ontario, Canada.</b></div></div>
    </div><div>
      <div class="start-card">
        <div class="card-meta"><span>Start here</span><span>01 / A clearer next step</span></div>
        <div class="start-head"><span class="plus">+</span><h2>What’s holding your business back?</h2></div>
        <p>You don’t need to know the technical name.<br>Start with what feels harder than it should.</p>
        <a class="option" href="#/business-intelligence"><span><svg viewBox="0 0 24 24"><path d="M3 3v18h18M7 15l4-4 3 3 6-6"/></svg>We can’t see our numbers clearly</span><i>↗</i></a>
        <a class="option" href="#/software"><span><svg viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5"/></svg>We have an idea that needs building</span><i>↗</i></a>
        <a class="option" href="#/training"><span><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>Our team needs stronger data skills</span><i>↗</i></a>
        <div class="start-foot"><span>◷ &nbsp;Not sure? 10 questions. About 10 minutes.</span><a class="go" href="#/health-check" aria-label="Take the Health Check">↗</a></div>
      </div>
      <p class="card-note">A little clarity goes a long way.</p>
    </div></section>
  <section class="ribbon"><div class="container"><small>Good technology should</small><span>Show you the truth</span><span>Fit the way you work</span><span>Leave you in control</span></div></section>
  <section class="section container">
    <div class="head-row"><div><p class="eyebrow">What we do</p><h2>Three ways we help.<br>One goal: better decisions.</h2></div></div>
    <div class="grid3">
      <div class="svc feature"><p class="svc-num">01</p><h3>Business Intelligence</h3><p>Turn scattered data into dashboards and insight you can act on, across sales, finance, operations and supply chain.</p><ul class="checks"><li>Dashboards and reporting</li><li>KPIs that match how you run the business</li><li>Analysis that answers real questions</li></ul><a class="text-link" href="#/business-intelligence">Explore business intelligence ${arrow}</a></div>
      <div class="svc"><p class="svc-num">02</p><h3>Software Development</h3><p>Any software your business needs, taken from your idea to a finished, working product.</p><ul class="checks"><li>Web and mobile applications</li><li>Websites, portals and business systems</li><li>New digital products, start to launch</li></ul><a class="text-link" href="#/software">Explore software development ${arrow}</a></div>
      <div class="svc"><p class="svc-num">03</p><h3>Training</h3><p>Hands-on training in the analytics tools and skills your team needs, built around your real work.</p><ul class="checks"><li>Excel, SQL, Power BI, Tableau, Alteryx and more</li><li>Supply chain and financial analytics</li><li>Team workshops and one-to-one coaching</li></ul><a class="text-link" href="#/training">Explore training ${arrow}</a></div>
    </div>
  </section>
  <section class="section warm"><div class="container">
      <p class="eyebrow">How we work</p><h2>No mystery in the middle.</h2>
      <p class="intro">A clear process, start to finish. You always know what happens next.</p>
      <div class="steps">
        <div class="step"><small>01</small><h3>Talk</h3><p>A free first call to understand the problem, the goal and what you already have.</p></div>
        <div class="step"><small>02</small><h3>Scope</h3><p>Deliverables, boundaries and timeline agreed in writing before work starts.</p></div>
        <div class="step"><small>03</small><h3>Build</h3><p>Regular check-ins so you see real progress and can adjust along the way.</p></div>
        <div class="step"><small>04</small><h3>Hand off</h3><p>Documentation and training so your team can use the result with confidence.</p></div>
      </div>
      <div class="quote"><blockquote>“If a simple solution will do, we’ll recommend it. If something isn’t worth building, we’ll tell you.”</blockquote><cite>THE MAPLE DOMINION APPROACH</cite></div>
  </div></section>
  <section class="section container">
    <div class="head-row"><div><p class="eyebrow">The Fix Library</p><h2>Start with the problem.<br>Not a service catalogue.</h2></div><a class="text-link" href="#/fix-library">All 10 practical fixes ${arrow}</a></div>
    <div class="fix-grid">${[fixes[6], fixes[1], fixes[4]].map(fixCard).join('')}</div>
  </section>
  ${ctaBand()}`;
}
function businessIntelligence() {
  return `<div class="container page-intro">${crumb('Business Intelligence')}<p class="eyebrow">Business intelligence</p><h1>See what’s really happening in your business.</h1><p class="lead">We bring your data together, make sure the numbers agree and turn them into clear dashboards and insight, so decisions are based on evidence, not guesswork.</p></div>
  <section class="section container"><p class="eyebrow">What we deliver</p><h2>From raw data to a clear decision.</h2>
    <div class="cap-list" style="margin-top:40px">
      <div><h3>Dashboards</h3><p>One place to see performance at a glance, updated and easy to read.</p></div>
      <div><h3>Reporting</h3><p>Reliable weekly, monthly and board reports that no longer take days to prepare.</p></div>
      <div><h3>KPI frameworks</h3><p>The handful of measures that matter, clearly defined and owned.</p></div>
      <div><h3>Data preparation</h3><p>Cleaning and joining data from different systems so the numbers agree.</p></div>
      <div><h3>Analysis &amp; insight</h3><p>Focused answers to specific questions: what’s driving profit, cost or growth.</p></div>
      <div><h3>Forecasting</h3><p>Use your history to plan ahead for demand, cash and capacity.</p></div>
    </div></section>
  <section class="section warm"><div class="container"><p class="eyebrow">Where it helps</p><h2>Analytics for every part of the business.</h2>
    <div class="grid3" style="margin-top:40px">
      <div class="svc"><h3>Sales &amp; customers</h3><p>Know which products, customers and channels are really profitable.</p></div>
      <div class="svc"><h3>Finance</h3><p>Margins, cash flow and spending, visible without waiting for month-end.</p></div>
      <div class="svc feature"><h3>Supply chain</h3><p>Inventory, suppliers, lead times and demand, so you stock the right things at the right time.</p></div>
      <div class="svc"><h3>Operations</h3><p>Spot bottlenecks, delays and waste before they become costly.</p></div>
      <div class="svc"><h3>Marketing</h3><p>See which campaigns bring customers, not just clicks.</p></div>
      <div class="svc"><h3>People</h3><p>Headcount, productivity and turnover, understood in context.</p></div>
    </div></div></section>
  ${ctaBand()}`;
}
function software() {
  return `<div class="container page-intro">${crumb('Software Development')}<p class="eyebrow">Software development</p><h1>From your idea to a finished product.</h1><p class="lead">Whatever you need built, whether a customer-facing app, a system to run your business or an entirely new product, we take it from first sketch to launch.</p></div>
  <section class="section container"><p class="eyebrow">What we build</p><h2>If it can be built, we can build it.</h2>
    <div class="cap-list" style="margin-top:40px">
      <div><h3>Web applications</h3><p>Browser-based apps for your customers, partners or team.</p></div>
      <div><h3>Mobile apps</h3><p>Apps for iPhone and Android that people actually want to use.</p></div>
      <div><h3>Websites</h3><p>Clear, fast business websites that bring in enquiries.</p></div>
      <div><h3>Customer portals</h3><p>Give clients a secure place to book, order or see their information.</p></div>
      <div><h3>Business systems</h3><p>Custom tools built around exactly how your business operates.</p></div>
      <div><h3>New products</h3><p>Turn a business idea into a product you can launch and sell.</p></div>
    </div></section>
  <section class="section warm"><div class="container"><p class="eyebrow">Idea to launch</p><h2>Four stages. No surprises.</h2>
    <div class="steps">
      <div class="step"><small>01</small><h3>Idea</h3><p>We shape your idea into a clear plan: who it’s for, what it must do and what can wait.</p></div>
      <div class="step"><small>02</small><h3>Design</h3><p>You see and approve screens and flows before any code is written.</p></div>
      <div class="step"><small>03</small><h3>Build</h3><p>Built and tested in stages, with working versions for you to try along the way.</p></div>
      <div class="step"><small>04</small><h3>Launch</h3><p>Go live with support, documentation and a clear plan for what comes next.</p></div>
    </div></div></section>
  <section class="section container"><p class="eyebrow">Built by Maple Dominion</p><h2>We build our own products, too.</h2>
    <div class="grid2" style="margin-top:40px">${productCards()}</div></section>
  ${ctaBand()}`;
}
function training() {
  return `<div class="container page-intro">${crumb('Training')}<p class="eyebrow">Training</p><h1>Data skills your team will actually use.</h1><p class="lead">Practical, hands-on training in the analytics tools and techniques your business relies on, from spreadsheet basics to advanced analytics, using examples from your own work.</p></div>
  <section class="section container"><p class="eyebrow">Tools we teach</p><h2>Whatever your team works in.</h2>
    <div class="chips" style="margin-top:34px">${['Excel', 'Power Query', 'Power Pivot', 'VBA &amp; Macros', 'Google Sheets', 'SQL', 'Power BI', 'DAX', 'Tableau', 'Looker Studio', 'Qlik Sense', 'Alteryx', 'KNIME', 'Python', 'R', 'SAS', 'SPSS', 'Microsoft Fabric', 'Snowflake', 'Databricks', 'SAP Analytics'].map(t => `<span>${t}</span>`).join('')}</div></section>
  <section class="section warm"><div class="container"><p class="eyebrow">Topics</p><h2>Skills, not just software.</h2>
    <div class="grid3" style="margin-top:40px">
      <div class="svc"><h3>Data analysis</h3><p>Cleaning, exploring and summarising data to answer real questions.</p></div>
      <div class="svc"><h3>Dashboards &amp; visualisation</h3><p>Design charts and dashboards that people understand at a glance.</p></div>
      <div class="svc"><h3>SQL &amp; databases</h3><p>Query, join and shape data straight from the source.</p></div>
      <div class="svc feature"><h3>Supply chain analytics</h3><p>Inventory, demand planning, supplier performance and logistics.</p></div>
      <div class="svc"><h3>Financial analytics</h3><p>Budgeting, forecasting, profitability and financial modelling.</p></div>
      <div class="svc"><h3>Data for leaders</h3><p>Read dashboards critically, choose the right KPIs and ask better questions.</p></div>
    </div></div></section>
  <section class="section container"><p class="eyebrow">Formats</p><h2>Training that fits your team.</h2>
    <div class="cap-list" style="margin-top:40px">
      <div><h3>Team workshops</h3><p>Half-day or full-day sessions, on-site or online, built on your data.</p></div>
      <div><h3>One-to-one coaching</h3><p>Focused support for the person who owns your reporting or analysis.</p></div>
      <div><h3>Training programmes</h3><p>Multi-week learning paths to build lasting skills across a department.</p></div>
    </div></section>
  ${ctaBand()}`;
}
function healthCheck() {
  return `<div class="container page-intro">${crumb('10-Minute Health Check')}<p class="eyebrow">A small check. A useful plan.</p><h1>How well does your business use its data?</h1><p class="lead">Ten questions about your numbers, your tools and your team. Get a score for each area, your top three priorities and a clear next step.</p></div>
  <section class="section container"><div class="quiz-wrap">
    <div class="quiz-side"><p class="eyebrow">What it covers</p><ul>
      <li><b>01</b>Visibility: can you see your numbers?</li>
      <li><b>02</b>Trust: do the numbers agree?</li>
      <li><b>03</b>Decisions: is data used when it matters?</li>
      <li><b>04</b>Tools: does your software fit?</li>
      <li><b>05</b>Skills: can your team work with data?</li>
    </ul><p style="margin-top:22px">Your answers stay in this browser tab. Nothing is sent or stored, and no email is needed.</p></div>
    <div class="quiz" id="quiz-area" aria-live="polite"></div>
  </div></section>`;
}
function computeQuizResult() {
  const pts = quizAnswers.map(i => 3 - i);
  const total = Math.round(pts.reduce((a, b) => a + b, 0) / (QUIZ.length * 3) * 100);
  const areaScore = {};
  Object.keys(AREAS).forEach(k => {
    const idx = QUIZ.map((q, i) => q.area === k ? i : -1).filter(i => i >= 0);
    areaScore[k] = Math.round(idx.reduce((s, i) => s + pts[i], 0) / (idx.length * 3) * 100);
  });
  const weakest = Object.keys(areaScore).sort((a, b) => areaScore[a] - areaScore[b])[0];
  const prios = QUIZ.map((q, i) => ({ q, p: pts[i], i })).filter(x => x.p < 3).sort((a, b) => a.p - b.p || a.i - b.i).slice(0, 3);
  const verdict = total >= 80 ? 'Strong foundations. Fine-tuning will pay off.' : total >= 55 ? 'Good start, with clear room to improve.' : total >= 30 ? 'Real gaps that are likely costing time and money.' : 'Significant gaps. The upside of fixing them is large.';
  return { total, areaScore, weakest, prios, verdict, date: new Date().toLocaleDateString('en-CA') };
}
function quizReportLines(r) {
  return ['MAPLE DOMINION CONSULTING INC.', '10-MINUTE HEALTH CHECK', `Date: ${r.date}`, `Overall score: ${r.total}/100`, r.verdict, 'This is a self-reported planning aid, not an audit or certification. Your answers were not sent or stored by this website.', '', `Business intelligence: ${r.areaScore.bi}/100`, `Software: ${r.areaScore.sw}/100`, `Team skills: ${r.areaScore.tr}/100`, '', ...r.prios.flatMap((x, i) => [`${i + 1}. ${x.q.fix}`, x.q.tip, '']), `Start with: ${AREAS[r.weakest]}`, `Next step: consider a free 30-minute first call to discuss your results.`, 'Contact: contact@mapledominionconsult.com'];
}
function renderQuiz() {
  const area = $('#quiz-area'); if (!area) return;
  if (quizDone) return renderQuizResults(area);
  const item = QUIZ[quizStep];
  area.innerHTML = `<div class="card-meta"><span>Question ${quizStep + 1} of ${QUIZ.length}</span><span>${AREAS[item.area]}</span></div>
    <div class="progress" role="progressbar" aria-label="Health Check progress" aria-valuemin="0" aria-valuemax="${QUIZ.length}" aria-valuenow="${quizStep}"><i style="width:${quizStep / QUIZ.length * 100}%"></i></div>
    <h2 tabindex="-1" id="quiz-heading">${escape(item.q)}</h2>
    <p class="q-why">${escape(item.why)}</p>
    <div>${item.a.map((t, i) => `<button type="button" class="answer${quizAnswers[quizStep] === i ? ' sel' : ''}" data-answer="${i}" aria-pressed="${quizAnswers[quizStep] === i}">${escape(t)}</button>`).join('')}</div>
    <div class="quiz-nav"><button type="button" class="linkbtn" data-quiz-back ${quizStep === 0 ? 'disabled' : ''}>← Back</button><span>About 1 minute per question</span></div>`;
}
function renderQuizResults(area) {
  const r = quizResult || computeQuizResult(); quizResult = r;
  area.innerHTML = `<div class="card-meta"><span>Your results</span><span>${r.date}</span></div>
    <div style="display:flex;align-items:flex-end;gap:18px;margin-top:26px"><span class="score-big">${r.total}</span><span style="padding-bottom:10px;color:var(--muted)">/ 100</span></div>
    <p class="q-why" style="margin-top:10px">${r.verdict}</p>
    <div class="bars">${Object.keys(AREAS).map(k => `<div class="bar"><span>${AREAS[k]}</span><div><i style="width:${r.areaScore[k]}%"></i></div><b>${r.areaScore[k]}</b></div>`).join('')}</div>
    <p class="eyebrow" style="margin-top:34px">Your top priorities</p>
    ${r.prios.length ? r.prios.map(x => `<div class="prio"><small>${AREAS[x.q.area]}</small><h3>${escape(x.q.fix)}</h3><p>${escape(x.q.tip)}</p></div>`).join('') : '<div class="prio"><h3>No urgent gaps found</h3><p>A short review could still uncover new opportunities.</p></div>'}
    <div class="result-actions">
      <a class="button" href="${LINKS[r.weakest]}">Start with ${AREAS[r.weakest].toLowerCase()} ${arrow}</a>
      <a class="button ghost" href="#/contact">Discuss my results ${arrow}</a>
      <button type="button" class="button ghost" id="download-report" data-download-results>${icon('download', 16)} Download my results</button>
      <button type="button" class="linkbtn" data-quiz-retake>Retake</button>
    </div>
    <p class="small-text muted" style="margin-top:16px">A self-reported planning aid, not an audit or certification. Your answers were not sent or stored.</p>`;
}
function aboutPage() {
  return `<div class="container page-intro">${crumb('About')}<p class="eyebrow">About Maple Dominion</p><h1>Direct answers. Practical results.</h1><p class="lead">Maple Dominion Consulting is an independent consultancy based in Ontario. We help small and mid-sized businesses understand their data, build the software they need and train their teams to get more from both.</p></div>
  <section class="section container"><div class="principles">
      <div><svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg><h3>Direct access</h3><p>You work with the people doing the work, not an account manager.</p></div>
      <div><svg class="ico" viewBox="0 0 24 24"><path d="M4 5h7v14H4zM13 5h7v14h-7z"/></svg><h3>Plain language</h3><p>Clear explanations and a reason behind every recommendation.</p></div>
      <div><svg class="ico" viewBox="0 0 24 24"><rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/></svg><h3>A written finish line</h3><p>Scope and deliverables agreed before work begins.</p></div>
      <div><svg class="ico" viewBox="0 0 24 24"><path d="M5 19c8 0 14-6 14-14-8 0-14 6-14 14zM5 19l7-7"/></svg><h3>You stay in control</h3><p>You own what we build, and your team learns how to use it.</p></div>
    </div>
    <div class="quote"><blockquote>“If a simple solution will do, we’ll recommend it. If something isn’t worth building, we’ll tell you.”</blockquote><cite>THE MAPLE DOMINION APPROACH</cite></div>
  </section>${ctaBand()}`;
}
function fixLibrary() {
  return `<div class="container page-intro">${crumb('Fix Library')}<p class="eyebrow">Useful before we talk</p><h1>A fix for the problem.<br>Not another article to read.</h1><p class="lead">Find the symptoms. Try a sensible first step. Know the likely cost and when to stop doing it yourself.</p>
  <div class="library-search"><label for="fix-search" class="sr-only">Search problems, symptoms or tools</label>${icon('search', 24)}<input id="fix-search" type="search" value="${escape(libraryQuery)}" placeholder="Try ‘Excel’, ‘email’ or ‘files’…" autocomplete="off"><button type="button" class="text-link" id="clear-search">Clear</button></div>
  <div class="filter-chips" role="group" aria-label="Filter by problem">${['All problems', ...libraryCategories].map(c => `<button type="button" data-category="${escape(c)}" aria-pressed="${libraryCategory === c}">${escape(c)}</button>`).join('')}</div></div>
  <section class="container" style="padding-bottom:90px"><div id="library-count" class="library-count" role="status"></div><div id="library-grid" class="fix-grid"></div>
  <div class="library-bottom"><p class="muted" style="font-size:14px">Every fix includes an ungated checklist. Cost allowances are planning estimates, not vendor prices or approved consulting rates.</p><a href="#/question" class="text-link">Can’t find your problem? Ask a question ${arrow}</a></div></section>`;
}
function updateLibrary() {
  const found = searchFixes(libraryQuery, libraryCategory);
  const count = $('#library-count'), grid = $('#library-grid');
  if (!count || !grid) return;
  count.textContent = `${found.length} practical ${found.length === 1 ? 'fix' : 'fixes'} · Last editorial review: 28 October 2026`;
  grid.innerHTML = found.length ? found.map(fixCard).join('') : `<div class="empty-state"><h2>No exact match. Still a useful next step.</h2><p class="muted">Try a shorter search or another problem category.</p><button type="button" id="reset-library" class="button ghost">Show all fixes</button></div>`;
}
function fixArticle(f) {
  return `<div class="container page-intro"><p class="crumb"><a href="#/">Home</a> / <a href="#/fix-library">Fix Library</a> / ${escape(f.category)}</p><span class="tag">${escape(f.category)}</span><h1 style="margin-top:18px">${escape(f.title)}</h1><p class="lead">${escape(f.short)}</p><p class="muted small-text">Editorial review: 28 October 2026 · General guidance, not an audit or incident-response service</p></div>
  <section class="section container" style="padding-top:10px"><div class="article-layout"><div>
    <section><h2>Does this sound familiar?</h2><ul class="symptom-list">${f.symptoms.map(s => `<li>${escape(s)}</li>`).join('')}</ul></section>
    <section class="first-action${f.urgent ? ' urgent' : ''}"><p class="eyebrow">${f.urgent ? 'If this is happening now' : 'Start here'}</p><h2 style="margin-top:0">Your immediate action</h2><p>${escape(f.immediate)}</p></section>
    <section><h2>A practical next sequence</h2><ol class="numbered-list">${f.steps.map(s => `<li>${escape(s)}</li>`).join('')}</ol></section>
    <section><h2>When to call someone</h2><p>${escape(f.when)}</p></section>
    ${f.source ? `<section><h2>Check the provider’s current guidance</h2><p><a class="text-link" href="${escape(f.source)}" target="_blank" rel="noopener noreferrer">${escape(f.sourceLabel)} ${arrow}<span class="sr-only"> (opens in a new tab)</span></a></p><p class="muted small-text">Provider features and licence terms can change. Confirm the controls in your own account.</p></section>` : ''}
  </div><aside>
    <div class="side-card"><p class="eyebrow">The cost question</p><h3>What might it take?</h3><p>${escape(f.cost)}</p><p class="muted small-text">Planning allowances only. Internal time is not a fee quote. Vendor terms, data volume and licences can change the cost.</p><p><a href="#/pricing" class="text-link">See draft engagement ranges ${arrow}</a></p></div>
    <div class="side-card"><p class="eyebrow">Take this with you</p><h3>A small working checklist.</h3>${checksList(f.template)}<button type="button" class="button ghost" data-download-fix="${f.id}">${icon('download', 16)} Download checklist</button><p class="small-text muted">Plain text. Free. No email needed.</p></div>
  </aside></div>
  <div class="article-end"><span>Know enough to try the first step?<br><strong>Good. That is the point.</strong></span>${button('Ask one specific question', '#/question', true)}</div>
  </section>`;
}
function serviceCardDetailed(s) {
  return `<article id="service-${s.id}" class="price${s.id === 'fix-sprint' ? ' accent-card' : ''}"><span class="tag">Proposed range</span><h3 style="margin-top:14px">${escape(s.name)}</h3><p class="muted">${escape(s.subtitle)}</p><div class="amount">${price(s)}</div><small class="muted">${escape(s.period)}</small><p class="time-label">${icon('clock', 15)} ${escape(s.time)}</p><p>${escape(s.best)}</p><h4>Included</h4>${checksList(s.includes)}<details><summary>Boundaries &amp; exclusions</summary><p>${escape(s.boundary)}</p>${plainList(s.excludes)}</details><p><a href="#/contact?engagement=${s.id}" class="text-link">Ask about the scope ${arrow}</a></p></article>`;
}
function pricingPage() {
  return `<div class="container page-intro">${crumb('Pricing')}<p class="eyebrow">Straight pricing</p><h1>An honest starting point.<br>Not a surprise invoice.</h1><p class="lead">See the likely shape of the work before a conversation. These are proposed CAD planning ranges for owner approval — not published offers or a formal quote. A written scope sets the actual fee.</p></div>
  <section class="container"><div class="picker-layout">
    <div class="picker-card"><p class="eyebrow">The engagement picker</p><h2>What kind of help fits?</h2><p class="muted" style="font-size:14px">Three choices. A starting point you can question.</p>
    <form id="engagement-picker" class="form"><label for="picker-team">Business size</label><select id="picker-team" name="team">${questions[0].options.map(([v, l]) => `<option value="${escape(v)}"${picker.team === v ? ' selected' : ''}>${escape(l)}</option>`).join('')}</select>
    <label for="picker-pain">The problem</label><select id="picker-pain" name="pain">${questions[1].options.map(([v, l]) => `<option value="${escape(v)}"${picker.pain === v ? ' selected' : ''}>${escape(l)}</option>`).join('')}</select>
    <label for="picker-urgency">How soon do you need a next step?</label><select id="picker-urgency" name="urgency"><option value="flexible"${picker.urgency === 'flexible' ? ' selected' : ''}>Flexible — I want a sensible plan</option><option value="week"${picker.urgency === 'week' ? ' selected' : ''}>I’m hoping to start this week</option><option value="today"${picker.urgency === 'today' ? ' selected' : ''}>The business cannot wait today</option></select>
    <button class="button" type="submit">Find my starting point ${arrow}</button></form></div>
    <div id="picker-result" class="picker-output" aria-live="polite">${recommendationHTML(recommend(picker))}</div>
  </div></section>
  <section class="section container"><p class="eyebrow">The scope is part of the price</p><h2>Four ways to make progress.</h2><p class="intro">A written scope sets the actual fee, deliverables, access needs and start date. No checkout. No automatic commitment.</p>
    <div class="prices" style="margin-top:36px">${services.map(serviceCardDetailed).join('')}</div>${notice()}</section>
  ${ctaBand()}`;
}
function fixLogPage() {
  const rules = [
    ['What every entry needs', 'A date; before state; scope and exclusions; work performed; measured result and limits; time to fix; actual cost band; and a redacted artifact or permissioned quote.'],
    ['What “verified” will mean', 'Checked against retained, authorised evidence — not an independent certification. Named references and client details remain private unless the client has expressly agreed otherwise.'],
    ['How it stays honest', 'Review monthly, explain the measurement, label limitations and record material corrections. No invented reviews, logos, savings or response-time claims.']
  ];
  return `<div class="container page-intro">${crumb('Verified Fix Log')}<p class="eyebrow">Evidence before adjectives</p><h1>Show the fix.<br>Keep the receipts.</h1><p class="lead">An anonymised, dated record of what changed, what it cost and what the result actually showed. This is where permissioned client outcomes will go.</p></div>
  <section class="section container" style="padding-top:10px">
    <div class="log"><div><span class="tag">The verified fix log</span><h2 style="margin-top:16px">Proof should come<br>with the working.</h2><p>A useful outcome needs a before, an after and something you can inspect. Not a stock quote with five stars.</p></div>
    <div class="log-record"><div class="record-head"><span><span class="record-dot"></span>Evidence before endorsement</span><span aria-hidden="true">↗</span></div><dl><div><dt>Before</dt><dd>The original problem, in plain English.</dd></div><div><dt>The fix</dt><dd>What changed, and what stayed out of scope.</dd></div><div><dt>After</dt><dd>A dated result, with the limits attached.</dd></div><div><dt>Evidence</dt><dd>A permissioned, redacted artifact or quote.</dd></div></dl></div></div>
    <div class="honest-empty"><div class="empty-count">0<span>Verified entries published</span></div><div><h2>No borrowed proof. No made-up wins.</h2><p>No client evidence has been supplied for this preview. I have not turned hypothetical examples, product ownership or routine development activity into “verified” consulting outcomes.</p><p>The log is designed for a monthly review. A record appears only after the result, redaction and publication permission have been checked.</p></div></div>
    <div class="grid3" style="margin-top:26px">${rules.map(([t, p]) => `<div class="svc"><h3>${escape(t)}</h3><p>${escape(p)}</p></div>`).join('')}</div>
    <p style="margin-top:32px"><button type="button" class="button ghost" id="fix-log-template">${icon('download', 16)} Download the publishing template</button></p>
  </section>${ctaBand()}`;
}
function productsPage(detail = false) {
  return `<div class="container page-intro">${crumb(detail ? 'Cart Compare' : 'Products')}<p class="eyebrow">Built by Maple Dominion</p><h1>Build something useful.<br>Then make it usable.</h1><p class="lead">Maple Dominion owns Yere and Cart Compare. They show the same product thinking brought to client work: understand the problem, keep the useful parts and make the next step clear.</p></div>
  <section class="section container" style="padding-top:10px"><div class="grid2">${productCards()}</div>
  <p class="product-proof-note">Product ownership is evidence of building products — not a substitute for a client case study, independent assurance or guaranteed business results.</p>
  ${detail ? `<div class="simple-callout" style="margin-top:34px"><div><h2>About Cart Compare</h2><p>A straightforward price-comparison tool for everyday buying decisions. A public website, product logo and supported-market details have not been supplied, so this page does not claim availability, retailer coverage or savings.</p></div><a class="button" href="mailto:contact@mapledominionconsult.com?subject=Cart%20Compare%20enquiry">Ask about Cart Compare ${arrow}</a></div>` : ''}
  </section>${ctaBand()}`;
}
function notFitPage() {
  const pairs = [
    ['You need a 24/7 helpdesk.', 'I’m one person, not a staffed support desk.', 'Look for a managed-service provider with a written response SLA and coverage that matches your hours.'],
    ['You need enterprise compliance assurance.', 'A practical review is not a regulated audit or certification.', 'Use a qualified compliance, legal or security specialist for the specific framework and jurisdiction.'],
    ['You need an incident-response team now.', 'This inbox is not an emergency containment channel.', 'Use your existing provider or an incident-response specialist. For payment fraud, call your bank through a known number.'],
    ['You need a full-time internal IT person.', 'Fractional help does not replace daily, embedded ownership.', 'Consider a permanent hire or a staffed contract role with the capacity you need.'],
    ['The only goal is the cheapest hourly rate.', 'I scope an outcome and a handoff, not a race to the lowest hour.', 'A clearly bounded task marketplace or your existing vendor may be better for a price-only purchase.'],
    ['You want unnecessary complexity — or unlimited scope.', 'I will not recommend a new tool just to make the project bigger.', 'Agree the real business need and a written finish line first. If that is not welcome, we are unlikely to fit.']
  ];
  return `<div class="container page-intro">${crumb('When we’re not a fit')}<p class="eyebrow">A useful no is still useful</p><h1>You don’t need to hire me<br>to get a straight answer.</h1><p class="lead">The right kind of help matters more than winning the work. Here are situations where another route is more sensible.</p></div>
  <section class="section container" style="padding-top:10px"><div class="fit-list">${pairs.map(([a, b, c], i) => `<article><span class="fit-index">0${i + 1}</span><div><h3>${escape(a)}</h3><p>${escape(b)}</p></div><div><p class="eyebrow">A better route</p><p>${escape(c)}</p></div></article>`).join('')}</div>
  <div class="simple-callout" style="margin-top:40px"><div><h2>Not sure which route fits?</h2><p>Describe one problem without passwords or client details. A referral can be the right result.</p></div>${button('Ask a tech question', '#/question')}</div></section>`;
}
function contactPage(question = false, engagement = '') {
  const sel = serviceById(engagement);
  const kind = question ? '15-minute tech question' : 'Free 30-minute first call';
  const serviceChoices = ['Business intelligence', 'Software development', 'Training', 'Not sure yet'];
  return `<div class="container page-intro">${crumb(question ? '15-Minute Tech Question' : 'Contact')}<p class="eyebrow">${question ? 'One question. A useful next step.' : 'A real person, not a ticket queue'}</p><h1>${question ? 'Bring the problem.<br>Leave out the sales pitch.' : 'Let’s make the next step a useful one.'}</h1><p class="lead">${question ? 'Describe one specific technology problem — without passwords or client details. You’ll get an answer, a next step or a referral, not a sales pitch.' : 'Tell us briefly what you’re trying to solve. We’ll reply within one business day with clear next steps. The first 30-minute call is free.'}</p></div>
  <section class="section container"><div class="contact-grid">
    <form class="form contact-form" id="contact-form" data-kind="${escape(kind)}">
      <label for="cf-name">Your name <span class="muted">(optional)</span><input id="cf-name" name="name" autocomplete="name" maxlength="100"></label>
      <label for="cf-email">Reply email <span class="muted">(optional)</span><input id="cf-email" name="email" type="email" autocomplete="email" maxlength="160"></label>
      <label for="cf-company">Business name <span class="muted">(optional)</span><input id="cf-company" name="company" autocomplete="organization" maxlength="160"></label>
      ${question ? '' : `<label for="cf-service">What do you need help with?<select id="cf-service" name="service">${sel ? `<option value="${escape(sel.name)}" selected>${escape(sel.name)}</option>` : ''}${serviceChoices.map(s => `<option value="${s}"${sel && sel.name === s ? ' selected' : ''}>${s}</option>`).join('')}</select></label>`}
      <label for="cf-message">${question ? 'What is the one question?' : 'What are you trying to solve?'} <span class="muted">(required)</span><textarea id="cf-message" name="message" required minlength="10" maxlength="1800" rows="6" placeholder="What is happening, what have you tried, and what would a useful outcome look like?"></textarea></label>
      <label class="consent"><input type="checkbox" name="safe" required><span>I have left out passwords, access codes, client identifiers and confidential documents.</span></label>
      <button class="button" type="submit">${question ? 'Prepare my email request' : 'Prepare my email'} ${arrow}</button>
      <p class="form-note">This opens a draft in your email app. Nothing is sent or booked until you send it. This website does not receive the form. No mailing-list subscription. Please leave out passwords and confidential files.</p>
      <div class="draft-fallback" hidden><p><strong>Email draft prepared — not sent.</strong> If your email app did not open, download the request or copy it into an email to <a href="mailto:${COMPANY.email}">${COMPANY.email}</a>.</p><button type="button" class="text-link download-request">Download my request (.txt) ${arrow}</button></div>
    </form>
    <div class="side-panel"><h3>${question ? 'One question is enough.' : 'No perfect brief needed.'}</h3><p>A little context is enough to start. We’ll tell you honestly whether we’re the right fit.</p><dl><dt>Email</dt><dd><a href="mailto:contact@mapledominionconsult.com">contact@mapledominionconsult.com</a></dd><dt>Based in</dt><dd>Ontario, Canada</dd><dt>Reply</dt><dd>Within one business day</dd></dl></div>
  </div></section>`;
}
function trustPage() {
  return `<div class="container page-intro">${crumb('Privacy')}<p class="eyebrow">Privacy &amp; data handling</p><h1>Your data is not the product.</h1></div>
  <section class="section container prose" style="padding-top:10px">
    <h2>On this website</h2>
    <p>The Health Check runs entirely in your browser. Your answers are not sent anywhere or stored. The contact form only opens a draft in your own email app.</p>
    <p>A shared results link (from an earlier version of the check) contains only a score, three priority identifiers, a recommended route and a date in its URL. It excludes raw answers, names, emails and free text — but anyone who receives it can read and edit that snapshot, so do not treat it as private or tamper-proof.</p>
    <h2>During a project</h2>
    <p>We ask only for the access we need, agree it in writing and work on copies or read-only connections wherever possible. Training uses cleaned or anonymised examples.</p>
    <h2>When a project ends</h2>
    <p>Access is removed and working copies are deleted, confirmed in writing. We’re happy to sign your confidentiality agreement.</p>
    <h2 id="insurance-note">Insurance</h2>
    <p>Insurance details have not been provided for this website. No coverage, insurer, insured amount or certification is claimed. Ask for current documentation and confirm that the specific engagement is covered before relying on it.</p>
    <h2>Questions</h2>
    <p>Write to <a href="mailto:contact@mapledominionconsult.com">contact@mapledominionconsult.com</a>.</p>
  </section>`;
}
function sharedReportPage(r) {
  return `<div class="container page-intro">${crumb('Your results')}<p class="eyebrow">${r.shared ? 'A shared snapshot, not a new assessment' : 'Your practical next steps'}</p><h1>A clearer place<br>to start.</h1></div>
  <section class="section container" style="padding-top:10px"><div class="quiz" style="max-width:720px">
    <div class="card-meta"><span>Your results</span><span>${escape(r.created)}</span></div>
    <div style="display:flex;align-items:flex-end;gap:18px;margin-top:26px"><span class="score-big">${r.score}</span><span style="padding-bottom:10px;color:var(--muted)">/ 100</span></div>
    <p class="q-why" style="margin-top:10px">${escape(r.band)}</p>
    <p class="eyebrow" style="margin-top:30px">Your top priorities</p>
    ${r.priorities.map(w => `<div class="prio"><h3>${escape(w.title)}</h3><p>${escape(w.verb)} · ${escape(w.time)} · ${escape(w.cost)}</p>${plainList(w.steps || [])}</div>`).join('')}
    <div class="route-box" style="margin-top:24px"><span class="route-label">Next step: ${escape(r.recommendation.title)}</span><p>${escape(r.recommendation.note)}</p><p style="margin-top:8px">${escape(r.recommendation.turnaround)}</p></div>
    <p class="score-explainer muted small-text" style="margin-top:18px">This shared link is an editable snapshot — anyone with the link can read and edit it. It contains no raw answers, names or emails. Refreshing does not change it, and it is not a stored result.</p>
    <div class="result-actions">
      <button type="button" class="button" id="download-report">${icon('download', 16)} Download my results</button>
      <button type="button" class="button ghost" id="share-report">Copy results link</button>
      <a class="linkbtn" href="#/health-check">Retake the Health Check</a>
    </div>
  </div></section>`;
}
const notFound = (msg = 'This page doesn’t exist.') => `<div class="container page-intro">${crumb('Not found')}<p class="eyebrow">404</p><h1>That page took a detour.</h1><p class="lead">${escape(msg)}</p><p>${button('Back to the homepage', '#/')}</p></div>`;

/* ---------- Downloads ---------- */
function fixChecklistText(f) {
  return [`${f.title}`, `${f.category} · Maple Dominion Fix Library`, '', 'Does this sound familiar?', ...f.symptoms.map(s => `- ${s}`), '', 'Immediate action', f.immediate, '', 'A practical next sequence', ...f.steps.map((s, i) => `${i + 1}. ${s}`), '', 'Working checklist', ...f.template.map(s => `- ${s}`), '', `Cost planning allowance: ${f.cost}`, `When to call someone: ${f.when}`, '', 'Maple Dominion Consulting Inc. · contact@mapledominionconsult.com'].join('\n');
}
function fixLogTemplateText() {
  return ['VERIFIED FIX LOG — PUBLISHING TEMPLATE', 'Maple Dominion Consulting Inc.', '', 'Entry date:', 'Client permission to publish (yes/no, scope of redaction):', '', 'BEFORE', 'The original problem, in plain English:', '', 'SCOPE & EXCLUSIONS', 'What was agreed, and what stayed out of scope:', '', 'THE FIX', 'Work performed:', '', 'AFTER', 'Dated, measured result and its limits:', '', 'Evidence:', 'Redacted artifact, screenshot, export or permissioned quote attached:', '', 'Time to fix:', 'Actual cost band (proposed range vs actual):', '', 'Corrections:', 'Record material corrections here; do not silently edit published entries.'].join('\n');
}

/* ---------- Router ---------- */
function closeMenu() {
  const nav = $('#primary-nav'), toggle = $('.menu-toggle');
  if (nav) nav.classList.remove('open');
  if (toggle) { toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open navigation'); }
}
function navigate() {
  closeMenu();
  const raw = location.hash.slice(1) || '/';
  const [path, query = ''] = raw.split('?');
  const p = new URLSearchParams(query);
  let html, title = 'Business intelligence, software development and training';
  if (path === '/') { html = home(); title = 'Know your numbers. Build what’s next.'; }
  else if (path === '/business-intelligence') { html = businessIntelligence(); title = 'Business intelligence'; }
  else if (path === '/software') { html = software(); title = 'Software development'; }
  else if (path === '/training') { html = training(); title = 'Training'; }
  else if (path === '/health-check' || path === '/tech-check') { html = healthCheck(); title = 'The 10-Minute Health Check'; }
  else if (path === '/about') { html = aboutPage(); title = 'About'; }
  else if (path === '/fix-library') { html = fixLibrary(); title = 'The Fix Library'; }
  else if (path.startsWith('/fix-library/')) { const f = fixes.find(f => '/fix-library/' + f.id === path); html = f ? fixArticle(f) : notFound(); title = f ? f.title : 'Fix not found'; }
  else if (path === '/pricing') { html = pricingPage(); title = 'Straight pricing'; }
  else if (path === '/not-a-fit') { html = notFitPage(); title = 'When we’re not a fit'; }
  else if (path === '/fix-log') { html = fixLogPage(); title = 'The Verified Fix Log'; }
  else if (path === '/products' || path === '/products/cart-compare') { html = productsPage(path.endsWith('/cart-compare')); title = 'Products built by Maple Dominion'; }
  else if (path === '/contact' || path === '/question') { html = contactPage(path === '/question', p.get('engagement') || ''); title = path === '/question' ? 'The 15-Minute Tech Question' : 'Contact'; }
  else if (path === '/privacy' || path === '/trust' || path === '/trust/insurance') { html = trustPage(); title = 'Privacy & data handling'; }
  else if (path === '/report') { sharedReport = parseSharedReport(query); html = sharedReport ? sharedReportPage(sharedReport) : notFound('This results link is incomplete or invalid.'); title = 'Your Health Check results'; }
  else html = notFound();
  main.innerHTML = html;
  document.title = `${title} · Maple Dominion Consulting Inc.`;
  document.querySelectorAll('#primary-nav a').forEach(a => {
    const href = a.getAttribute('href');
    const on = href === '#' + path || (path === '/tech-check' && href === '#/health-check') || (path.startsWith('/fix-library/') && href === '#/fix-library');
    a.classList.toggle('current', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  if (path === '/fix-library') updateLibrary();
  if (path === '/health-check' || path === '/tech-check') renderQuiz();
  window.scrollTo({ top: 0, behavior: 'instant' });
  main.focus({ preventScroll: true });
  if (path === '/trust/insurance') $('#insurance-note')?.scrollIntoView();
  if (path === '/pricing' && serviceById(p.get('engagement'))) $('#service-' + p.get('engagement'))?.scrollIntoView({ block: 'center' });
}

/* ---------- Events ---------- */
document.addEventListener('click', async event => {
  const target = event.target.closest('button,a'); if (!target) return;
  if (target.matches('.skip-link')) { event.preventDefault(); main.focus(); return; }
  if (target.matches('.menu-toggle')) {
    const nav = $('#primary-nav'); const open = target.getAttribute('aria-expanded') === 'true';
    nav.classList.toggle('open', !open);
    target.setAttribute('aria-expanded', String(!open));
    target.setAttribute('aria-label', open ? 'Open navigation' : 'Close navigation');
    return;
  }
  if (target.closest('#primary-nav')) { closeMenu(); if (target.getAttribute('href') === location.hash) main.focus(); }
  if (target.matches('[data-answer]')) {
    quizAnswers[quizStep] = +target.dataset.answer;
    if (quizStep < QUIZ.length - 1) quizStep++; else { quizDone = true; quizResult = computeQuizResult(); }
    renderQuiz();
    const heading = $('#quiz-heading') || $('.score-big'); heading?.focus?.();
    return;
  }
  if (target.matches('[data-quiz-back]')) { if (quizStep > 0) { quizStep--; renderQuiz(); } return; }
  if (target.matches('[data-quiz-retake]')) { quizAnswers.fill(null); quizStep = 0; quizDone = false; quizResult = null; renderQuiz(); return; }
  if (target.matches('[data-download-results]')) { if (quizResult) { downloadPDF(quizReportLines(quizResult), 'maple-dominion-health-check-results.pdf'); status('Results downloaded.'); } return; }
  if (target.dataset.category) { libraryCategory = target.dataset.category; document.querySelectorAll('[data-category]').forEach(b => b.setAttribute('aria-pressed', String(b === target))); updateLibrary(); return; }
  if (target.id === 'clear-search') { libraryQuery = ''; const inp = $('#fix-search'); if (inp) { inp.value = ''; inp.focus(); } updateLibrary(); return; }
  if (target.id === 'reset-library') { libraryQuery = ''; libraryCategory = 'All problems'; const inp = $('#fix-search'); if (inp) inp.value = ''; document.querySelectorAll('[data-category]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.category === 'All problems'))); updateLibrary(); return; }
  if (target.dataset.downloadFix) { const f = fixes.find(x => x.id === target.dataset.downloadFix); if (f) { downloadText(`${f.id}-checklist.txt`, fixChecklistText(f)); status('Checklist downloaded.'); } return; }
  if (target.id === 'fix-log-template') { downloadText('verified-fix-log-template.txt', fixLogTemplateText()); status('Publishing template downloaded.'); return; }
  if (target.id === 'download-report') { if (sharedReport) { downloadPDF(reportLines(sharedReport), 'maple-dominion-results.pdf'); status('Results downloaded.'); } return; }
  if (target.id === 'share-report') { const u = new URL(location.href); u.searchParams.delete('previewToken'); try { await navigator.clipboard.writeText(u.href); status('Results link copied.'); } catch { status(u.href); } return; }
  if (target.matches('.download-request')) { if (lastDraft) downloadText('maple-dominion-request.txt', lastDraft.text); return; }
  if (target.id === 'preview-close') { const strip = $('#preview-strip'); if (strip) strip.hidden = true; return; }
});
document.addEventListener('input', event => {
  if (event.target.id === 'fix-search') { libraryQuery = event.target.value; updateLibrary(); }
});
document.addEventListener('submit', event => {
  const form = event.target;
  if (form.id === 'engagement-picker') {
    event.preventDefault();
    const fd = new FormData(form);
    picker = { team: fd.get('team'), pain: fd.get('pain'), urgency: fd.get('urgency') };
    $('#picker-result').innerHTML = recommendationHTML(recommend(picker));
    status('Starting point updated.');
    return;
  }
  if (form.matches('.contact-form')) {
    event.preventDefault();
    const fd = new FormData(form);
    lastDraft = createMailDraft({ kind: form.dataset.kind || 'Project enquiry', name: fd.get('name') || '', email: fd.get('email') || '', company: fd.get('company') || '', context: fd.get('message') || '' });
    location.href = lastDraft.url;
    const fb = form.querySelector('.draft-fallback'); if (fb) fb.hidden = false;
    status('Email draft prepared — not sent.');
  }
});
window.addEventListener('hashchange', navigate);

/* ---------- Init ---------- */
const yearEl = $('#year'); if (yearEl) yearEl.textContent = new Date().getFullYear();
(function initPreviewStrip() {
  const params = new URLSearchParams(location.search);
  const strip = $('#preview-strip');
  if (!params.has('previewToken') || !strip) return;
  strip.hidden = false;
  const host = $('#preview-host'); if (host) host.textContent = location.host || 'This device';
  const update = () => { const v = $('#preview-viewport'); if (v) v.textContent = `${innerWidth}×${innerHeight}`; };
  update(); window.addEventListener('resize', update);
})();
navigate();
