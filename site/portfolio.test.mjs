import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import './build.mjs'

const load = name => readFileSync('dist/' + name, 'utf8')
const pages = ['index','research','experience','publications','contact']
import data from '../src/data/portfolio.js'

test('static pages have valid local links, metadata and no legacy services', () => {
  for (const page of pages) {
    const html = load(page + '.html')
    assert.equal(html.match(/<h1>/g)?.length, 1)
    assert.match(html, /<link rel="canonical"/)
    assert.equal(/<meta name="google-site-verification" content="[-\w]+"/.test(html.split('</head>')[0]), page === 'index')
    assert.doesNotMatch(html, /_spark|Sync Scholar|Visitor Analytics|href="#"|\/src\/|\{\{/)
    JSON.parse(html.match(/application\/ld\+json">(.+?)<\/script>/)[1])
    for (const [,href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https:|mailto:)/.test(href)) continue
      const url = new URL(href,'https://portfolio.test/'+page+'.html')
      const path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
      assert.ok(existsSync('dist/'+path),href)
      if (url.hash) assert.ok(load(path).includes('id="'+url.hash.slice(1)+'"'), href)
      const topic = url.searchParams.get('topic')
      if (topic) assert.ok(load(path).includes('data-topic="'+topic+'"'),topic)
    }
  }
})

test('Experience uses the current dates and lists', () => {
  const html=load('experience.html')
  const escape = text=>text.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  for(const item of [...data.experience,...data.education]){
    const date=item.period.replace(/([A-Z])([A-Z]{2})\//g,(_,a,b)=>a+b.toLowerCase()+' ')
    assert.ok(html.includes(escape(date)),date)
    assert.ok(html.includes(escape(item.title || item.degree)))
  }
  for(const text of [...data.memberships,...data.training.map(t=>t.name),...data.awards.filter(x=>!x.includes('Declined'))]) {
    assert.ok(html.includes(escape(text)),text)
  }
})

test('all papers can be found and selected papers have direct DOI links', () => {
  const html = load('publications.html')
  assert.equal(html.match(/<article /g)?.length, data.publications.length)
  assert.equal(html.match(/data-copy=/g)?.length, data.publications.length)
  assert.equal(load('index.html').match(/class="pub" href="https:\/\/doi.org\//g)?.length ?? 0, data.home.selected.length)
  assert.equal(html.match(/class="tools">[^\n]*scholar\?q=|>Search Scholar</g)?.length, data.publications.length)
  assert.doesNotMatch(html, /10\.5897\/JCECT\.9000004/)
  assert.match(html,/10\.3390\/atmos15121535/)
})

test('branch-based Pages and the Actions artifact serve the same files', async () => {
  const { readdirSync } = await import('node:fs')
  for (const file of [...pages.map(page=>page+'.html'), 'sitemap.xml', 'portfolio-urls.txt',
    ...readdirSync('dist/assets').map(name=>'assets/'+name)]) {
    assert.ok(readFileSync(file).equals(readFileSync('dist/'+file)), 'Run npm run build and stage '+file)
  }
})

test('only dated, source-checked all-time metrics appear',async()=>{
  const {renderMetrics}=await import('./metrics.mjs')
  const url=data.research.googleScholar
  const sample={authorId:'i7GuBkUAAAAJ',source:'Google Scholar',date:'2026-01-31',citations:1934,hIndex:18,i10Index:25}
  const markup=renderMetrics(sample,url,String)
  assert.match(markup,/1,934/)
  assert.match(markup,/31 January 2026/)
  assert.doesNotMatch(markup,/AD Scientific Index/)
  const indirect=renderMetrics({...sample,source:'AD Scientific Index'},url,String)
  assert.match(indirect,/4307604\/">AD Scientific Index/)
  assert.match(indirect,/Accessed <time/)
  assert.throws(()=>renderMetrics({...sample,source:'other'},url,String))
  assert.throws(()=>renderMetrics({...sample,authorId:'x'},url,String))
  assert.throws(()=>renderMetrics({...sample,i10Index:null},url,String))
  for (const name of ['index','publications']){
    assert.equal(load(name+'.html').includes('class="metrics"'),Boolean(data.research.scholar))
  }
})

test('both live entry points render the same all-time values and snapshot date', () => {
  const snapshot = data.research.scholar
  if (!snapshot) return
  for (const page of ['index','publications']) {
    const block=load(page+'.html').split('class="metrics"')[1].split('</time>')[0]
    for (const [name,field] of [['Citations','citations'],['h-index','hIndex'],['i10-index','i10Index']]) {
      assert.ok(block.includes('<dt>'+name+'</dt><dd>'+snapshot[field].toLocaleString('en-AU')+'</dd>'),name)
    }
    assert.ok(block.includes('<time datetime="'+snapshot.date+'">'))
  }
})

test('each page has consistent primary navigation and a single current page', () => {
  for (const name of pages) {
    const html=load(name+'.html')
    const nav=html.match(/<nav[^>]*>(.*?)<\/nav>/s)[1]
    assert.equal(nav.match(/<a /g).length,5)
    assert.equal(nav.match(/aria-current="page"/g).length,1)
    assert.ok(nav.includes('href="'+(name==='index'?'./':name+'.html')+'" aria-current="page"'))
  }
  assert.equal(load('contact.html').match(/data-email=/g).length,2)
})

test('the only CV download is at the bottom of Contact', () => {
  assert.match(load('assets/Masrur-Ahmed-CV.pdf'),/^%PDF/)
  const paths = [...pages, ...data.publications.map(p=>'papers/'+p.id)]
  for (const name of paths) {
    const html = load(name+'.html')
    const offset = name === 'contact' ? html.indexOf('<section class="panorama ') : html.length
    assert.ok(offset >= 0)
    const other = html.slice(0,offset) + (name === 'contact' ? html.slice(html.indexOf('</main>')) : '')
    assert.doesNotMatch(other,/Masrur-Ahmed-CV\.pdf|curriculum vitae|\bCV\b(?!-)/i,name)
    if (name === 'contact') {
      assert.equal(html.split('Masrur-Ahmed-CV.pdf').length,2)
      assert.match(html.slice(offset), /<h2>Curriculum vitae<\/h2><a class="primary" href="assets\/Masrur-Ahmed-CV\.pdf" download>Download CV/)
    }
  }
})

test('publication years group all records and research links use each topic once', () => {
  const archive=load('publications.html')
  const years=[...new Set(data.publications.map(p=>p.year))].sort((a,b)=>b-a)
  const groups=[...archive.matchAll(/<section class="by-year" aria-labelledby="year-(\d{4})">([\s\S]*?)<\/section>/g)]
  assert.deepEqual(groups.map(g=>Number(g[1])),years)
  for (const [,year,group] of groups) {
    const ids=[...group.matchAll(/<article id="([^"]+)"/g)].map(match=>match[1])
    assert.deepEqual(ids,data.publications.filter(p=>String(p.year)===year).map(p=>p.id))
  }
  const research=load('research.html')
  for (const t of data.researchFocusAreas)
    assert.equal(research.split('href="publications.html?topic='+t.id+'"').length,2)
})

test('homepage research count matches the archive', () => {
  const home = load('index.html')
  assert.ok(home.includes('href="publications.html">Research outputs</a></dt><dd>'+data.publications.length+'</dd>'))
  assert.match(home,/class="primary" href="research.html"/)
  assert.equal(home.match(/<img /g).length,1)
  const doi = data.publications.filter(p=>p.doi).map(p=>p.doi.toLowerCase())
  assert.equal(new Set(doi).size,doi.length)
})

test('archive distinguishes individual bylines and indexes both CASANZ contributions', () => {
  const archive = load('publications.html')
  assert.ok(archive.includes('data-author="'+data.personal.name+'"'))
  for (const paper of data.publications) {
    const byline = load('papers/'+paper.id+'.html').match(/<p class="authors">(.+?)<\/p>/)[1]
    assert.ok((byline.match(/<strong>/g)||[]).length <= 1, paper.id)
    assert.ok(archive.includes('<p class="authors">'+byline+'</p>'),paper.id)
  }
  for (const id of ['modular-forecast-2024','wrf-cmaq-dust-2024']) {
    const paper = data.publications.find(p=>p.id===id)
    assert.ok(paper.journal.includes('CASANZ 2024'))
    assert.ok(load('papers/'+id+'.html').includes('name="citation_pdf_url" content="'+paper.url+'"'))
  }
})

test('CV metrics label the reported month and can be replaced by a direct snapshot', async () => {
  const {renderMetrics} = await import('./metrics.mjs')
  const snapshot = {authorId:'i7GuBkUAAAAJ',source:'Academic CV',date:'2026-08',citations:1809,hIndex:20,i10Index:30}
  const render = dataSet => renderMetrics(dataSet,data.research.googleScholar,String,49)
  assert.match(render(snapshot),/Reported.*August 2026/)
  assert.throws(()=>render({...snapshot,date:'2026-08-01'}))
  assert.doesNotMatch(render({...snapshot,source:'Google Scholar',date:'2026-12-24'}),/Academic CV/)
})

test('each main page has one captioned landscape directly above the footer', () => {
  const bridge = 'Keane Bridge and Ali Amjad’s Clock Tower · Sylhet, Bangladesh'
  const expected = {
    index:['cv-sydney','Sydney Harbour · Sydney, Australia'],
    research:['cv-tea','Tea gardens · Sylhet, Bangladesh'],
    publications:['cv-basin','Murray–Darling Basin · Australia'],
    experience:['cv-sisters','Three Sisters · Blue Mountains, Australia'],
    contact:['cv-bridge',bridge]
  }
  for (const name of pages) {
    const [image,caption] = expected[name]
    const html = load(name+'.html')
    const banner = html.slice(html.indexOf('class="panorama '))
    assert.equal(html.match(/<img /g)?.length, 1)
    assert.equal(html.match(/<figure>/g)?.length, 1)
    assert.ok(banner.includes('<img src="assets/'+image+'.webp"'))
    assert.ok(banner.includes('<figcaption>'+caption+'</figcaption>'))
    assert.ok(html.includes('property="og:image:alt" content="'+caption+'"'))
    assert.match(banner, /loading="lazy"/)
    assert.match(banner, /<\/figure>\s*<\/(?:section|div)>\s*<\/main>\s*<footer>/)
    assert.doesNotMatch(html, /fetchpriority="high"/)
    assert.ok(!html.includes('assets/home-'))
  }
})

test('individual papers keep their existing styles without landscape images', () => {
  const styles = html => [...html.matchAll(/<link rel="stylesheet" href="(?:\.\.\/)?([^"]+)"/g)].map(match=>match[1])
  const paperStyles = ['assets/portfolio.css','assets/inside.css']
  for (const p of data.publications) {
    const html = load('papers/'+p.id+'.html')
    assert.deepEqual(styles(html),paperStyles)
    assert.match(html, /<body [^>]*class="detail paper"/)
    assert.match(html, /<a href="\.\.\/publications\.html" aria-current="page">Publications<\/a>/)
    assert.doesNotMatch(html, /<(?:img|figure|picture)\b|class="panorama |assets\/cv-[^"]+\.webp/)
  }
})

test('the four section pages use the homepage base and alternate colours by section', () => {
  for (const page of pages.filter(name=>name!=='index')) {
    const html = load(page+'.html')
    assert.equal(html.split('href="assets/sections.css"').length,2)
    assert.ok(html.indexOf('assets/sections.css') > html.indexOf('assets/home.css'))
    assert.doesNotMatch(html, /assets\/highlights\.js/)
  }
  const palette = load('assets/sections.css')
  for (const colour of ['sky','sand','mint','lilac','blush','aqua']) {
    assert.ok(palette.includes('--'+colour+':linear-gradient('))
  }
  assert.doesNotMatch(load('index.html'),/assets\/(?:sections|portfolio)\.css/)
  const css = load('assets/home.css')
  assert.ok((css.match(/linear-gradient\(/g) ?? []).length >= 6)
  const fonts = [...css.matchAll(/url\("([^"]+\.woff)"\)/g)]
  assert.equal(fonts.length,6)
  for (const [,font] of fonts) assert.ok(existsSync('dist/assets/'+font))
})

test('homepage research links, highlights and selected papers come from the editable sections', () => {
  const html = load('index.html')
  assert.match(html,/src="assets\/highlights\.js"/)
  assert.match(html,/<div id="studies" aria-live="polite" aria-atomic="true">/)
  assert.equal(html.match(/<article>/g)?.length,data.home.highlights.length)
  for (const item of data.home.highlights) assert.ok(html.includes('href="'+item.href+'"'))
  for (const direction of ['Previous','Next']) {
    assert.ok(html.includes('aria-label="'+direction+' highlight" aria-controls="studies"'))
  }
  for (const item of data.home.interests) {
    assert.ok(html.includes('class="topiclink" href="research.html#'+item.id+'"'))
  }
  for (const {id} of data.home.selected) {
    const record = data.publications.find(p=>p.id===id)
    assert.ok(html.includes('class="pub" href="https://doi.org/'+record.doi+'"'))
  }
})

test('the main pages keep their own styles and interactions', () => {
  assert.match(load('index.html'),/href="assets\/home\.css"/)
  assert.doesNotMatch(load('index.html'),/assets\/inside\./)
  for (const page of pages.filter(name=>name!=='index')) {
    const html=load(page+'.html')
    assert.match(html,/assets\/home\.css/)
    assert.match(html,/class="wave"/)
    assert.doesNotMatch(html,/assets\/(?:portfolio|inside|palette)\.css/)
    const toggle = page==='research' || page==='experience'
    assert.ok(html.includes(toggle ? 'assets/sections.js' : 'assets/portfolio.js'))
    if(page==='publications') assert.match(html,/assets\/inside\.js/)
    if(page==='research') {
      assert.equal(html.match(/class="study-note"/g).length,data.researchPage.areas.length)
      assert.equal(html.match(/class="topic"/g).length,data.researchPage.areas.length)
      assert.match(html,/id="expand"/)
    }
    if(page==='experience') {
      for(const section of ['education','skills','training','awards','memberships']){
        assert.ok(html.includes('href="#'+section+'"'))
        assert.ok(html.includes('<details class="fold" id="'+section+'"'))
      }
    }
  }
})

test('the full archive and appointment details are present in static HTML', () => {
  const archive = load('publications.html')
  assert.equal(archive.match(/<details class="citation">/g).length, data.publications.length)
  assert.match(archive,/id="archive-search"/)
  assert.match(archive,/id="more"/)
  const experience = load('experience.html')
  const leading=data.experience.filter(r=>r.organization==='Leading University').length
  if (leading) {
    const roles=experience.split('class="job leading"')[1].split('</details>')[0]
    assert.equal(roles.match(/<h3>/g).length,leading)
  }
  assert.equal(experience.match(/class="loc"/g).length,data.experience.length-leading+Number(leading>0))
  for(const item of data.education.filter(e=>e.paper)) assert.ok(experience.includes('papers/'+item.paper+'.html'))
})

test('individual records, structured metadata and reference downloads match the archive', () => {
  const sitemap=load('sitemap.xml')
  const archive=load('publications.html')
  assert.equal(sitemap.match(/<loc>/g).length,data.publications.length+5)
  for (const p of data.publications) {
    const path='papers/'+p.id
    const html=load(path+'.html')
    const schema=JSON.parse(html.match(/application\/ld\+json">(.+?)<\/script>/)[1])
    assert.equal(schema.headline,p.title)
    assert.ok(schema['@type'].includes('ScholarlyArticle'))
    assert.ok(sitemap.includes('<loc>'+schema.url+'</loc>'))
    assert.ok(archive.includes('href="'+path+'.html"'))
    assert.equal(html.match(/name="citation_author"/g).length,p.authors.split(',').length)
    assert.ok(html.includes('name="citation_publication_date" content="'+p.year))
    assert.ok(html.includes('rel="canonical" href="'+schema.url+'"'))
    assert.ok(html.includes('name="citation_title"'))
    const bib=load(path+'.bib'),ris=load(path+'.ris')
    assert.match(bib,/^@(article|inproceedings|misc|phdthesis)\{/)
    assert.ok(bib.includes('{'+p.id+','))
    assert.ok(ris.includes('TI  - '+p.title+'\n'))
    assert.equal(ris.match(/^AU  -/gm).length,schema.author.length)
    if (p.doi) {
      assert.ok(html.includes('name="citation_doi" content="'+p.doi+'"'))
      assert.ok(bib.includes('doi = {'+p.doi+'}'))
      assert.ok(ris.includes('DO  - '+p.doi+'\n'))
    }
    for(const [,href] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
      if (/^(https:|mailto:)/.test(href)) continue
      const url=new URL(href,'https://portfolio.test/'+path+'.html')
      const file=url.pathname.slice(1)||'index.html'
      assert.ok(existsSync('dist/'+file),href)
      if(url.hash)assert.ok(load(file).includes('id="'+url.hash.slice(1)+'"'),href)
    }
    for (const ext of ['.bib','.ris','.html']) assert.equal(load(path+ext),readFileSync(path+ext,'utf8'))
  }
  for (const ext of ['.bib','.ris']) {
    const collection=load('papers/collection'+ext)
    assert.equal(collection,data.publications.map(p=>load('papers/'+p.id+ext)).join('\n'))
  }
})

test('profile links, original artwork, share previews and fallbacks remain usable', () => {
  for(const name of pages) {
    const html=load(name+'.html')
    const share=html.match(/property="og:image" content=".*?assets\/([^"]+)"/)[1]
    assert.equal(share,'share-'+(name==='index'?'home':name)+'.jpg')
    assert.ok(existsSync('dist/assets/'+share))
    assert.match(html, /<img src="assets\/cv-[a-z]+\.webp" width="812" height="\d+" alt="[^"]+" loading="lazy">/)
  }
  for (const p of data.publications) {
    const record = load('papers/'+p.id+'.html')
    if (!p.record && !p.doi && !p.url) {
      assert.ok(record.includes('mailto:'+data.contact.email+'?subject=Paper%20request'))
      assert.ok(record.includes('Request a copy'))
    }
    if (p.record) assert.ok(record.includes('href="'+p.record.replaceAll('&','&amp;')+'"'))
  }
  const details=load('papers/nox-dhaka-2012.html')
  assert.match(details,/href="https:\/\/www.oalib.com\/research\/1364580"/)
  assert.doesNotMatch(details,/href="https:\/\/doi.org\/10.5923\/j.ajee.20120202.07"/)
  assert.ok(load('research.html').includes('experience.html#nsw-science'))
  assert.ok(load('experience.html').includes('id="nsw-science"'))
  assert.ok(load('contact.html').includes(data.contact.researchGate.replaceAll('&','&amp;')))
  assert.ok(load('publications.html').includes('select name="kind"'))
  assert.ok(load('index.html').includes({'Academic CV':'Reported','AD Scientific Index':'Accessed','Google Scholar':'Last verified'}[data.research.scholar.source]))
})

test('both sitemaps cover every indexable canonical page exactly once', () => {
  const base = 'https://ai4betterair.github.io/professional-portfol/'
  const paths = [...pages.map(name => name+'.html'), ...data.publications.map(p => 'papers/'+p.id+'.html')]
  const expected = paths.map(path => {
    const html = load(path)
    assert.doesNotMatch(html, /\bnoindex\b/i)
    const url = base + (path === 'index.html' ? '' : path)
    assert.ok(html.includes('<link rel="canonical" href="'+url+'">'), path)
    return url
  })
  assert.equal(new Set(expected).size, paths.length)
  const xml = [...load('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1])
  assert.deepEqual([...xml].sort(), [...expected].sort())
  assert.equal(load('portfolio-urls.txt'), xml.join('\n')+'\n')
})

test('public profile and contact files omit phone data',()=>{
  for(const file of ['profile','contact']){
    assert.doesNotMatch(readFileSync('src/data/'+file+'.json','utf8'), /"(?:phone|mobile|telephone)"\s*:|(?:\+61[ .-]?4|04)(?:[ .-]?\d){8}\b/i)
  }
})
