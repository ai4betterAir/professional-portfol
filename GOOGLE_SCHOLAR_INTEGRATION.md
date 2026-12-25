# Publication records and citation metrics

The homepage and Publications page use a dated, static snapshot in `src/data/profile.json`. Visitors do not need to contact Google to read the figures.

## Sources and freshness

The August 2026 academic CV supplies the current baseline of 1,809 citations, h-index 20 and i10-index 30. These are self-reported all-time Google Scholar figures. The month is stored without an invented day. The homepage counts distinct portfolio records separately, including theses. The former AD Scientific Index snapshot was indirect and had no measurement date.

A validated [Google Scholar profile](https://scholar.google.com/citations?user=i7GuBkUAAAAJ&hl=en) replaces this snapshot and changes the attribution and date together. Use only the All column. The website never estimates citation metrics from the number of publications.

## Automatic refresh

The **Refresh public Scholar profile** workflow runs daily at 21:17 UTC (08:17 AEDT or 07:17 AEST in Sydney) and supports manual dispatch on main. It makes one public request for up to 100 results, with no credentials or retries. HTTP 403, HTTP 429 and recognised access challenges leave a warning in the run summary and skip publication. Other errors fail the job. A green run with a skipped build is not a fresh result. Check the source and date on the homepage and Publications page. A separate 10:30 Sydney check reviews the run and compares both pages with the stored snapshot.

The importer checks the author, profile IDs, at least eight title matches, metric consistency and large decreases. It records individual citation counts only for matched papers. The workflow builds and tests before committing and deploying. It needs write access to repository contents for the refresh job and Pages permissions for the publish job.

After a successful import, review `site/scholar-review.json`. Check any unmatched titles and IDs and the Show more flag. Even a successful run can be partial. Never remove publications just because they are absent from a response. Confirm new publications against [ORCID](https://orcid.org/0000-0002-7941-3902), Crossref or the publisher. Check authorship and duplicates, including preprint and published versions. Add a unique publication ID to the appropriate topic. Store a bare DOI in `doi` or a verified record link in `url`. Otherwise the website provides a Scholar title search.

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
