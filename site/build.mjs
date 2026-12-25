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
const stats = renderMetrics(research.scholar, scholar, esc)
const orcid = 'https://orcid.org/' + research.orcid
const cv = 'assets/Masrur-Ahmed-CV.pdf'
const person = { '@type':'Person', name:personal.name, jobTitle:experience[0].title,
  worksFor:{'@type':'Organization', name:experience[0].organization}, url:base,
  sameAs:[orcid, scholar, 'https://' + linkedin] }
const pages = {Home:'./', Research:'research.html', Publications:'publications.html', Experience:'experience.html', Contact:'contact.html'}
const links = `<div class="links"><a href="mailto:${email}">Email</a>
  <a href="${esc(scholar)}">Google Scholar</a><a href="${orcid}">ORCID</a>
  <a href="https://${linkedin}">LinkedIn</a></div>`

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
  const nav = Object.entries(pages).filter(([key])=>key !== 'Contact')
    .map(([key,url])=>`<a href="${url}"${key===name?' aria-current="page"':''}>${key}</a>`).join(' ')
    + ` <a href="${cv}" aria-label="CV (PDF)">CV ${arrow}</a>`
  const title = name==='Home' ? 'Dr Masrur Ahmed | Climate & Atmospheric Science' : name + ' | Dr Masrur Ahmed'
  const schema = JSON.stringify({'@context':'https://schema.org','@type':name==='Home'?'ProfilePage':'WebPage',
    url:base+path, name:title, mainEntity:person}).replaceAll('<','\\u003c')
  const fields = {arrow, nav, title:esc(title), description:esc(description), url:base+path, base, main, schema,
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
  ['Air quality','Forecasting air pollution using monitoring stations and satellite data.','air-quality'],
  ['Emissions modelling','Studying how emissions vary across regions and over time.','emissions'],
  ['Water resources','Predicting streamflow and agricultural water demand.','water-resources']
]
page('Home',personal.bio,`
<section class="intro">
  <div>
    <h1>${esc(personal.name)}</h1>
    <p class="role">${esc(experience[0].title)}</p>
    <p class="affiliation">${esc(experience[0].organization)}</p>
    <p class="bio">${esc(personal.bio)}</p>
    ${links}
  </div>
  <img src="assets/sydney.webp" alt="Sydney Harbour and the city skyline under scattered clouds" width="474" height="394" fetchpriority="high">
</section>
<section class="interests">
  <h2>Research interests</h2>
  <div class="columns">${interests.map(([name,description,id])=>`
    <div><h3><a href="research.html#${id}">${name}</a></h3><p>${description}</p></div>`).join('')}
  </div>
</section>
<section class="selected">
  <div class="heading"><h2>Selected publications</h2><a href="publications.html">All publications ${arrow}</a></div>
${research.scholar ? stats : ''}
  ${selected.map(([id,label])=>{
    const paper = publications.find(p=>p.id===id)
    assert(paper.doi)
    return `<a class="selection" href="${paperURL(paper)}" title="${esc(paper.title)}">
      <span class="year">${paper.year}</span><span><strong>${label}</strong><cite>${esc(paper.journal)}</cite></span>${arrow}</a>`
  }).join('')}
</section>`)

const list = items => '<ul>' + items.map(a=>`<li>${esc(a)}</li>`).join('') + '</ul>'
const papersFor = t => `<a href="publications.html?topic=${t.id}">View ${t.papers.length} ${t.papers.length===1?'paper':'papers'} ${arrow}</a>`
page('Research','Environmental forecasting, atmospheric emissions, hydrology and applications of machine learning.',`
<div class="inner">
  <h1>Research</h1>
  <p class="lead">${esc(personal.bio)}</p>
  <section id="emissions"><h2>Emissions modelling</h2>
    <p>At the NSW Department of Climate Change, Energy, the Environment and Water, I work on modelling emissions and forecasting air quality. I study how emissions vary by place and time and how these patterns relate to atmospheric conditions.</p>
    <a href="experience.html">Professional experience ${arrow}</a>
  </section>
  ${topics.map(t=>`<section id="${t.id}"><h2>${esc(t.title)}</h2><p>${esc(t.description)}</p>${papersFor(t)}</section>`).join('')}
  <section><h2>Editorial roles</h2>${list(research.roles)}</section>
</div>`)

function publication(p) {
  const topic = topics.find(t=>t.papers.includes(p.id))
  const source = [p.journal,p.volume,p.pages].filter(Boolean).join(', ')
  const citation = `${p.authors} (${p.year}). ${p.title}. ${source}.${p.doi?' https://doi.org/'+p.doi:p.url?' '+p.url:''}`
  return `<article id="${p.id}" data-year="${p.year}" data-topic="${topic.id}">
    <div class="year">${p.year}</div>
    <div><h2><a href="${paperURL(p)}">${esc(p.title)} ${arrow}</a></h2>
      <p>${esc(p.authors)}</p><cite>${esc(source)}</cite>${p.online ? `<p class="muted">Published online ${new Date(p.online).toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}</p>` : ''}
${Number.isSafeInteger(p.scholarCitations) && p.scholarCitations >= 0 && research.scholar ? `<p class="cites">Cited by ${p.scholarCitations.toLocaleString('en-AU')}</p>` : ''}
      <div class="tools"><a href="${paperURL(p)}">${p.doi?'DOI '+esc(p.doi):p.url?(p.url.endsWith('.pdf')?'Full text (PDF)':'Publication record'):'Find on Google Scholar'}</a>
${p.doi || p.url ? `<a href="${searchPaper(p)}">Search Scholar</a>` : ''}
        <button hidden type="button" data-copy="${esc(citation)}">Copy citation</button>
        <span role="status"></span></div>
    </div>
  </article>`
}
const years = [...new Set(publications.map(p=>p.year))].sort((a,b)=>b-a)
page('Publications','Search research papers by year, author, topic, journal or title. Open publication records and copy citations.',`
<div class="inner">
  <h1>Publications</h1>
  ${stats}
  <p class="collection">${publications.length} publications · <a href="${orcid}">ORCID ${arrow}</a></p>
  <form id="filters" role="search" hidden>
    <label>Search publications<input type="search" name="q" placeholder="Title, author or journal"></label>
    <label>Research area<select name="topic"><option value="">All areas</option>${topics.map(t=>`<option value="${t.id}">${esc(t.title)}</option>`).join('')}</select></label>
    <label>Year<select name="year"><option value="">All years</option>${years.map(y=>`<option>${y}</option>`).join('')}</select></label>
    <button type="reset">Clear filters</button>
  </form>
  <p id="count" role="status">${publications.length} publications</p>
  ${[...publications].sort((a,b)=>b.year-a.year).map(publication).join('')}
</div>`)

const period = str => str.replace(/([A-Z])([A-Z]{2})\//g, (_,a,b)=>a+b.toLowerCase()+' ')
const logo = item => `<img loading="lazy" alt="" width="52" height="52" src="assets/${basename(item.logo)}">`
const leading = experience.filter(x=>x.organization==='Leading University')
const monthKey = s => Number(s.slice(-4))*12 + 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC'.indexOf(s.slice(0,3))/3
const order = (a,b)=>monthKey(a)-monthKey(b)
const dates = leading.flatMap(r=>r.period.split(' – ')).sort(order)
const careerSpan = period(dates[0]+' – '+dates.at(-1))
page('Experience','Professional appointments, academic qualifications, skills and awards of Dr Masrur Ahmed.',`
<div class="inner">
  <div class="heading"><h1>Experience</h1><a href="${cv}" download>Download CV (PDF) ↓</a></div>
  ${experience.filter(r=>!leading.includes(r)).map(r=>`<section class="position">${logo(r)}<div>
    <h2>${esc(r.title)}</h2><strong>${esc(r.organization)}</strong>
    <p class="muted">${period(r.period)} · ${esc(r.location)}</p>
    <p>${esc(r.description)}</p></div></section>`).join('')}
  <section class="position">${logo(leading[0])}<div>
    <h2>Leading University</h2><strong>Teaching and academic leadership</strong>
    <p class="muted">${careerSpan} · Sylhet, Bangladesh</p>
    <details><summary>${leading.length} appointments, including concurrent roles</summary>
      ${leading.sort((a,b)=>order(b.period.split(' – ')[0],a.period.split(' – ')[0])).map(r=>`<h3>${esc(r.title)}</h3><p class="muted">${period(r.period)}</p><p>${esc(r.description)}</p>`).join('')}
    </details></div></section>
  <section><h2>Education</h2>${education.map(e=>`<div class="position">${logo(e)}<div><h3>${esc(e.degree)}</h3>
    <p>${esc(e.institution)} · ${e.period}</p>${e.thesis?`<p class="muted">${esc(e.thesis)}</p>`:''}</div></div>`).join('')}</section>
  <section><h2>Skills and languages</h2>${Object.entries(profile.skills).map(([key,items])=>`<p><strong>${({programming:'Programming',frameworks:'Frameworks',tools:'Tools and platforms',languages:'Languages'})[key]}</strong> · ${esc(items.join(', '))}</p>`).join('')}</section>
  <section><h2>Training</h2>${list(profile.training.map(t=>[t.name,t.date].filter(Boolean).join(' · ')))}</section>
  <section><h2>Recognition</h2>${list(profile.awards.filter(x=>!x.includes('Declined')))}</section>
  <section><h2>Professional memberships</h2>${list(profile.memberships)}</section>
</div>`)
page('Contact','Contact Dr Masrur Ahmed in Sydney for research collaboration and professional enquiries.',`
<div class="inner"><h1>Contact</h1>
  <p class="lead">I welcome enquiries about air quality, emissions modelling, water resources and applied machine learning.</p>
  <section><h2>Research and collaboration</h2><a href="mailto:${email}">${email}</a></section>
  <section><h2>NSW Government work</h2><a href="mailto:${workEmail}">${workEmail}</a></section>
  <section><h2>Professional profiles</h2>${links}</section>
</div>`)
out('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Object.values(pages).map(path=>`<url><loc>${base}${path==='./'?'':path}</loc></url>`).join('')}</urlset>`)
