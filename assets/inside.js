// Keep the static bibliography readable when JavaScript is unavailable.
function enableArchive(form) {
  const records = document.querySelector('#records')
  const groups = Array.from(records.children)
  const count = document.querySelector('#count')
  const order = document.querySelector('#order')
  const more = document.querySelector('#more')
  const {q, topic, year} = form.elements
  const fields = [q,topic,year]
  const normal = value => value.toLowerCase().normalize('NFKD')
    .replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim()
  const papers = new Map([...records.querySelectorAll('article')].map(el =>
    [el,normal(el.dataset.year+' '+el.textContent)]))
  const initial = 4
  let limit = initial

  function render() {
    const words = normal(q.value).split(/\s+/)
    let matches = 0
    const params = new URLSearchParams()
    for (const field of fields) if (field.value) params.set(field.name, field.value)
    const filtering = params.size > 0
    if (order.value==='asc') params.set('sort','asc')
    if (limit>initial && !filtering) params.set('show',String(limit))
    for (const el of records.querySelectorAll('article')) {
      const match = (!topic.value || el.dataset.topic===topic.value) &&
        (!year.value || el.dataset.year===year.value) &&
        words.every(word=>papers.get(el).includes(word))
      if (match) matches++
      el.hidden = !match || (!filtering && matches>limit)
    }
    for (const group of groups) group.hidden = !group.querySelector('article:not([hidden])')
    more.hidden = filtering || matches<=limit
    count.textContent = matches ? `${matches} ${matches===1?'result':'results'}` : 'No matches. Try clearing the filters.'
    const anchor = document.getElementById(location.hash.slice(1))
    const hash = anchor && !anchor.closest('[hidden]') ? location.hash : ''
    history.replaceState(null,'',location.pathname + (params.size?'?'+params:'') + hash)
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
    q.value=topic.value=year.value=''
    limit=papers.size
    render()
    target.scrollIntoView()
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
  form.addEventListener('reset',()=>setTimeout(startOver,0))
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

function openSection() {
  const panel=document.getElementById(location.hash.slice(1))
  if (panel?.matches('details.fold')) {
    panel.open=true
    panel.scrollIntoView({block:'start'})
  }
}
openSection()
window.addEventListener('hashchange',openSection)
document.querySelectorAll('.contents a').forEach(link=>link.addEventListener('click',()=>{
  const panel=document.getElementById(link.hash.slice(1))
  if (panel?.matches('details.fold')) panel.open=true
}))
