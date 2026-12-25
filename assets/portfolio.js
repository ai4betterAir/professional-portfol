const form = document.querySelector('#filters')
if (form) {
  const groups = [...document.querySelectorAll('.by-year')]
  const records = document.querySelector('#records')
  const count = document.querySelector('#count')
  const order = document.querySelector('#order')
  const {q, topic, year} = form.elements
  const fields = [q,topic,year]
  const normal = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
  const papers = [...records.querySelectorAll('article')].map(el => ({
    el, text:normal(el.dataset.year + ' ' + el.textContent)
  }))
  function filter() {
    const terms = normal(q.value).split(/\s+/)
    let matches = 0
    for (const {el, text} of papers) {
      el.hidden = Boolean((topic.value && topic.value !== el.dataset.topic) ||
        (year.value && year.value !== el.dataset.year) || !terms.every(t => text.includes(t)))
      if (!el.hidden) matches++
    }
    for (const group of groups) group.hidden = !group.querySelector('article:not([hidden])')
    count.textContent = matches ? `${matches} of ${papers.length} publications` : 'No matches. Try clearing filters.'
    const query = new URLSearchParams()
    for (const field of fields) if (field.value) query.set(field.name,field.value)
    if (order.value === 'asc') query.set('sort','asc')
    const target = document.getElementById(location.hash.slice(1))
    history.replaceState(null,'',location.pathname + (query.size ? '?' + query : '') + (target && !target.closest('[hidden]') ? location.hash : ''))
  }
  function sortResults() {
    records.append(...(order.value==='asc' ? [...groups].reverse() : groups))
    filter()
  }
  const query = new URLSearchParams(location.search)
  for (const field of fields) {
    field.value = query.get(field.name) || ''
    if (field.selectedIndex === -1) field.selectedIndex = 0
  }
  form.hidden = false
  order.parentElement.hidden = false
  order.value = query.get('sort') === 'asc' ? 'asc' : 'desc'
  sortResults()
  order.addEventListener('change',sortResults)
  form.addEventListener('submit', e => { e.preventDefault(); filter() })
  form.addEventListener('input',filter)
  form.addEventListener('reset', () => setTimeout(filter,0))
}

for (const button of document.querySelectorAll('[data-copy],[data-email]')) {
  const status = button.nextElementSibling
  const value = button.dataset.copy || button.dataset.email
  button.hidden = false
  let timer
  button.addEventListener('click', async () => {
    clearTimeout(timer)
    try {
      await navigator.clipboard.writeText(value)
      status.textContent = button.dataset.email ? 'Email address copied' : 'Citation copied'
      timer=setTimeout(()=>status.replaceChildren(),3500)
    } catch {
      const text = document.createElement('textarea')
      text.value = value
      text.readOnly = true
      text.setAttribute('aria-label','Select and copy')
      text.rows = button.dataset.email ? 2 : 6
      status.replaceChildren('Select the text to copy it manually.',text)
      text.select()
    }
  })
}

const contents = document.querySelector('.contents')
if (contents) {
  const button = contents.querySelector('button')
  const links = [...contents.querySelectorAll('a')]
  const sections = links.map(link=>document.getElementById(link.hash.slice(1)))
  button.hidden = false
  button.addEventListener('click',()=>button.setAttribute('aria-expanded',button.getAttribute('aria-expanded')!=='true'))
  for (const link of links) link.addEventListener('click',()=>button.setAttribute('aria-expanded','false'))
  let active = -1
  function markSection() {
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
    let next = sections.findLastIndex(section=>section.getBoundingClientRect().top <= window.innerHeight*.28)
    if (atEnd) next = sections.findIndex(section=>'#'+section.id===location.hash && section.getBoundingClientRect().top >= -1)
    if (next<0) next = atEnd ? links.length-1 : 0
    if (next === active) return
    links[active]?.removeAttribute('aria-current')
    links[next].setAttribute('aria-current','location')
    active=next
  }
  markSection()
  window.addEventListener('scroll',markSection,{passive:true})
  window.addEventListener('resize',markSection)
  window.addEventListener('hashchange',markSection)
}
