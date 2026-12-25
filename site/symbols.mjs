import { homeIcon } from './homepage.mjs'

// Match the homepage symbols, with additional paths for the four section pages.
const paths = {
  'dn': 'M12 4v15m-6-6 6 6 6-6',
  'plus': 'M5 12h14M12 5v14',
  'chev': 'M5 9l7 7 7-7',
  'book': 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  'sci': 'M9 3h6m-5 0v7L4 20q0 1 2 1h12q2 0 2-1l-6-10V3M8 14h8',
  'brief': 'M3 7h18v13H3ZM8 7V4h8v3M3 11q9 5 18 0M12 12v4',
  'mail': 'M2.5 5h19v14h-19ZM3 6l9 7 9-7',
  'copy': 'M8 8h12v13H8zM15 5V3H4v13h1',
  'down': 'M12 2v13m-5-5 5 5 5-5M4 15v5h16v-5',
  'grad': 'M2 9l10-5 10 5-10 5zM6 11v6q6 4 12 0v-6M22 9v8',
  'group': 'M14 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20c0-9 16-9 16 0M17 5a3 3 0 0 1 0 6m1 3q4 1 4 6',
  'star': 'M18 9a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM8 14l-1 8 5-3 5 3-1-8',
  'code': 'M7 6l-5 6 5 6m10-12 5 6-5 6M14 3l-4 18',
  'work': 'M3 4h18v12H3zM8 21l4-5 4 5M7 12l3-3 3 2 4-4',
  'gov': 'M2 8l10-5 10 5v1H2zM5 12v6m5-6v6m4-6v6m5-6v6M3 21h18',
  'deep-learning-hydrology': 'M3 21l10-16 9 13 6-9 11 16M8 14l5 2 4-4M3 28q4-4 9 0t9 0q4-4 9 0t9 0M3 35q4-4 9 0t9 0q4-4 9 0t9 0',
  'climate-energy': 'M5 29h32M10 35h22M11 24a10 10 0 0 1 20 0M21 3v6M6 9l4 4m26-4-4 4M3 22h3m30 0h3',
  'remote-sensing': 'M13 13 24 24l6-6-11-11zM18 22 8 32 2 26l10-10m14-3 9-9 5 5-9 9M19 29a7 7 0 0 0 8 8l-8-8Zm3 3 4-4M33 24q6 3 6 10M30 28q4 2 4 6M7 22l6 6M30 9l5 5'
}

export function symbol(key, size=24, css='i') {
  const d = paths[key]
  if (!d) return homeIcon(key, size, css)
  return `<svg class="${css}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`
}
