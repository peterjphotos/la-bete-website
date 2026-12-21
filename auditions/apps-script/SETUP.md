# Audition signups: setup guide

About 15 minutes, no coding needed, once. After that, each new show takes a couple of minutes.

## How it works

Everything lives in your Google account. No GitHub, no hosting, nothing to pay for.

- **One control Google Sheet** ("Audition Control") holds the script and a **Shows** tab, one row per show.
- **The script also serves the signup page.** You embed that page in the La Bête Google Site. Each show has its own link: `<page address>?show=SHOW-ID`. With no show in the link, the page lists every open show.
- **One Drive folder per show**, made for you by **Auditions → New show…**:

```
Auditions/
  La Bête (Jan 2027)/
    La Bête (Jan 2027) - Audition Sheet   Settings, Roles, Audition times, Production calendar, Signups, Schedule tabs
    Sides/        INPUT: drop PDFs here (character breakdown, sides). The page lists every file.
    Headshots/    OUTPUT: actors' uploads land here
    Resumes/      OUTPUT: actors' uploads land here
    Schedule images/  INPUT: calendar pictures shown next to the availability question
```

For a pair of shows auditioning together, make one show (for example "Spring Rep 2027") and fill in the **Production** column on the Roles tab. The page groups the roles by production.

## Step 1: Make the control sheet and script

1. In Google Drive, open the folder where this should live (a La Bête shared drive is best, so it isn't tied to one person). Click **New → Google Sheets** and name it "Audition Control". The script will put the **Auditions** folder next to it.
2. Click **Extensions → Apps Script**.
3. Delete the sample code and paste in everything from `Code.gs`. Click **Save**.
4. Add the page files. For each one, click **+** next to Files → **HTML**, type the name exactly (Google adds `.html`), clear it, paste the file's contents, and **Save**:
   `Index`, `Director`, `Checkin`, `Styles`, `Header`, `Common`, `Calendar`, `Qr`
5. In the function dropdown at the top, choose **setup** and click **Run**. Approve the permissions Google asks for (Sheets, Drive, email).
6. Reload the sheet. You now have a **Shows** tab, an **Auditions** menu, and an **Auditions** folder next to the sheet.

## Step 2: Put the script on the web (once, ever)

1. In Apps Script, click **Deploy → New deployment**.
2. Click the gear next to "Select type" and choose **Web app**.
3. Set **Execute as: Me** and **Who has access: Anyone**.
4. Click **Deploy** and copy the **Web app URL** (ends in `/exec`).

> If "Anyone" isn't offered, your Google Workspace admin settings block public web apps. In admin.google.com, go to Apps → Google Workspace → Drive and Docs → Sharing settings and allow sharing outside your organization, or ask whoever manages the account.

> ⚠️ **Keeping the same address.** If you ever change the code, do NOT click "New deployment" again, which makes a new address. Instead use **Deploy → Manage deployments → pencil icon → Version: New version → Deploy**. The address stays the same. (Editing roles, audition times, sides or settings never needs this; those are read live from the Sheet and Drive.)

## Step 3: Put it on the La Bête Google Site

1. Open the site in Google Sites and go to the page where auditions should appear (or add a new "Auditions" page).
2. Click **Insert → Embed → By URL** and paste the web app address, adding the show: `https://script.google.com/macros/s/XXXX/exec?show=SHOW-ID`. Leave off `?show=` to show the list of all open shows instead.
3. Choose **Whole page**, click **Insert**, and drag the box to make it tall (the form is long).
4. **Publish** the site.

For each new show, either update the embed's link, or embed the address with no `?show=` once and let it list whatever shows are open. The second way means you never edit the site again.

## Starting a new show

1. In the control sheet, click **Auditions → New show…** and type the title.
2. In the **Shows** tab, click the new row's links to open its folder and Audition sheet.
3. Fill in **Roles** and **Audition times**, edit **Settings** (intro text, who gets notified).
4. Drop PDFs into the show's **Sides** folder. The file name is what actors see (e.g. `Valere monologue.pdf`). To link a side from a role card, type its file name in the role's Sides column.
5. Set **Open** to **Y** in the Shows tab. It now appears on the site (or share its own link: web app address + `?show=SHOW-ID`).
6. When auditions end, set Open to **N**. The folder stays as your archive.

## Running auditions day to day

| To do this | Do this |
|---|---|
| Change intro text or who gets notified | Show's **Settings** tab |
| Casting statement, compensation, notes above the calendar | Show's **Settings** tab: rows **Casting info**, **Compensation**, **Performance dates**, **Rehearsal schedule**. Leave a value blank to hide it. |
| Show a schedule calendar next to the availability question | Drop calendar pictures (PNG/JPG, under 4 MB) into the show's **Schedule images** folder. They appear in name order. For shows made before this existed, create a folder with exactly that name inside the show's folder. |
| Rehearsal / tech / performance calendar | Show's **Production calendar** tab, one row per stretch: `From · To · Days · Type · Time · Notes`, e.g. `Jan 3 · Feb 4 · Sun-Thu · Rehearsal · 6:30-10pm`. Types: Rehearsal, Tech, Dress, Performance, Dry tech (shown grey, actors can't mark it), Off (removes a date). Later rows win, so a one-date row can change or cancel a single day. The page asks "Any schedule conflicts?"; a Yes opens the calendar, where actors tap a date and choose Late, Leave early or Absent. Their list (e.g. `Tue, Jan 5 (Rehearsal): Late; Thu, Feb 18 (Performance): Absent`) is saved in the **Conflicts** column on Signups, included in your signup email, and shown on the **Schedule** tab so auditioners see it during the audition. |
| Add or hide a role | Show's **Roles** tab (set Show to N to hide). The **Group** column puts roles under headings like "Principal & Supporting Roles" and "Featured Roles" (or show names for a pair of shows). Descriptions can be full paragraphs: press Alt+Enter (Option+Enter on Mac) in the cell for a new paragraph. Sides column: file names from the Sides folder, or pasted PDF links, separated by commas. |
| Add a side or character breakdown | Drop the PDF into the show's **Sides** folder. A side shows up on a role's card automatically when its file name contains the role's name (e.g. `Valere monologue.pdf`, `Elomire - Valere.pdf`). Files that match no role (like a character breakdown) are listed under **Other downloads**. |
| Add audition times | Show's **Audition times** tab: one row per block, e.g. `Jan 10 · 6:00 PM · 9:00 PM · 30 min · 5 actors · Main stage`. The page cuts it into 30-minute slots of 5 actors each, and a slot disappears once 5 have booked. Actors per slot above 1 = group calls. |
| Add or cut time | Change a block's **To** time, add a row, or set **Open** to N. Booked actors keep their time; shrinking a block just stops new bookings in the removed part. |
| Change slot length | Better to start a new block after the booked ones than to change Minutes on a block people have booked (it shifts the times). |
| See the day's schedule | Control sheet: **Auditions → Refresh schedules**. Each open show gets a **Schedule** tab, slot by slot, with who's booked. Anyone booked into a time that's no longer offered is listed at the bottom. |
| See who signed up | Show's **Signups** tab. Headshot and Resume columns link to the files. Use Status for your own notes (Callback, Cast…). |
| Free up a slot after a cancellation | Type **Cancelled** in that actor's **Status** column on Signups. |
| Close signups | Set **Open** to N in the control sheet's Shows tab |

Changes show up on the page as soon as someone reloads it.

## Actors changing or canceling (self-service)

**Confirmation email wording:** the whole email is in the Settings rows **Confirmation email subject** and **Confirmation email**. Write it like any other cell and drop in tags such as `{first}`, `{time}`, `{link}`, `{cutoff}` and `{note}`. The **Tags** tab lists every tag. A blank cell uses the built-in wording. A misspelled tag is left in the email as typed, so send yourself a test signup after editing. Keep `{link}` in the email: it is the actor's only way to change or cancel.

Every confirmation email includes a private "manage" link. It opens the actor's booking where they can pick a new time, update their schedule conflicts, or cancel. You get an email for every change. Cancelled signups stay on the Signups tab with Status = Cancelled, and the spot opens up again.

- Changes stop **24 hours** before the audition by default. To change that, add a row `Change cutoff (hours)` to the show's Settings tab (e.g. `48`, or `0` for no cutoff). Actors can still cancel after the cutoff.
- The links use the web address stored at the top of `Code.gs` (`WEB_APP_URL`). If you ever make a brand-new deployment, update that line.

## Self check-in with a QR code

On the director page, **Check-in QR code** shows two codes: one for the selected show, and one general code (`?checkin=today`) that finds the actor's booking in whichever open show is auditioning that day, so one poster can stay at the venue. **Print poster** prints a full-page sign.

Actors scan it, type their phone number or email, see "Hi Ann! Your audition: 6:30 PM", check or fix their schedule conflicts on the same calendar, and tap **Check me in**. They show up as checked in on the director page. Only bookings for *today* can be found, so it can't be used to look people up at other times. Anyone without a booking is told to check in at the table.

## Director / check-in page

In the control sheet: **Auditions → Director link…** shows a private link. Open it on a laptop, tablet or phone at auditions:

- Every signup in schedule order (day → time slot), with phone, roles, Yes/No answers, schedule conflicts and conflict notes, plus headshot and resume links.
- **Check in** button per actor (records the time in the Signups tab's *Checked in* column).
- Search box, show picker, **Print** for a paper sign-in sheet, and it refreshes itself every minute.
- Anyone with the link can see actors' contact details, so share it only with the audition team. **Auditions → Reset director link** makes a new one and turns the old one off.
- Headshot/resume links open from your Drive, so the person viewing needs access to the La Bête Auditions shared drive.

## Limits worth knowing

- Files are capped at 5 MB each.
- Google allows about 1,500 emails a day on a Workspace account, far more than auditions need.
- Sides files are set to "anyone with the link can view" so actors can download them. If your Workspace blocks that, downloads will ask actors to sign in.
- Script pages load a second or two slower than a normal site, and Google may show a small "created by a Google Apps Script user" line at the top.
- The page is public, but signups, headshots and resumes are only in your Sheet and Drive.

## Who emails come from

- Actor emails (signup confirmation, change and cancel emails, callback and not-called-back emails) come from the address in the show's Settings row **Send emails from** (default `auditions@labeteproductions.com`), with the name in **Email sender name**. Replies go to **Notify email** (confirmations) or **Callback reply-to** (callbacks; blank = Notify email).
- That address must be a verified "Send mail as" address in the Gmail of the account the script runs as (Gmail > Settings > Accounts > Send mail as). **Auditions → Check the email sender** says whether it is.
- If it isn't set up, confirmations still go out, from the script's own account as before, so a signup never fails. Callback emails don't send until it's fixed (the Callbacks page says why).
- Blake's "new signup" notifications are unchanged.
- The first time you paste a version that uses Gmail (v21), run **checkEmailSender** once in the Apps Script editor and allow access *before* deploying the new version. Otherwise the live page stops working until someone approves.

## Callbacks

- **Dates:** each show sheet's Settings tab has a **Callback dates** row. While it still contains a `[bracketed]` placeholder, the signup page says "Callbacks: dates to be announced." Once you type the real dates, the signup page shows them.
- **Callbacks page:** **Auditions → Callbacks link…** in the control sheet, or the **Callbacks** button on the director page. Same private key as the director page, so share it only with the audition team.
- **Picking:** every actor who auditioned (cancelled signups left out; no-shows at the bottom if check-in was used) has a card with their headshot, the roles they asked for, age, slot, conflicts and notes. Tap any characters to call them back for; tap again to remove. Characters they asked for are outlined. Picks save by themselves to the show's **Callbacks** tab (and `Y` in Signups **Callback (Y)**). Tap a character at the top to see only actors for that character.
- **Schedule:** the show's **Callback schedule** tab has one row per character: Date, Start, End, Location, Sides (file names from the Sides folder, or links) and a note for the actor. Different characters can have different times, or all the same time.
- **Callback emails:** one email per actor, addressed only to them, listing every character they're called back for with time, place, sides and note. **Review callback emails** shows every email exactly as it will go out (with warnings, for example a character with no time yet). Nothing is sent until you press **Send**, and then they all go at once.
- **Adding people later:** pick more characters or actors, then review again. Only actors who are new or whose characters changed are emailed; each gets their full current list. If someone emailed earlier ends up with no characters, the page tells you to contact them yourself.
- **Not called back:** a separate box, only after ticking **Callback picks are final**. Same review, then Send. No-shows are left out if check-in was used.
- **Wording:** Settings rows **Callback email subject**, **Callback email**, **Not called back email subject** and **Not called back email**. Callback tags: `{callback_roles}` (their characters in capitals), `{callback_arrive}` / `{callback_day}` / `{callback_location}` (their earliest time, its date and place), `{callback_schedule}` (every called-back character by start time), `{callback_until}`, `{callback_sides_link}`, `{callback_respond_by}`, plus `{callback_list}` and `{callback_characters}`. See the **Tags** tab.
- **Blanks:** Settings rows **Callback respond by**, **Callback stay until** (blank = latest End time in the schedule) and **Callback sides**. Anything still in `[brackets]` in an email blocks Send until it's filled in.
- **Callback sides:** put a file name from the show's Sides folder (or a Drive link) in **Callback sides**. The email links to it, and with **Attach callback sides (Y/N)** = Y it's also attached as a PDF. Blank = the sides line is left out and the review screen says so.
- Older show sheets get the new tabs, Settings rows and Tags automatically the first time the director or callbacks page opens them. Existing rows are never changed.
