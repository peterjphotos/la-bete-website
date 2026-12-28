# Auditions (signup page + Google script)

The audition signup page lives here, inside the La Bête website, so it shares the site's header, footer and
style. Being a plain web page (not a Google page), it opens inside Instagram's and Facebook's in-app browsers.

| File | What it is |
|---|---|
| `index.html` | The signup page and the actor's private change/cancel page (`?manage=`). **Built file**: run `python3 auditions/build_auditions.py` after editing `page-body.html` or after the website's nav or footer changes. |
| `page-body.html` | The signup form itself. |
| `auditions.css` | The form's styles, all under `#aud`, so they can't change any other page. The header and footer use `../style.css`. |
| `app.js`, `config.js` | The page's code, and which Google script it talks to. |
| `apps-script/` | The Google script (paste into Apps Script in the Audition Control sheet): show sheets, uploads, emails, director page, QR check-in, callbacks. It answers this page through `doPost`. Version v22 = live v21 + this data link + slot IDs without the location. |

Nothing else in the website is changed by this folder.

## Addresses
- Page: `/auditions/` on the website (today `https://peterjphotos.github.io/la-bete-website/auditions/`,
  later `https://labeteproductions.com/auditions/`).
- Test: add `?env=test` (for example `.../auditions/?env=test`). It then talks to the TEST script in `config.js`.
- While `config.js` has no live address, the page shows sample data and saves nothing.
- `auditions.labeteproductions.com` stays in the separate `auditions` repo as a redirect; at the switch-over it
  points here.

## Test once (TEST copy of the Google side)
1. Open the **Audition Control** sheet, **File > Make a copy**, name it `Audition Control TEST`.
2. In the copy's **Shows** tab, delete every real show row, so a test can never write to a real show sheet.
3. **Extensions > Apps Script** in the copy: replace every file with the ones in `apps-script/`. In `Code.gs` set
   `SIGNUP_PAGE_URL = 'https://peterjphotos.github.io/la-bete-website/auditions/?env=test';` and Save.
4. Reload the sheet, **Auditions > New show…** named `TEST show`, add one role and one block of audition times
   (a future date), and set **Open = Y**.
5. **Deploy > New deployment > Web app**, Execute as **Me**, access **Anyone**. Copy the `/exec` address, put it in
   `WEB_APP_URL` in the TEST `Code.gs`, Save, then **Manage deployments > pencil > New version**.
6. That `/exec` address goes in `config.js` as **test**.
7. From a phone, open the test address from an Instagram and a Facebook post or DM: sign up with a photo,
   open the emailed change link, move the time, cancel.

## Switch-over (after the Streetcar auditions, Jan 15-16, 2027, and only on Peter's go)
1. Live Audition Control script: paste the files from `apps-script/`, set `SIGNUP_PAGE_URL` to the live page
   address, Save, **Manage deployments > pencil > New version** (same address as today).
2. Put the live `/exec` address in `config.js` as **live**.
3. Point the `auditions.labeteproductions.com` redirect (auditions repo) at this page.
4. Emails already sent keep their old `/exec?manage=` links, which still work.

## clasp (optional)
To push the script from this folder: copy `apps-script/clasp.json.example` to `.clasp.json` at the repo top with
the script's ID, then `clasp push`. Don't commit `.clasp.json`.
