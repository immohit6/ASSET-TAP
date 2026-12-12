#!/usr/bin/env python3
"""Build src/ into public/. No dependencies. Usage: SITE_URL=https://www.example.com.au python3 scripts/build.py"""
import os, re, shutil, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, 'src'), os.path.join(ROOT, 'public')
SITE = os.environ.get('SITE_URL', 'https://www.YOUR-DOMAIN.com.au').rstrip('/')
rd = lambda *p: open(os.path.join(SRC, *p), encoding='utf-8').read()
head, header, footer = rd('partials', 'head.html'), rd('partials', 'header.html'), rd('partials', 'footer.html')

if os.path.isdir(OUT): shutil.rmtree(OUT)
os.makedirs(OUT)
shutil.copytree(os.path.join(SRC, 'assets'), os.path.join(OUT, 'assets'))
shutil.copytree(os.path.join(SRC, 'data'), os.path.join(OUT, 'data'))

urls = []
for fn in sorted(os.listdir(os.path.join(SRC, 'pages'))):
    if not fn.endswith('.html'): continue
    raw = rd('pages', fn)
    m = re.match(r'---\n(.*?)\n---\n(.*)', raw, re.S)
    if not m: sys.exit('missing front matter: ' + fn)
    meta = dict(l.split(': ', 1) for l in m.group(1).splitlines() if ': ' in l)
    body = m.group(2)
    title = meta.get('title_full') or (meta['title'] + ' | AssetTap')
    robots = '<meta name="robots" content="noindex">\n' if meta.get('noindex') else ''
    scripts = ''.join('<script src="assets/js/%s.js" defer></script>\n' % s.strip() for s in meta.get('scripts', '').split(',') if s.strip())
    scripts += meta.get('inline', '')
    h = header
    key = meta.get('nav', '')
    if key: h = h.replace('data-nav="%s"' % key, 'aria-current="page"')
    h = re.sub(r' data-nav="[^"]*"', '', h)
    page = head + h + body + footer
    for k, v in {'title': title, 'description': meta['description'], 'site': SITE, 'path': '' if fn == 'index.html' else fn, 'robots': robots, 'scripts': scripts}.items():
        page = page.replace('{{%s}}' % k, v)
    open(os.path.join(OUT, fn), 'w', encoding='utf-8').write(page)
    if not meta.get('noindex'): urls.append('' if fn == 'index.html' else fn)

open(os.path.join(OUT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join('  <url><loc>%s/%s</loc></url>\n' % (SITE, u) for u in urls) + '</urlset>\n')
open(os.path.join(OUT, 'robots.txt'), 'w').write('User-agent: *\nAllow: /\nSitemap: %s/sitemap.xml\n' % SITE)
print('built %d pages into %s' % (len(urls) + 2, OUT))
