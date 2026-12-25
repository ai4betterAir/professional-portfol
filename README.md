# Dr Masrur Ahmed · academic portfolio

The live [GitHub Pages site](https://ai4betterair.github.io/professional-portfol/) is generated with Node 20 or later. The approved homepage uses a cropped Sydney illustration from the Version 2 concept. The HTML includes all primary content without client JavaScript.

- Run `npm test` to generate the pages and check links and records. Run `npm run build` to generate just the production files in `dist`.
- Run `npm ci` and `npm run dev` to build and preview at the project path. Rebuild after editing. Pushing to main triggers the existing Pages workflow.
- Edit the shared HTML in `index.html`, page code in `site/build.mjs`, and styles and browser code in `site/assets`. Only the generated dist directory is published. The former Spark application and its deployment guides are retained as legacy material and are outside the production build.
- The active sources under src are the profile JSON and the institution symbols. Keep publication IDs unique and assign each to one research topic. See [publication updates](GOOGLE_SCHOLAR_INTEGRATION.md).
- The downloadable public CV contains selected career details and research. Regenerate with Python 3 and ReportLab using `python site/cv.py`. Check both pages before committing the file.
- The contact page opens email links. There is no form backend or visitor location collection.
