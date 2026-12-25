import './build.mjs'
import { cpSync, readdirSync } from 'node:fs'

// GitHub Pages can also deploy straight from main. Keep its entry points
// identical to the Pages Actions artifact without copying application sources.
for (const name of readdirSync('dist')) cpSync('dist/' + name, name, {recursive:true})
