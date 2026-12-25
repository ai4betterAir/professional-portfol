const form = document.querySelector('#filters')
if (form) {
  const papers = [...document.querySelectorAll('article')]
  const count = document.querySelector('#count')
  const {q, topic, year} = form.elements
  function filter() {
    const terms = q.value.toLowerCase().trim().split(/\s+/)
    let matches = 0
    for (const paper of papers) {
      const text = paper.textContent.toLowerCase()
      paper.hidden = Boolean((topic.value && topic.value !== paper.dataset.topic) ||
        (year.value && year.value !== paper.dataset.year) || !terms.every(t => text.includes(t)))
      if (!paper.hidden) matches++
    }
    count.textContent = matches ? `${matches} of ${papers.length} publications` : 'No matches. Try another search or clear the filters.'
    const query = new URLSearchParams()
    for (const field of [q,topic,year]) if (field.value) query.set(field.name,field.value)
    history.replaceState(null,'',location.pathname + (query.size ? '?' + query : '') + location.hash)
  }
  const query = new URLSearchParams(location.search)
  for (const field of [q,topic,year]) {
    field.value = query.get(field.name) || ''
    if (field.selectedIndex === -1) field.selectedIndex = 0
  }
  form.hidden = false
  filter()
  form.addEventListener('submit', e => { e.preventDefault(); filter() })
  form.addEventListener('input',filter)
  form.addEventListener('reset', () => setTimeout(filter,0))
  for (const button of document.querySelectorAll('[data-copy]')) {
    button.hidden = false
    button.addEventListener('click', async () => {
      const status = button.nextElementSibling
      try {
        await navigator.clipboard.writeText(button.dataset.copy)
        status.textContent = 'Citation copied'
      } catch {
        const text = document.createElement('textarea')
        text.value = button.dataset.copy
        text.setAttribute('aria-label','Select and copy this citation')
        text.rows = 6
        text.style.width = '100%'
        status.replaceChildren('Copy this citation manually',text)
        text.select()
      }
    })
  }
}
