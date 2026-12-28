"""Builds auditions/index.html: the signup page inside the La Bete website's own header and footer.

Run after the website's pages change (nav links, footer):   python3 auditions/build_auditions.py
It copies the header, the draft bar and the footer from ../visit.html, points their links one folder up,
and puts page-body.html (the signup form) between them. No other website file is changed.
"""
import os, re
HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, '..', 'visit.html'), encoding='utf-8').read()

def part(pattern):
    m = re.search(pattern, src, re.S)
    if not m:
        raise SystemExit('Could not find %s in visit.html' % pattern)
    return m.group(0)

def up(html):
    # relative links and pictures move one folder up; web, mail and in-page links stay as they are
    def fix(m):
        attr, q, url = m.group(1), m.group(2), m.group(3)
        if re.match(r'(?:[a-z]+:|#|/|\.\./)', url):
            return m.group(0)
        return '%s=%s../%s%s' % (attr, q, url, q)
    return re.sub(r'\b(href|src)=(["\'])(.*?)\2', fix, html)

draft = re.search(r'<div class="draft">.*?</div>', src, re.S)
header = up(part(r'<header class="top">.*?</header>')).replace(' aria-current=page', '').replace(' aria-current="page"', '')
footer = up(part(r'<footer>.*?</footer>'))
body = open(os.path.join(HERE, 'page-body.html'), encoding='utf-8').read()
body = body.split('-->', 1)[1].lstrip() if body.startswith('<!--') else body

html = '''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Auditions | La Bête Productions</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Nunito+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../style.css">
<link rel="stylesheet" href="auditions.css">
</head><body>
<!-- Built by auditions/build_auditions.py from page-body.html and the header/footer of visit.html. Edit those, not this file. -->
%s
%s
%s%s
<script src="config.js"></script>
<script src="app.js"></script>
</body></html>
''' % (draft.group(0) if draft else '', header, body, footer)
open(os.path.join(HERE, 'index.html'), 'w', encoding='utf-8').write(html)
print('wrote auditions/index.html')
