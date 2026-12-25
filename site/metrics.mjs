import assert from 'node:assert/strict'

export function renderMetrics(snapshot, url, esc, outputs, profileIcon='') {
  if (!snapshot) {
    return `<p class="metrics-source"><a href="${esc(url)}">Citations, h-index and i10-index on Google Scholar</a></p>`
  }
  const { authorId, date, citations, hIndex, i10Index, source } = snapshot
  assert.equal(authorId, new URL(url).searchParams.get('user'))
  const secondary = source === 'AD Scientific Index'
  const fromCV = source === 'Academic CV'
  assert(secondary || fromCV || source === 'Google Scholar')
  if (secondary || fromCV) assert.equal(authorId, 'i7GuBkUAAAAJ')
  assert.match(date, fromCV ? /^\d{4}-\d\d$/ : /^\d{4}-\d\d-\d\d$/)
  assert.equal(new Date(date).toISOString().slice(0,date.length),date)
  for (const n of [citations,hIndex,i10Index]) assert(Number.isSafeInteger(n) && n > 0)
  assert(citations >= Math.max(hIndex*hIndex,i10Index*10))
  assert(hIndex < 10 || i10Index >= hIndex)
  const asOf = new Date(date).toLocaleDateString('en-AU',{timeZone:'UTC',day:fromCV ? undefined : 'numeric',month:'long',year:'numeric'})
  const count = outputs === undefined ? '' : `<div><dt><a href="publications.html">Research outputs</a></dt><dd>${outputs}</dd></div>`
  const via = secondary ? ' via <a href="https://adscientificindex.com/scientist/aa-masrur-ahmed/4307604/">AD Scientific Index</a>' : ''
  return `<div class="metrics" role="group" aria-label="All-time research metrics">
    <dl>${count}${[['Citations',citations],['h-index',hIndex],['i10-index',i10Index]].map(([label,n]) =>
      `<div><dt>${label}</dt><dd>${n.toLocaleString('en-AU')}</dd></div>`).join('')}</dl>
    <p class="metrics-source"><a href="${esc(url)}">Google Scholar${profileIcon ? ' '+profileIcon : ''}</a>${via}<br><span class="verified">${fromCV?'Reported':secondary?'Accessed':'Last verified'} <time datetime="${date}">${asOf}</time></span></p>
  </div>`
}
