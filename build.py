import os, hashlib
OUT = os.path.dirname(os.path.abspath(__file__))
FLEX = "https://cur8.com/40750/flexpass/4047/"
KENNEL = "https://www.zeffy.com/en-US/ticketing/la-bete-productions-the-kennel-club"
ZEFFY_GIVE = "https://www.zeffy.com/en-US/donation-form/la-bete-general-giving-fund"
MAP = "https://www.google.com/maps/search/?api=1&query=702+Donaldson+Ave+San+Antonio+TX+78201"
EIN = "42-2350424"
ZEFFY_SCRIPT = """<script
  src="https://www.zeffy.com/embed/v2/zeffy-embed.js"
  onerror="document.querySelectorAll('[data-zeffy-embed-fallback]').forEach(function(el){el.style.display='block';el.querySelectorAll('iframe[data-zeffy-embed-src]').forEach(function(f){f.src=f.getAttribute('data-zeffy-embed-src');});});">
</script>"""
ZEFFY_SIGNUP = """<div class="zeffy">
  <div data-zeffy-embed data-form-url="/en-US/embed/newsletter-form/sign-up-for-announcements-and-updates"></div>
  <div data-zeffy-embed-fallback style="display:none;">
    <div style="position:relative;overflow:hidden;height:280px;width:100%;"><iframe title='Signup form powered by Zeffy' style='position: absolute; border: 0; top:0;left:0;bottom:0;right:0;width:100%;height:100%' data-zeffy-embed-src='https://www.zeffy.com/en-US/embed/newsletter-form/sign-up-for-announcements-and-updates'  allowTransparency="true"></iframe></div>
  </div>
</div>"""
ZEFFY_KENNEL = """<div class="zeffy">
  <div data-zeffy-embed data-form-url="/embed/ticketing/la-bete-productions-the-kennel-club"></div>
  <div data-zeffy-embed-fallback style="display:none;">
    <div style="position:relative;overflow:hidden;height:450px;width:100%;padding-top:450px;"><iframe title='Donation form powered by Zeffy' style='position: absolute; border: 0; top:0;left:0;bottom:0;right:0;width:100%;height:100%' data-zeffy-embed-src='https://www.zeffy.com/embed/ticketing/la-bete-productions-the-kennel-club' allowpaymentrequest allowTransparency="true"></iframe></div>
  </div>
</div>"""
ZEFFY_GIVE_EMBED = """<div class="zeffy">
  <div data-zeffy-embed data-form-url="/embed/donation-form/la-bete-general-giving-fund"></div>
  <div data-zeffy-embed-fallback style="display:none;">
    <div style="position:relative;overflow:hidden;height:450px;width:100%;"><iframe title='Donation form powered by Zeffy' style='position: absolute; border: 0; top:0;left:0;bottom:0;right:0;width:100%;height:100%' data-zeffy-embed-src='https://www.zeffy.com/embed/donation-form/la-bete-general-giving-fund' allowpaymentrequest allowTransparency="true"></iframe></div>
  </div>
</div>"""
NAV = [("index.html","Home"),("season.html","2027 Season"),("calendar.html","Calendar"),("past.html","Past Shows"),("auditions/","Auditions"),("support.html","Support Us"),("about.html","About"),("visit.html","Visit & Contact")]

def fill(label, note):
    return f'<div class="fill"><b>To fill in: {label}.</b> {note}</div>'

def page(fname, title, search, body):
    import hashlib
    ver = hashlib.md5(open(os.path.join(OUT,"style.css"),"rb").read()).hexdigest()[:8]
    nav = "".join(f'<a href="{h}"{" aria-current=page" if h==fname else ""}>{t}</a>' for h,t in NAV)
    html = f'''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<meta name="claude:search" content="{search}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Nunito+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="style.css?v={ver}">
</head><body>
<header class="top"><div class="wrap">
<a class="brand" href="index.html"><img src="images/logo-square.jpg" alt="La Bête Productions logo: a red wolf in a spotlight"><span>La Bête Productions</span></a>
<nav class="main" aria-label="Main">{nav}</nav>
<a class="btn" href="{FLEX}">Get tickets</a>
</div></header>
<main>
{body}
</main>
<footer>
<div class="wrap">
<div>
<img class="logo" src="images/logo-square.jpg" alt="">
<h3>La Bête Productions, Inc.</h3>
<p>A 501(c)(3) nonprofit public charity, effective June 4, 2026. Donations are tax-deductible to the extent allowed by law.</p>
<p>EIN (charity ID): {EIN}</p>
<p>The domains labeteproductions.com and peterj.photos are owned and operated by La Bête Productions, Inc.</p>
</div>
<div>
<h3>Where we perform</h3>
<p>Woodlawn Pointe<br>702 Donaldson Ave, Suite 100<br>San Antonio, TX 78201<br><a href="{MAP}">Open in Maps</a></p>
<p>This is also our mailing address for letters and donations.</p>
<h3>Get in touch</h3>
<ul><li>Tickets: <a href="mailto:boxoffice@labeteproductions.com">boxoffice@labeteproductions.com</a></li><li>Press and partners: <a href="mailto:marketing@labeteproductions.com">marketing@labeteproductions.com</a></li><li><a href="support.html#news">Get show news by email</a></li></ul>
</div>
<div>
<h3>Explore</h3>
<ul>{"".join(f'<li><a href="{h}">{t}</a></li>' for h,t in NAV)}</ul>
</div>
</div>
<div class="legal"><div class="wrap">© 2026 La Bête Productions, Inc. · Theatre unleashed in San Antonio, Texas.</div></div>
</footer>
</body></html>
'''
    with open(os.path.join(OUT,fname),"w") as f: f.write(html)

SEASON = [
 dict(id="akimbo",t="Kimberly Akimbo: The Play",by="David Lindsay-Abaire",when="February 18 to March 7, 2027",img="akimbo.jpg",url="https://cur8.com/40750/project/140716",
   blurb="Kimberly is about to turn 16, but a rare condition makes her body age far faster than she does. Living in suburban New Jersey with a family that is chaotic at best, she sets out to grab some joy while she can. A big-hearted, very funny play from the Pulitzer Prize winning author of Rabbit Hole."),
 dict(id="streetcar",t="A Streetcar Named Desire",by="Tennessee Williams",when="May 20 to June 6, 2027",img="streetcar.jpg",url="https://cur8.com/40750/project/140717",
   blurb="Blanche DuBois arrives at her sister Stella's cramped New Orleans apartment with nowhere else to go, and runs straight into Stella's husband, Stanley Kowalski. Williams's Pulitzer Prize winning classic about memory, desire and the stories we tell to survive."),
 dict(id="truewest",t="True West",by="Sam Shepard",when="August 12 to 29, 2027",img="truewest.jpg",url="https://cur8.com/40750/project/140718",
   blurb="Two brothers, a polished screenwriter and a drifter, are stuck together in their mother's Southern California kitchen. A movie deal sets off a rivalry that gets wilder and funnier by the scene."),
 dict(id="bug",t="Bug",by="Tracy Letts",when="November 4 to 21, 2027",img="bug.jpg",url="https://cur8.com/40750/project/140719",
   blurb="In a rundown Oklahoma motel room, a lonely waitress takes in a quiet drifter. What starts as a tender connection turns into a gripping thriller from the Pulitzer Prize winning author of August: Osage County."),
]
PAST = [
 dict(t="The New Century",by="Paul Rudnick",when="December 3 to 6, 2026",img="newcentury.jpg",blurb="Four outrageous, warm-hearted comic playlets about people finding their place in a changing world."),
 dict(t="Dracula: A Comedy of Terrors",by="Gordon Greenberg and Steve Rosen",when="October 15 to November 1, 2026",img="dracula.jpg",blurb="The vampire classic turned into a quick-change romp, with a late-night Halloween party on October 31."),
 dict(t="One Flew Over the Cuckoo's Nest",by="Dale Wasserman, from the novel by Ken Kesey",when="July 30 to August 16, 2026",img="cuckoo.jpg",blurb="The classic American drama of Randle McMurphy and the patients who learn to push back against Nurse Ratched."),
 dict(t="Lend Me a Tenor",by="Ken Ludwig",when="March 19 to 29, 2026",img="tenor.jpg",blurb="A Tony-winning farce set in a 1930s Cleveland opera house, full of mistaken identities, disguises and romance."),
 dict(t="The Normal Heart",by="Larry Kramer",when="December 4 to 14, 2025",img="normalheart.jpg",blurb="Our first production: an urgent drama about the early years of the HIV/AIDS crisis in New York, and the fight for awareness and justice."),
]

def calendar_body():
    # The calendar's events live in events.csv (one line per performance);
    # calendar.js reads that file in the browser, so no rebuild is needed to add one.
    jsver = hashlib.md5(open(os.path.join(OUT, "calendar.js"), "rb").read()).hexdigest()[:8]
    return (
        '<section class="pagehead"><div class="wrap"><h1>Show calendar</h1>'
        '<p>Every La Bête performance and event at Woodlawn Pointe. Tap a date to see what\'s playing and get tickets.</p></div></section>'
        '<section class="band"><div class="wrap">'
        '<div class="legend"></div>'
        '<div class="calwrap" id="showcal" data-src="events.csv"><div class="calmain">'
        '<div class="cal-nav"><button type="button" class="cal-prev" aria-label="Previous month">&#8249;</button>'
        '<h2 class="cal-title">Show calendar</h2>'
        '<button type="button" class="cal-next" aria-label="Next month">&#8250;</button></div>'
        '<div class="cal-tabs" role="group" aria-label="Months"></div>'
        '<div class="grid7"></div></div>'
        '<aside id="dayinfo" class="dayinfo" aria-live="polite"><p>Loading the calendar...</p></aside></div>'
        '<noscript><p>The calendar needs JavaScript. See the <a href="season.html">2027 season</a> for dates.</p></noscript>'
        '<p class="cal-note">Evenings are at 7:30 PM and Sundays at 3:00 PM, with a 2:00 PM Saturday matinee on each closing weekend. '
        'Doors open an hour before curtain and seating is open. Tickets are $25, or $80 for all four shows with a '
        f'<a href="{FLEX}">season pass</a>.</p>'
        '</div></section>\n'
        f'<script src="calendar.js?v={jsver}"></script>')

def show_card(s):
    return f'''<article class="card"><img class="art" src="images/{s["img"]}" alt="{s["t"]} show art"><div class="body"><p class="when">{s["when"]}</p><h3>{s["t"]}</h3><p class="by">By {s["by"]}</p><div class="btns"><a class="btn" href="{s["url"]}">Tickets</a></div></div></article>'''

# HOME
k = SEASON[0]
page("index.html","La Bête Productions",
 "Home page of a draft website for a nonprofit theatre company in San Antonio, Texas. It shows the company logo, the next show with a ticket button, the four shows of the 2027 season, and ways to support the company. Warm, bright design with red, gold and a night-sky banner.",
f'''<section class="hero">
<div class="brandbar"><img class="wolf" src="images/hero-wolf.jpg" alt="" width="800" height="720"><img class="wordmark" src="images/wordmark-white.png" alt="La Bête Productions" width="1200" height="425"></div>
<div class="wrap">
<h1>Live, local theatre in San Antonio</h1>
<p>La Bête Productions is a nonprofit theatre company that puts actors and designers first. We bring big stories to an intimate stage at Woodlawn Pointe, and we save you a seat.</p>
<div class="btns"><a class="btn gold" href="season.html">See the 2027 season</a><a class="btn ghost" style="color:#fff;box-shadow:inset 0 0 0 2px #fff" href="support.html#kennel">Join the Kennel Club</a></div>
</div></section>
<section class="band sun"><div class="wrap feature">
<img src="images/{k["img"]}" alt="Kimberly Akimbo show art">
<div><span class="tag">Up next</span>
<h2>{k["t"]}</h2>
<p class="facts">{k["when"]} <span>Woodlawn Pointe</span></p>
<p>{k["blurb"]}</p>
<div class="btns"><a class="btn" href="{k["url"]}">Get tickets</a><a class="btn ghost" href="season.html#akimbo">More about the show</a></div>
</div></div></section>
<section class="band"><div class="wrap">
<h2>A Season of Beautiful Lies</h2>
<p>Four plays for 2027, $25 a ticket or all four for $80 with a season pass.</p>
<div class="grid">{"".join(show_card(s) for s in SEASON)}</div>
<div class="btns" style="margin-top:22px"><a class="btn" href="{FLEX}">Buy a season pass</a></div>
</div></section>
<section class="band redband"><div class="wrap split">
<div><h2>Keep the curtain going up</h2><p>Ticket sales cover only part of what it takes to put a show on stage. Members of the Kennel Club, our sponsor circle, help us keep live, local theatre at the highest quality.</p><p>La Bête Productions is a 501(c)(3) public charity, so your gift is tax-deductible to the extent allowed by law.</p>
<div class="btns"><a class="btn gold" href="support.html#give">Ways to give</a></div></div>
<img src="images/nonprofit.jpg" alt="Announcement: La Bête Productions is now a 501(c)(3) public charity" style="border-radius:16px;max-width:420px;justify-self:center">
</div></section>
<section class="band sunsoft"><div class="wrap split">
<div><h2>Come see us</h2><p>Every show plays at Woodlawn Pointe, 702 Donaldson Ave, Suite 100, San Antonio, TX 78201.</p><div class="btns"><a class="btn" href="visit.html">Plan your visit</a></div></div>
<div><h2>Our first season</h2><p>The Normal Heart, Lend Me a Tenor, One Flew Over the Cuckoo's Nest, Dracula: A Comedy of Terrors and The New Century.</p><div class="btns"><a class="btn ghost" href="past.html">Look back</a></div></div>
</div></section>
<section class="band" id="news"><div class="wrap split">
<div><h2>Stay in the loop</h2><p>Sign up for announcements about new shows, auditions and events. We only write when there's something worth sharing.</p></div>
{ZEFFY_SIGNUP}
</div></section>
{ZEFFY_SCRIPT}''')

# SEASON
def show_row(s):
    return f'''<section class="show" id="{s["id"]}"><img src="images/{s["img"]}" alt="{s["t"]} show art"><div>
<h2>{s["t"]}</h2><p class="facts">{s["when"]} <span>By {s["by"]}</span></p>
<p>{s["blurb"]}</p>
<div class="btns"><a class="btn" href="{s["url"]}">Get tickets</a></div></div></section>'''
page("season.html","2027 season",
 "The 2027 season page of a draft website for a San Antonio theatre company. It lists four plays with their show art, dates, short descriptions and ticket buttons, plus season pass pricing. Warm red and gold design.",
f'''<section class="pagehead withart"><div class="wrap">
<div><h1>The 2027 season: A Season of Beautiful Lies</h1><p>Four plays about the stories people tell to get by, all at Woodlawn Pointe in San Antonio.</p><div class="btns"><a class="btn" href="{FLEX}">Buy a season pass</a></div></div>
<img src="images/season-title.jpg" alt="A Season of Beautiful Lies, the 2027 season title art">
</div></section>
<section class="band"><div class="wrap">{"".join(show_row(s) for s in SEASON)}
<div class="btns" style="margin-top:18px"><a class="btn ghost" href="calendar.html">See every date on the calendar</a></div>
</div></section>
<section class="band sun"><div class="wrap">
<h2>Save with a season pass</h2>
<p>See all four plays and save $20.</p>
<div class="price"><div><b>$25</b>per ticket, any single show</div><div><b>$80</b>season pass, all four shows</div></div>
<div class="btns" style="margin-top:20px"><a class="btn" href="{FLEX}">Get the season pass</a></div>
</div></section>''')

# CALENDAR
page("calendar.html","Show calendar",
 "Show calendar page of a draft website for a San Antonio theatre company. A month-grid calendar covering January to December marks every performance and event with a colored label; tapping a date shows that day's events, times and ticket buttons in a side panel. Month buttons and arrows move between months.",
 calendar_body())

# PAST
def past_item(p):
    art = f'<img src="images/{p["img"]}" alt="{p["t"]} poster">' if p.get("img") else f'<div class="poster" style="background:linear-gradient(160deg,{p["color"]},#151a2e)"><b>{p["t"]}</b><small>{p["when"]}</small></div>'
    return f'<article>{art}<h3>{p["t"]}</h3><p class="by" style="color:var(--soft)">By {p["by"]}</p><p><b>{p["when"]}</b></p><p>{p["blurb"]}</p></article>'
page("past.html","Past productions",
 "Past productions page of a draft website for a San Antonio theatre company, showing the five shows of its first season with posters, dates and short descriptions.",
f'''<section class="pagehead"><div class="wrap"><h1>Our first season</h1><p>Five productions from December 2025 to December 2026. Thank you to every artist and audience member who made it happen.</p></div></section>
<section class="band"><div class="wrap"><div class="past">{"".join(past_item(p) for p in PAST)}</div>
</div></section>''')

# SUPPORT
page("support.html","Support La Bête",
 "Support page of a draft website for a San Antonio nonprofit theatre company. It explains the Kennel Club sponsor membership, general donations, tax-deductibility and other ways to help, with buttons to give.",
f'''<section class="pagehead withart"><div class="wrap">
<div><h1>Support live, local theatre</h1><p>Every gift helps put artists on stage, build sets and costumes, and keep tickets affordable for San Antonio audiences.</p><div class="btns"><a class="btn" href="#kennel">Join the Kennel Club</a><a class="btn ghost" href="#give">Make a gift</a></div></div>
<img src="images/nonprofit.jpg" alt="La Bête Productions is now a 501(c)(3) public charity" style="max-width:440px;justify-self:center">
</div></section>
<section class="band"><div class="wrap split">
<div class="panel" id="kennel"><h2>The Kennel Club</h2><p>The Kennel Club is our sponsorship circle. Members help us keep live, local theatre going at the highest quality and standards. Pick your level below to join.</p>
{ZEFFY_KENNEL}</div>
<div class="panel" id="give"><h2>Give any amount</h2><p>A one-time or recurring gift to our General Giving Fund goes where it's needed most, from rehearsal space to lighting.</p>
{ZEFFY_GIVE_EMBED}</div>
</div></section>
<section class="band nightband"><div class="wrap split">
<div><h2>Your gift is tax-deductible</h2><p>La Bête Productions, Inc. is recognized by the IRS as a 501(c)(3) public charity, effective June 4, 2026. Contributions are tax-deductible to the extent allowed by law.</p>
<p>Our federal tax ID (EIN) is {EIN}.</p>
</div>
<div><h2>Other ways to help</h2><ul class="list"><li>Tell a friend about the next show.</li><li>Ask your employer whether it matches charitable gifts.</li></ul>
<h3>Volunteer with us</h3><p>We'd love your help as an usher, at the box office, or backstage and on the build crew. No experience is needed, and we'll show you the ropes. Email <a href="mailto:boxoffice@labeteproductions.com">boxoffice@labeteproductions.com</a> and tell us what interests you.</p>
<h3>Donate props, costumes and materials</h3><p>We gladly accept props, costumes, furniture, fabric, tools and building materials. Please email us before you drop anything off, so we can check what our shows need. We'll send you a receipt describing your gift for your tax records.</p>
</div></div></section>
<section class="band sunsoft" id="news"><div class="wrap split">
<div><h2>Get show news by email</h2><p>Be the first to hear about new shows, auditions and events.</p></div>
{ZEFFY_SIGNUP}
</div></section>
{ZEFFY_SCRIPT}''')

# ABOUT
page("about.html","About La Bête",
 "About page of a draft website for a San Antonio nonprofit theatre company. It gives the mission, a short history, and nonprofit and tax-exempt facts.",
f'''<section class="pagehead withart"><div class="wrap">
<div><h1>Artist-focused theatre, unleashed</h1><p>We put the people who make theatre at the center of everything we do.</p></div>
<img src="images/logo-full.jpg" alt="La Bête Productions logo" style="max-width:300px;justify-self:center">
</div></section>
<section class="band"><div class="wrap split">
<div><h2>Our mission</h2><p>La Bête Productions, Inc. is a nonprofit theatre company in San Antonio, Texas, committed to the entire theatre community. We emphasize high-quality acting and design to create immersive, emotionally resonant experiences that challenge both artists and audiences.</p>
<h3>What we do</h3><ul class="list"><li>Produce a season of plays at Woodlawn Pointe, with tickets kept affordable for San Antonio audiences.</li><li>Hold open auditions, so local actors of every background can be cast.</li><li>Pay stipends to our actors, designers and crew, and put their craft at the center of every show.</li></ul></div>
<div class="panel"><h2>Our story so far</h2><ul class="list"><li>December 2025: our first production, The Normal Heart.</li><li>2026: a full first season of five shows at Woodlawn Pointe.</li><li>June 4, 2026: recognized as a 501(c)(3) public charity.</li><li>2027: A Season of Beautiful Lies, four plays.</li></ul></div>
</div></section>
<section class="band sunsoft"><div class="wrap">
<h2>Nonprofit facts</h2>
<dl class="kv">
<dt>Legal name</dt><dd>La Bête Productions, Inc.</dd>
<dt>Federal status</dt><dd>501(c)(3) public charity, effective June 4, 2026</dd>
<dt>Texas status</dt><dd>Exempt from Texas franchise tax and sales and use tax</dd>
<dt>Gifts</dt><dd>Tax-deductible to the extent allowed by law</dd>
<dt>EIN</dt><dd>{EIN}</dd>
<dt>Mailing address</dt><dd>702 Donaldson Ave, Suite 100, San Antonio, TX 78201</dd>
<dt>Web domains</dt><dd>labeteproductions.com and peterj.photos, both owned and operated by La Bête Productions, Inc.</dd>
</dl>
</div></section>
<section class="band"><div class="wrap">
<h2>Donor privacy</h2><p>La Bête Productions, Inc. respects your privacy. We collect only the information we need to process your gift, send your receipt and keep you up to date on our work. We never sell, rent, trade or share donor names or contact details with other organizations. Online gifts are processed securely by Zeffy, and we don't store card numbers. We may list donor names in our programs to say thank you, unless you ask to give anonymously. To give anonymously or come off our mailing list, email <a href="mailto:boxoffice@labeteproductions.com">boxoffice@labeteproductions.com</a> at any time.</p>
<h2>Nondiscrimination</h2><p>La Bête Productions, Inc. does not discriminate on the basis of race, color, religion, sex, sexual orientation, gender identity or expression, national origin, age, disability, veteran status or any other status protected by law. This applies to casting, hiring, volunteering, our programs and services, and admission to our performances. We welcome artists and audiences of every background.</p>
</div></section>''')

# VISIT
page("visit.html","Visit and contact",
 "Visit and contact page of a draft website for a San Antonio theatre company. It gives the theatre address with a map link, arrival and seating information, ticket information and email contacts.",
f'''<section class="pagehead"><div class="wrap"><h1>Plan your visit</h1><p>All of our shows play at Woodlawn Pointe.</p></div></section>
<section class="band"><div class="wrap split">
<div class="panel"><h2>Woodlawn Pointe</h2><p>702 Donaldson Ave, Suite 100<br>San Antonio, TX 78201</p><div class="btns"><a class="btn" href="{MAP}">Get directions</a></div>
<h3>When you arrive</h3>
<ul class="list"><li>Doors open one hour before each performance.</li><li>The house opens 30 minutes before the show starts.</li><li>Seating is open, so choose any seat you like.</li><li>Need accessible seating? Please <a href="mailto:boxoffice@labeteproductions.com">contact us</a> before your visit and we'll take care of you.</li></ul></div>
<div class="panel"><h2>Tickets</h2><p>Single tickets are $25. A season pass for all four 2027 shows is $80. Tickets are sold online.</p><div class="btns"><a class="btn" href="season.html">Choose a show</a><a class="btn ghost" href="{FLEX}">Season pass</a></div></div>
</div></section>
<section class="band sun"><div class="wrap">
<h2>Get in touch</h2>
<dl class="kv">
<dt>Tickets and patrons</dt><dd><a href="mailto:boxoffice@labeteproductions.com">boxoffice@labeteproductions.com</a></dd>
<dt>Press and partners</dt><dd><a href="mailto:marketing@labeteproductions.com">marketing@labeteproductions.com</a></dd>
<dt>Mail</dt><dd>702 Donaldson Ave, Suite 100, San Antonio, TX 78201</dd>
</dl>
</div></section>''')
print("built")
