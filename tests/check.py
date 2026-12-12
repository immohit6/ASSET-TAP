#!/usr/bin/env python3
"""Security and wiring checks for the static site. Exits non-zero on any failure.
Hard failures: any [PLACEHOLDER] text, a claim of a native app, a password field, an inline script or handler, an http:// link, a form that posts outside the site, a loosened content policy,
a missing rewrite. """
import glob, json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(ROOT)
errors, notes = [], []
vj = json.load(open('vercel.json'))
csp = [h['value'] for h in vj['headers'][0]['headers'] if h['key'] == 'Content-Security-Policy']
if not csp: errors.append('vercel.json has no Content-Security-Policy')
else:
    c = csp[0]; ss = [d for d in c.split(';') if d.strip().startswith('script-src')][0]
    if "'unsafe-inline'" in ss or "'unsafe-eval'" in ss or '*' in ss: errors.append('script-src is loosened')
    if "connect-src 'self'" not in c: errors.append("connect-src must be 'self'")
    if 'netlify.toml' and c not in open('netlify.toml').read(): errors.append('netlify.toml CSP differs from vercel.json')
src = [r['source'] for r in vj.get('rewrites', [])]
for need in ('/api/plans', '/api/enquiry', '/api/company', '/api/legal/:doc'):
    if need not in src: errors.append('missing rewrite ' + need)
cfg = open('assets/config.js').read()
m = re.search(r"appUrl: '([^']*)'", cfg)
if not m or not re.match(r'^https://[A-Za-z0-9.-]+(:\d+)?$', m.group(1)): errors.append('config.js appUrl must be an https origin')
for f in sorted(glob.glob('*.html')):
    h = open(f, encoding='utf-8').read()
    if re.search(r'type="password"', h, re.I): errors.append(f + ' collects a password (passwords belong only in the app)')
    for s in re.finditer(r'<script(?![^>]*\bsrc=)(?![^>]*application/ld\+json)[^>]*>', h): errors.append(f + ' has an inline script')
    if re.search(r'\son[a-z]+\s*=\s*["\']', h): errors.append(f + ' has an inline event handler')
    for u in re.findall(r'(?:href|src|action)="(http://[^"]*)"', h): errors.append('%s links to insecure %s' % (f, u))
    for a in re.findall(r'<form\b[^>]*>', h):
        if re.search(r'action="https?://', a) or 'data-netlify' in a: errors.append(f + ' has a form that posts elsewhere')
    p = len(re.findall(r'\[[A-Z][A-Z ]*[^\]]*\]', h))
    if p: errors.append('%s has %d unfilled [PLACEHOLDER] marker(s)' % (f, p))
    for bad in ('Download for iPhone', 'Download for Android', 'App Store', 'Google Play', 'Instrument'):
        if bad in h and bad != 'Instrument': errors.append('%s still claims a native app: %s' % (f, bad))
for f in sorted(glob.glob('*.html')):
    if 'assets/company.js' not in open(f, encoding='utf-8').read(): errors.append(f + ' does not load assets/company.js')
for js in ('assets/company.js', 'assets/legal.js'):
    t = open(js, encoding='utf-8').read()
    for bad in ('innerHTML', 'outerHTML', 'insertAdjacentHTML', 'document.write', 'eval(', 'new Function', 'localStorage', 'document.cookie'):
        if bad in t: errors.append('%s uses %s' % (js, bad))
if os.path.exists('assets/login.js'): errors.append('assets/login.js should not exist')
for n in notes: print('note  ' + n)
if errors:
    for e in errors: print('FAIL  ' + e)
    sys.exit(1)
print('ok  security and wiring checks passed (%d pages)' % len(glob.glob('*.html')))
