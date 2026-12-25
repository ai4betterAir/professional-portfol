"""Import a public Scholar profile through SerpApi or from a saved author page."""
import argparse
import datetime as dt
import json
import os
import re
import sys
import unicodedata
import urllib.request
from urllib.error import HTTPError
from difflib import SequenceMatcher
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urlencode, urlparse
from zoneinfo import ZoneInfo

PROFILE = 'i7GuBkUAAAAJ'
API = 'https://serpapi.com/search.json'
DATA = Path('src/data/profile.json')
TODAY = dt.datetime.now(ZoneInfo('Australia/Sydney')).date()

def clean(text):
    return ' '.join(text.split())

def norm(text):
    return re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFKD', text.casefold()))

def number(value):
    if not re.fullmatch(r'\d{1,3}(?:,\d{3})+|\d+', value):
        raise ValueError('Missing or malformed Scholar number')
    return int(value.replace(',', ''))

def validate(metrics):
    if any(type(metrics.get(k)) is not int or metrics[k] <= 0
           for k in ('citations', 'hIndex', 'i10Index')):
        raise ValueError('Incomplete Scholar metrics')
    h, i = metrics['hIndex'], metrics['i10Index']
    if metrics['citations'] < max(h*h, 10*i) or (h >= 10 and i < h):
        raise ValueError('Inconsistent Scholar metrics')
    return metrics

class ProfileHTML(HTMLParser):
    def __init__(self):
        super().__init__()
        self.name = ''
        self.rows = []
        self.table = []
        self.in_table = False
        self.row = None
        self.field = None
        self.buf = []
        self.more = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        classes = (a.get('class') or '').split()
        if a.get('id') == 'gsc_prf_in':
            self.take(tag,'name')
        if a.get('id') == 'gsc_bpf_more':
            self.more = 'disabled' not in a
        if tag == 'table' and a.get('id') == 'gsc_rsb_st':
            self.in_table = True
        if self.in_table:
            if tag == 'tr':
                self.table.append([])
            if tag in ('th','td'):
                self.take(tag,'stat')
        if tag == 'tr' and 'gsc_a_tr' in classes:
            self.row = {'detail':[]}
        if self.row is not None:
            if tag == 'a' and 'gsc_a_at' in classes:
                query = parse_qs(urlparse(a.get('href','')).query)
                self.row['id'] = query.get('citation_for_view',[''])[0]
                self.take(tag,'title')
            elif tag == 'div' and 'gs_gray' in classes:
                self.take(tag,'detail')
            elif tag == 'td' and 'gsc_a_y' in classes:
                self.take(tag,'year')
            elif tag == 'td' and 'gsc_a_c' in classes:
                self.take(tag,'count')

    def take(self, tag, kind):
        self.field = tag,kind
        self.buf = []

    def handle_data(self, text):
        if self.field:
            self.buf.append(text)

    def handle_endtag(self, tag):
        if self.field and self.field[0] == tag:
            value = clean(''.join(self.buf))
            kind = self.field[1]
            if kind == 'name':
                self.name = value
            elif kind == 'stat':
                self.table[-1].append(value)
            elif kind == 'detail':
                self.row['detail'].append(value)
            elif self.row is not None:
                self.row[kind] = value
            self.field = None
        if tag == 'table':
            self.in_table = False
        if tag == 'tr' and self.row is not None:
            self.rows.append(self.row)
            self.row = None

class AccessUnavailable(ValueError):
    """A public request returned an access challenge instead of a profile."""

def parse(html):
    if 'gsc_prf_in' not in html and re.search(
            r'unusual traffic|recaptcha|/sorry/|access denied|automated queries', html, re.I):
        raise AccessUnavailable('Public profile access declined')
    page = ProfileHTML()
    page.feed(html)
    page.close()
    if 'masrurahmed' not in norm(page.name) or not page.rows:
        raise ValueError('Expected author page unavailable')
    if not page.table or not any(len(r)>1 and r[1].lower()=='all' for r in page.table):
        raise ValueError('All-time statistics column not found, rows: '+str(len(page.table)))
    labels = {'citations':'citations', 'hindex':'hIndex', 'i10index':'i10Index'}
    values = [(labels[norm(r[0])],number(r[1])) for r in page.table if len(r)>1 and norm(r[0]) in labels]
    if len(values) != 3:
        raise ValueError('Expected one row per all-time metric')
    metrics = dict(values)
    validate(metrics)
    check_articles(page.rows)
    return metrics, page.rows, page.more

def check_articles(rows):
    seen = set()
    for row in rows:
        key = row.get('id','')
        if not re.fullmatch(PROFILE + r':[a-zA-Z0-9_-]+', key) or not row.get('title') or key in seen:
            raise ValueError('Unrecognised, duplicate or wrong-profile article')
        seen.add(key)
        raw = str(row['count']).strip('* ') if row.get('count') is not None else ''
        row['count'] = number(raw) if raw else None

def reconcile(profile, metrics, rows, more, as_of=TODAY):
    validate(metrics)
    if more or len(rows) == 100:
        raise ValueError('Incomplete Scholar response. Check pagination before importing.')
    before = profile['research'].get('scholar',{})
    if as_of > TODAY or before.get('date','') > as_of.isoformat():
        raise ValueError('Snapshot date is in the future or older than the published data')
    if before.get('source') in ('AD Scientific Index', 'Academic CV'):
        for k in ('citations','hIndex','i10Index'):
            if metrics[k] < before[k]:
                raise ValueError('First direct snapshot below published baseline. Review required.')
    papers = profile['publications']
    existing = {norm(p['title']):p for p in papers}
    by_id = {p['scholarId']:p for p in papers if p.get('scholarId')}
    by_paper = {p['id']:p for p in papers}
    decisions = json.loads(Path(__file__).with_name('scholar-decisions.json').read_text(encoding='utf-8'))
    incoming_ids = {row['id'] for row in rows}
    matched = set()
    review = []
    excluded = {}
    # Stage changes until all checks pass, including the drop threshold.
    updates = []
    for row in rows:
        title = norm(row['title'])
        decision = decisions.get(row['id'])
        # Scholar can retain the preprint's ID when the journal citation wins a merge.
        # Require the complete journal title, venue and year, and no competing record.
        if decision and decision['status'] == 'version':
            target = by_paper.get(decision['publication'])
            details = row.get('detail', [])
            if (target and title == norm(target['title'])
                    and str(row.get('year')) == str(target['year'])
                    and len(details) > 1 and norm(target['journal']) in norm(details[1])
                    and 'ahmed' in norm(details[0])
                    and (row['id'] == target.get('scholarId')
                         or target.get('scholarId') not in incoming_ids)):
                decision = None
        if decision:
            # A Scholar ID can be reassigned or edited. Recheck changed metadata.
            authors = next(iter(row.get('detail', [])), '')
            status = decision['status']
            target = by_paper.get(decision.get('publication'))
            if title != norm(decision['title']) or norm(authors) != norm(decision['authors']):
                review.append(row)
                continue
            if status == 'index-artifact' and (row.get('year') or any(row.get('detail', [])[1:])):
                review.append(row)
                continue
            if status in ('other-author','index-artifact') or (status == 'version' and target):
                excluded[row['id']] = status
                continue
            if status != 'match' or not target:
                review.append(row)
                continue
            paper = target
        else:
            paper = by_id.get(row['id']) or existing.get(title)
        if paper is None:
            # A new record or an alternative title requires an authorship/duplicate check.
            review.append(row)
            continue
        if paper['id'] in matched or SequenceMatcher(None,norm(paper['title']),title).ratio() < .80:
            review.append(row)
            continue
        updates.append((paper, row))
        matched.add(paper['id'])
    if len(matched) < 8:
        raise ValueError('Insufficient independent title matches to verify author')
    # Compare coverage of verified papers, not the raw profile size. Removing
    # unrelated records and merging preprints should not reduce this number.
    previous_counts = sum('scholarCitations' in p for p in papers)
    new_counts = sum(row.get('count') is not None for _,row in updates)
    if len(matched) < .85 * len(by_id) or new_counts < .85 * previous_counts:
        raise ValueError('Incomplete publication matches or citation counts. Review required.')
    for k in ('citations','hIndex','i10Index'):
        if metrics[k] < before.get(k,0) * .85:
            raise ValueError('Large drop in metrics requires review')
    for paper, row in updates:
        paper['scholarId'] = row['id']
        if row.get('count') is not None:
            paper['scholarCitations'] = row['count']
        else:
            paper.pop('scholarCitations',None)
    snapshot = dict(metrics, authorId=PROFILE, date=as_of.isoformat(), source='Google Scholar')
    profile['research']['scholar'] = snapshot
    for p in papers:
        if p['id'] not in matched:
            p.pop('scholarCitations',None)
    return {'date':snapshot['date'], 'rows':len(rows), 'matched':len(matched),
            'more':more, 'review':review, 'excluded':excluded,
            'unmatchedPortfolio':[p['id'] for p in papers if p['id'] not in matched]}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None

def parse_api(data):
    """Read only the All column and the publication fields needed for matching."""
    if not isinstance(data, dict) or data.get('error'):
        raise ValueError('SerpApi did not return a profile')
    meta = data.get('search_metadata') or {}
    params = data.get('search_parameters') or {}
    if (meta.get('status') != 'Success' or params.get('engine') != 'google_scholar_author'
            or params.get('author_id') != PROFILE):
        raise ValueError('Unexpected SerpApi status, engine or author ID')
    if 'masrurahmed' not in norm((data.get('author') or {}).get('name') or ''):
        raise ValueError('Unexpected Scholar author')
    labels = {'citations':'citations', 'hindex':'hIndex', 'i10index':'i10Index'}
    metrics = {}
    for group in (data.get('cited_by') or {}).get('table', []):
        for key, values in group.items():
            field = labels.get(norm(key))
            if field is None:
                continue
            if field in metrics or not isinstance(values,dict) or 'all' not in values:
                raise ValueError('Ambiguous or missing all-time Scholar column')
            metrics[field] = number(str(values['all']))
    validate(metrics)
    rows = []
    for article in data.get('articles') or []:
        rows.append({
            'id': article.get('citation_id') or '',
            'title': clean(article.get('title') or ''),
            'year': str(article.get('year') or ''),
            'detail': [article.get('authors') or '', article.get('publication') or ''],
            'count': (article.get('cited_by') or {}).get('value')
        })
    if not rows:
        raise ValueError('No Scholar articles available to verify author')
    check_articles(rows)
    more = bool((data.get('serpapi_pagination') or {}).get('next'))
    return metrics, rows, more

def request_api(**options):
    key = os.environ.get('SERPAPI_KEY','').strip()
    if not key:
        raise ValueError('SERPAPI_KEY is missing from the refresh step')
    query = urlencode({'engine':'google_scholar_author', 'author_id':PROFILE, 'hl':'en',
                       **options, 'api_key':key})
    # Never log a request URL, an exception containing it, or a raw API response.
    try:
        with urllib.request.build_opener(NoRedirect).open(API+'?'+query, timeout=90) as response:
            if response.status != 200:
                raise ValueError('Unsuccessful SerpApi response')
            raw = response.read(4_000_000)
    except HTTPError as error:
        raise ValueError('SerpApi HTTP status '+str(error.code)) from None
    except Exception:
        raise ValueError('SerpApi request failed') from None
    if key.encode() in raw:
        raise ValueError('SerpApi unexpectedly returned credential data')
    try:
        return json.loads(raw)
    except (UnicodeError, json.JSONDecodeError):
        raise ValueError('Invalid SerpApi response format') from None

def fetch_api():
    try:
        return parse_api(request_api(num=100, no_cache='true'))
    except (AttributeError, TypeError, UnicodeError, json.JSONDecodeError):
        raise ValueError('Invalid SerpApi response format') from None

def citation_evidence(row):
    """Return public bibliographic clues only. Never use these to change authorship."""
    data = request_api(view_op='view_citation', citation_id=row['id'])
    params = data.get('search_parameters') or {}
    citation = data.get('citation') or {}
    if (data.get('error') or data.get('search_metadata', {}).get('status') != 'Success'
            or params.get('citation_id') != row['id'] or params.get('author_id') != PROFILE
            or norm(citation.get('title', '')) != norm(row['title'])):
        raise ValueError('Unverified citation response')
    result = {}
    for field in ('authors','publication_date','journal','conference','book','volume',
                  'issue','pages','publisher'):
        value = citation.get(field)
        if isinstance(value, (str, int)) and value and '@' not in str(value):
            result[field] = clean(str(value))[:300]
    # Strip query strings, credentials and fragments from external reference links.
    for item in [citation, *(citation.get('resources') or [])[:2]]:
        url = urlparse(item.get('link') or '')
        if url.scheme in ('http','https') and url.hostname and '@' not in url.path:
            result.setdefault('sources', []).append((url.hostname + url.path)[:300])
    return result

def inspect_pending(report):
    # Only a specifically requested importer push can incur two extra lookups.
    if os.environ.get('GITHUB_EVENT_NAME') != 'push':
        return
    event = json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text())
    if '[review-citations]' not in (event.get('head_commit') or {}).get('message', ''):
        return
    decisions = json.loads(Path(__file__).with_name('scholar-decisions.json').read_text())
    pending = [r for r in report['review']
               if decisions.get(r['id'], {}).get('status') in ('insufficient','index-artifact')]
    for row in pending[:2]:
        try:
            clues = citation_evidence(row)
            print('Citation evidence', row['id'], json.dumps(clues, ensure_ascii=True))
        except (ValueError, TypeError, AttributeError, OSError):
            print('No verified citation evidence for', row['id'])

def decode_html(data, charset=None):
    # Scholar can send Latin-1 with non-breaking spaces even for English profiles.
    if not charset:
        meta = re.search(rb'charset=["\x27]?([A-Za-z0-9_-]+)', data[:4096], re.I)
        charset = meta.group(1).decode('ascii') if meta else None
    if charset and charset.lower() in ('iso-8859-1','latin1','windows-1252','cp1252'):
        return data.decode('windows-1252')
    try:
        return data.decode('utf-8-sig')
    except UnicodeDecodeError:
        return data.decode('windows-1252')

def read_records(path=DATA):
    # The scheduled workflow commits only the snapshot and its review.
    profile = json.loads(path.read_text(encoding='utf-8'))
    papers = json.loads(path.with_name('publications.json').read_text(encoding='utf-8'))
    metrics = profile.pop('paperMetrics')
    for paper in papers:
        paper.update(metrics.get(paper['id'], {}))
    profile['publications'] = papers
    return profile

def save_snapshot(profile, path=DATA):
    snapshot = {k:v for k,v in profile.items() if k != 'publications'}
    snapshot['paperMetrics'] = {
        p['id']:{k:p[k] for k in ('scholarId','scholarCitations') if k in p}
        for p in profile['publications'] if 'scholarId' in p or 'scholarCitations' in p
    }
    path.write_text(json.dumps(snapshot,ensure_ascii=False,indent=2)+'\n', encoding='utf-8')

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--html', type=Path, help='Use an owner-saved public profile page')
    parser.add_argument('--apply', action='store_true', help='Save the validated metrics and matches')
    parser.add_argument('--as-of', type=dt.date.fromisoformat, help='Date of saved Scholar page (YYYY-MM-DD)')
    args = parser.parse_args()
    if args.html and args.apply and not args.as_of:
        parser.error('Supply --as-of YYYY-MM-DD when applying a saved page')
    if args.as_of and not args.html:
        parser.error('--as-of applies only to a saved page')
    metrics, rows, more = parse(decode_html(args.html.read_bytes())) if args.html else fetch_api()
    profile = read_records()
    report = reconcile(profile, metrics, rows, more, args.as_of or TODAY)
    if not args.html:
        report['provider'] = 'SerpApi'
        inspect_pending(report)
    print('All-time Scholar totals:', metrics['citations'], 'citations, h-index', metrics['hIndex'], 'i10-index', metrics['i10Index'])
    print('Scholar rows',len(rows),'matched',report['matched'],'requiring review',len(report['review']))
    for status in ('other-author', 'version', 'index-artifact'):
        print('Scholar entries still listed:', status, list(report['excluded'].values()).count(status))
    if args.apply:
        save_snapshot(profile)
        Path('site/scholar-review.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    else:
        print(json.dumps({'metrics':metrics,**report},ensure_ascii=False,indent=2))

if __name__ == '__main__':
    try:
        main()
    except AccessUnavailable:
        print('Scholar access declined. Previous records retained.', file=sys.stderr)
        sys.exit(3)
    except (ValueError, OSError) as exc:
        print('Scholar refresh skipped. Previous verified records retained.', str(exc), file=sys.stderr)
        sys.exit(1)
