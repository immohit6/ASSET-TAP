#!/usr/bin/env python3
"""Static checks on the built site in public/. Exits non-zero on any failure.
Checks: one h1 per page, unique titles, description length, internal links and #anchors resolve,
images have alt text, forms have labelled controls, no leftover placeholders, no privileged keys."""
import os, re, sys, html
from html.parser import HTMLParser
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUB = os.path.join(ROOT, 'public')
errors, titles = [], {}
SCRIPT_ANCHORS = {'demo.html#manager'}  # handled by demo.js, not an element id
FORBIDDEN = [r'YOUR-DOMAIN', r'\[CONFIRM', r'\[YOUR', r'lorem ipsum', r'\bTODO\b', r'\bTBD\b', r'\{\{', r'service_role', r'sb_secret_', r'example\.com\.au/staff']

class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.ids, s.links, s.h1, s.imgs, s.inputs, s.labels, s.title, s._t, s.names = set(), [], 0, [], [], set(), '', False, []
        s.desc = ''; s.btns = []; s._btn = None
    def handle_starttag(s, tag, a):
        a = dict(a)
        if a.get('id'): s.ids.add(a['id'])
        if tag == 'a' and a.get('href') and 'hidden' not in a: s.links.append(a['href'])
        if tag == 'a' and a.get('href') and 'hidden' in a: s.links.append(a['href'])
        if tag == 'h1': s.h1 += 1
        if tag == 'img': s.imgs.append(a)
        if tag == 'input' and a.get('type') not in ('hidden', 'radio', 'submit', 'range') and 'tabindex' not in a: s.inputs.append(a)
        if tag == 'label' and a.get('for'): s.labels.add(a['for'])
        if tag == 'title': s._t = True
        if tag == 'meta' and a.get('name') == 'description': s.desc = a.get('content', '')
    def handle_endtag(s, tag):
        if tag == 'title': s._t = False
    def handle_data(s, d):
        if s._t: s.title += d

pages = {}
for fn in sorted(os.listdir(PUB)):
    if fn.endswith('.html'):
        src = open(os.path.join(PUB, fn), encoding='utf-8').read(); p = P(); p.feed(src); pages[fn] = (p, src)

for fn, (p, src) in pages.items():
    if p.h1 != 1: errors.append('%s: expected 1 h1, found %d' % (fn, p.h1))
    t = html.unescape(p.title).strip()
    if not t: errors.append('%s: missing title' % fn)
    elif t in titles: errors.append('%s: duplicate title with %s' % (fn, titles[t]))
    titles[t] = fn
    if not (50 <= len(p.desc) <= 175) and fn not in ('404.html', 'thanks.html'): errors.append('%s: description length %d (want 50-175)' % (fn, len(p.desc)))
    for im in p.imgs:
        if 'alt' not in im: errors.append('%s: img without alt' % fn)
    for i in p.inputs:
        if not (i.get('id') in p.labels or i.get('aria-label')): errors.append('%s: input %s has no label' % (fn, i.get('name') or i.get('id')))
    for pat in FORBIDDEN:
        if re.search(pat, src, re.I) and fn != '404.html': errors.append('%s: forbidden text /%s/' % (fn, pat))
    for href in p.links:
        if href.startswith(('http://', 'https://', 'mailto:', 'tel:')) : continue
        if href == '#' : continue
        path, _, frag = href.partition('#'); path = path.split('?')[0] or fn
        if path not in pages and not os.path.exists(os.path.join(PUB, path)): errors.append('%s: broken link %s' % (fn, href)); continue
        if frag and path in pages and frag not in pages[path][0].ids and (path + '#' + frag) not in SCRIPT_ANCHORS: errors.append('%s: missing anchor %s' % (fn, href))
# privileged keys must never ship
for root, _, files in os.walk(PUB):
    for f in files:
        if f.endswith(('.js', '.json', '.html')):
            c = open(os.path.join(root, f), encoding='utf-8', errors='ignore').read()
            if re.search(r'service_role|sb_secret_', c): errors.append('%s: privileged key reference' % os.path.relpath(os.path.join(root, f), PUB))
print('checked %d pages' % len(pages))
# Security: the content policy must not allow inline scripts, and no page may contain one (JSON-LD data blocks are not executable).
import json as _json
_csp = [h['value'] for h in _json.load(open(os.path.join(ROOT, 'vercel.json')))['headers'][0]['headers'] if h['key'] == 'Content-Security-Policy'][0]
_script_src = [d for d in _csp.split(';') if d.strip().startswith('script-src')][0]
if "'unsafe-inline'" in _script_src or "'unsafe-eval'" in _script_src: errors.append("vercel.json CSP script-src allows inline or eval")
if 'connect-src \'self\'' not in _csp or '*' in _csp: errors.append("vercel.json CSP must not use wildcards and connect-src must be 'self'")
_net = open(os.path.join(ROOT, 'netlify.toml')).read()
if _csp not in _net: errors.append("netlify.toml CSP differs from vercel.json")
for _dirpath, _d, _files in os.walk(PUB):
    for _f in _files:
        if _f.endswith('.html'):
            _h = open(os.path.join(_dirpath, _f), encoding='utf-8').read()
            for _m in re.finditer(r'<script(?![^>]*\bsrc=)(?![^>]*application/ld\+json)[^>]*>', _h):
                errors.append('%s has an inline script' % _f)
            if re.search(r'\son[a-z]+\s*=\s*["\']', _h): errors.append('%s has an inline event handler' % _f)

# The enquiry form must post JSON to the app through the site's own address, never to a third party or the page itself.
_cj = open(os.path.join(ROOT, 'src', 'assets', 'js', 'contact.js'), encoding='utf-8').read()
if "fetch('/api/enquiry'" not in _cj or "fetch('/'" in _cj: errors.append('contact.js must post to /api/enquiry')
if re.search(r'https?://', re.sub(r"'https?://[^']*'", '', _cj.split('mailto:')[0]).replace('http://www', '')) and "fetch('http" in _cj: errors.append('contact.js posts to an outside address')
_rw = [r['source'] for r in _json.load(open(os.path.join(ROOT, 'vercel.json'))).get('rewrites', [])]
for _need in ('/api/plans', '/api/enquiry'):
    if _need not in _rw: errors.append('vercel.json has no rewrite for %s' % _need)

if errors:
    print('\n'.join('FAIL ' + e for e in errors)); sys.exit(1)
print('ok  all static checks passed')
