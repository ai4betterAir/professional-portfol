# Publication records and citation metrics

The homepage and Publications page use a dated, static snapshot in `src/data/profile.json`. Visitors do not need to contact Google to read the figures.

## Sources and freshness

The August 2026 academic CV supplied the initial baseline of 1,809 citations, h-index 20 and i10-index 30. These are self-reported all-time Google Scholar figures. The month is stored without an invented day. The homepage counts distinct portfolio records separately, including theses. The former AD Scientific Index snapshot was indirect and had no measurement date.

A validated [Google Scholar profile](https://scholar.google.com/citations?user=i7GuBkUAAAAJ&hl=en) replaces this snapshot and changes the attribution and date together. Use only the All column. The website never estimates citation metrics from the number of publications.

## Automatic refresh

The **Refresh public Scholar profile** workflow runs daily at 21:17 UTC (08:17 AEDT or 07:17 AEST in Sydney) and supports manual dispatch on main. Changes to the workflow or importer on main also run a live check. The workflow sends one request to the SerpApi Google Scholar Author API for i7GuBkUAAAAJ, requesting up to 100 papers. It reads all three career totals from the All column. The total number of papers in the portfolio may differ from the number returned by the service.

Store the key in the Actions repository secret `SERPAPI_KEY`. Only the importer step receives it. Never commit the key, the request URL or raw API output. A missing key, service failure, invalid response or failed validation stops the run before publishing and keeps the previous verification date. Check the source and date on the homepage and Publications page. A separate 10:30 Sydney check reviews the run and compares both pages with the stored snapshot.

The importer checks the author, profile IDs, at least eight title matches, metric consistency and large decreases. It records individual citation counts only for matched papers. The workflow builds and tests before committing and deploying. It needs write access to repository contents for the refresh job and Pages permissions for the publish job.

The importer stops before changing the snapshot if the response has a next page, reaches the 100-row request limit, or loses more than 15% of the previously matched papers or per-paper counts. Review those failures in Actions. The seven unrelated or misindexed entries and three separate preprints do not contribute to that coverage check. When a merge retains a preprint ID, the importer checks the journal title, venue, year and Ahmed byline and requires the old journal ID to be absent. It uses the count returned by Scholar once.

After a successful import, review `site/scholar-review.json`. Check any unmatched titles and IDs and the Show more flag. Even a successful run can be partial. Never remove publications just because they are absent from a response. Confirm new publications against [ORCID](https://orcid.org/0000-0002-7941-3902), Crossref or the publisher. Check authorship and duplicates, including preprint and published versions. Add a unique publication ID to the appropriate topic. Store a bare DOI in `doi` or a verified record link in `url`. Otherwise the website provides a Scholar title search.

## Reviewed records

The [decision register](site/scholar-decisions.json) records the evidence for each of the 13 entries reviewed on 25 December 2026. Match an existing work by its stable portfolio ID. Link a preprint to the journal work as a version without adding its citation count to the journal count. Keep other authors out of the portfolio. Leave incomplete references in the review queue until there is evidence to identify them.

The importer checks the Scholar ID, title and author list before applying each decision. A changed title or byline goes back for review. In the report, matched works, excluded entries and pending records together account for every Scholar row. The portfolio count is independent of the all-time metrics shown on Google Scholar. Changes here do not change the Google account.

## Offline checks

For a freshly saved, fully expanded public profile in HTML, run these commands from the repository root. Replace YYYY-MM-DD with the date the profile was saved. Review the first command's output before applying. The importer rejects future dates and snapshots older than the published data. Keep raw exports outside the repository. Check PDF exports manually against the All column and the publication list.

```sh
python3 -B site/scholar.py --html /path/to/profile.html --as-of YYYY-MM-DD
python3 -B site/scholar.py --html /path/to/profile.html --as-of YYYY-MM-DD --apply
python3 -B site/test_scholar.py
npm run build
npm test
git diff --check
```

Review and commit the data, match report and generated root HTML together. The build also produces the Pages artifact in `dist`.

## Checking the public profile after edits

The refresh log counts other-author records and separate versions still visible in the public data. An entry disappearing from the public list alone does not prove a deletion or a merge. Verify the retained journal citation and its count on Scholar. The sync cannot edit the Google account.

For a targeted bibliographic check, include `[review-citations]` in the head commit message of an importer change on main. The refresh checks at most two pending records marked `insufficient` through SerpApi. The public workflow log contains selected bibliographic fields and source paths, without abstracts or URL parameters. These clues never automatically change the portfolio. Scheduled and ordinary runs still use one profile request.

## Profile cleanup checklist, 25 December 2026

[Open the profile](https://scholar.google.com/citations?user=i7GuBkUAAAAJ&hl=en) as its owner. These entries were still present in the public snapshot. This list records recommended actions, not edits to the Google account. See the [evidence for each record](site/scholar-decisions.json) and [Google's profile help](https://scholar.google.com/intl/en/scholar/citations.html).

### Move these five entries to Trash

Select only the corresponding rows and choose **Delete**. Keep Trash intact for recovery.

- Academic Writing, Types, Elements, and Strategies
- Statistical analysis and Neural Network Modeling of functionally graded porous nanobeams (the title starts with a broken reference)
- Media laws and regulations in Bangladesh
- Association of vitamin D status with acute respiratory infection and diarrhoea in children
- Outcome of Management of Complex Posterior Urethral Disruption, Sudan

### Merge each pair separately

Select only two rows at a time, choose **Merge**, select the journal version on the right and confirm. Check the journal, year and author list before confirming. Google recalculates citations after merging.

| Earlier version to select | Journal record to keep |
| --- | --- |
| Hybrid Deep Learning for Week-Ahead Evapotranspiration Forecasting | [Hybrid deep learning method for a week-ahead evapotranspiration forecasting](https://doi.org/10.1007/s00477-021-02078-x) |
| Convolutional Neural Network-Long Short-Term Memory-Bidirectional Gated Recurrent Unit Forecasting System for Multi-Step Significant Wave Height Prediction | [Hybrid deep learning model for wave height prediction in Australia's wave energy region](https://doi.org/10.1016/j.asoc.2023.111003) |
| Remote Satellite-Derived Hydro-Climatological Variables and Deep Learning Predictive Model for Air Quality Index Forecasting | [An advanced deep learning predictive model for air quality index forecasting with remote satellite-derived hydro-climatological variables](https://doi.org/10.1016/j.scitotenv.2023.167234) |

### Two indexing errors

The [1995 supplement material](https://doi.org/10.1515/bmte.1995.40.s1.u) and the [digest entry](https://search.proquest.com/openview/7bab7c79a13017d2f69044167fa2ba24/1) labelled “CONSUMPTION, AND UTILIZATION” have no verified merge targets. The portfolio excludes both. Review them separately from the five removals. If the year or venue appears in either incomplete record, the importer flags it for a fresh review.
