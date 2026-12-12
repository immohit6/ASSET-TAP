#!/usr/bin/env python3
"""Build src/ into public/. No dependencies.

  python3 scripts/build.py                              production build (config/production.json)
  ASSETTAP_ENV=staging python3 scripts/build.py         preview build (config/staging.json, noindex)

Any value in config/<env>.json can be overridden by an environment variable:
  SITE_URL, ASSETTAP_CATALOGUE_URL, ASSETTAP_CATALOGUE_KEY, ASSETTAP_STAFF_SIGNIN_URL,
  ASSETTAP_MANAGER_SIGNIN_URL, ASSETTAP_SUBSCRIBE_URL, ASSETTAP_PRIVACY_URL, ASSETTAP_TERMS_URL,
  ASSETTAP_CONTACT_EMAIL
"""
import json, os, re, shutil, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = os.path.join(ROOT, 'src'), os.path.join(ROOT, 'public')
ENV = os.environ.get('ASSETTAP_ENV', 'production').strip().lower()
if ENV not in ('production', 'staging'): sys.exit('ASSETTAP_ENV must be production or staging')
cfg = json.load(open(os.path.join(ROOT, 'config', ENV + '.json')))
over = {'siteUrl': 'SITE_URL', 'catalogueUrl': 'ASSETTAP_CATALOGUE_URL', 'cataloguePublicKey': 'ASSETTAP_CATALOGUE_KEY',
        'staffSignInUrl': 'ASSETTAP_STAFF_SIGNIN_URL', 'managerSignInUrl': 'ASSETTAP_MANAGER_SIGNIN_URL',
        'subscribeUrl': 'ASSETTAP_SUBSCRIBE_URL', 'plansPath': 'ASSETTAP_PLANS_PATH', 'privacyUrl': 'ASSETTAP_PRIVACY_URL', 'termsUrl': 'ASSETTAP_TERMS_URL',
        'contactEmail': 'ASSETTAP_CONTACT_EMAIL'}
for k, e in over.items():
    if os.environ.get(e) is not None: cfg[k] = os.environ[e].strip()
SITE = cfg['siteUrl'].rstrip('/')
INDEXABLE = bool(cfg.get('indexable')) and ENV == 'production' and bool(SITE)

# Safety: a secret key must never reach the browser.
for k in ('cataloguePublicKey',):
    v = cfg.get(k, '')
    if v and (v.startswith('sb_secret_') or 'service_role' in v):
        sys.exit('Refusing to build: %s looks like a privileged key.' % k)
    if v and v.count('.') == 2:
        import base64
        try:
            payload = json.loads(base64.urlsafe_b64decode(v.split('.')[1] + '=' * (-len(v.split('.')[1]) % 4)))
            if payload.get('role') not in (None, 'anon'): sys.exit('Refusing to build: key role is %r, only anon is allowed.' % payload.get('role'))
        except ValueError: pass

# Safety: every link target that reaches the browser must be https (or a site-relative path). No javascript:, data: or http:.
import re as _re
_https = _re.compile(r'^https://[A-Za-z0-9.-]+(:\d+)?(/[^\s"<>\\]*)?$')
_path = _re.compile(r'^/(?!/)[^\s"<>\\]*$')
for k in ('siteUrl', 'catalogueUrl', 'staffSignInUrl', 'managerSignInUrl', 'subscribeUrl', 'privacyUrl', 'termsUrl'):
    v = cfg.get(k, '')
    ok = bool(_https.match(v)) or (k not in ('siteUrl', 'catalogueUrl') and bool(_path.match(v)))
    if v and not ok:
        sys.exit('Refusing to build: %s must be an https:// address (got %r).' % (k, v[:60]))
if cfg.get('contactEmail') and not _re.match(r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$', cfg['contactEmail']):
    sys.exit('Refusing to build: contactEmail is not a plain email address.')

if cfg.get('plansPath') and not _re.match(r'^/[A-Za-z0-9/_-]+$', cfg['plansPath']):
    sys.exit('Refusing to build: plansPath must be a plain site path such as /api/plans.')

# Safety: a real production build (siteUrl set) must not proxy the app API from a staging address.
if ENV == 'production' and cfg.get('siteUrl'):
    for _r in json.load(open(os.path.join(ROOT, 'vercel.json'))).get('rewrites', []):
        if 'staging' in _r.get('destination', ''):
            sys.exit('Refusing to build: vercel.json still proxies %s to a staging address. Point it at the production app first.' % _r.get('source'))

warnings = []
if not SITE: warnings.append('siteUrl is not set: canonical URLs, social previews and the sitemap are omitted, and the build is noindex.')
if ENV == 'production' and not cfg.get('catalogueUrl'): warnings.append('No catalogue configured: pricing runs in enquiry mode.')
if ENV == 'production' and not (cfg.get('staffSignInUrl') or cfg.get('managerSignInUrl')): warnings.append('No sign-in URLs: the Sign in link is hidden.')
if ENV == 'production' and not cfg.get('privacyUrl'): warnings.append('No app privacy URL: footer uses the on-site website privacy notice only.')
if ENV == 'production' and not cfg.get('termsUrl'): warnings.append('No terms URL: the Terms link is hidden.')
if ENV == 'production' and not cfg.get('contactEmail'): warnings.append('No contactEmail: the form has no email fallback if sending fails.')

rd = lambda *p: open(os.path.join(SRC, *p), encoding='utf-8').read()
head, header, footer = rd('partials', 'head.html'), rd('partials', 'header.html'), rd('partials', 'footer.html')

if os.path.isdir(OUT): shutil.rmtree(OUT)
os.makedirs(OUT)
shutil.copytree(os.path.join(SRC, 'assets'), os.path.join(OUT, 'assets'))
shutil.copytree(os.path.join(SRC, 'data'), os.path.join(OUT, 'data'))

client = {k: cfg.get(k, '') for k in ('plansPath', 'catalogueUrl', 'cataloguePublicKey', 'staffSignInUrl', 'managerSignInUrl', 'subscribeUrl', 'privacyUrl', 'termsUrl', 'contactEmail')}
client['env'] = ENV
open(os.path.join(OUT, 'assets', 'config.js'), 'w').write(
    '// Generated by scripts/build.py from config/%s.json. Do not edit.\nwindow.ASSETTAP_CONFIG = %s;\n' % (ENV, json.dumps(client, indent=2)))

LD = {
  'index.html': lambda: json.dumps({"@context": "https://schema.org", "@graph": [
    {"@type": "Organization", "name": "AssetTap", "url": SITE + '/', "logo": SITE + '/assets/favicon.svg', "areaServed": "AU"},
    {"@type": "WebSite", "name": "AssetTap", "url": SITE + '/', "inLanguage": "en-AU"},
    {"@type": "SoftwareApplication", "name": "AssetTap", "applicationCategory": "BusinessApplication", "operatingSystem": "Web",
     "description": "Equipment tracking for shared phones, radios, keys and tablets in hospitals and aged-care facilities."}]}) if SITE else ''
}

urls = []
for fn in sorted(os.listdir(os.path.join(SRC, 'pages'))):
    if not fn.endswith('.html'): continue
    raw = rd('pages', fn)
    m = re.match(r'---\n(.*?)\n---\n(.*)', raw, re.S)
    if not m: sys.exit('missing front matter: ' + fn)
    meta = dict(l.split(': ', 1) for l in m.group(1).splitlines() if ': ' in l)
    body = m.group(2)
    title = meta.get('title_full') or (meta['title'] + ' | AssetTap')
    noindex = bool(meta.get('noindex')) or not INDEXABLE
    robots = '<meta name="robots" content="noindex">\n' if noindex else ''
    path = '' if fn == 'index.html' else fn
    canonical = ('<link rel="canonical" href="%s/%s">\n<meta property="og:url" content="%s/%s">\n<meta property="og:image" content="%s/assets/og.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="AssetTap: know who has every piece of shared equipment">\n<meta name="twitter:card" content="summary_large_image">\n' % (SITE, path, SITE, path, SITE)) if SITE else ''
    ld = LD.get(fn, lambda: '')()
    ld = '<script type="application/ld+json">%s</script>\n' % ld if ld else ''
    scripts = ''.join('<script src="assets/js/%s.js" defer></script>\n' % s.strip() for s in meta.get('scripts', '').split(',') if s.strip())
    scripts += meta.get('inline', '')
    h = header
    key = meta.get('nav', '')
    if key: h = h.replace('data-nav="%s"' % key, 'aria-current="page"')
    h = re.sub(r' data-nav="[^"]*"', '', h)
    page = head + h + body + footer
    for k, v in {'title': title, 'description': meta['description'], 'canonical': canonical + ld, 'robots': robots, 'scripts': scripts}.items():
        page = page.replace('{{%s}}' % k, v)
    open(os.path.join(OUT, fn), 'w', encoding='utf-8').write(page)
    if not noindex: urls.append(path)

if INDEXABLE:
    open(os.path.join(OUT, 'sitemap.xml'), 'w').write('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join('  <url><loc>%s/%s</loc></url>\n' % (SITE, u) for u in urls) + '</urlset>\n')
    open(os.path.join(OUT, 'robots.txt'), 'w').write('User-agent: *\nAllow: /\nSitemap: %s/sitemap.xml\n' % SITE)
else:
    open(os.path.join(OUT, 'robots.txt'), 'w').write('User-agent: *\nDisallow: /\n')

print('built %s (%s): %d pages' % (ENV, SITE or 'no site URL', len([f for f in os.listdir(OUT) if f.endswith('.html')])))
for w in warnings: print('  warning:', w)
