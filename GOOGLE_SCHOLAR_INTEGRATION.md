# Publication records

The public website links directly to Google Scholar for current citation metrics and to ORCID for the researcher's publication profile. It uses no generated publications, third-party trackers, visitor storage or live AI calls.

The reviewed collection is in `src/data/profile.json`. Verify titles, author order and venue using Crossref, ORCID or the journal. Store a bare DOI in `doi`, or supply the publisher or catalogue record as an HTTPS `url` if there is no confirmed DOI. The clearly labelled Scholar title search is used for records without either link.

Add each new publication ID once to the appropriate papers list. Run `npm test` to rebuild and check the site. The selected homepage links use abbreviated titles with the corresponding full title available in the publication list.
