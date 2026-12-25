const paths = {
  'wave': 'M2 12C17 0 26 21 44 6M2 21C17 9 26 30 44 15M2 30C17 18 26 39 44 24',
  'pin': 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  'right': 'M4 12h16m-6-6 6 6-6 6',
  'external': 'M5 19 19 5M6 5h13v13',
  'up': 'M12 20V4m-6 6 6-6 6 6',
  'air-quality': 'M4 15h20a5.5 5.5 0 1 0-5.5-5.5M4 22h30a5 5 0 1 0-5-5M7 29h14a5 5 0 1 1-5 5M1.8 22h.1',
  'emissions': 'M4 36V21l10-6v7l10-6v6l6-3 1-7h5l2 24ZM10 29h3m6 0h3m6 0h3M33.5 7.5C33.5 3 26 11 22 5M15 6h2',
  'water-resources': 'M21 3c1 4 9 11 9 17a9 9 0 0 1-18 0c0-6 8-13 9-17ZM16.5 20A5 5 0 0 0 21 25M8 27c-11 5 1 10 13 10s24-5 13-10M13 31q8 3 16 0'
}

export function homeIcon(key, size=24, css='i') {
  const d = paths[key]
  return d ? `<svg class="${css}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>` : ''
}

export function renderHomepage({profile, links, byId, esc, metrics}) {
  const {home, personal, contact, experience} = profile
  const right = homeIcon('right')
  const areas = home.interests.map(({id,name,description}) => `
    <a class="topiclink" href="research.html#${id}">
      <div class="topichead">${homeIcon(id,42,'topic')}<h3>${esc(name)}</h3>${right}</div>
      <p>${esc(description)}</p>
    </a>`).join('')

  const highlights = home.highlights.map(({href,label,text}) => {
    const copy = esc(text).replace(/\b\d+–\d+ hours\b/g, '<span class="nowrap">$&</span>')
    return `<article><a href="${href}">${esc(label)} ${right}</a><p>${copy}</p></article>`
  }).join('\n    ')

  const publications = home.selected.map(({id,label}) => {
    const paper = byId.get(id)?.p
    if (!paper?.doi) throw new Error('Missing selected publication DOI for '+id)
    return `<a class="pub" href="https://doi.org/${esc(paper.doi)}" title="${esc(paper.title)}">
    <span>${paper.year}</span><strong>${esc(label)}</strong><cite>${esc(paper.journal)}</cite>${homeIcon('external')}
  </a>`
  }).join('\n  ')

  return `
<section class="profile">
  <div class="identity">
    <div class="place">${homeIcon('pin')}${esc(contact.footerLocation)}</div>
    <h1>${esc(personal.name)}</h1>
    <p class="role">${esc(experience[0].title)}</p>
    <p class="org">${esc(experience[0].organization)}</p>
  </div>
  <div class="intro">
    <p>${esc(personal.bio)}</p>
    <div class="actions">
      <a class="primary" href="research.html">Explore research ${right}</a>
      <a href="contact.html">Get in touch ${right}</a>
    </div>
    ${links}
  </div>
</section>
${metrics}
<section class="research">
  <div class="heading"><h2>Research areas</h2><a href="research.html">All research ${right}</a></div>
  <div class="topics">${areas}</div>
</section>
<section class="highlights" aria-label="Research highlights">
  <h2>Research highlights</h2>
  <div id="studies" aria-live="polite" aria-atomic="true">
    ${highlights}
  </div>
  <div hidden class="controls">
    <button type="button" aria-label="Previous highlight" aria-controls="studies">${right}</button>
    <span id="counter"></span>
    <button type="button" aria-label="Next highlight" aria-controls="studies">${right}</button>
  </div>
</section>
<section class="publications">
  <div class="heading"><h2>Selected publications</h2><a href="publications.html">All publications ${right}</a></div>
  ${publications}
</section>`
}
