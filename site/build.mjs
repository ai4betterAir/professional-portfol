import { symbol } from './symbols.mjs'
import { homeIcon, renderHomepage } from './homepage.mjs'
import profile from '../src/data/portfolio.js'
import { reference, kinds } from './references.mjs'
import { renderMetrics } from './metrics.mjs'
import { readFileSync, writeFileSync, cpSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { basename } from 'node:path'
import assert from 'node:assert/strict'

const read = path => readFileSync(path, 'utf8')
const {home, contact, researchPage} = profile
for (const [section,items,fields] of [
  ['experience',profile.experience,['title','organization','period','description']],
  ['education',profile.education,['degree','institution','period']],
  ['training',profile.training,['name']],
  ['topics',profile.researchFocusAreas,['id','label','title']],
  ['research',researchPage.areas,['id','description','question','method','result']]
]) {
  assert.ok(Array.isArray(items),section+' must be a list')
  for (const [index,item] of items.entries()) {
    for (const key of fields) assert.ok(typeof item[key]==='string' && item[key].trim(),section+' item '+(index+1)+' needs '+key)
  }
}
for (const items of [profile.memberships,profile.awards,profile.research.roles,...Object.values(profile.skills)]) {
  assert.ok(Array.isArray(items) && items.every(item=>typeof item==='string' && item.trim()),'Expected a list of text entries')
}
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
  copy: 'M11 11h16v17H11zM6 21H4V4h16v2',
  mail: 'M3 6h26v20H3zM4 7l12 10L28 7',
  scholar: 'M1 12 16 5 31 12 16 19ZM7 15v9q9 6 18 0v-9M30 13v10',
  search: 'M23 13.5a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM20 20l8 8',
  pin: 'M26 13C26 20 16 29 16 29S6 20 6 13a10 10 0 1 1 20 0ZM20 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  right: 'M4 16h23m-9-9 9 9-9 9',
  up: 'M16 28V4M6 14 16 4l10 10'
}
const icon = key => `<svg class="icon" width="20" height="20" viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[key]}"/></svg>`
const researchGate=contact.researchGate
for (const url of [researchGate,scholar,orcid,'https://'+linkedin]) assert.equal(new URL(url).protocol,'https:')
for (const address of [email,workEmail]) assert.match(address,/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/)
for (const item of home.highlights) assert.match(item.href,/^[a-z0-9/-]+\.html(?:#[a-z0-9-]+)?$/)
for (const item of [...topics,...researchPage.areas,...home.interests]) assert.match(item.id,/^[a-z0-9-]+$/)
assert.equal(new Set(topics.map(t=>t.id)).size,topics.length)
assert.equal(experience.filter(r=>r.id==='nsw-science').length,1)
for (const role of experience) if(role.id) assert.match(role.id,/^[a-z0-9-]+$/)

person.sameAs.push(researchGate)
const profiles = [['Google Scholar',scholar],['ORCID',orcid],['LinkedIn','https://'+linkedin]]
const badges = [icon('scholar'),'<span aria-hidden="true" class="badge">iD</span>','<span aria-hidden="true" class="badge linkedin">in</span>']
const links = `<div class="links"><a href="mailto:${email}">${icon('mail')} Email</a>
  ${profiles.map(([name,url],i)=>`<a href="${esc(url)}">${badges[i]}${name} ${arrow}</a>`).join('')}
</div>`

rmSync('dist', {recursive:true, force:true})
mkdirSync('dist/assets', {recursive:true})
cpSync('site/assets', 'dist/assets', {recursive:true})
for (const role of [...experience, ...education]) {
  if (!role.logo) continue
  const logo = basename(role.logo)
  cpSync('src/assets/images/logos/' + logo, 'dist/assets/' + logo)
}
assert(existsSync('dist/' + cv), 'CV is missing')
assert.equal(new Set(publications.map(p=>p.id)).size, publications.length)
assert.deepEqual(topics.flatMap(t=>t.papers).sort(), publications.map(p=>p.id).sort())
for (const p of publications) {
  assert.ok(Object.hasOwn(kinds,p.type))
  assert.match(String(p.year),/^\d{4}$/)
  for (const field of ['title','authors','journal']) assert.ok(p[field]?.trim(),p.id+' needs '+field)
  assert.match(p.id,/^[a-z0-9-]+$/)
  if (p.record) assert.equal(new URL(p.record).protocol,'https:')
  if (p.doi) assert.match(p.doi, /^10\.\d{4,9}\/[^\s"<>]+$/)
  if (p.url) assert.equal(new URL(p.url).protocol, 'https:')
}

const banners = {
  Home: ['cv-sydney',812,234,'Sydney Harbour · Sydney, Australia','A ferry passing the Harbour Bridge and Sydney Opera House'],
  Research: ['cv-tea',812,233,'Tea gardens · Sylhet, Bangladesh','Curving rows of tea bushes, shade trees and a hillside bungalow'],
  Publications: ['cv-basin',812,231,'Murray–Darling Basin · Australia','A river winding past eucalyptus trees and cultivated fields'],
  Experience: ['cv-sisters',812,215,'Three Sisters · Blue Mountains, Australia','Three sandstone pillars overlooking a forested valley and distant cliffs'],
  Contact: ['cv-bridge',812,227,'Keane Bridge and Ali Amjad’s Clock Tower · Sylhet, Bangladesh','A covered boat on the Surma River below the steel truss bridge and clock tower']
}

function landscape(name) {
  const [image,width,height,label,alt] = banners[name]
  assert(existsSync('dist/assets/'+image+'.webp'), 'Missing landscape for '+name)
  const figure = `<figure><img src="assets/${image}.webp" width="${width}" height="${height}" alt="${alt}" loading="lazy"><figcaption>${label}</figcaption></figure>`
  if (name !== 'Contact') return `<div class="panorama scenery">${figure}</div>`
  return `<section class="panorama cv">
    <div><h2>Curriculum vitae</h2><a class="primary" href="${cv}" download>Download CV${symbol('down')}</a></div>
    ${figure}
  </section>`
}

const right = symbol('right')
const externalArrow = symbol('external')
const chevron = symbol('chev',24,'i chevron')
const line = (href,label,mark=right) => `<a class="line" href="${esc(href)}">${esc(label)}${mark}</a>`

function introduction(name, label, mark, copy, actions='') {
  return `<section class="profile">
    <div><div class="place">${symbol(mark)}${esc(label)}</div><h1>${name}</h1></div>
    <div class="intro"><p>${esc(copy)}</p>${actions ? `<div class="actions">${actions}</div>` : ''}</div>
  </section>`
}

const records = publications.map(p=>reference(p,topics.find(t=>t.papers.includes(p.id)),base))
const byId = new Map(records.map(r=>[r.p.id,r]))
function page(name, description, main, record) {
  const path = record?.path || (name === 'Home' ? '' : pages[name])
  const nav = Object.entries(pages)
    .map(([key,url])=>`<a href="${url}"${key===name?' aria-current="page"':''}>${key}</a>`).join(' ')

  const title = record ? record.p.title+' | '+personal.name : name==='Home' ? personal.name+' | Climate & Atmospheric Science' : name + ' | '+personal.name
  const schema = JSON.stringify(record?.schema || {'@context':'https://schema.org','@type':name==='Home'?'ProfilePage':'WebPage',
    url:base+path, name:title, mainEntity:person}).replaceAll('<','\\u003c')
  const isHome = name === 'Home'
  const mainStyles = '<link rel="stylesheet" href="assets/home.css">'
  const pageAssets = record
    ? '<link rel="stylesheet" href="assets/portfolio.css">\n  <link rel="stylesheet" href="assets/inside.css">\n  <script defer src="assets/inside.js"></script>'
    : mainStyles + (isHome ? '' : '\n  <link rel="stylesheet" href="assets/sections.css">') +
      (name==='Publications' ? '\n  <script defer src="assets/inside.js"></script>' : '')
  const script = isHome ? 'highlights.js' : ['Research','Experience'].includes(name) ? 'sections.js' : 'portfolio.js'
  const brandMark = !record ? homeIcon('wave',46,'wave') : '<svg aria-hidden="true" width="42" height="26" viewBox="0 0 42 26" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 10C17 -2 25 15 41 2M1 17C17 5 25 22 41 9M1 24C17 12 25 29 41 16"/></svg>'
  const verification = name === 'Home'
    ? '<meta name="google-site-verification" content="sv2a_AQmCwENktJny9F7PpCJfnTPSG864wvG4T2jWpo" />\n  '
    : ''
  const metadata=record ? Object.entries(record.meta).flatMap(([key,values])=>[values].flat().filter(Boolean)
    .map(v=>`<meta name="citation_${key}" content="${esc(v)}">`)).join('\n  ')+'\n  ' : verification
  const fields = {
    brandMark, topArrow:!record ? homeIcon('up') : '↑', script,
    name:esc(personal.name),footerLocation:esc(contact.footerLocation),pageAssets,cover:name.toLowerCase(),coverAlt:esc(banners[name][3]),metadata,ogType:record?'article':'website',
    layout:record?'detail paper':name==='Home'?'home':'section-'+name.toLowerCase(),nav, title:esc(title), description:esc(description), url:base+path, base, main:record ? main : main+'\n'+landscape(name), schema,
    year:new Date().getUTCFullYear()}
  let html=template.replace(/\{\{(\w+)\}\}/g, (_,key)=>fields[key])
  if (!isHome && !record) html=html.replace('<main id="content">','<main id="content" class="page">')
  if (record) html=html.replace(/(src|href)="(?!https?:|mailto:|#)/g,'$1="../').replaceAll('href=".././"','href="../"')
  out(path || 'index.html', html.replace(/^ +$/gm,''))
}
const searchPaper = p => 'https://scholar.google.com/scholar?q=' + encodeURIComponent(p.title)

page('Home',personal.bio,renderHomepage({
  profile, links, byId, esc,
  metrics:renderMetrics(research.scholar,scholar,esc,publications.length,homeIcon('external'))
}))

const list = items => '<ul>' + items.map(a=>`<li>${esc(a)}</li>`).join('') + '</ul>'
const topicNames=Object.fromEntries(topics.map(t=>[t.id,t.label]))
const studies=researchPage.areas
const other = topics.filter(t=>!studies.some(area=>area.id===t.id))
const topicLink = t => `publications.html?topic=${t.id}`
page('Research','Environmental forecasting, atmospheric emissions, hydrology and applications of machine learning.',`
${introduction('Research','Environmental modelling','sci',researchPage.intro,
  `<a class="primary" href="publications.html">View publications${right}</a>`)}
<section class="areas">
  <div class="heading"><h2>Research areas</h2><button id="expand" type="button" hidden>Expand all ${symbol('plus',24,'i toggle')}</button></div>
  <div class="grid">${studies.map(area=>{
    const {id,description,question,method,result,example}=area
    const topic=topics.find(t=>t.id===id)
    assert(topic || id==='emissions','Unknown research area '+id)
    const target=topic ? topicLink(topic) : 'experience.html#nsw-science'
    return `<div class="area">
      <details class="study-note" id="${id}">
        <summary>${symbol(id,42,'topic')}<span>${esc(area.name || topic.label)}</span>${chevron}</summary>
        <div class="detail"><b>${esc(question)}</b><p>${esc(method)}</p><p>${esc(result)}</p>
          ${example ? line(byId.get(example).path,'Read the study',externalArrow) : ''}
        </div>
      </details>
      <p>${esc(description)}</p>${line(target,topic ? topic.papers.length+' publications' : 'My work in NSW')}
    </div>`
  }).join('')}</div>
</section>
<section class="asideband related"><h2>Other research</h2>
  <div>${other.map(t=>`<a class="line" id="${t.id}" href="${topicLink(t)}" title="${esc(t.description)}">${esc(t.label || t.title)}${right}</a>`).join('')}</div>
</section>
<section id="editorial" class="asideband journal"><h2>Editorial roles</h2>
  <div>${research.roles.map(role=>`<p>${symbol('book')}${esc(role)}</p>`).join('')}</div>
</section>`)

function authorLine(names) {
  // Identical initials cannot reliably distinguish two coauthors.
  const full = names.filter(name=>/\bMasrur Ahmed$/i.test(name))
  const candidates = full.length ? full : names.filter(name=>/^AAM? Ahmed$/i.test(name.replaceAll('.','')))
  return names.map(name=>candidates.length===1 && candidates[0]===name ?
    `<strong>${esc(name)}</strong>`:esc(name)).join(', ')
}
const publicationLabel = p => p.record?.startsWith('https://openurl.ebsco.com/')?'EBSCO record':p.record?.startsWith('https://www.researchgate.net/')?'ResearchGate':p.record?'Publication record':p.doi?'DOI':p.url?.endsWith('.pdf')?'Full text (PDF)':'Publication record'
function paperLinks({p,external,citation}) {
  const label=publicationLabel(p)
  const request = external ? '' : `<a href="mailto:${email}?subject=${encodeURIComponent('Paper request – '+p.title)}">${icon('mail')} Request a copy</a>`
  return `<div class="tools">${external?`<a href="${esc(external)}">${label} ${arrow}</a>`:request}<a href="${searchPaper(p)}">${icon('scholar')} Google Scholar ${arrow}</a>
      <button hidden type="button" data-copy="${esc(citation)}">${icon('copy')} Copy citation</button><span role="status"></span>
    </div>`
}
function downloads(id) {
  return `<a href="papers/${id}.bib" download>BibTeX ↓</a><a href="papers/${id}.ris" download>RIS ↓</a>`
}
function citedBy(p) {
  return research.scholar?.source==='Google Scholar' && Number.isSafeInteger(p.scholarCitations) && p.scholarCitations>=0
    ? `<p class="cites">Cited by ${p.scholarCitations.toLocaleString('en-AU')} · Google Scholar, ${research.scholar.date}</p>` : ''
}
function publication(p) {
  const r=byId.get(p.id)
  const {topic,location,authors,path}=r
  const label=publicationLabel(p)
  const primary = r.external ? line(r.external,label,externalArrow) : line('mailto:'+email+'?subject='+encodeURIComponent('Paper request – '+p.title),'Request a copy',externalArrow)
  return `<article id="${p.id}" data-year="${p.year}" data-topic="${topic.id}" data-kind="${p.type}" data-doi="${esc(p.doi||'')}" data-keywords="${esc(r.terms+' '+topic.title)}">
    <h3><a class="paper-title" href="${path}">${esc(p.title)}${right}</a></h3>
    <details class="citation">
      <summary class="source"><cite>${esc(p.journal)}</cite><span class="citebtn">Cite ${chevron}</span></summary>
      <div class="quote">
        <p class="authors">${authorLine(authors)}</p>
        <p>${esc(location)}${p.doi?' · DOI '+esc(p.doi):''}</p>
        ${p.online?`<p>Published online ${new Date(p.online).toLocaleDateString('en-AU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})}</p>`:''}
        ${citedBy(p)}
        <div class="tools">${primary}${line(searchPaper(p),'Google Scholar',externalArrow)}
          <button hidden type="button" data-copy="${esc(r.citation)}">${symbol('copy')} Copy citation</button><span role="status"></span>
          ${exportLinks(p.id)}
        </div>
      </div>
    </details>
  </article>`
}
function exportLinks(id) {
  return [['bib','BibTeX'],['ris','RIS']].map(([ext,name])=>
    `<a class="line" href="papers/${id}.${ext}" download>${name}${symbol('down')}</a>`).join('')
}

mkdirSync('dist/papers')
for (const r of records) {
  const {p,authors,topic,location,citation}=r
  out('papers/'+p.id+'.bib',r.bib)
  out('papers/'+p.id+'.ris',r.ris)
  const related=topic.papers.filter(id=>id!==p.id).slice(0,3).map(id=>byId.get(id))
  page('Publications',p.title+' · '+p.year+' · '+location,`
    <div class="paper-top"><div class="frame">
      <a class="action" href="publications.html#${p.id}">← All publications</a>
      <p class="paper-kind">${kinds[p.type]} · ${p.year}<span class="topic-separator"> · </span><a href="${topicLink(topic)}">${esc(topicNames[topic.id])} ${icon('right')}</a></p>
      <h1>${esc(p.title)}</h1>
      <p class="authors">${authorLine(authors)}</p>
    </div></div>
    <div class="frame paper-body"><section>
      <h2>${p.type==='thesis'?'Thesis details':'Publication details'}</h2>
      <p>${esc(location)}${p.institution&&!location.includes(p.institution)?' · '+esc(p.institution):''}</p>
      ${p.online?`<p>Published online ${new Date(p.online).toLocaleDateString('en-AU',{timeZone:'UTC',dateStyle:'long'})}</p>`:''}
      ${p.doi?`<p>DOI <span>${esc(p.doi)}</span></p>`:''}
      ${citedBy(p)}
      ${paperLinks(r)}
      <h2>Cite this work</h2>
      <p class="full-citation">${esc(citation)}</p>
      <div class="exports">${downloads(p.id)}</div>
    </section><aside>
      ${related.length?`<h2>Related research</h2>${related.map(item=>`<a href="${item.path}">${esc(item.p.title)} ${icon('right')}</a>`).join('')}`:''}
      <a href="contact.html">Contact the author ${icon('right')}</a>
    </aside></div>`,r)
}
out('papers/collection.bib',records.map(r=>r.bib).join('\n'))
out('papers/collection.ris',records.map(r=>r.ris).join('\n'))

const years = [...new Set(publications.map(p=>p.year))].sort((a,b)=>b-a)
page('Publications','Search research papers by year, author, topic, journal or title. Open publication records and copy citations.',`
${introduction('Publications',years.at(-1)+' – '+years[0],'book','Research articles, conference papers and theses.',
  line(scholar,'Google Scholar',externalArrow)+line(orcid,'ORCID',externalArrow))}
${renderMetrics(research.scholar,scholar,esc,publications.length,externalArrow)}
<section class="filters">
  <form id="archive-search" data-author="${esc(personal.name)}" role="search" hidden>
    <label><span class="sr">Search publications</span><span class="field">${icon('search')}<input type="search" name="q" placeholder="Title, author or DOI"></span></label>
    <label><span class="sr">Research area</span><select name="topic"><option value="">All research areas</option>${topics.map(t=>`<option value="${t.id}">${esc(topicNames[t.id] || t.title)}</option>`).join('')}</select></label>
    <label><span class="sr">Publication type</span><select name="kind"><option value="">All types</option><option value="journal">Journal articles</option><option value="conference">Conferences</option><option value="thesis">Theses</option></select></label>
    <label><span class="sr">Year</span><select name="year"><option value="">All years</option>${years.map(y=>`<option>${y}</option>`).join('')}</select></label>
    <button type="reset">Reset</button>
  </form>
  <div class="results">
    <p id="count" role="status">${publications.length} results</p>
    <label hidden><span class="sr">Sort by</span><select id="order"><option value="desc">Newest first</option><option value="asc">Oldest first</option></select></label>
  </div>
</section>\n<div id="records">
    ${years.map(year=>`<section class="by-year" aria-labelledby="year-${year}">
      <h2 id="year-${year}">${year}</h2>
      <div>${publications.filter(p=>p.year===year).map(publication).join('')}</div>
    </section>`).join('')}
  </div>
<section class="refs">
  <button type="button" id="more" aria-controls="records" hidden>Show more publications ${symbol('dn')}</button>
  <div>Download all references ${exportLinks('collection')}</div>
</section>`)

const period = str => esc(str).replace(/([A-Z])([A-Z]{2})\//g, (_,a,b)=>a+b.toLowerCase()+' ')
const leading = experience.filter(x=>x.organization==='Leading University')
const monthKey = s => s==='Present' ? Infinity : Number(s.slice(-4))*12 + 'JANFEBMARAPRMAYJUNJULAUGSEPOCTNOVDEC'.indexOf(s.slice(0,3).toUpperCase())/3
const order = (a,b)=>monthKey(a)-monthKey(b)
const dates = leading.flatMap(r=>r.period.split(' – ')).sort(order)
const careerSpan = dates[0]+' – '+dates.at(-1)
function appointment(item, description, extra='') {
  const location = (item.location || '').split(' (')[0].replace('New South Wales','NSW')
  return `<details class="job${extra}"${item.id?` id="${item.id}"`:''}${item===experience[0]?' open':''}>
    <summary><span class="date">${period(item.period)}</span>
      <span class="post"><b>${esc(item.title)}</b><span>${esc(item.organization)}</span></span>${chevron}
    </summary>
    <div class="jobcopy"><div class="loc">${symbol('pin')}${esc(location)}</div>${description}</div>
  </details>`
}
const sectionIcons = {education:'grad', skills:'code', training:'work', awards:'star', memberships:'group'}
function fold(id, title, body) {
  return `<details class="fold" id="${id}"${id==='education'?' open':''}>
    <summary>${symbol(sectionIcons[id])}<span>${esc(title)}</span>${chevron}</summary>
    <div class="foldtext">${body}</div>
  </details>`
}
const careerSections = [
  ['appointments','Appointments'],['education','Education'],['skills','Skills and languages'],
  ['training','Training'],['awards','Recognition'],['memberships','Memberships']
]
page('Experience','Professional appointments, academic qualifications, skills and awards of Dr Masrur Ahmed.',`
${introduction('Experience','Australia & Bangladesh','brief',profile.experienceIntro)}
<div class="jumps">${careerSections.map(([id,title])=>line('#'+id,title,symbol('dn'))).join('')}</div>
<section id="appointments" class="career"><h2>Appointments</h2>
  ${experience.filter(r=>!leading.includes(r)).map(r=>appointment(r,
    `<p>${esc(r.description)}</p>${r.additional?`<p>${esc(r.additional)}</p>`:''}`)).join('')}
  ${leading.length?appointment({
    period:careerSpan, title:'Teaching and academic leadership',
    organization:'Leading University', location:'Sylhet, Bangladesh'
  },leading.sort((a,b)=>order(b.period.split(' – ')[0],a.period.split(' – ')[0])).map(r=>
    `<h3>${esc(r.title)}</h3><p class="muted">${period(r.period)}</p><p>${esc(r.description)}</p>`).join(''),' leading'):''}
</section>
${fold('education','Education',education.map(e=>`<div class="uni">
  <span class="date">${period(e.period)}</span>
  <div><b>${esc(e.degree)}</b><p>${esc(e.institution)}</p>
    <div class="thesis">${e.paper ? line(byId.get(e.paper).path,e.thesis,externalArrow) : esc(e.thesis || '')}</div>
  </div>
</div>`).join(''))}
${fold('skills','Skills and languages',`<dl class="skills">${Object.entries(profile.skills).map(([key,items])=>`<div><dt>${({programming:'Programming',frameworks:'Frameworks',tools:'Tools and platforms',languages:'Languages'})[key] ?? esc(key)}</dt><dd>${esc(items.join(', '))}</dd></div>`).join('')}</dl>`)}
${fold('training','Training',list(profile.training.map(t=>[t.name,t.showOrganizer ? t.organizer : '',t.date].filter(Boolean).join(' · '))))}
${fold('awards','Recognition',list(profile.awards.filter(x=>!x.includes('Declined'))))}
${fold('memberships','Memberships',list(profile.memberships))}`)

const address = (title,value,mark) => `<div class="address">
  ${symbol(mark)}<div><h3>${title}</h3><a href="mailto:${esc(value)}">${esc(value)}</a></div>
  <button type="button" aria-label="Copy ${title} email address" data-email="${esc(value)}" hidden>${symbol('copy')}Copy</button><span role="status"></span>
</div>`
page('Contact','Contact Dr Masrur Ahmed in Sydney for research collaboration and professional enquiries.',`
${introduction('Contact',contact.location,'pin',contact.intro)}
<section class="contact-grid">
  <div class="addresses"><h2>Email</h2>
    ${address('Research and collaboration',email,'mail')}
    ${address('NSW Government enquiries',workEmail,'gov')}
  </div>
  <div class="net"><h2>Professional profiles</h2>
    ${profiles.map(([name,url],i)=>`<a href="${esc(url)}">${badges[i]} ${name} ${arrow}</a>`).join('')}
    <a href="${esc(researchGate)}"><span class="badge rg" aria-hidden="true">RG</span> ResearchGate ${arrow}</a>
  </div>
</section>
<section class="request asideband"><h2>Looking for a paper?</h2>
  <div>${line('publications.html','Browse publications')}${line('mailto:'+email+'?subject=Paper%20request','Request a copy',symbol('mail'))}</div>
</section>`)

const sitemapUrls = [...Object.values(pages), ...records.map(r => r.path)]
  .map(path => new URL(path, base).href)
out('portfolio-urls.txt', sitemapUrls.join('\n') + '\n')
out('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map(url => `  <url><loc>${esc(url)}</loc></url>`).join('\n')}
</urlset>
`)
