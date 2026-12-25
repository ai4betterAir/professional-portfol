import assert from 'node:assert/strict'

export function renderMetrics(snapshot, url, esc) {
  if (!snapshot) {
    return `<p class="metrics-source"><a href="${esc(url)}">Citations, h-index and i10-index on Google Scholar</a></p>`
  }
  const { authorId, date, citations, hIndex, i10Index, source } = snapshot
  assert.equal(authorId, new URL(url).searchParams.get('user'))
  assert.equal(source, 'Google Scholar')
  assert.match(date, /^\d{4}-\d\d-\d\d$/)
  assert.equal(new Date(date).toISOString().slice(0,10),date)
  for (const n of [citations,hIndex,i10Index]) assert(Number.isSafeInteger(n) && n > 0)
  assert(citations >= Math.max(hIndex*hIndex,i10Index*10))
  assert(hIndex < 10 || i10Index >= hIndex)
  const asOf = new Date(date).toLocaleDateString('en-AU',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'})
  return `<div class="metrics" role="group" aria-label="All-time research metrics">
    <dl>${[['Citations',citations],['h-index',hIndex],['i10-index',i10Index]].map(([label,n]) =>
      `<div><dt>${label}</dt><dd>${n.toLocaleString('en-AU')}</dd></div>`).join('')}</dl>
    <p class="metrics-source"><a href="${esc(url)}">Google Scholar</a> · All time · <time datetime="${date}">${asOf}</time></p>
  </div>`
}
