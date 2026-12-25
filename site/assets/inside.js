// Keep the static bibliography readable when JavaScript is unavailable.
function enableArchive(form) {
  const records = document.querySelector('#records')
  const groups = Array.from(records.children)
  const count = document.querySelector('#count')
  const order = document.querySelector('#order')
  const more = document.querySelector('#more')
  const {q, topic, kind, year} = form.elements
  const fields = [q,topic,kind,year]
  const normal = value => value.toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
  const queryText = raw => {
    let text=raw.trim()
    try {text=decodeURIComponent(text)} catch { /* A title can contain a literal percentage. */ }
    return text.replace(/^(?:(?:https?:\/\/)?(?:dx\.)?doi\.org\/|doi:\s*)/i,'').split(/[?#]/)[0]
  }
  const papers = new Map([...records.querySelectorAll('article')].map(el =>
    [el,normal([el.dataset.year,el.dataset.keywords,el.dataset.doi,
      el.querySelector('h3').textContent,el.querySelector('.authors').textContent,
      el.querySelector('cite').textContent].join(' '))]))
  const initial = 4
  let limit = initial

  function render() {
    const search=queryText(q.value)
    const doi=/^10[.]\d{4,9}\//.test(search)?search.toLowerCase().replace(/[.,;]+$/,''):''
    const words = normal(search).split(/\s+/)
    let matches = 0
    const params = new URLSearchParams()
    for (const field of fields) if (field.value) params.set(field.name, field.value)
    const filtering = params.size > 0
    if (order.value==='asc') params.set('sort','asc')
    if (limit>initial && !filtering) params.set('show',String(limit))
    for (const el of records.querySelectorAll('article')) {
      const match = (!topic.value || el.dataset.topic===topic.value) &&
        (!kind.value || el.dataset.kind===kind.value) &&
        (!year.value || el.dataset.year===year.value) &&
        (doi?el.dataset.doi.toLowerCase()===doi:words.every(word=>papers.get(el).includes(word)))
      if (match) matches++
      el.hidden = !match || (!filtering && matches>limit)
    }
    for (const group of groups) group.hidden = !group.querySelector('article:not([hidden])')
    more.hidden = filtering || matches<=limit
    const shown=filtering?matches:Math.min(limit,matches)
    count.textContent=matches?`Showing ${shown} of ${matches} ${matches===1?'publication':'publications'}`:'No matches. Try clearing the filters.'
    const anchor = document.getElementById(location.hash.slice(1))
    const hash = anchor && !anchor.closest('[hidden]') ? location.hash : ''
    const next=location.pathname+(params.size?'?'+params:'')+hash
    if (next!==location.pathname+location.search+location.hash) history.replaceState(null,'',next)
  }
  function startOver() {
    limit=initial
    render()
  }
  function sort() {
    records.append(...(order.value==='asc'?[...groups].reverse():groups))
  }
  function revealTarget() {
    const target = document.getElementById(location.hash.slice(1))
    if (!target || !records.contains(target)) return false
    if (![q,topic,kind,year].some(field=>field.value)) {
      const index=Array.from(records.querySelectorAll('article')).indexOf(target)
      if (index>=limit) limit=Math.min(papers.size,initial+Math.ceil((index+1-initial)/10)*10)
    }
    render()
    if (!target.closest('[hidden]')) target.scrollIntoView()
    return true
  }
  const params = new URLSearchParams(location.search)
  for (const field of fields) {
    field.value=params.get(field.name)||''
    if (field.selectedIndex===-1) field.value=''
  }
  order.value=params.get('sort')==='asc'?'asc':'desc'
  limit=Math.min(papers.size,Math.max(initial,parseInt(params.get('show'),10)||initial))
  form.hidden=order.parentElement.hidden=false
  sort()
  if (!revealTarget()) render()
  form.addEventListener('input',startOver)
  form.addEventListener('submit',event=>{event.preventDefault();startOver()})
  form.addEventListener('reset',()=>setTimeout(()=>{order.value='desc';sort();startOver()},0))
  order.addEventListener('change',()=>{sort();startOver()})
  window.addEventListener('hashchange',revealTarget)
  more.addEventListener('click',()=>{
    const first = records.querySelector('article[hidden]')
    limit=Math.min(papers.size,limit+10)
    render()
    first?.querySelector('a').focus({preventScroll:true})
    first?.scrollIntoView({block:'nearest'})
  })
}

const archiveForm=document.querySelector('#archive-search')
if (archiveForm) enableArchive(archiveForm)

// Reveal Experience entries once. A reader can still collapse any entry.
const pending = new Set(document.querySelectorAll('.timeline .roles details:not([open])'))
const revealPanel = panel => {
  pending.delete(panel)
  panel.open = true
}
function openSection() {
  const panel = document.getElementById(location.hash.slice(1))
  const note = panel?.querySelector(':scope > details.study-note')
  if (note) {
    note.open = true
    panel.scrollIntoView({block:'start'})
    return
  }
  if (!panel?.matches('details.fold,details.role-info')) return
  // Settle the height above a deep link and fill the viewport below it
  // before scrolling. Otherwise the page can initially be too short.
  revealPanel(panel)
  for (const entry of pending) {
    if (entry.getBoundingClientRect().top >= panel.getBoundingClientRect().top + innerHeight) break
    revealPanel(entry)
  }
  panel.scrollIntoView({block:'start'})
}
openSection()
window.addEventListener('hashchange',openSection)
document.querySelectorAll('.contents a').forEach(link=>link.addEventListener('click',()=>{
  const panel=document.getElementById(link.hash.slice(1))
  if (panel?.matches('details.fold,details.role-info')) revealPanel(panel)
}))

if (pending.size && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue
      reveal.unobserve(target)
      if (pending.has(target.parentElement)) revealPanel(target.parentElement)
    }
  })
  for (const panel of pending) {
    const heading = panel.querySelector('summary')
    reveal.observe(heading)
    panel.addEventListener('toggle', () => {
      pending.delete(panel)
      reveal.unobserve(heading)
    }, {once:true})
  }
} else {
  for (const panel of pending) revealPanel(panel)
}
