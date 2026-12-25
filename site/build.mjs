import { renderMetrics } from './metrics.mjs'
import { readFileSync, writeFileSync, cpSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { basename } from 'node:path'
import assert from 'node:assert/strict'

const read = path => readFileSync(path, 'utf8')
const profile = JSON.parse(read('src/data/profile.json'))
const { personal, research, experience, education, publications, researchFocusAreas: topics } = profile
const { email, workEmail, linkedin } = personal.contact
const base = 'https://ai4betterair.github.io/professional-portfol/'
const template = read('site/template.html')
const esc = str => String(str).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const out = (path, body) => writeFileSync('dist/' + path, body)
const arrow = '<svg class="arrow" aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none"><path d="M3 17 17 3M4 3h13v13" stroke="currentColor" stroke-width="1.8"/></svg>'
const scholar = research.googleScholar
const orcid = 'https://orcid.org/' + research.orcid
const cv = 'assets/Masrur-Ahmed-CV.pdf'
const person = { '@type':'Person', name:personal.name, jobTitle:experience[0].title,
  worksFor:{'@type':'Organization', name:experience[0].organization}, url:base,
  sameAs:[orcid, scholar, 'https://' + linkedin] }
const pages = {Home:'./', Research:'research.html', Publications:'publications.html', Experience:'experience.html', Contact:'contact.html'}
const icons = {
  air: 'M2 11h14a4 4 0 1 0-4-4M3 16h19a4 4 0 1 0-4-4M7 21h10a4 4 0 1 1-4 4',
  emissions: 'M2 27h28M5 27V16l7 4v-4l7 4 1-9h5l1 16M22 7c0-5 7-1 7-6M9 24h1m4 0h1m6 0h1',
  water: 'M2 12q4 3.5 7 0t7 0 7 0 7 0M2 19q4 3.5 7 0t7 0 7 0 7 0M2 26q4 3.5 7 0t7 0 7 0 7 0',
  download: 'M16 3v17m-7-7 7 7 7-7M5 20v7h22v-7',
  copy: 'M11 11h16v17H11zM6 21H4V4h16v2',
  mail: 'M3 6h26v20H3zM4 7l12 10L28 7',
  scholar: 'M1 12 16 5 31 12 16 19ZM7 15v9q9 6 18 0v-9M30 13v10',
  search: 'M23 13.5a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM20 20l8 8',
  pin: 'M26 13C26 20 16 29 16 29S6 20 6 13a10 10 0 1 1 20 0ZM20 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  right: 'M4 16h23m-9-9 9 9-9 9',
  up: 'M16 28V4M6 14 16 4l10 10'
}
const icon = key => `<svg class="icon" width="20" height="20" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`
const profiles = [['Google Scholar',scholar],['ORCID',orcid],['LinkedIn','https://'+linkedin]]
const badges = [icon('scholar'),'<span aria-hidden="true" class="badge">iD</span>','<span aria-hidden="true" class="badge linkedin">in</span>']
const links = `<div class="links"><a href="mailto:${email}">${icon('mail')} Email</a>
  ${profiles.map(([name,url],i)=>`<a href="${esc(url)}">${badges[i]}${name} ${arrow}</a>`).join('')}
</div>`

rmSync('dist', {recursive:true, force:true})
mkdirSync('dist/assets', {recursive:true})
cpSync('site/assets', 'dist/assets', {recursive:true})
for (const role of [...experience, ...education]) {
  const logo = basename(role.logo)
  cpSync('src/assets/images/logos/' + logo, 'dist/assets/' + logo)
}
assert(existsSync('dist/' + cv), 'CV is missing')
assert.equal(new Set(publications.map(p=>p.id)).size, publications.length)
assert.deepEqual(topics.flatMap(t=>t.papers).sort(), publications.map(p=>p.id).sort())
for (const p of publications) {
  if (p.doi) assert.match(p.doi, /^10\.\d{4,9}\/\S+$/)
  if (p.url) assert.equal(new URL(p.url).protocol, 'https:')
}

function page(name, description, main) {
  const path = name === 'Home' ? '' : pages[name]
  const nav = Object.entries(pages)
    .map(([key,url])=>`<a href="${url}"${key===name?' aria-current="page"':''}>${key}</a>`).join(' ')

  const title = name==='Home' ? 'Dr Masrur Ahmed | Climate & Atmospheric Science' : name + ' | Dr Masrur Ahmed'
  const schema = JSON.stringify({'@context':'https://schema.org','@type':name==='Home'?'ProfilePage':'WebPage',
    url:base+path, name:title, mainEntity:person}).replaceAll('<','\\u003c')
  const pageAssets = name==='Home'
    ? '\n  <link rel="stylesheet" href="assets/home.css">'
    : '\n  <link rel="stylesheet" href="assets/inside.css">\n  <script defer src="assets/inside.js"></script>'
  const fields = {pageAssets, cover:name==='Home'?'home-sydney':'harbour',
    download:icon('download'),layout:name==='Home'?'home':'detail '+(name==='Contact'?'connect':name.toLowerCase()),nav, title:esc(title), description:esc(description), url:base+path, base, main, schema,
    year:new Date().getUTCFullYear()}
  out(path || 'index.html', template.replace(/\{\{(\w+)\}\}/g, (_,key)=>fields[key]))
}
const searchPaper = p => 'https://scholar.google.com/scholar?q=' + encodeURIComponent(p.title)
const paperURL = p => esc(p.doi ? 'https://doi.org/' + p.doi : p.url || searchPaper(p))
const selected = [
  ['tsp-prediction-2025','Explainable deep learning for suspended particle prediction'],
  ['advanced-aqi-2024','Forecasting air quality with satellite-derived variables'],
  ['streamflow-boruta-2021', 'Hybrid deep learning for streamflow forecasting']
]
const interests = [
  ['Air quality','Forecasting pollution from ground sensors, satellites and weather models.',
    'air-quality','blue-mountains',298,223,'Weather monitoring equipment above eucalyptus trees','Blue Mountains · NSW, Australia'],
  ['Emissions modelling','Mapping emissions from vehicle traffic and household wood heaters.',
    'emissions','nsw',291,226,'Motorway traffic and industrial chimneys','New South Wales · Australia'],
  ['Water resources','Predicting streamflow and irrigation demand in a changing climate.',
    'water-resources','surma',299,225,'A covered boat near Keane Bridge and Ali Amjad’s Clock Tower','Surma River · Sylhet, Bangladesh']
]
page('Home',personal.bio,`
<section class="intro">
  <div class="intro-copy">
    <h1>${esc(personal.name)}</h1>
    <p class="role">${esc(experience[0].title)}</p>
    <p class="affiliation">${esc(experience[0].organization)}</p>
    <p class="bio">${esc(personal.bio)}</p>
    <div class="actions"><a class="primary" href="research.html">Explore research ${icon('right')}</a><a class="action" href="${cv}">View CV ${arrow}</a></div>
    ${links}
  </div>
  <figure>
    <img src="assets/home-sydney.webp" alt="A ferry passing the Harbour Bridge and Opera House beneath drifting clouds" width="648" height="502" fetchpriority="high">
    <figcaption>Sydney Harbour · Sydney, Australia</figcaption>
  </figure>
</section>
${renderMetrics(research.scholar,scholar,esc,publications.length)}
<section class="interests">
  <div class="heading"><h2>Research areas</h2><a href="research.html">All research ${icon('right')}</a></div>
  <div class="columns">${interests.map(([name,description,id,image,width,height,alt,caption])=>`
    <div>
      <a href="research.html#${id}" aria-labelledby="topic-${id}">
        <figure>
          <img src="assets/home-${image}.webp" width="${width}" height="${height}" loading="lazy" alt="${esc(alt)}">
          <figcaption>${esc(caption)}</figcaption>
        </figure>
        <h3 id="topic-${id}">${name} ${arrow}</h3>
      </a>
      <p>${description}</p>
    </div>`).join('')}
  </div>
</section>
<section class="selected">
  <div class="heading"><h2>Selected publications</h2><a href="publications.html">All publications ${icon('right')}</a></div>
  ${selected.map(([id,label])=>{
    const paper = publications.find(p=>p.id===id)
    assert(paper.doi)
    return `<a class="selection" href="${paperURL(paper)}" title="${esc(paper.title)}">
      <span class="year">${paper.year}</span><span><strong>${label}</strong><cite>${esc(paper.journal)}</cite></span>${arrow}</a>`
  }).join('')}
</section>`)

const list = items => '<ul>' + items.map(a=>`<li>${esc(a)}</li>`).join('') + '</ul>'
const indexLinks = (title, entries) => `<aside class="contents" aria-label="${title}">
  <button type="button" hidden aria-expanded="false" aria-controls="contents-links">${title}</button>
  <div id="contents-links"><p>${title}</p>${entries.map(([id,label])=>`<a href="#${id}">${esc(label)}</a>`).join('')}</div>
</aside>`
const topicNames={
  'air-quality':'Air quality',
  'deep-learning-hydrology':'Hydrological forecasting',
  'water-resources':'Water resources',
  'climate-energy':'Climate and energy',
  'remote-sensing':'Remote sensing',
  'ocean-climate':'Sea level trends',
  'materials-engineering':'Materials science',
  'education-analytics':'Education analytics',
  'environmental-legacy':'Environmental engineering'
}
const sylhet='Keane Bridge and Ali Amjad’s Clock Tower · Sylhet, Bangladesh'
const banners = {
  Research: ['tea-gardens',912,311,'Tea gardens · Sylhet, Bangladesh','Rows of tea bushes and tall shade trees on rolling hills'],
  Publications: ['murray-basin',907,284,'Murray–Darling Basin · Australia','A winding river through irrigated fields with a satellite overhead'],
  Experience: ['keane-bridge',851,270,sylhet,'Steel truss bridge, clock tower and a covered boat on the Surma River'],
  Contact: ['sydney-harbour',1007,432,'Sydney Harbour · Sydney, Australia','Harbour Bridge and the Opera House above a passing ferry'],
  CV: ['surma-river',1014,209,sylhet,'A covered boat on the Surma River under Keane Bridge']
}
function panorama(name, copy) {
  const [image,width,height,label,alt] = banners[name]
  const bottom=name==='CV'
  return `<div class="panorama ${image}">
    <div class="banner-copy">${bottom?'<h2>Curriculum vitae</h2>':'<h1>'+name+'</h1>'}${copy}</div>
    <figure><img src="assets/${image}.webp" width="${width}" height="${height}" alt="${alt}" ${bottom?'loading="lazy"':'fetchpriority="high"'}><figcaption>${label}</figcaption></figure>
  </div>`
}
const studies = [
  ['air-quality','sydney-sensor','Sydney Harbour · Australia','Forecasting pollution and calibrating low-cost particle sensors.'],
  ['emissions','urban-emissions','Urban emissions · New South Wales, Australia','Mapping emissions from wood heaters and vehicle traffic across NSW.'],
  ['deep-learning-hydrology','river-gauge','Surma River · Sylhet, Bangladesh','Predicting streamflow, soil moisture and flood risk.'],
  ['water-resources','irrigation','Murray–Darling Basin · Australia','Estimating irrigation demand and monitoring river health.'],
  ['climate-energy','solar','Solar energy · Queensland, Australia','Studying how weather forecasts affect solar energy estimates.'],
  ['remote-sensing','satellite','Earth observation · Australia','Using satellite data to predict crop yields.']
]
const other = topics.filter(t=>!studies.some(([id])=>id===t.id))
const topicLink = t => `publications.html?topic=${t.id}`
const fold = (id,title,body) => `<details class="fold" id="${id}"><summary>${title}</summary><div>${body}</div></details>`
page('Research','Environmental forecasting, atmospheric emissions, hydrology and applications of machine learning.',`
${panorama('Research',`<p>How far ahead can we forecast air pollution, river levels and water demand?</p>
<a class="action" href="publications.html">View publications ${icon('right')}</a>`)}
<div class="frame studies">
  <h2>Research areas</h2>
  <div class="study-grid">${studies.map(([id,image,label,description])=>{
    const topic=topics.find(t=>t.id===id)
    const title=topicNames[id] || 'Emissions modelling'
    const target=topic ? topicLink(topic) : 'experience.html#appointments'
    return `<section id="${id}">
      <figure><img src="assets/${image}.webp" width="334" height="190" alt="" loading="lazy"><figcaption>${label}</figcaption></figure>
      <details class="study-note"><summary>${title} ${arrow}</summary>
        <p>${topic?esc(topic.description):'I study how emissions vary across regions and over time and how weather affects air quality.'}</p>
      </details>
      <p>${description}</p>
      <a class="action" href="${target}">${topic ? topic.papers.length+' publications' : 'My work in NSW'} ${icon('right')}</a>
    </section>`
  }).join('')}</div>
  <section class="other"><h2>Other research</h2>
    <div>${other.map(t=>`<a id="${t.id}" href="${topicLink(t)}" title="${esc(t.description)}">${topicNames[t.id] || esc(t.title)} ${arrow}</a>`).join('')}</div>
  </section>
  ${fold('editorial','Editorial roles',list(research.roles))}
</div>`)

function publication(p) {
  const topic = topics.find(t=>t.papers.includes(p.id))
  const source = [p.journal,p.volume,p.pages].filter(Boolean).join(', ')
  const citation = `${p.authors} (${p.year}). ${p.title}. ${source}.${p.doi?' https://doi.org/'+p.doi:p.url?' '+p.url:''}`
  const reference=p.doi ? 'DOI' : p.url?.endsWith('.pdf') ? 'Full text (PDF)' : 'Publication record'
  return `<article id="${p.id}" data-year="${p.year}" data-topic="${topic.id}">
    <h3><a href="${paperURL(p)}">${esc(p.title)}</a></h3>
    <details class="citation"><summary title="Authors and publication details"><cite>${esc(p.journal)}</cite></summary>
      <p class="authors">${esc(p.authors).replace(/\b(?:(?:Abul Abrar |A\.?\s?A\.? )?Masrur Ahmed|AAM Ahmed)\b/g,'<strong>$&</strong>')}</p>
      <p>${esc(source)}${p.doi?' · DOI '+esc(p.doi):''}</p>
      ${p.online?`<p>Published online ${new Date(p.online).toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}</p>`:''}
    </details>
    ${Number.isSafeInteger(p.scholarCitations) && p.scholarCitations >= 0 && research.scholar ? `<p class="cites">Cited by ${p.scholarCitations.toLocaleString('en-AU')}</p>` : ''}
    <div class="tools">${p.doi||p.url?`<a href="${paperURL(p)}">${reference} ${arrow}</a>`:''}<a href="${searchPaper(p)}">${icon('scholar')} Google Scholar ${arrow}</a>
      <button hidden type="button" data-copy="${esc(citation)}">${icon('copy')} Copy citation</button><span role="status"></span>
    </div>
  </article>`.replace(/^ +$/gm,'')
}
const years = [...new Set(publications.map(p=>p.year))].sort((a,b)=>b-a)
page('Publications','Search research papers by year, author, topic, journal or title. Open publication records and copy citations.',`
${panorama('Publications',`<p>Research articles, conference papers and theses</p>
  <a class="action" href="${esc(scholar)}">Google Scholar ${arrow}</a>
  <a class="action" href="${orcid}">ORCID ${arrow}</a>`)}
${renderMetrics(research.scholar,scholar,esc,publications.length)}
<div class="frame archive">
  <form id="archive-search" role="search" hidden>
    <label><span class="sr">Search publications</span><span class="field">${icon('search')}<input type="search" name="q" placeholder="Search title, author or DOI"></span></label>
    <label><span class="sr">Research area</span><select name="topic"><option value="">All research areas</option>${topics.map(t=>`<option value="${t.id}">${esc(topicNames[t.id] || t.title)}</option>`).join('')}</select></label>
    <label><span class="sr">Year</span><select name="year"><option value="">All years</option>${years.map(y=>`<option>${y}</option>`).join('')}</select></label>
    <button type="reset">Clear filters</button>
  </form>
  <div class="results">
    <p id="count" role="status">${publications.length} results</p>
    <label hidden><span class="sr">Sort by</span><select id="order"><option value="desc">Newest first</option><option value="asc">Oldest first</option></select></label>
  </div>
  <div id="records">
    ${years.map(year=>`<section class="by-year" aria-labelledby="year-${year}">
      <h2 id="year-${year}">${year}</h2>
      <div>${publications.filter(p=>p.year===year).map(publication).join('')}</div>
    </section>`).join('')}
  </div>
  <button type="button" id="more" aria-controls="records" hidden>Show more publications ↓</button>
</div>`)

const period = str => str.replace(/([A-Z])([A-Z]{2})\//g, (_,a,b)=>a+b.toLowerCase()+' ')
const leading = experience.filter(x=>x.organization==='Leading University')
const monthKey = s => Number(s.slice(-4))*12 + 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC'.indexOf(s.slice(0,3))/3
const order = (a,b)=>monthKey(a)-monthKey(b)
const dates = leading.flatMap(r=>r.period.split(' – ')).sort(order)
const careerSpan = period(dates[0]+' – '+dates.at(-1))
const dateRail = (item,body) => `<div class="position">
  <div class="date">${period(item.period)}</div>
  <div>${body}</div>
</div>`
const careerSections = [
  ['appointments','Appointments'],['education','Education'],['skills','Skills and languages'],
  ['training','Training'],['awards','Recognition'],['memberships','Memberships']
]
page('Experience','Professional appointments, academic qualifications, skills and awards of Dr Masrur Ahmed.',`
${panorama('Experience',`<p>My work spans atmospheric science, water resource modelling and civil engineering education.</p>
  <a class="primary" href="${cv}" download>Download CV ↓</a>`)}
<div class="frame timeline">
  ${indexLinks('On this page',careerSections)}
  <div class="roles">
    <section id="appointments"><h2>Appointments</h2>
      ${experience.filter(r=>!leading.includes(r)).map(r=>dateRail(r,`<details class="role-info">
        <summary>${esc(r.title==='APR.Intern'?'Research Intern':r.title)}</summary>
        <p>${esc(r.description)}</p></details>
        <p>${esc(r.organization)}</p><p class="location">${esc(r.location.split(' (')[0].replace('New South Wales','NSW'))}</p>`)).join('')}
      ${dateRail({period:careerSpan},`<h3>Teaching and academic leadership</h3>
        <p>Leading University</p><p class="location">Sylhet, Bangladesh</p>
        <details class="leading"><summary>View ${leading.length} appointments ↓</summary>
        ${leading.sort((a,b)=>order(b.period.split(' – ')[0],a.period.split(' – ')[0])).map(r=>`<h3>${esc(r.title)}</h3><p class="muted">${period(r.period)}</p><p>${esc(r.description)}</p>`).join('')}
        </details>`)}
    </section>
    ${fold('education','Education',education.map(e=>dateRail(e,`<h3>${esc(e.degree)}</h3><p>${esc(e.institution)}</p>
      ${e.thesis?`<p class="thesis">${e.degree.startsWith('PhD')?`<a href="publications.html#doctoral-thesis-2022">${esc(e.thesis)} ${icon('right')}</a>`:esc(e.thesis)}</p>`:''}`)).join(''))}
    ${fold('skills','Skills and languages',`<dl class="skills">${Object.entries(profile.skills).map(([key,items])=>`<div><dt>${({programming:'Programming',frameworks:'Frameworks',tools:'Tools and platforms',languages:'Languages'})[key]}</dt><dd>${esc(items.join(', '))}</dd></div>`).join('')}</dl>`)}
    ${fold('training','Training',list(profile.training.map(t=>[t.name,t.date].filter(Boolean).join(' · '))))}
    ${fold('awards','Recognition',list(profile.awards.filter(x=>!x.includes('Declined'))))}
    ${fold('memberships','Memberships',list(profile.memberships))}
  </div>
</div>`)

const address = (title,value) => `<div class="mail-row">
  ${icon('mail')}<div><h3>${title}</h3><a href="mailto:${value}">${value}</a></div>
  <button type="button" aria-label="Copy ${value}" title="Copy address" data-email="${value}" hidden>${icon('copy')} Copy</button><span role="status"></span>
</div>`
page('Contact','Contact Dr Masrur Ahmed in Sydney for research collaboration and professional enquiries.',`
${panorama('Contact',`<p>I welcome enquiries about air quality, emissions modelling, water resources and applied machine learning.</p>
  <strong>${icon('pin')} Sydney, New South Wales, Australia</strong>`)}
<div class="frame reach">
  <section><h2>Email</h2>
    ${address('Research and collaboration',email)}
    ${address('NSW Government enquiries',workEmail)}
  </section>
  <section><h2>Professional profiles</h2>
    ${profiles.map(([name,url],i)=>`<a href="${esc(url)}">${badges[i]} ${name} ${arrow}</a>`).join('')}
  </section>
</div>
${panorama('CV',`<a class="action" href="${cv}" download>Download CV ↓</a>`)}`)

out('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.values(pages).map(path=>`<url><loc>${base}${path==='./'?'':path}</loc></url>`).join('')}</urlset>`)
