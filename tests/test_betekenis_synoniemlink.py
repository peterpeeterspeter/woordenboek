"""Run against the local app: PORT=3000 python3 tests/test_betekenis_synoniemlink.py"""

import json
import os
import unittest
from html.parser import HTMLParser
from http.client import HTTPConnection
from itertools import product
from pathlib import Path
from urllib.parse import quote


class PageLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.hrefs = []
        self.cross_link_groups = []
        self.canonicals = []
        self.nav_depth = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'div':
            if self.nav_depth:
                self.nav_depth += 1
            elif 'syn-nav-links' in (attrs.get('class') or '').split():
                self.cross_link_groups.append([])
                self.nav_depth = 1
        elif tag == 'a' and 'href' in attrs:
            self.hrefs.append(attrs['href'])
            if self.nav_depth:
                self.cross_link_groups[-1].append(attrs['href'])
        elif tag == 'link' and 'canonical' in (attrs.get('rel') or '').split():
            self.canonicals.append(attrs['href'])

    def handle_endtag(self, tag):
        if tag == 'div' and self.nav_depth:
            self.nav_depth -= 1


def sample_words():
    # Pick one real dictionary entry for each combination from a single letter.
    data = Path(__file__).resolve().parents[1] / 'data'
    entries = json.loads((data / 'a_dict.json').read_text(encoding='utf-8'))
    samples = {}
    for word in json.loads((data / 'a.json').read_text(encoding='utf-8')):
        entry = entries.get(word)
        if not entry or not word.isalpha() or word != word.lower():
            continue
        flags = (bool(entry.get('y')), bool(entry.get('n')), bool(entry.get('tr', {}).get('en')))
        samples.setdefault(flags, word)
        if len(samples) == 8:
            break
    return samples


class BetekenisLinksTest(unittest.TestCase):
    def page(self, path):
        # Direct loopback connection: never follow redirects or use a proxy.
        conn = HTTPConnection('127.0.0.1', int(os.environ.get('PORT', 3000)), timeout=30)
        try:
            conn.request('GET', path)
            response = conn.getresponse()
            self.assertEqual(response.status, 200, path)
            page = PageLinks()
            page.feed(response.read().decode('utf-8'))
            page.close()
            return page
        finally:
            conn.close()

    def test_cross_links(self):
        samples = sample_words()
        self.assertEqual(set(samples), set(product((False, True), repeat=3)))
        for (synonyms, antonyms, english), word in samples.items():
            with self.subTest(word=word, synonyms=synonyms, antonyms=antonyms, english=english):
                slug = quote(word, safe='')
                syn_path = f'/synoniem/{slug}'
                page = self.page(f'/betekenis/{slug}')
                expected = []
                if synonyms or antonyms:
                    expected.append(syn_path)
                if english:
                    expected.append(f'/vertaling/nederlands-engels/{slug}')
                self.assertEqual(page.cross_link_groups, [expected] if expected else [])
                if not synonyms and not antonyms:
                    self.assertNotIn(syn_path, page.hrefs)
                    destination = self.page(syn_path)
                    self.assertEqual(destination.canonicals, ['https://www.woordenboek.org' + syn_path])


if __name__ == '__main__':
    unittest.main()
