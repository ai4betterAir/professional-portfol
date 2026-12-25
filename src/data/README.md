# Editing the portfolio

Open a JSON file here, select the pencil, edit the text and commit to `main` (or merge a pull request into `main`). Check [Deploy to GitHub Pages](https://github.com/ai4betterAir/professional-portfol/actions/workflows/deploy-pages.yml) in Actions. When it succeeds, refresh the [live site](https://ai4betterair.github.io/professional-portfol/). GitHub builds the published pages from the JSON files. Editing the generated HTML is unnecessary and those edits can be overwritten.

## Experience

| To change | Edit | Notes |
| --- | --- | --- |
| Appointments | [experience.json](experience.json) | Edit `appointments` in display order. The first role supplies the home page title and employer. Keep the NSW role's `nsw-science` ID. Leading University appointments are grouped by organisation. |
| Qualifications | [education.json](education.json) | An optional `paper` points to the publication ID for the thesis. |
| Skills and languages | [skills.json](skills.json) | Each group is a list of entries. |
| Courses and workshops | [training.json](training.json) | Each entry needs a name. Use the order you want displayed. Add `"showOrganizer": true` to display a provider separately. |
| Recognition | [recognition.json](recognition.json) | Entries containing “Declined” stay hidden. |
| Memberships | [memberships.json](memberships.json) | One organisation per entry. |

To add training, copy one object inside the list and change its values. Separate adjacent objects with a comma. The final object has no trailing comma.

```json
{
  "name": "Course title",
  "organizer": "Provider",
  "showOrganizer": true,
  "date": "Month and year"
}
```

## Other pages

| File | What it controls |
| --- | --- |
| [home.json](home.json) | Biography, interests, highlights and selected papers. Featured papers use existing IDs with DOIs. |
| [contact.json](contact.json) | Public email, links, location and contact introduction. Keep the LinkedIn address in its existing format without the protocol. |
| [research.json](research.json) | Research summaries, questions, methods, results and example paper IDs. |
| [editorial-roles.json](editorial-roles.json) | Editorial and reviewing roles. |
| [topics.json](topics.json) | Research area labels, descriptions and publication filter IDs. |
| [publications.json](publications.json) | All individual records, citation downloads, paper pages and links. Use a unique permanent ID, a matching topic ID, title, authors, journal or venue, year and type. Types are `journal`, `conference` and `thesis`. Follow an existing record. Lower `relatedOrder` values appear first in related research. |
| [profile.json](profile.json) | Display name, dated citation snapshot and automatic per-paper metrics. Preserve the other legacy fields. The Scholar importer manages the metrics separately from publication text. |

Keep IDs stable so existing links continue to work. Use double quotes and check that brackets match. All repository content is public. Keep private data out of these files. The downloadable CV is a separate PDF and needs its own update.

## Troubleshooting

A failed build leaves the last successful deployment online. Open the failed step under Actions to find the file or field, correct it and commit again. Local checks use Node 24 and Python 3. From the repository root run `npm run build`, `npm test` and `python3 -B site/test_scholar.py`. The live site uses the Actions build in `dist`. The checked-in HTML is a snapshot and may lag behind edits made directly to JSON until the next local build is committed.
