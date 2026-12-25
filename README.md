# Dr Masrur Ahmed · academic portfolio

The live [GitHub Pages site](https://ai4betterair.github.io/professional-portfol/) is generated with Node 20 or later. The homepage uses an illustrated Sydney Harbour panorama and three research images exported as WebP from the approved design. The HTML includes all primary content without client JavaScript.

- Run `npm test` to generate the pages and check links and records. Run `npm run build` to generate the production files in `dist` and refresh the identical static root files. Commit both source and root outputs when updating content, because branch Pages and the Actions deployment both serve this project.
- Run `npm ci` and `npm run dev` to build and preview at the project path. Rebuild after editing. Pushing to main triggers the existing Pages workflow.
- Edit the shared HTML in `site/template.html`, page code in `site/build.mjs`, and styles and browser code in `site/assets`. The Pages workflow publishes dist. The branch publisher uses the generated HTML, sitemap and assets in the root. The former Spark application and its deployment guides are retained as legacy material and are outside the production build.
- The active sources under src are the profile JSON and the institution symbols. Keep publication IDs unique and assign each to one research topic. See [publication updates](GOOGLE_SCHOLAR_INTEGRATION.md).
- The nine-page public academic CV is maintained in `site/assets/Masrur-Ahmed-CV.pdf`. Replace with the approved PDF and run the build. The legacy two-page generator in `site/cv.py` should not overwrite it.
- The contact page opens email links. There is no form backend or visitor location collection.
