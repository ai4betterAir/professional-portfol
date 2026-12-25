// Render every study in the HTML so the links also work without JavaScript.
const studies = document.getElementById('studies')
const items = [...studies.querySelectorAll('article')]
const controls = document.querySelector('.highlights .controls')
const counter = controls.querySelector('#counter')

if (items.length > 1) {
  let active = 0
  function show(index) {
    active = (index + items.length) % items.length
    items.forEach((item, i) => { item.hidden = i !== active })
    counter.textContent = (active + 1) + ' / ' + items.length
  }
  const [previous, next] = controls.querySelectorAll('button')
  previous.addEventListener('click', () => show(active - 1))
  next.addEventListener('click', () => show(active + 1))
  studies.classList.add('ready')
  show(0)
  controls.hidden = false
}
