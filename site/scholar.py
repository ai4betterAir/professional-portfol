"""Read the public author page once. No sign-in, cookie store, paging or retries."""
import argparse
import datetime as dt
import json
import re
import sys
import unicodedata
import urllib.request
from urllib.error import HTTPError
from difflib import SequenceMatcher
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from zoneinfo import ZoneInfo

PROFILE = 'i7GuBkUAAAAJ'
PAGE = 'https://scholar.google.com/citations?user=' + PROFILE + '&hl=en&pagesize=100'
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
    seen = set()
    for row in page.rows:
        key = row.get('id','')
        if not re.fullmatch(PROFILE + r':[a-zA-Z0-9_-]+', key) or not row.get('title') or key in seen:
            raise ValueError('Unrecognised, duplicate or wrong-profile article')
        seen.add(key)
        raw = row.get('count','').strip('* ')
        row['count'] = number(raw) if raw else None
    return metrics, page.rows, page.more

def reconcile(profile, metrics, rows, more, as_of=TODAY):
    validate(metrics)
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
    matched = set()
    review = []
    # Stage changes until all checks pass, including the drop threshold.
    updates = []
    for row in rows:
        title = norm(row['title'])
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
            'more':more, 'review':review,
            'unmatchedPortfolio':[p['id'] for p in papers if p['id'] not in matched]}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,*args):
        return None

def get_page():
    request = urllib.request.Request(PAGE,headers={'User-Agent':'MasrurAhmedPortfolio/1.0 (+https://ai4betterair.github.io/professional-portfol/)'})
    with urllib.request.build_opener(NoRedirect).open(request, timeout=30) as response:
        if response.status != 200 or response.headers.get_content_type()!='text/html':
            raise ValueError('No public profile response')
        data = response.read(3000000)
        charset = response.headers.get_content_charset()
        return decode_html(data, charset)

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
    metrics, rows, more = parse(decode_html(args.html.read_bytes()) if args.html else get_page())
    profile = read_records()
    report = reconcile(profile, metrics, rows, more, args.as_of or TODAY)
    print('Scholar rows',len(rows),'matched',report['matched'],'requiring review',len(report['review']))
    if more or len(rows)==100:
        print('Additional rows may exist. Check an expanded profile before claiming completeness.')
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
    except HTTPError as exc:
        print('Scholar HTTP status', exc.code, 'Previous records retained.', file=sys.stderr)
        sys.exit(3 if exc.code in (403, 429) else 1)
    except (ValueError, OSError) as exc:
        print('Scholar refresh skipped. Previous verified records retained.', str(exc), file=sys.stderr)
        sys.exit(1)
