// Research descriptions and all career entries remain usable as native disclosures.
const expand = document.getElementById('expand')
if (expand) {
  const areas = [...document.querySelectorAll('.study-note')]
  const allOpen = () => areas.every(area => area.open)
  function update() {
    const open = allOpen()
    expand.firstChild.textContent = open ? 'Collapse all ' : 'Expand all '
    expand.querySelector('path').setAttribute('d',open ? 'M5 12h14' : 'M5 12h14M12 5v14')
  }
  expand.hidden = false
  expand.addEventListener('click', () => {
    const next = !allOpen()
    for (const area of areas) area.open = next
    update()
  })
  for (const area of areas) area.addEventListener('toggle',update)
  update()
}

// Expand each Experience entry on first sight, then respect manual changes.
const entries = [...document.querySelectorAll('.job, .fold')]
const pending = new Set(entries.filter(entry => !entry.open))
function reveal(entry) {
  pending.delete(entry)
  entry.open = true
}

function followSection() {
  const target = document.getElementById(location.hash.slice(1))
  if (!target?.matches('.study-note, .job, .fold')) return
  // Settle the document above a deep link before moving the viewport.
  for (const entry of pending) {
    if (entry.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) reveal(entry)
  }
  reveal(target)
  target.scrollIntoView({block:'start'})
}
followSection()
window.addEventListener('hashchange',followSection)
document.querySelectorAll('.jumps a').forEach(link => link.addEventListener('click', () => {
  if (link.hash === location.hash) followSection()
}))
if (pending.size && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(changes => {
    for (const {target,isIntersecting} of changes) {
      if (!isIntersecting) continue
      observer.unobserve(target)
      if (pending.has(target.parentElement)) reveal(target.parentElement)
    }
  }, {rootMargin:'0px 0px -12% 0px'})
  for (const entry of pending) {
    const heading = entry.querySelector('summary')
    observer.observe(heading)
    entry.addEventListener('toggle', () => {
      pending.delete(entry)
      observer.unobserve(heading)
    }, {once:true})
  }
} else {
  for (const entry of pending) reveal(entry)
}
