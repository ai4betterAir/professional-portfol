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
