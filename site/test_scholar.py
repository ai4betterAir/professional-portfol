import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlparse
from scholar import parse_api, fetch_api, inspect_pending, citation_evidence
import datetime as dt
from scholar import AccessUnavailable, TODAY
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from scholar import read_records, save_snapshot
from copy import deepcopy
from scholar import PROFILE, parse, reconcile, decode_html

class SectionStorage(unittest.TestCase):
    def test_snapshot_keeps_reviewed_records_separate(self):
        with TemporaryDirectory() as folder:
            snapshot = Path(folder)/'profile.json'
            publications = Path(folder)/'publications.json'
            snapshot.write_text('{"paperMetrics":{},"personal":{"name":"Test"}}')
            papers = '[{"id":"one","title":"Reviewed title","topic":"air-quality"}]'
            publications.write_text(papers)
            profile = read_records(snapshot)
            profile['publications'][0].update(scholarCitations=3,scholarId='example')
            save_snapshot(profile,snapshot)
            self.assertNotIn('publications',json.loads(snapshot.read_text()))
            self.assertEqual(publications.read_text(),papers)
            self.assertEqual(read_records(snapshot),profile)

def example():
    labels = [('Citations','1,234'),('h-index','13'),('i10-index','16')]
    stats = ''.join(f'<tr><td>{k}</td><td>{v}</td><td>7</td></tr>' for k,v in labels)
    articles = ''.join(f'''<tr class="gsc_a_tr"><td><a class="gsc_a_at"
      href="/citations?user={PROFILE}&amp;citation_for_view={PROFILE}:key{i}">Example paper {i}</a>
      <div class="gs_gray">Test author</div><div class="gs_gray">Test journal</div></td>
      <td class="gsc_a_c"><a>15</a></td><td class="gsc_a_y"><span>2023</span></td></tr>''' for i in range(20))
    return f'''<div id="gsc_prf_in">Dr Masrur Ahmed</div>
      <table id="gsc_rsb_st"><tr><th></th><th>All</th><th>Since 2021</th></tr>{stats}</table>
      <table>{articles}</table><button disabled id="gsc_bpf_more">Show more</button>'''

def api_example():
    return {
        'search_metadata':{'status':'Success'},
        'search_parameters':{'engine':'google_scholar_author','author_id':PROFILE},
        'author':{'name':'AA Masrur Ahmed'},
        'cited_by':{'table':[
            {'i10_index':{'all':16,'since_2021':11}},
            {'citations':{'all':'1,234','since_2021':456}},
            {'h_index':{'all':13,'since_2021':9}}]},
        'articles':[{'title':f'Example paper {i}','citation_id':f'{PROFILE}:key{i}',
                     'year':2023,'cited_by':{'value':i}} for i in range(20)]
    }

class SerpApiTests(unittest.TestCase):
    def test_all_time_metrics_and_paper_matches(self):
        data = api_example()
        del data['articles'][2]['cited_by']
        metrics,rows,more = parse_api(data)
        self.assertEqual(metrics, {'citations':1234,'hIndex':13,'i10Index':16})
        self.assertFalse(more)
        profile = {'research':{}, 'publications':[
            {'id':str(i),'title':f'Example paper {i}'} for i in range(20)]}
        report = reconcile(profile,metrics,rows,more)
        self.assertEqual(report['matched'],20)
        self.assertEqual(profile['publications'][0]['scholarCitations'],0)
        self.assertEqual(profile['publications'][5]['scholarCitations'],5)
        self.assertNotIn('scholarCitations',profile['publications'][2])
        self.assertEqual(profile['research']['scholar']['date'],TODAY.isoformat())

    def test_bad_profile_or_incomplete_metrics(self):
        for field,value in [('error','service error'),('author',{'name':'Other author'}),
                            ('search_metadata',{'status':'Processing'}),
                            ('search_parameters',{'engine':'google_scholar_author','author_id':'other'}),
                            ('articles',[])]:
            with self.subTest(field=field),self.assertRaises(ValueError):
                parse_api({**api_example(),field:value})
        data = api_example()
        del data['cited_by']['table'][1]['citations']['all']
        with self.assertRaises(ValueError):
            parse_api(data)
        data = api_example()
        data['articles'][0]['citation_id'] = 'other:key1'
        with self.assertRaises(ValueError):
            parse_api(data)
        data = api_example()
        data['articles'].append(data['articles'][0])
        with self.assertRaises(ValueError):
            parse_api(data)

    def test_request_and_sanitised_failure(self):
        with patch.dict('os.environ',{'SERPAPI_KEY':'test-key-only'}), patch('urllib.request.build_opener') as opener:
            request = opener.return_value.open
            response = request.return_value.__enter__.return_value
            response.status = 200
            response.read.return_value = json.dumps(api_example()).encode()
            self.assertEqual(fetch_api()[0]['citations'],1234)
            request.assert_called_once()
            query = parse_qs(urlparse(request.call_args.args[0]).query)
            self.assertEqual(query['author_id'],[PROFILE])
            self.assertEqual(query['num'],['100'])
            request.side_effect = OSError(request.call_args.args[0])
            with self.assertRaisesRegex(ValueError,'^SerpApi request failed$'):
                fetch_api()
        with patch.dict('os.environ',{'SERPAPI_KEY':''}):
            with self.assertRaisesRegex(ValueError,'SERPAPI_KEY is missing'):
                fetch_api()

class PublicationDecisions(unittest.TestCase):
    def test_partial_profile_cannot_clear_citation_counts(self):
        stats,rows,more = parse_api(api_example())
        original = {'research':{}, 'publications':[
            {'id':str(i),'title':f'Example paper {i}'} for i in range(len(rows))]}
        reconcile(original,stats,rows,more)
        for batch,has_more in [(rows,True),(rows[:10],False),
                               ([dict(row,count=None) for row in rows],False)]:
            snapshot = deepcopy(original)
            with self.assertRaisesRegex(ValueError,'Incomplete'):
                reconcile(snapshot,stats,batch,has_more)
            self.assertEqual(snapshot,original)

    def test_cleanup_preserves_journal_counts_and_portfolio_only_works(self):
        decisions = json.loads(Path(__file__).with_name('scholar-decisions.json').read_text())
        profile = read_records()
        versions = {d['publication']:key for key,d in decisions.items() if d['status']=='version'}
        metrics = {k:profile['research']['scholar'][k] for k in ('citations','hIndex','i10Index')}
        publication_ids = [p['id'] for p in profile['publications']]
        for keep_preprint_id in (False,True):
            batch = []
            for p in profile['publications']:
                if not p.get('scholarId'):
                    continue
                key = p['scholarId']
                entry = decisions.get(key,{}) if p['id'] not in versions else {}
                if keep_preprint_id and p['id'] in versions:
                    key = versions[p['id']]
                batch.append(dict(id=key, title=entry.get('title',p['title']),
                                  detail=[entry.get('authors',p['authors']),p['journal']],
                                  year=p['year'],count=12))
            snapshot = deepcopy(profile)
            # Exercise the next day's sync too, after any change of ID.
            for _ in range(2):
                report = reconcile(snapshot,metrics,batch,False)
                self.assertEqual(report['matched'],len(batch))
                self.assertFalse(report['review'])
                self.assertFalse(report['excluded'])
                self.assertEqual([p['id'] for p in snapshot['publications']],publication_ids)
                for p in snapshot['publications']:
                    if p['id'] in versions:
                        self.assertEqual(p['scholarCitations'],12)
                    if not p.get('scholarId'):
                        self.assertIn(p['id'],report['unmatchedPortfolio'])
            if keep_preprint_id:
                for row in batch:
                    if row['id'] in versions.values():
                        row['detail'][1] = 'Unrelated venue'
                questionable = reconcile(deepcopy(profile),metrics,batch,False)
                self.assertEqual({r['id'] for r in questionable['review']},
                                 {r['id'] for r in batch if r['id'] in versions.values()})

    def test_optional_inspection_is_bounded_and_read_only(self):
        decisions = json.loads(Path(__file__).with_name('scholar-decisions.json').read_text())
        rows = [dict(id=k,title=v['title']) for k,v in decisions.items()]
        report = {'review':rows}
        original = deepcopy(report)
        with TemporaryDirectory() as directory, patch('scholar.citation_evidence') as lookup, patch('builtins.print'):
            event = Path(directory)/'event.json'
            with patch.dict('os.environ',{'GITHUB_EVENT_NAME':'schedule','GITHUB_EVENT_PATH':str(event)}):
                inspect_pending(report)
            with patch.dict('os.environ',{'GITHUB_EVENT_NAME':'push','GITHUB_EVENT_PATH':str(event)}):
                event.write_text('{}')
                inspect_pending(report)
                lookup.assert_not_called()
                event.write_text('{"head_commit":{"message":"Check [review-citations]"}}')
                lookup.side_effect = ValueError('No citation available')
                inspect_pending(report)
                expected = [r for r in rows if decisions[r['id']]['status'] in ('insufficient','index-artifact')][:2]
                self.assertEqual([c.args[0] for c in lookup.call_args_list],expected)
        self.assertEqual(original,report)

    def test_citation_identity_and_public_fields(self):
        row = {'id':PROFILE+':example','title':'Example'}
        response = {'search_metadata':{'status':'Success'},
                    'search_parameters':{'author_id':PROFILE,'citation_id':row['id']},
                    'citation':{'title':'Example','journal':'Journal','volume':21,
                                'link':'https://publisher.org/article?key=hidden#secret',
                                'description':'full text'}}
        with patch('scholar.request_api',return_value=response):
            self.assertEqual(citation_evidence(row),{'journal':'Journal','volume':'21',
                                                    'sources':['publisher.org/article']})
            for field in ('title','id'):
                with self.assertRaises(ValueError):
                    citation_evidence({**row,field:'different'})

    def test_reviewed_matches_versions_and_exclusions(self):
        decisions = json.loads(Path(__file__).with_name('scholar-decisions.json').read_text())
        profile = read_records()
        pubs = {p['id']:p for p in profile['publications']}
        for p in pubs.values():
            p.pop('scholarId',None)
            p.pop('scholarCitations',None)
        # Use unrelated control rows for the minimum author check.
        stats,rows,more = parse_api(api_example())
        controls = [{'id':str(i),'title':f'Example paper {i}'} for i in range(len(rows))]
        original = {'research':{}, 'publications':controls+list(pubs.values())}
        for key,entry in decisions.items():
            self.assertIn(entry['status'], {'match','version','other-author','insufficient','index-artifact'})
            if entry['status'] in ('version','match'):
                self.assertIn(entry['publication'], pubs)
            rows.append({'id':key,'title':entry['title'],'detail':[entry['authors']],'count':12})
        check = deepcopy(original)
        report = reconcile(check,stats,rows,more)
        self.assertEqual(len(report['review'])+len(report['excluded'])+report['matched'],len(rows))
        for key,entry in decisions.items():
            status = entry['status']
            if status == 'match':
                work = next(p for p in check['publications'] if p['id']==entry['publication'])
                self.assertEqual(work['scholarId'],key)
                self.assertEqual(work['scholarCitations'],12)
            elif status == 'insufficient':
                self.assertIn(key,[r['id'] for r in report['review']])
            else:
                self.assertEqual(report['excluded'][key],status)
                if status=='version':
                    work = next(p for p in check['publications'] if p['id']==entry['publication'])
                    self.assertNotIn('scholarCitations',work)
        improved = deepcopy(rows)
        for row in improved[len(controls):]:
            if decisions[row['id']]['status']=='index-artifact':
                row['detail'].append('A newly supplied journal')
        reopened = reconcile(deepcopy(original),stats,improved,more)
        for key,entry in decisions.items():
            if entry['status']=='index-artifact':
                self.assertIn(key,[r['id'] for r in reopened['review']])
        for row in rows[len(controls):]:
            row['detail'] = ['A different byline']
        changed = reconcile(original,stats,rows,more)
        self.assertEqual(len(changed['review']),len(decisions))
        self.assertFalse(changed['excluded'])

class ProfileTests(unittest.TestCase):
    def test_all_time_and_preservation(self):
        stats,rows,more = parse(example())
        self.assertEqual(stats,{'citations':1234,'hIndex':13,'i10Index':16})
        self.assertFalse(more)
        profile = {'research':{}, 'publications':[{'id':str(i),'title':f'Example paper {i}','doi':'untouched'} for i in range(1,21)]}
        review = reconcile(profile,stats,rows,more)
        self.assertEqual(review['matched'],19)
        self.assertEqual(review['unmatchedPortfolio'],['20'])
        self.assertEqual(len(review['review']),1)
        self.assertEqual(profile['publications'][0]['scholarCitations'],15)
        self.assertEqual(profile['publications'][0]['doi'],'untouched')
        self.assertEqual(len(profile['publications']),20)
        with self.assertRaises(ValueError):
            reconcile(deepcopy(profile),dict(stats,citations=200),rows,more)

    def test_latin_profile(self):
        html = example().replace('Test author','José\xa0Ahmed')
        for charset in ('iso-8859-1',None):
            converted = decode_html(html.encode('latin1'),charset)
            self.assertEqual(parse(converted)[1][0]['detail'][0],'José Ahmed')
        self.assertEqual(decode_html(html.encode()),html)

    def test_secondary_snapshot_safeguards(self):
        stats,rows,more = parse(example())
        profile = {'research':{'scholar':dict(stats,source='AD Scientific Index',date='2025-10-10')},
                   'publications':[{'id':str(i),'title':f'Example paper {i}'} for i in range(20)]}
        with self.assertRaises(ValueError):
            reconcile(profile,dict(stats,citations=1233),rows,more)
        self.assertEqual(profile['research']['scholar']['source'],'AD Scientific Index')
        reconcile(profile,stats,rows,more)
        self.assertEqual(profile['research']['scholar']['source'],'Google Scholar')
        with self.assertRaises(ValueError):
            parse(example().replace('</table>', '<tr><td>Citations</td><td>1000</td></tr></table>',1))

    def test_saved_date_and_no_partial_writes(self):
        stats,rows,more = parse(example())
        saved = TODAY - dt.timedelta(days=2)
        original = {'research':{'scholar':dict(stats,date=saved.isoformat())},
                    'publications':[{'id':str(i),'title':f'Example paper {i}'} for i in range(20)]}
        for when, counts in ((saved-dt.timedelta(days=1),stats),
                             (TODAY+dt.timedelta(days=1),stats),
                             (TODAY,dict(stats,citations=850))):
            profile = deepcopy(original)
            with self.assertRaises(ValueError):
                reconcile(profile,counts,rows,more,when)
            self.assertEqual(profile,original)
        report = reconcile(original,stats,rows,more,saved)
        self.assertEqual(report['date'],saved.isoformat())
        self.assertEqual(original['research']['scholar']['date'],saved.isoformat())

    def test_blocked_html(self):
        for message in ('unusual traffic','reCAPTCHA','automated queries'):
            with self.assertRaises(AccessUnavailable):
                parse('<html>'+message+'</html>')

    def test_bad_response_rejected(self):
        for s in ['<html>Access denied</html>',example().replace('Masrur','Other'),
                  example().replace('1,234',''),example().replace('1,234','34'),
                  example().replace('All','Recent'),example().replace(PROFILE,'another'),
                  example().replace('key9','key8'),example().replace('i10-index','')]:
            with self.assertRaises(ValueError):
                parse(s)

if __name__ == '__main__':
    unittest.main()
