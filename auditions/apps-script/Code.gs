/**
 * Audition signups - backend (Google Apps Script), one setup for every show.
 *
 * Lives inside a "control" Google Sheet (Extensions > Apps Script).
 * The control sheet has one tab, Shows, with a row per show.
 *
 * Each show gets its own Drive folder, made by the "Auditions > New show" menu:
 *
 *   Auditions/
 *     La Bete (Jan 2027)/
 *       La Bete (Jan 2027) - Audition Sheet   <- Settings, Roles, Audition times, Signups tabs
 *       Sides/        (INPUT)  drop PDFs here: character breakdown, sides. All are listed on the page.
 *       Headshots/    (OUTPUT) uploaded by actors
 *       Resumes/      (OUTPUT) uploaded by actors
 *       Schedule images/ (INPUT) calendar pictures shown next to the availability question
 *
 * The script also serves the pages. One web address serves everything:
 *   <web app URL>                      signup page (lists open shows)     Index.html
 *   <web app URL>?show=<Show ID>        signup page for one show            Index.html
 *   <web app URL>?manage=<key>          actor's private change/cancel page  Index.html
 *   <web app URL>?admin=<key>           director list + check-in            Director.html
 *   <web app URL>?checkin=<Show ID|today>  self check-in (QR code)          Checkin.html
 *   <web app URL>?callbacks=<key>       callback picks + callback emails    Callbacks.html
 * Shared pieces: Styles.html, Header.html, Common.html, Calendar.html, Qr.html.
 *
 * v20: the signup page can also live on a normal web host (GitHub Pages), which opens in
 * Instagram's and Facebook's in-app browsers. That page calls this script through doPost
 * (JSON in, JSON out). Set SIGNUP_PAGE_URL below to send actors' private links there.
 * With SIGNUP_PAGE_URL blank, everything works exactly as in v19.
 * Embed the signup page in Google Sites with Insert > Embed.
 * Run `setup` once from the Apps Script editor.
 */

var SHOWS_TAB = 'Shows';
var SHOWS_HEADERS = ['Show ID', 'Title', 'Open (Y/N)', 'Folder', 'Audition sheet',
                     'sheetId', 'sidesId', 'headshotsId', 'resumesId'];
// Columns (0-based) in the Shows tab
var C = { id: 0, title: 1, open: 2, folder: 3, sheet: 4, sheetId: 5, sidesId: 6, headshotsId: 7, resumesId: 8 };

var SHOW_TABS = {
  Settings: ['Key', 'Value'],
  Roles: ['Show (Y/N)', 'Group (e.g. Principal & Supporting, Featured, or a show name)', 'Role', 'Gender / Age range', 'Description (Alt+Enter for a new paragraph)',
          'Sides (file names from the Sides folder, or PDF links, separated by commas)'],
  'Audition times': ['Date', 'From', 'To', 'Minutes per slot', 'Actors per slot', 'Location', 'Open (Y/N)'],
  'Production calendar': ['From date', 'To date (for a range)', 'Days (e.g. Sun-Thu; blank = every day)',
                          'Type (Rehearsal, Tech, Dress, Performance, Dry tech, Off)', 'Time', 'Notes'],
  Signups: ['Submitted', 'First name', 'Last name', 'Email', 'Phone', 'Pronouns', 'Age range',
            'Roles of interest', 'Slot ID', 'Slot', 'Union status', 'Experience / notes',
            'Conflicts', 'Headshot', 'Resume', 'Status',
            'Local performer', 'Accept any role', 'Understudy', 'Crew',
            'Available for tech/dress/shows', 'Conflict details', 'Late / leave early', 'Absent',
            'Manage key (private)', 'Conflict marks (data)', 'Checked in', 'Last changed by actor', 'Callback (Y)']
};
// Signups columns (0-based)
var S = { first: 1, last: 2, email: 3, phone: 4, pronouns: 5, age: 6, roles: 7, slotId: 8, slot: 9, union: 10,
          notes: 11, conflicts: 12, headshot: 13, resume: 14, status: 15, local: 16, anyRole: 17, understudy: 18,
          crew: 19, availAll: 20, details: 21, lateEarly: 22, absent: 23, key: 24, marks: 25, checkedIn: 26, changed: 27, callback: 28 };

// The public address of the web app (Deploy > Manage deployments). Used for links in emails.
var WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbwe1W_PTaqj28twJZtOgrBjoJWA2YbhKydN_-_60yWSezL9B90KnQUub53PhKCshMNe/exec';

// The web-hosted signup page (v20), e.g. 'https://auditions.labeteproductions.com/'.
// When set, the "change or cancel" links in emails open that page instead of this script's page.
// Leave blank to keep using this script's own signup page.
var SIGNUP_PAGE_URL = '';

var CODE_VERSION = 'v22 (v21 + web page data link + slot IDs without location)';

var MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB per file

/* ================= admin: menu, setup, new show ================= */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Auditions')
    .addItem('New show…', 'newShowPrompt')
    .addItem('Refresh schedules (open shows)', 'refreshSchedules')
    .addItem('Director link…', 'showDirectorLink')
    .addItem('Callbacks link…', 'showCallbacksLink')
    .addItem('Reset director link (old link stops working)', 'resetDirectorLink')
    .addItem('Check the email sender (auditions@)', 'checkEmailSender')
    .addItem('Set up this sheet (first time only)', 'setup')
    .addToUi();
}

function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHOWS_TAB) || ss.insertSheet(SHOWS_TAB, 0);
  if (sh.getLastRow() === 0) {
    sh.appendRow(SHOWS_HEADERS);
    sh.getRange(1, 1, 1, SHOWS_HEADERS.length).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.hideColumns(C.sheetId + 1, 4); // internal IDs
  }
  var s1 = ss.getSheetByName('Sheet1');
  if (s1 && s1.getLastRow() === 0) ss.deleteSheet(s1);
  getRootFolder_();
}

function newShowPrompt() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('New show', 'Show title, e.g. "La Bête (Jan 2027)" or "La Bête + Tartuffe 2027":', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK || !r.getResponseText().trim()) return;
  var info = createShow(r.getResponseText().trim());
  ui.alert('Created "' + info.title + '".\n\nShow ID: ' + info.id +
    '\n\nAdd roles and audition times in its Audition sheet, and drop PDFs into its Sides folder (links are in the Shows tab).' +
    '\nSet Open to Y in the Shows tab when you are ready.' +
    '\n\nPage link: your web app address (Deploy > Manage deployments) followed by ?show=' + info.id);
}

function createShow(title) {
  setup();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var shows = ss.getSheetByName(SHOWS_TAB);
  var id = slug_(title);
  var existing = shows.getLastRow() > 1 ? shows.getRange(2, 1, shows.getLastRow() - 1, 1).getValues().map(String) : [];
  var base = id, n = 2;
  while (existing.indexOf(id) !== -1) id = base + '-' + n++;

  var folder = getRootFolder_().createFolder(title);
  var sides = folder.createFolder('Sides');
  var headshots = folder.createFolder('Headshots');
  var resumes = folder.createFolder('Resumes');
  folder.createFolder('Schedule images');
  try { sides.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* org may block; handled per file */ }

  var showSS = SpreadsheetApp.create(title + ' - Audition Sheet');
  DriveApp.getFileById(showSS.getId()).moveTo(folder);
  Object.keys(SHOW_TABS).forEach(function (name, i) {
    var tab = i === 0 ? showSS.getSheets()[0].setName(name) : showSS.insertSheet(name);
    tab.appendRow(SHOW_TABS[name]);
    tab.getRange(1, 1, 1, SHOW_TABS[name].length).setFontWeight('bold');
    tab.setFrozenRows(1);
  });
  showSS.getSheetByName('Settings').getRange(2, 1, 9, 2).setValues([
    ['Intro text', 'Auditions are open! Read about the roles, download sides, and book a time.'],
    ['Casting info', 'La Bête Productions is committed to inclusive casting. We strongly encourage People of Color and Indigenous actors to audition. Unless otherwise noted, roles are open to all ethnicities.'],
    ['Compensation', 'All actors and crew will receive a stipend.'],
    ['Performance dates', 'NO ABSENCES will be permitted during tech/dress rehearsals or performances. Performances will be (dates).'],
    ['Rehearsal schedule', 'Rehearsals are Sunday-Thursday, 6:30-10pm (until 11 on tech week).'],

    ['Notify email', Session.getActiveUser().getEmail()],
    ['Send actor confirmation (Y/N)', 'Y'],
    ['Confirmation note', 'Questions? Just reply to this email.'],
    ['Change cutoff (hours)', 24]
  ]);
  ensureRows_(showSS, CONFIRM_SETTINGS);
  ensureCallbackSetup_(showSS);
  showSS.getSheetByName('Roles').getRange(2, 1, 1, 6).setValues([
    ['Y', title, 'Example role', 'Any gender, 30-50', 'Replace this row with a real role. Use the Production column to split roles when one audition covers two shows.', '']
  ]);
  showSS.getSheetByName('Settings').setColumnWidth(1, 170).setColumnWidth(2, 600).getRange('B:B').setWrap(true);
  var roles = showSS.getSheetByName('Roles');
  roles.setColumnWidth(2, 160); roles.setColumnWidth(3, 140); roles.setColumnWidth(5, 520); roles.setColumnWidth(6, 260);
  roles.getRange('E:F').setWrap(true);
  roles.getRange('A:F').setVerticalAlignment('top');
  makeTimesTab_(showSS);
  makeCalTab_(showSS);

  shows.appendRow([id, title, 'N', folder.getUrl(), showSS.getUrl(),
                   showSS.getId(), sides.getId(), headshots.getId(), resumes.getId()]);
  return { id: id, title: title };
}

/* ================= web page ================= */

// Serves the signup page. Link to a show with  <web app URL>?show=SHOW-ID
function doGet(e) {
  var q = (e && e.parameter) || {};
  var clean = function (v, re, n) { return String(v || '').replace(re, '').slice(0, n); };
  var page = 'Index', t;
  if (q.admin) page = 'Director';
  else if (q.callbacks) { page = 'Callbacks'; q.admin = q.callbacks; }
  else if (q.checkin) page = 'Checkin';
  t = HtmlService.createTemplateFromFile(page);
  t.show = clean(q.show, /[^\w-]/g, 60);
  t.manage = clean(q.manage, /[^a-f0-9]/g, 64);
  t.admin = clean(q.admin, /[^a-f0-9]/g, 64);
  t.checkin = clean(q.checkin, /[^\w-]/g, 60);
  return t.evaluate()
    .setTitle(page === 'Director' ? 'Audition check-in (director)' : page === 'Callbacks' ? 'Callbacks' :
              page === 'Checkin' ? 'Audition check-in' : 'Auditions')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL); // lets Google Sites embed it
}

/* ================= data connection for the web-hosted page (v20) ================= */

// The web page sends {action, args} as plain text and gets JSON back.
// Only the functions the public signup page already uses are allowed here;
// the director page and check-in keep running on this script's own pages.
var API_ACTIONS = {
  ping: function () { return { ok: true, version: CODE_VERSION }; },
  getPageData: getPageData,
  submitSignup: submitSignup,
  getBooking: getBooking,
  updateBooking: updateBooking,
  cancelBooking: cancelBooking
};

function doPost(e) {
  var out;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fn = API_ACTIONS.hasOwnProperty(body.action) ? API_ACTIONS[body.action] : null;
    if (!fn) throw new Error('Unknown request.');
    var args = Array.isArray(body.args) ? body.args.slice(0, 3) : [];
    out = fn.apply(null, args);
    if (out && out.webAppUrl) delete out.webAppUrl;
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

// Pages pull in shared pieces (Styles, Header, Common, Calendar, Qr) with <?!= include("Name") ?>
function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

// Called by the page: no show -> list of open shows; with a show -> its roles, sides, slots.
function getPageData(showId) {
  showId = String(showId || '').replace(/[^\w-]/g, '').slice(0, 60);
  if (!showId) return { ok: true, shows: listOpenShows_() };
  var show = getShow_(showId);
  if (!show.open) return { ok: false, error: 'Signups for this show are closed.' };
  return publicData_(show);
}

// Called by the page when an actor submits the form.
function submitSignup(body) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (err) {
    return { ok: false, error: 'The server is busy. Please try again in a moment.' };
  }
  try {
    return handleSignup_(getShow_(body.show), body);
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  } finally {
    lock.releaseLock();
  }
}

/* ================= public data ================= */

function listOpenShows_() {
  return showRows_().filter(function (r) { return yes_(r[C.open]); })
    .map(function (r) { return { id: String(r[C.id]), title: String(r[C.title]) }; });
}

function publicData_(show) {
  var ss = SpreadsheetApp.openById(show.sheetId);
  var settings = getSettings_(ss);

  // Sides = every file in the show's Sides folder (the "input" folder).
  var sides = [];
  var files = DriveApp.getFolderById(show.sidesId).getFiles();
  while (files.hasNext()) {
    var f = files.next();
    ensureShared_(f);
    sides.push({ title: f.getName().replace(/\.[^.]+$/, ''),
                 url: 'https://drive.google.com/uc?export=download&id=' + f.getId() });
  }
  sides.sort(function (a, b) { return a.title.localeCompare(b.title); });

  var roles = rows_(ss, 'Roles')
    .filter(function (r) { return yes_(r[0]) && r[2]; })
    .map(function (r) {
      return { production: String(r[1] || ''), name: String(r[2]), breakdown: String(r[3] || ''),
               description: String(r[4] || ''),
               sides: String(r[5] || '').split(/[,\n]/).map(function (s) {
                 s = s.trim();
                 return /^https?:\/\//i.test(s) ? s : s.replace(/\.[a-z0-9]{2,4}$/i, '');
               }).filter(String) };
    });

  var slots = buildSlots_(ss).filter(function (s) { return s.remaining > 0; })
    .map(function (s) { return { id: s.id, date: s.date, start: s.start, location: s.location, remaining: s.remaining }; });

  // Line under "Roles" and the sides packet link. Rows are added to Settings the first time if missing.
  if (!('Roles note' in settings) || !('Sides link' in settings)) {
    ensureRows_(ss, ROLES_SETTINGS);
    settings = getSettings_(ss);
  }
  var sidesLink = String(settings['Sides link'] || '').trim(), sidesLinkTitle = '';
  if (sidesLink && !/^https?:\/\//i.test(sidesLink)) {
    // A file name from the Sides folder instead of a web link
    var want = sidesLink.replace(/\.[a-z0-9]{2,4}$/i, '');
    var hit = sides.filter(function (x) { return x.title === want; })[0];
    sidesLink = hit ? hit.url : '';
    sidesLinkTitle = hit ? hit.title : '';
  }

  var list = function (k) { return String(settings[k] || '').split(/[,\n]/).map(function (x) { return x.trim(); }).filter(String); };
  return { ok: true, show: show.id, title: show.title, intro: settings['Intro text'] || '',
           casting: String(settings['Casting info'] || ''), compensation: String(settings['Compensation'] || ''),
           perfNote: String(settings['Performance dates'] || ''), rehearsalNote: String(settings['Rehearsal schedule'] || ''),
           calendar: buildCalendar_(ss), scheduleImages: scheduleImages_(show),
           callbackDates: String(settings['Callback dates'] || ''),
           rolesNote: String(settings['Roles note'] || ''), sidesLink: sidesLink, sidesLinkTitle: sidesLinkTitle,
           sidesLinkLabel: String(settings['Sides link label'] || 'Download the audition sides (PDF)'),
           open: show.open, roles: roles, sides: sides, slots: slots };
}

/* ================= signup ================= */

function handleSignup_(show, b) {
  if (!show.open) return { ok: false, error: 'Signups for this show are closed.' };
  if (b.website) return { ok: true }; // honeypot: bots fill the hidden field

  ['firstName', 'lastName', 'email'].forEach(function (k) {
    if (!b[k] || !String(b[k]).trim()) throw new Error('Missing ' + k);
  });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(b.email)) throw new Error('Please enter a valid email.');

  var ss = SpreadsheetApp.openById(show.sheetId);
  var settings = getSettings_(ss);

  // Check the slot is still free (inside the lock, so two people can't take the last spot)
  var slotLabel = '', slot = null;
  if (b.slotId) {
    slot = findSlot_(buildSlots_(ss), b.slotId);
    if (!slot) return { ok: false, error: 'That time is no longer offered. Please pick another.', slotTaken: true };
    if (slot.remaining <= 0) return { ok: false, error: 'Sorry, that time was just taken. Please pick another.', slotTaken: true };
    slotLabel = slot.label;
  }

  var name = clean_(b.lastName) + '_' + clean_(b.firstName);
  var headshot = saveFile_(b.headshot, show.headshotsId, name + '_headshot');
  var resume = saveFile_(b.resume, show.resumesId, name + '_resume');

  var key = newKey_();
  var su = ss.getSheetByName('Signups');
  var H = SHOW_TABS.Signups;
  if (su.getLastColumn() < H.length) {
    su.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold');
    su.hideColumns(S.key + 1, 2); // private link key + raw conflict data
  }
  su.appendRow([
    new Date(), s_(b.firstName), s_(b.lastName), s_(b.email), s_(b.phone), s_(b.pronouns), s_(b.ageRange),
    (b.roles || []).map(s_).join(', '), s_(b.slotId), slotLabel, s_(b.union), s_(b.notes), s_(b.conflicts),
    headshot, resume, 'New',
    s_(b.local), s_(b.anyRole), s_(b.understudy), s_(b.crew),
    s_(b.availableAll), s_(b.availableNote), s_(b.lateEarly), s_(b.absent),
    key, JSON.stringify(cleanMarks_(b.marks)), '', ''
  ]);

  try {
    if (settings['Notify email']) {
      MailApp.sendEmail(settings['Notify email'], show.title + ' signup: ' + b.firstName + ' ' + b.lastName,
        b.firstName + ' ' + b.lastName + ' (' + b.email + ') signed up for ' + (slotLabel || 'no slot') +
        '.\nRoles: ' + (b.roles || []).join(', ') +
        '\nSchedule conflicts: ' + (b.conflicts || '(not asked)') + '\n\nSignups tab: ' + ss.getUrl());
    }
    if (yes_(settings['Send actor confirmation (Y/N)'] || 'N')) {
      // Wording comes from the Settings rows "Confirmation email subject" and "Confirmation email".
      // Blank cells fall back to the built-in wording (same email as v19). Tags are listed in the Tags tab.
      var tags = emailTags_(show, settings, {
        first: b.firstName, last: b.lastName, email: b.email, roles: (b.roles || []).join(', '),
        time: slotLabel, location: slot ? slot.location : '', link: manageUrl_(key)
      });
      // Sent from the "Send emails from" address (auditions@) when it is set up; otherwise from the script's account.
      sendActorMail_(settings, b.email,
        fillTags_(settingOr_(settings, 'Confirmation email subject', CONFIRM_SUBJECT_DEFAULT), tags).replace(/\s*\n\s*/g, ' '),
        fillTags_(settingOr_(settings, 'Confirmation email', CONFIRM_BODY_DEFAULT), tags),
        settings['Notify email']);
    }
  } catch (mailErr) { /* email quota hit: the signup is still saved */ }

  return { ok: true, slot: slotLabel, manageUrl: manageUrl_(key) };
}

/* ================= self-service: manage your audition ================= */

// Called by the page opened from the private link in the confirmation email.
function getBooking(key) {
  var f = findByKey_(key);
  if (!f) return { ok: false, error: 'This link is not valid. Please check your confirmation email.' };
  var r = f.row, data = publicData_(f.show);
  var status = String(r[S.status]);
  var locked = isLocked_(r[S.slotId], f.ss);
  var hit = findSlot_(buildSlots_(f.ss), r[S.slotId]);  // shows today's location name for older bookings
  data.webAppUrl = WEB_APP_URL;
  data.booking = {
    firstName: String(r[S.first]), lastName: String(r[S.last]), email: String(r[S.email]),
    slotId: hit ? hit.id : String(r[S.slotId]), slot: hit ? hit.label : String(r[S.slot]), cancelled: /cancel/i.test(status),
    availableAll: String(r[S.availAll]), details: String(r[S.details]),
    marks: parseMarks_(r[S.marks]), conflicts: String(r[S.conflicts]),
    locked: locked, cutoffHours: cutoffHours_(getSettings_(f.ss))
  };
  return data;
}

function updateBooking(key, b) {
  return withLock_(function () {
    var f = findByKey_(key);
    if (!f) return { ok: false, error: 'This link is not valid.' };
    var r = f.row, sh = f.ss.getSheetByName('Signups');
    if (/cancel/i.test(String(r[S.status]))) return { ok: false, error: 'This audition was cancelled. Please sign up again.' };
    if (isLocked_(r[S.slotId], f.ss)) return { ok: false, error: 'It is too close to your audition to make changes online. Please reply to your confirmation email.' };
    var slotId = String(r[S.slotId]), label = String(r[S.slot]);
    var allSlots = buildSlots_(f.ss), now = findSlot_(allSlots, slotId);
    if (now) slotId = now.id;  // keeps an older ID current (see findSlot_)
    if (b.slotId && b.slotId !== slotId) {
      var slot = findSlot_(allSlots, b.slotId);
      if (!slot) return { ok: false, error: 'That time is no longer offered. Please pick another.', slotTaken: true };
      if (slot.remaining <= 0) return { ok: false, error: 'Sorry, that time was just taken. Please pick another.', slotTaken: true };
      slotId = slot.id; label = slot.label;
    }
    var set = function (col, v) { sh.getRange(f.rowNum, col + 1).setValue(v); };
    set(S.slotId, slotId); set(S.slot, label);
    set(S.availAll, s_(b.availableAll)); set(S.details, s_(b.availableNote));
    set(S.conflicts, s_(b.conflicts)); set(S.lateEarly, s_(b.lateEarly)); set(S.absent, s_(b.absent));
    set(S.marks, JSON.stringify(cleanMarks_(b.marks))); set(S.changed, new Date());
    var moved = label !== String(r[S.slot]);
    notify_(f, (moved ? 'moved to ' + label + ' (was ' + r[S.slot] + ')' : 'updated their conflicts') +
      '.\nSchedule conflicts: ' + (b.conflicts || 'None'));
    mailActor_(f, f.show.title + ' audition updated',
      (label ? 'Your audition time: ' + label + '\n' : '') + 'Schedule conflicts: ' + (b.conflicts || 'None'));
    return { ok: true, slot: label };
  });
}

function cancelBooking(key) {
  return withLock_(function () {
    var f = findByKey_(key);
    if (!f) return { ok: false, error: 'This link is not valid.' };
    var sh = f.ss.getSheetByName('Signups');
    sh.getRange(f.rowNum, S.status + 1).setValue('Cancelled');
    sh.getRange(f.rowNum, S.changed + 1).setValue(new Date());
    notify_(f, 'CANCELLED their audition (' + f.row[S.slot] + '). The spot is open again.');
    mailActor_(f, f.show.title + ' audition cancelled',
      'Your audition (' + f.row[S.slot] + ') is cancelled. If that was a mistake, you can sign up again any time.');
    return { ok: true };
  });
}

/* ================= director page ================= */

function showDirectorLink() {
  var url = WEB_APP_URL + '?admin=' + adminKey_();
  SpreadsheetApp.getUi().alert('Director link (share only with the audition team):\n\n' + url +
    '\n\nIt shows every open show\'s signups in schedule order, with check-in.');
}

function resetDirectorLink() {
  PropertiesService.getScriptProperties().deleteProperty('ADMIN_KEY');
  showDirectorLink();
}

function adminKey_() {
  var p = PropertiesService.getScriptProperties(), k = p.getProperty('ADMIN_KEY');
  if (!k) { k = newKey_(); p.setProperty('ADMIN_KEY', k); }
  return k;
}

function checkAdmin_(key) {
  var k = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!k || String(key) !== k) throw new Error('This director link is not valid (it may have been reset).');
}

function getAdminData(key, showId) {
  try {
    checkAdmin_(key);
    if (!showId) {
      return { ok: true, shows: showRows_().filter(function (r) { return r[C.sheetId]; })
        .map(function (r) { return { id: String(r[C.id]), title: String(r[C.title]), open: yes_(r[C.open]) }; }) };
    }
    var show = getShow_(showId), ss = SpreadsheetApp.openById(show.sheetId), tz = ss.getSpreadsheetTimeZone();
    ensureCallbackSetup_(ss);
    var people = [], allSlots = buildSlots_(ss);
    var sh = ss.getSheetByName('Signups');
    if (sh && sh.getLastRow() > 1) {
      var vals = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(sh.getLastColumn(), SHOW_TABS.Signups.length)).getValues();
      vals.forEach(function (r, i) {
        if (!r[S.first] && !r[S.email]) return;
        people.push({
          row: i + 2, name: r[S.first] + ' ' + r[S.last], email: String(r[S.email]), phone: String(r[S.phone]),
          pronouns: String(r[S.pronouns]), age: String(r[S.age]), roles: String(r[S.roles]),
          slotId: currentSlotId_(allSlots, r[S.slotId]), slot: String(r[S.slot]), status: String(r[S.status]),
          cancelled: /cancel/i.test(String(r[S.status])),
          conflicts: String(r[S.conflicts]), details: String(r[S.details]), notes: String(r[S.notes]),
          local: String(r[S.local]), anyRole: String(r[S.anyRole]), understudy: String(r[S.understudy]), crew: String(r[S.crew]),
          availableAll: String(r[S.availAll]), headshot: String(r[S.headshot]), resume: String(r[S.resume]),
          checkedIn: r[S.checkedIn] instanceof Date ? Utilities.formatDate(r[S.checkedIn], tz, 'h:mm a') : String(r[S.checkedIn] || ''),
          callback: yes_(r[S.callback])
        });
      });
    }
    var slots = allSlots.map(function (s) { return { id: s.id, date: s.date, start: s.start, location: s.location, label: s.label }; });
    var st = getSettings_(ss);
    var callbacks = { dates: String(st['Callback dates'] || ''),
                      yesSubject: String(st['Callback email subject'] || ''), yesBody: String(st['Callback email'] || ''),
                      noSubject: String(st['Not called back email subject'] || ''), noBody: String(st['Not called back email'] || ''),
                      tags: emailTags_(show, st, {}) };
    return { ok: true, show: show.id, title: show.title, slots: slots, people: people, sheetUrl: ss.getUrl(), webAppUrl: WEB_APP_URL,
             callbacks: callbacks, callbacksUrl: WEB_APP_URL + '?callbacks=' + String(key) };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
}

function setCheckIn(key, showId, row, on) {
  checkAdmin_(key);
  var show = getShow_(showId), ss = SpreadsheetApp.openById(show.sheetId);
  ss.getSheetByName('Signups').getRange(Number(row), S.checkedIn + 1).setValue(on ? new Date() : '');
  return { ok: true, time: on ? Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'h:mm a') : '' };
}

function setCallback(key, showId, row, on) {
  checkAdmin_(key);
  var show = getShow_(showId), ss = SpreadsheetApp.openById(show.sheetId);
  ss.getSheetByName('Signups').getRange(Number(row), S.callback + 1).setValue(on ? 'Y' : '');
  return { ok: true };
}

/* ================= callbacks ================= */

// Adds the callback rows to Settings and the Callback column to Signups if they are missing,
// so sheets made before callbacks existed (e.g. Streetcar) upgrade themselves the first time
// the director page opens them. Existing values are never overwritten.
// Modeled on Blake's Cuckoo's Nest callback email (Apr 2026). Blanks to fill are Settings rows, so the
// review screen catches any [bracketed] blank still left before anything is sent.
var CALLBACK_EMAIL_DEFAULT = 'Dear {first},\n\n' +
  'Thank you so much for attending our auditions. We are pleased to offer you the opportunity to attend callbacks for ' +
  '"{show}" for the following roles:\n\n{callback_roles}\n\n' +
  'Callbacks are on {callback_day} at {callback_location}. Please arrive at {callback_arrive}, the earliest time for the roles ' +
  'for which you are called back:\n\n{callback_schedule}\n\n' +
  'Please plan to stay until {callback_until} or until you are released.\n\n' +
  'The callback sides are here: {callback_sides_link} Please prepare the sides for your roles. ' +
  'Ignore the stage directions and make big, bold choices.\n\n' +
  'Please respond to this email stating that you accept or decline this callback by {callback_respond_by}.\n\n' +
  'If you have any questions, or you cannot make your time, please contact us as soon as possible via text or email.\n\n' +
  'Thank you,\nBlake Hamman\nDirector\nLa Bête Productions';
var CALLBACK_SETTINGS = [
  ['Callback dates', 'Friday, [DATE TBD] or Saturday, [DATE TBD], [TIME TBD]'],
  ['Callback email subject', '{show}: Callback Information from La Bête Productions'],
  ['Callback email', CALLBACK_EMAIL_DEFAULT],
  ['Not called back email subject', '{show}: thank you for auditioning'],
  ['Not called back email', 'Hi {first},\n\nThank you so much for auditioning for {show}. We truly enjoyed your audition, but we will not be ' +
    'able to offer you a callback for this production. We had many talented actors and the decisions were difficult.\n\n' +
    'We hope to see you at future La Bête auditions.\n\nWarmly,\nLa Bête Productions'],
  // v21: who actor emails come from. "Send emails from" must be a Gmail "Send mail as" address of the account
  // the web app runs as. Leave it blank to send from that account itself.
  ['Send emails from', 'auditions@labeteproductions.com'],
  ['Email sender name', 'La Bête Productions'],
  ['Callback reply-to', ''],
  // v21: blanks in the callback email. [Brackets] block sending until they're filled in.
  ['Callback respond by', '[day, date and time to accept or decline]'],
  // A file name from the show's Sides folder, or a Google Drive link. Blank = the sides line is left out of the email.
  ['Callback sides', ''],
  ['Attach callback sides (Y/N)', 'Y'],
  ['Callback stay until', '']
];
var ROLES_SETTINGS = [
  ['Roles note', 'Please prepare one side for the role you\'re most interested in.'],
  ['Sides link', ''],
  ['Sides link label', 'Download the audition sides (PDF)']
];
function ensureRows_(ss, rows) {
  var set = ss.getSheetByName('Settings');
  if (!set) return;
  var have = getSettings_(ss);
  rows.forEach(function (kv) { if (!(kv[0] in have)) set.appendRow([kv[0], kv[1]]); });
}

function ensureCallbackSetup_(ss) {
  ensureTagsTab_(ss);
  ensureCallbackTabs_(ss);
  var set = ss.getSheetByName('Settings');
  if (set) {
    var have = getSettings_(ss);
    CALLBACK_SETTINGS.forEach(function (kv) {
      if (!(kv[0] in have)) set.appendRow([kv[0], kv[1]]);
    });
  }
  var sh = ss.getSheetByName('Signups');
  if (sh) {
    var cell = sh.getRange(1, S.callback + 1);
    if (!cell.getValue()) cell.setValue(SHOW_TABS.Signups[S.callback]).setFontWeight('bold');
  }
}

/* ================= email templates and tags ================= */

// The actor confirmation email, written in full in the Settings tab. Blank cells use these defaults,
// which give exactly the same email as v19.
var CONFIRM_SUBJECT_DEFAULT = '{show} audition confirmed';
var CONFIRM_BODY_DEFAULT = 'Hi {first},\n\nThanks for signing up to audition for {show}.\nYour audition time: {time}\n\n' +
  'Need to change your time, update your conflicts, or cancel? Use your private link:\n{link}\n' +
  '(Changes are possible until {cutoff} hours before your audition.)\n\n{note}\n\nBreak a leg!';
var CONFIRM_SETTINGS = [
  ['Confirmation email subject', CONFIRM_SUBJECT_DEFAULT],
  ['Confirmation email', CONFIRM_BODY_DEFAULT]
];

// The glossary written to the Tags tab: tag, what it fills in, example, which emails can use it.
// v21: callback emails go to one actor at a time, so the actor's own tags work there too.
var TAG_GLOSSARY = [
  ['{first}', 'Actor\'s first name', 'Jordan', 'Confirmation, Callback emails'],
  ['{last}', 'Actor\'s last name', 'Rivera', 'Confirmation, Callback emails'],
  ['{name}', 'Actor\'s full name', 'Jordan Rivera', 'Confirmation, Callback emails'],
  ['{email}', 'Actor\'s email address', 'jordan@example.com', 'Confirmation, Callback emails'],
  ['{roles}', 'Roles the actor picked when signing up', 'Blanche DuBois, Stella Kowalski', 'Confirmation, Callback emails'],
  ['{time}', 'The audition time they booked. If they booked no time, the whole line with {time} is left out.', 'Friday, January 15, 6:00 PM', 'Confirmation'],
  ['{location}', 'Location of their audition time (Audition times tab)', 'La Bête Theatre', 'Confirmation'],
  ['{link}', 'Their private link to change their time or conflicts, or cancel', 'https://script.google.com/…?manage=…', 'Confirmation'],
  ['{cutoff}', 'Settings row "Change cutoff (hours)"', '24', 'Confirmation'],
  ['{note}', 'Settings row "Confirmation note"', '(your note)', 'Confirmation'],
  ['{show}', 'Show title (Shows tab in the control sheet)', 'A Streetcar Named Desire', 'Confirmation, Callback emails'],
  ['{dates}', 'Settings row "Callback dates"', 'Saturday, January 23, 6pm-10pm', 'Confirmation, Callback emails'],
  ['{contact}', 'Where replies go: "Notify email" in the confirmation, "Callback reply-to" in callback emails', 'blake@labeteproductions.com', 'Confirmation, Callback emails'],
  ['{callback_list}', 'Every character this actor is called back for, each with its date, time, location, sides and note (Callback schedule tab)',
    'Stella Kowalski\n  Saturday, January 23, 6:00 PM to 7:30 PM\n  Where: La Bête Theatre\n  Sides: Stella callback (link)', 'Callback emails'],
  ['{callback_characters}', 'Just the names of the characters this actor is called back for', 'Stella Kowalski and Eunice Hubbell', 'Callback emails'],
  ['{callback_roles}', 'The characters this actor is called back for, in capitals', 'STELLA KOWALSKI, EUNICE HUBBELL', 'Callback emails'],
  ['{callback_arrive}', 'Earliest start time among this actor\'s characters (Callback schedule tab)', '6:00 PM', 'Callback emails'],
  ['{callback_day}', 'Date of that earliest time', 'Saturday, January 23', 'Callback emails'],
  ['{callback_location}', 'Location of that earliest time', 'La Bête Theatre', 'Callback emails'],
  ['{callback_schedule}', 'The whole callback schedule, one line per start time, for every character anyone is called back for',
    '6:00 PM: BLANCHE DUBOIS, STELLA KOWALSKI\n7:30 PM: STANLEY KOWALSKI', 'Callback emails'],
  ['{callback_until}', 'Settings row "Callback stay until", or the latest End time in the Callback schedule tab', '10:00 PM', 'Callback emails'],
  ['{callback_sides_link}', 'Download link for Settings row "Callback sides" (a file in the Sides folder or a Drive link). If that row is blank, the whole line with this tag is left out.', 'https://drive.google.com/…', 'Callback emails'],
  ['{callback_respond_by}', 'Settings row "Callback respond by"', 'Tuesday, January 19 at 5 PM', 'Callback emails']
];
var TAGS_TAB = 'Tags';

// Values for every tag. person = the actor's own details (blank for callback emails).
function emailTags_(show, settings, person) {
  person = person || {};
  var str = function (v) { return v == null ? '' : String(v); };
  return {
    first: str(person.first), last: str(person.last),
    name: (str(person.first) + ' ' + str(person.last)).trim(),
    email: str(person.email), roles: str(person.roles), time: str(person.time),
    location: str(person.location), link: str(person.link),
    cutoff: String(cutoffHours_(settings)), note: str(settings['Confirmation note']),
    show: str(show.title), dates: str(settings['Callback dates']),
    contact: person.contact != null ? str(person.contact) : str(settings['Notify email']),
    callback_list: str(person.callbackList), callback_characters: str(person.callbackCharacters),
    callback_roles: str(person.callbackRoles), callback_arrive: str(person.callbackArrive),
    callback_day: str(person.callbackDay), callback_location: str(person.callbackLocation),
    callback_schedule: str(person.callbackSchedule), callback_until: str(person.callbackUntil),
    callback_sides_link: str(person.callbackSidesLink), callback_respond_by: str(person.callbackRespondBy)
  };
}

// Fills {tag} in a template. Tags are not case sensitive ({First} works). A tag that isn't in the
// glossary is left as typed, so a typo shows up in the test email instead of vanishing.
// A line containing {time} is dropped when there is no audition time (same as v19).
function fillTags_(template, tags) {
  var text = String(template == null ? '' : template).replace(/\r\n?/g, '\n');
  ['time', 'callback_sides_link'].forEach(function (k) {
    if (k in tags && !tags[k]) {
      var re = new RegExp('\\{\\s*' + k + '\\s*\\}', 'i');
      var kept = text.split('\n').filter(function (line) { return !re.test(line); }).join('\n');
      // Dropping a line that stood alone between blank lines shouldn't leave a double gap.
      if (k !== 'time' && kept !== text) kept = kept.replace(/\n{3,}/g, '\n\n');
      text = kept;
    }
  });
  return text.replace(/\{\s*([A-Za-z_]+)\s*\}/g, function (all, k) {
    k = k.toLowerCase();
    return Object.prototype.hasOwnProperty.call(tags, k) ? tags[k] : all;
  });
}

function settingOr_(settings, key, fallback) {
  var v = settings[key];
  return v == null || String(v).trim() === '' ? fallback : String(v);
}

// Adds the Tags tab when it is missing. On an existing Tags tab, only adds tags that aren't listed yet
// (rows already there are never changed).
function ensureTagsTab_(ss) {
  var old = ss.getSheetByName(TAGS_TAB);
  if (old) {
    var have = {};
    if (old.getLastRow() > 0) old.getRange(1, 1, old.getLastRow(), 1).getValues()
      .forEach(function (r) { have[String(r[0]).trim().toLowerCase()] = 1; });
    var add = TAG_GLOSSARY.filter(function (t) { return !have[t[0].toLowerCase()]; });
    if (add.length) old.getRange(old.getLastRow() + 1, 1, add.length, 4).setValues(add);
    return;
  }
  var t = ss.insertSheet(TAGS_TAB);
  var rows = [['Tag', 'What it fills in', 'Example', 'Works in']].concat(TAG_GLOSSARY);
  t.getRange(1, 1, rows.length, 4).setValues(rows);
  t.getRange(1, 1, 1, 4).setFontWeight('bold');
  t.setFrozenRows(1);
  t.setColumnWidth(1, 110).setColumnWidth(2, 420).setColumnWidth(3, 260).setColumnWidth(4, 200);
  t.getRange('B:B').setWrap(true);
}

/* ================= callbacks page and callback emails (v21) ================= */
//
// <web app URL>?callbacks=<director key>  ->  Callbacks.html
// Blake picks callback characters for each actor. Picks are saved in the "Callbacks" tab.
// Times, location and sides for each character come from the "Callback schedule" tab.
// Emails: one email per actor, listing all their characters. Nothing is sent until someone presses
// Send on the review screen, and only the emails shown there are sent ("what you reviewed is what goes out").
// Later changes (a new actor, an added character) are sent with the same button: only those actors get an
// email, showing their full current list.

var CB_SCHEDULE_TAB = 'Callback schedule';
var CB_SCHEDULE_HEADERS = ['Character', 'Date', 'Start', 'End', 'Location',
  'Sides (file names from the Sides folder, or links, separated by commas)', 'Note for the actor (goes in their email)'];
var CB_TAB = 'Callbacks';
var CB_HEADERS = ['Actor key (private)', 'Name', 'Email', 'Characters', 'Last changed',
  'Callback email sent', 'Characters in that email', 'Not-called-back email sent'];
var CB = { key: 0, name: 1, email: 2, chars: 3, changed: 4, sentAt: 5, sentChars: 6, regretAt: 7 };

function showCallbacksLink() {
  var url = WEB_APP_URL + '?callbacks=' + adminKey_();
  SpreadsheetApp.getUi().alert('Callbacks link (share only with the audition team):\n\n' + url +
    '\n\nPick callback characters for each actor, then review and send the callback emails.\n' +
    'It uses the same key as the director link, so "Reset director link" changes this one too.');
}

// Adds the Callback schedule and Callbacks tabs when missing. Never changes existing rows
// (an empty schedule tab only gets the character names from the Roles tab).
function ensureCallbackTabs_(ss) {
  var ex = ss.getSheetByName(CB_SCHEDULE_TAB);
  if (ex && ex.getLastRow() < 2) {
    var names = rows_(ss, 'Roles').filter(function (r) { return yes_(r[0]) && r[2] && !/^example role$/i.test(String(r[2]).trim()); })
      .map(function (r) { return [String(r[2])]; });
    if (names.length) ex.getRange(2, 1, names.length, 1).setValues(names);
  }
  if (!ex) {
    var t = ss.insertSheet(CB_SCHEDULE_TAB);
    var chars = rows_(ss, 'Roles').filter(function (r) { return yes_(r[0]) && r[2]; })
      .map(function (r) { return [String(r[2]), '', '', '', '', '', '']; });
    var rows = [CB_SCHEDULE_HEADERS].concat(chars);
    t.getRange(1, 1, rows.length, CB_SCHEDULE_HEADERS.length).setValues(rows);
    t.getRange(1, 1, 1, CB_SCHEDULE_HEADERS.length).setFontWeight('bold').setWrap(true).setVerticalAlignment('top');
    t.setFrozenRows(1);
    t.setColumnWidth(1, 220).setColumnWidth(5, 200).setColumnWidth(6, 280).setColumnWidth(7, 320);
  }
  if (!ss.getSheetByName(CB_TAB)) {
    var c = ss.insertSheet(CB_TAB);
    c.getRange(1, 1, 1, CB_HEADERS.length).setValues([CB_HEADERS]).setFontWeight('bold');
    c.setFrozenRows(1);
    c.hideColumns(CB.key + 1);
    c.setColumnWidth(4, 300).setColumnWidth(7, 300);
  }
}

/* ---------- pure helpers (no Google services; tested with node) ---------- */

var CB_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var CB_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September',
                 'October', 'November', 'December'];

// "1/23/2027" or "2027-01-23" -> "Saturday, January 23". Anything else is kept as typed.
function cbDateText_(v) {
  v = String(v || '').trim();
  var m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/), y, mo, d;
  if (m) { y = +m[3]; mo = +m[1]; d = +m[2]; }
  else if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else return v;
  var dt = new Date(Date.UTC(y, mo - 1, d, 12));
  if (dt.getUTCMonth() !== mo - 1) return v;
  return CB_DAYS[dt.getUTCDay()] + ', ' + CB_MONTHS[mo - 1] + ' ' + d;
}

// "18:00", "18:00:00", "6:00 PM", "6pm", "6:30p" -> "6:00 PM" / "6:30 PM". Anything else is kept as typed.
function cbClockText_(v) {
  v = String(v || '').trim();
  var m = v.match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*([ap])?\.?\s*m?\.?$/i);
  if (!m || (!m[2] && !m[3])) return v;
  var h = +m[1], min = m[2] || '00', ap = m[3] ? m[3].toUpperCase() + 'M' : '';
  if (h > 23 || +min > 59) return v;
  if (!ap) { ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; }
  else if (h > 12) return v;
  return h + ':' + min + ' ' + ap;
}

function cbWhenText_(s) {
  var date = cbDateText_(s.date), start = cbClockText_(s.start), end = cbClockText_(s.end);
  var time = start ? start + (end ? ' to ' + end : '') : '';
  return [date, time].filter(String).join(', ');
}

function cbSplit_(v) {
  return String(v == null ? '' : v).split(/\s*[,\n]\s*/).map(function (x) { return x.trim(); }).filter(String);
}
function cbSame_(a, b) {
  var k = function (l) { return l.map(function (x) { return x.toLowerCase(); }).sort().join('|'); };
  return k(a) === k(b);
}
function cbAnd_(list) {
  return list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1];
}

// Where one actor stands: none (no picks), new (picked, never emailed), sent (emailed, no change since),
// changed (emailed, picks changed since), withdrawn (emailed, then every pick removed).
function callbackState_(rec) {
  var picks = rec ? rec.chars : [];
  if (!picks.length) return rec && rec.sentAt ? 'withdrawn' : 'none';
  if (!rec.sentAt) return 'new';
  return cbSame_(picks, rec.sentChars) ? 'sent' : 'changed';
}

// Who gets which email. people: from the Signups tab; recs: { actor key: record from the Callbacks tab }.
function callbackPlan_(people, recs) {
  var active = people.filter(function (p) { return !p.cancelled && p.email; });
  var anyIn = active.some(function (p) { return p.checkedIn; });
  var plan = { invite: [], regrets: [], withdrawn: [], noShowsLeftOut: 0, checkInUsed: anyIn, allPicked: [] };
  var seenPick = {};
  active.forEach(function (p) {
    var rec = recs[p.key], st = callbackState_(rec);
    (rec ? rec.chars : []).forEach(function (c) {
      if (!seenPick[c.toLowerCase()]) { seenPick[c.toLowerCase()] = 1; plan.allPicked.push(c); }
    });
    if (st === 'new' || st === 'changed') plan.invite.push({ person: p, rec: rec, state: st });
    else if (st === 'withdrawn') plan.withdrawn.push({ person: p, rec: rec });
    else if (st === 'none' && !(rec && rec.regretAt)) {
      if (!anyIn || p.checkedIn) plan.regrets.push({ person: p, rec: rec });
      else plan.noShowsLeftOut++;
    }
  });
  return plan;
}

// The {callback_list} block. sides(text) -> [{title, url, missing}].
function callbackListText_(chars, schedule, sides) {
  var by = {};
  schedule.forEach(function (s) { by[s.character.toLowerCase()] = s; });
  return chars.map(function (c) {
    var s = by[c.toLowerCase()] || {};
    var lines = [c], when = cbWhenText_(s);
    if (!String(s.start || '').trim()) when = [cbDateText_(s.date), 'time to be confirmed'].filter(String).join(', ');
    lines.push('  When: ' + when);
    if (s.location) lines.push('  Where: ' + s.location);
    var sd = sides(s.sides);
    if (sd.length) lines.push('  Sides: ' + sd.map(function (x) {
      return x.url ? (x.title ? x.title + ': ' + x.url : x.url) : x.title;
    }).join('\n         '));
    if (s.note) lines.push('  ' + String(s.note).replace(/\n/g, '\n  '));
    return lines.join('\n');
  }).join('\n\n');
}

// "6:00 PM" style text -> minutes after midnight (9999 when there is no usable time).
function cbMinutes_(v) {
  var m = cbClockText_(v).match(/^(\d{1,2}):(\d{2}) ([AP])M$/);
  return m ? (+m[1] % 12) * 60 + +m[2] + (m[3] === 'P' ? 720 : 0) : 9999;
}
// Sort key for a schedule row: date, then start time.
function cbSortKey_(s) {
  var d = String(s.date || '').trim(), m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/), iso = d;
  if (m) iso = m[3] + '-' + ('0' + m[1]).slice(-2) + '-' + ('0' + m[2]).slice(-2);
  return iso + '|' + ('000' + cbMinutes_(s.start)).slice(-4);
}

// {callback_schedule}: one line per start time, for the characters anyone is called back for.
function cbScheduleText_(schedule, picked) {
  var want = {};
  picked.forEach(function (c) { want[c.toLowerCase()] = 1; });
  var rows = schedule.filter(function (s) { return want[s.character.toLowerCase()]; });
  var dates = {};
  rows.forEach(function (s) { if (String(s.start || '').trim()) dates[cbDateText_(s.date)] = 1; });
  var multi = Object.keys(dates).length > 1, groups = {}, order = [], tbd = [];
  rows.slice().sort(function (a, b) { return cbSortKey_(a) < cbSortKey_(b) ? -1 : cbSortKey_(a) > cbSortKey_(b) ? 1 : 0; })
    .forEach(function (s) {
      if (!String(s.start || '').trim()) { tbd.push(s.character.toUpperCase()); return; }
      var label = (multi ? cbDateText_(s.date) + ', ' : '') + cbClockText_(s.start);
      if (!groups[label]) { groups[label] = []; order.push(label); }
      groups[label].push(s.character.toUpperCase());
    });
  picked.forEach(function (c) {
    if (!rows.some(function (s) { return s.character.toLowerCase() === c.toLowerCase(); })) tbd.push(c.toUpperCase());
  });
  var lines = order.map(function (l) { return l + ': ' + groups[l].join(', '); });
  if (tbd.length) lines.push('Time to be confirmed: ' + tbd.join(', '));
  return lines.join('\n');
}

// The earliest schedule row (with a start time) among one actor's characters, or null.
function cbEarliest_(chars, schedule) {
  var want = {};
  chars.forEach(function (c) { want[c.toLowerCase()] = 1; });
  var rows = schedule.filter(function (s) { return want[s.character.toLowerCase()] && String(s.start || '').trim(); });
  rows.sort(function (a, b) { return cbSortKey_(a) < cbSortKey_(b) ? -1 : cbSortKey_(a) > cbSortKey_(b) ? 1 : 0; });
  return rows[0] || null;
}

// Latest End time in the schedule, as "10:00 PM", or ''.
function cbLatestEnd_(schedule) {
  var best = '', bm = -1;
  schedule.forEach(function (s) { var m = cbMinutes_(s.end); if (m !== 9999 && m > bm) { bm = m; best = cbClockText_(s.end); } });
  return best;
}

var CB_BLANK_RE = /\[[^\]\n]{2,80}\]/g;

var CB_DEFAULTS = {};
function cbSetting_(settings, key) {
  if (!CB_DEFAULTS[key]) CALLBACK_SETTINGS.forEach(function (kv) { CB_DEFAULTS[kv[0]] = kv[1]; });
  return settingOr_(settings, key, CB_DEFAULTS[key] || '');
}

// Builds the emails for kind "invite" (callback emails, including updates) or "regrets" (not called back).
// ctx: { show, settings, schedule, sides(text), replyTo, digest(text) }
function buildCallbackEmails_(kind, plan, ctx) {
  var subjKey = kind === 'regrets' ? 'Not called back email subject' : 'Callback email subject';
  var bodyKey = kind === 'regrets' ? 'Not called back email' : 'Callback email';
  var subjT = cbSetting_(ctx.settings, subjKey), bodyT = cbSetting_(ctx.settings, bodyKey);
  var list = kind === 'regrets' ? plan.regrets : plan.invite;
  var known = {}, warnings = [], noTime = {}, noSides = {};
  ctx.schedule.forEach(function (s) { known[s.character.toLowerCase()] = s; });
  if (kind === 'invite' && !/\{\s*callback_(list|roles|characters)\s*\}/i.test(bodyT)) {
    warnings.push('The "Callback email" in the Settings tab has no {callback_roles}, {callback_characters} or {callback_list}, so the emails won\'t say which characters each actor is called back for.');
  }
  var blockers = [];
  var until = String(ctx.settings['Callback stay until'] || '').trim() || cbLatestEnd_(ctx.schedule) || '[stay-until time]';
  var cs = ctx.callbackSides || { url: '' };
  var sidesLink = kind === 'invite' ? cs.url || '' : '';
  if (kind === 'invite' && cs.missing) blockers.push('[callback sides file "' + cs.title + '" not found in the Sides folder]');
  else if (kind === 'invite' && !cs.url) warnings.push('No callback sides yet (Settings row "Callback sides"), so the sides line is left out of the emails.');
  if (kind === 'invite' && cs.attachError) blockers.push('[' + cs.attachError + ']');
  var attachName = kind === 'invite' && cs.attachName ? cs.attachName : '';
  var respondBy = cbSetting_(ctx.settings, 'Callback respond by');
  var scheduleText = cbScheduleText_(ctx.schedule, plan.allPicked || []);
  var emails = list.map(function (item) {
    var p = item.person, rec = item.rec || {}, chars = kind === 'regrets' ? [] : rec.chars, notes = [];
    if (kind === 'invite') {
      chars.forEach(function (c) {
        var s = known[c.toLowerCase()];
        if (!s || !String(s.start || '').trim()) noTime[c] = 1;
        if (s) ctx.sides(s.sides).forEach(function (x) { if (x.missing) noSides[x.title] = 1; });
      });
      if (item.state === 'changed') {
        var removed = (rec.sentChars || []).filter(function (c) {
          return chars.map(function (x) { return x.toLowerCase(); }).indexOf(c.toLowerCase()) === -1;
        });
        notes.push('Update: was emailed for ' + cbAnd_(rec.sentChars || []) + ' on ' + rec.sentAtText + '.');
        if (removed.length) notes.push('No longer called for ' + cbAnd_(removed) + '. The new email lists only their current characters and doesn\'t mention the change.');
      }
      if (rec.regretAt) notes.push('Was sent the not-called-back email on ' + rec.regretAtText + '.');
    }
    var first = kind === 'invite' ? cbEarliest_(chars, ctx.schedule) : null;
    var tags = emailTags_(ctx.show, ctx.settings, {
      first: p.first, last: p.last, email: p.email, roles: p.roles, contact: ctx.replyTo,
      callbackList: kind === 'invite' ? callbackListText_(chars, ctx.schedule, ctx.sides) : '',
      callbackCharacters: cbAnd_(chars),
      callbackRoles: chars.map(function (c) { return c.toUpperCase(); }).join(', '),
      callbackArrive: first ? cbClockText_(first.start) : 'a time to be confirmed',
      callbackDay: first ? cbDateText_(first.date) : '[callback date]',
      callbackLocation: first && first.location ? first.location : '[callback location]',
      callbackSchedule: scheduleText, callbackUntil: until, callbackSidesLink: sidesLink, callbackRespondBy: respondBy
    });
    var subject = fillTags_(subjT, tags).replace(/\s*\n\s*/g, ' ').trim();
    var body = fillTags_(bodyT, tags);
    (subject + '\n' + body).replace(CB_BLANK_RE, function (b) { if (blockers.indexOf(b) === -1) blockers.push(b); return b; });
    return { row: p.row, key: p.key, name: p.name, email: p.email, characters: chars.slice(), state: item.state || '',
             notes: notes, subject: subject, body: body, attachment: attachName,
             hash: ctx.digest(p.email + '\n' + subject + '\n' + body + '\n' + attachName) };
  });
  var nt = Object.keys(noTime);
  if (nt.length) warnings.push('No start time in the Callback schedule tab yet for: ' + cbAnd_(nt) + '. Their emails say "time to be confirmed".');
  var ns = Object.keys(noSides);
  if (ns.length) warnings.push('These sides aren\'t in the Sides folder, so they show as typed with no link: ' + cbAnd_(ns) + '.');
  if (blockers.length) warnings.unshift('Blanks still to fill in before these can be sent: ' + blockers.join(', ') +
    '. They come from the Settings tab (Callback respond by, Callback sides, Callback stay until), the Callback schedule tab ' +
    '(Date, Location) or the email wording itself.');
  return { emails: emails, warnings: warnings, blockers: blockers };
}

/* ---------- reading the sheet ---------- */

function readCallbackSchedule_(ss) {
  var sh = ss.getSheetByName(CB_SCHEDULE_TAB);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, CB_SCHEDULE_HEADERS.length).getDisplayValues()
    .filter(function (r) { return String(r[0]).trim(); })
    .map(function (r) {
      return { character: String(r[0]).trim(), date: String(r[1]).trim(), start: String(r[2]).trim(), end: String(r[3]).trim(),
               location: String(r[4]).trim(), sides: String(r[5]).trim(), note: String(r[6]).trim() };
    });
}

function readCallbackRecords_(ss, tz) {
  var sh = ss.getSheetByName(CB_TAB), out = {};
  if (!sh || sh.getLastRow() < 2) return out;
  var fmt = function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'EEE, MMM d, h:mm a') : String(v || ''); };
  sh.getRange(2, 1, sh.getLastRow() - 1, CB_HEADERS.length).getValues().forEach(function (r, i) {
    var k = String(r[CB.key]).trim();
    if (!k) return;
    out[k] = { rowNum: i + 2, chars: cbSplit_(r[CB.chars]), sentAt: !!String(r[CB.sentAt]).trim(), sentAtText: fmt(r[CB.sentAt]),
               sentChars: cbSplit_(r[CB.sentChars]), regretAt: !!String(r[CB.regretAt]).trim(), regretAtText: fmt(r[CB.regretAt]) };
  });
  return out;
}

function callbackPeople_(ss, tz) {
  var sh = ss.getSheetByName('Signups'), out = [];
  if (!sh || sh.getLastRow() < 2) return out;
  var vals = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(sh.getLastColumn(), SHOW_TABS.Signups.length)).getValues();
  vals.forEach(function (r, i) {
    if (!r[S.first] && !r[S.email]) return;
    var email = String(r[S.email]).trim();
    out.push({
      row: i + 2, key: String(r[S.key] || '').trim() || 'email:' + email.toLowerCase(),
      first: String(r[S.first]), last: String(r[S.last]), name: (r[S.first] + ' ' + r[S.last]).trim(), email: email,
      phone: String(r[S.phone]), pronouns: String(r[S.pronouns]), age: String(r[S.age]), roles: String(r[S.roles]),
      slot: String(r[S.slot]), slotId: String(r[S.slotId]), cancelled: /cancel/i.test(String(r[S.status])),
      checkedIn: r[S.checkedIn] instanceof Date ? Utilities.formatDate(r[S.checkedIn], tz, 'h:mm a') : String(r[S.checkedIn] || ''),
      conflicts: String(r[S.conflicts]), details: String(r[S.details]), notes: String(r[S.notes]),
      local: String(r[S.local]), anyRole: String(r[S.anyRole]), understudy: String(r[S.understudy]),
      availableAll: String(r[S.availAll]), headshot: String(r[S.headshot]), resume: String(r[S.resume]),
      markedY: yes_(r[S.callback])
    });
  });
  return out;
}

// Sides folder files by name, for the "Sides" column of the Callback schedule tab.
function sidesResolver_(show) {
  var idx = {};
  try {
    var files = DriveApp.getFolderById(show.sidesId).getFiles();
    while (files.hasNext()) {
      var f = files.next(), title = f.getName().replace(/\.[^.]+$/, '');
      idx[title.toLowerCase()] = { title: title, id: f.getId(), file: f };
    }
  } catch (e) {}
  return function (text) {
    return cbSplit_(text).map(function (s) {
      if (/^https?:\/\//i.test(s)) return { title: '', url: s };
      var hit = idx[s.replace(/\.[a-z0-9]{2,4}$/i, '').toLowerCase()];
      if (!hit) return { title: s, url: '', missing: true };
      if (!hit.shared) { ensureShared_(hit.file); hit.shared = true; }
      return { title: hit.title, url: 'https://drive.google.com/uc?export=download&id=' + hit.id };
    });
  };
}

function callbackContext_(showId) {
  var show = getShow_(showId), ss = SpreadsheetApp.openById(show.sheetId), tz = ss.getSpreadsheetTimeZone();
  ensureCallbackSetup_(ss);
  var settings = getSettings_(ss);
  var replyTo = String(settings['Callback reply-to'] || '').trim() || String(settings['Notify email'] || '').trim();
  return {
    show: show, ss: ss, tz: tz, settings: settings, replyTo: replyTo,
    schedule: readCallbackSchedule_(ss), people: callbackPeople_(ss, tz), recs: readCallbackRecords_(ss, tz),
    sides: sidesResolver_(show), callbackSides: callbackSides_(show, settings), digest: digest_
  };
}

// Settings row "Callback sides": a file name in the Sides folder or a Drive link.
// -> { url, title, fileId, missing, attachName, attachError }
function callbackSides_(show, settings) {
  var v = String(settings['Callback sides'] || '').trim(), out = { url: '', title: v, fileId: '' };
  if (!v) return out;
  var file = null;
  if (/^https?:\/\//i.test(v)) {
    out.url = v;
    var m = v.match(/[-\w]{25,}/);
    if (m) { try { file = DriveApp.getFileById(m[0]); } catch (e) {} }
  } else {
    try {
      var want = v.replace(/\.[a-z0-9]{2,4}$/i, '').toLowerCase(), files = DriveApp.getFolderById(show.sidesId).getFiles();
      while (files.hasNext()) {
        var f = files.next();
        if (f.getName().replace(/\.[^.]+$/, '').toLowerCase() === want) { file = f; break; }
      }
    } catch (e) {}
    if (!file) { out.missing = true; return out; }
    ensureShared_(file);
    out.url = 'https://drive.google.com/uc?export=download&id=' + file.getId();
  }
  if (file) { out.fileId = file.getId(); out.title = file.getName(); }
  if (/^y/i.test(String(settings['Attach callback sides (Y/N)'] || 'Y'))) {
    if (!file) out.attachError = 'callback sides can\'t be attached: the link isn\'t a Drive file the script can open';
    else out.attachName = file.getName().replace(/\.[^.]+$/, '') + '.pdf';
  }
  return out;
}

function digest_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, String(text), Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

/* ---------- who emails come from ---------- */

function gmailAliases_() {
  var cache = CacheService.getScriptCache(), hit = cache.get('gmail_aliases');
  if (hit) return JSON.parse(hit);
  var a = GmailApp.getAliases();
  cache.put('gmail_aliases', JSON.stringify(a), 600);
  return a;
}

// { from, name, me, ok, error }. ok = emails can go out from "Send emails from".
function senderInfo_(settings) {
  var from = String(settings['Send emails from'] || '').trim(), me = '';
  try { me = Session.getEffectiveUser().getEmail(); } catch (e) {}
  var info = { from: from || me, name: String(settings['Email sender name'] || '').trim(), me: me, ok: true, error: '' };
  if (!from || from.toLowerCase() === me.toLowerCase()) return info;
  try {
    var aliases = gmailAliases_().map(function (x) { return String(x).toLowerCase(); });
    if (aliases.indexOf(from.toLowerCase()) === -1) {
      info.ok = false;
      info.error = from + ' isn\'t set up as a "Send mail as" address in the Gmail of ' + (me || 'the account this runs as') +
        '. Add and verify it there (Gmail > Settings > Accounts > Send mail as), or change "Send emails from" in the Settings tab.';
    }
  } catch (e) {
    info.ok = false;
    info.error = 'The script doesn\'t have permission to send Gmail yet. In the Apps Script editor, run checkEmailSender once and allow access.';
  }
  return info;
}

// Actor emails (confirmation, change, cancel). Uses "Send emails from" when it works, otherwise sends from the
// script's own account exactly as before, so a signup never fails because of the sender address.
function sendActorMail_(settings, to, subject, body, replyTo) {
  var opts = {};
  if (replyTo) opts.replyTo = String(replyTo);
  if (String(settings['Send emails from'] || '').trim()) {
    var name = String(settings['Email sender name'] || '').trim();
    if (name) opts.name = name;
    try {
      var info = senderInfo_(settings);
      if (info.ok) {
        var g = { replyTo: opts.replyTo, name: opts.name, from: info.from };
        Object.keys(g).forEach(function (k) { if (!g[k]) delete g[k]; });
        GmailApp.sendEmail(to, subject, body, g);
        return 'gmail';
      }
    } catch (e) { /* fall back below */ }
  }
  MailApp.sendEmail(to, subject, body, opts);
  return 'mail';
}

// Run once from the Apps Script editor (or the Auditions menu) after pasting v21: it asks for the Gmail permission
// and says whether auditions@ is ready.
function checkEmailSender() {
  var me = Session.getEffectiveUser().getEmail(), aliases = GmailApp.getAliases();
  CacheService.getScriptCache().remove('gmail_aliases');
  var want = 'auditions@labeteproductions.com';
  var msg = 'This script sends as ' + me + '.\n"Send mail as" addresses: ' + (aliases.length ? aliases.join(', ') : '(none)') + '\n\n' +
    (aliases.map(function (x) { return x.toLowerCase(); }).indexOf(want) !== -1
      ? want + ' is ready.' : want + ' is NOT in the list yet. Add and verify it in Gmail > Settings > Accounts > Send mail as.');
  Logger.log(msg);
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { /* run from the editor: see the log */ }
  return msg;
}

/* ---------- called by Callbacks.html ---------- */

function getCallbackData(key, showId) {
  try {
    checkAdmin_(key);
    if (!showId) {
      return { ok: true, shows: showRows_().filter(function (r) { return r[C.sheetId]; })
        .map(function (r) { return { id: String(r[C.id]), title: String(r[C.title]), open: yes_(r[C.open]) }; }) };
    }
    var ctx = callbackContext_(showId), plan = callbackPlan_(ctx.people, ctx.recs);
    var chars = ctx.schedule.map(function (s) {
      return { name: s.character, when: cbWhenText_(s), location: s.location, hasTime: !!s.start };
    });
    if (!chars.length) {
      chars = rows_(ctx.ss, 'Roles').filter(function (r) { return yes_(r[0]) && r[2]; })
        .map(function (r) { return { name: String(r[2]), when: '', location: '', hasTime: false }; });
    }
    var have = {};
    chars.forEach(function (c) { have[c.name.toLowerCase()] = 1; });
    var people = ctx.people.filter(function (p) { return !p.cancelled; }).map(function (p) {
      var rec = ctx.recs[p.key];
      (rec ? rec.chars : []).forEach(function (c) {
        if (!have[c.toLowerCase()]) { have[c.toLowerCase()] = 1; chars.push({ name: c, when: '', location: '', hasTime: false, extra: true }); }
      });
      var copy = {};
      Object.keys(p).forEach(function (k) { if (k !== 'key') copy[k] = p[k]; });
      copy.picks = rec ? rec.chars : [];
      copy.state = callbackState_(rec);
      copy.sentAt = rec && rec.sentAt ? rec.sentAtText : '';
      copy.sentChars = rec ? rec.sentChars : [];
      copy.regretAt = rec && rec.regretAt ? rec.regretAtText : '';
      return copy;
    });
    var sender = senderInfo_(ctx.settings);
    return { ok: true, show: ctx.show.id, title: ctx.show.title, characters: chars, people: people,
             checkInUsed: plan.checkInUsed, sender: sender, replyTo: ctx.replyTo, dates: String(ctx.settings['Callback dates'] || ''),
             counts: { invite: plan.invite.length, regrets: plan.regrets.length, withdrawn: plan.withdrawn.length },
             sheetUrl: ctx.ss.getUrl() };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
}

function setCallbackPicks(key, showId, row, characters) {
  checkAdmin_(key);
  return withLock_(function () {
    var show = getShow_(showId), ss = SpreadsheetApp.openById(show.sheetId), tz = ss.getSpreadsheetTimeZone();
    ensureCallbackTabs_(ss);
    var p = callbackPeople_(ss, tz).filter(function (x) { return x.row === Number(row); })[0];
    if (!p) return { ok: false, error: 'That actor is no longer in the Signups tab. Tap Refresh.' };
    var chars = [], seen = {};
    (characters || []).slice(0, 40).forEach(function (c) {
      c = String(c || '').replace(/[,\n]/g, ' ').trim().slice(0, 120);
      if (c && !seen[c.toLowerCase()]) { seen[c.toLowerCase()] = 1; chars.push(c); }
    });
    var sh = ss.getSheetByName(CB_TAB), recs = readCallbackRecords_(ss, tz), rec = recs[p.key];
    if (rec) {
      sh.getRange(rec.rowNum, CB.name + 1, 1, 4).setValues([[s_(p.name), s_(p.email), chars.map(s_).join(', '), new Date()]]);
    } else if (chars.length) {
      sh.appendRow([p.key, s_(p.name), s_(p.email), chars.map(s_).join(', '), new Date(), '', '', '']);
    }
    ss.getSheetByName('Signups').getRange(p.row, S.callback + 1).setValue(chars.length ? 'Y' : '');
    rec = readCallbackRecords_(ss, tz)[p.key];
    return { ok: true, row: p.row, picks: chars, state: callbackState_(rec) };
  });
}

// The review screen: every email that "Send" would send, exactly as it would go out.
function previewCallbackEmails(key, showId, kind) {
  try {
    checkAdmin_(key);
    kind = kind === 'regrets' ? 'regrets' : 'invite';
    var ctx = callbackContext_(showId), plan = callbackPlan_(ctx.people, ctx.recs);
    var built = buildCallbackEmails_(kind, plan, ctx);
    return { ok: true, kind: kind, sender: senderInfo_(ctx.settings), replyTo: ctx.replyTo,
             emails: built.emails, warnings: built.warnings, blockers: built.blockers,
             withdrawn: plan.withdrawn.map(function (w) { return w.person.name + ' (emailed ' + w.rec.sentAtText + ')'; }),
             noShowsLeftOut: plan.noShowsLeftOut };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
}

// Sends only the emails whose fingerprint (address + subject + text) matches one on the review screen.
// Anything that changed after the review is skipped and needs a new review.
function sendCallbackEmails(key, showId, kind, hashes) {
  checkAdmin_(key);
  kind = kind === 'regrets' ? 'regrets' : 'invite';
  var props = PropertiesService.getScriptProperties(), flag = 'CB_SENDING_' + String(showId);
  var claimed = withLock_(function () {
    var t = Number(props.getProperty(flag) || 0);
    if (t && Date.now() - t < 6 * 60 * 1000) return { ok: false, error: 'Emails for this show are already being sent. Wait a minute, then tap Refresh.' };
    props.setProperty(flag, String(Date.now()));
    return { ok: true };
  });
  if (!claimed.ok) return claimed;
  try {
    var ctx = callbackContext_(showId), plan = callbackPlan_(ctx.people, ctx.recs);
    var sender = senderInfo_(ctx.settings);
    if (!sender.ok) return { ok: false, error: sender.error };
    var want = {};
    (hashes || []).forEach(function (h) { want[String(h)] = 1; });
    var built = buildCallbackEmails_(kind, plan, ctx);
    if (built.blockers.length) return { ok: false, error: 'Fill in these blanks first: ' + built.blockers.join(', ') + '. Then review again.' };
    var emails = built.emails.filter(function (e) { return want[e.hash]; });
    var skipped = Object.keys(want).length - emails.length;
    if (!emails.length) return { ok: false, error: 'Nothing to send: the list changed since you reviewed it. Review again.' };
    var left = MailApp.getRemainingDailyQuota();
    if (left < emails.length) return { ok: false, error: 'Google allows ' + left + ' more emails today, and this needs ' + emails.length + '. Try again tomorrow.' };
    var opts = { from: sender.from };
    if (kind === 'invite' && ctx.callbackSides.attachName) {
      try {
        var blob = DriveApp.getFileById(ctx.callbackSides.fileId).getAs(MimeType.PDF).setName(ctx.callbackSides.attachName);
        if (blob.getBytes().length > 20 * 1024 * 1024) throw new Error('the file is over 20 MB');
        opts.attachments = [blob];
      } catch (err) {
        return { ok: false, error: 'Couldn\'t attach the callback sides as a PDF (' + (err.message || err) + '). Nothing was sent. ' +
          'Fix the file, or set "Attach callback sides (Y/N)" to N to send the link only.' };
      }
    }
    if (sender.name) opts.name = sender.name;
    if (ctx.replyTo) opts.replyTo = ctx.replyTo;
    if (sender.from.toLowerCase() === sender.me.toLowerCase()) delete opts.from;
    var sh = ctx.ss.getSheetByName(CB_TAB), sent = [], failed = [];
    for (var i = 0; i < emails.length; i++) {
      var e = emails[i];
      try {
        GmailApp.sendEmail(e.email, e.subject, e.body, opts);
      } catch (err) {
        failed.push(e.name + ': ' + (err.message || err));
        if (/limit|quota|too many/i.test(String(err.message || err))) break;
        continue;
      }
      sent.push(e.name);
      // Record each email as soon as it goes, so a stop halfway never sends anyone a second copy.
      var rec = readCallbackRecords_(ctx.ss, ctx.tz)[e.key], now = new Date();
      if (kind === 'invite') {
        sh.getRange(rec.rowNum, CB.sentAt + 1, 1, 2).setValues([[now, e.characters.map(s_).join(', ')]]);
      } else if (rec) {
        sh.getRange(rec.rowNum, CB.regretAt + 1).setValue(now);
      } else {
        sh.appendRow([e.key, s_(e.name), s_(e.email), '', '', '', '', now]);
      }
    }
    return { ok: true, sent: sent, failed: failed, skipped: skipped, from: sender.from };
  } finally {
    props.deleteProperty(flag);
  }
}

// Small pictures of the headshots for the callbacks page (cached for 6 hours).
function getHeadshotThumbs(key, showId, rows) {
  checkAdmin_(key);
  var show = getShow_(showId), ss = SpreadsheetApp.openById(show.sheetId), sh = ss.getSheetByName('Signups');
  var cache = CacheService.getScriptCache(), out = {};
  (rows || []).slice(0, 12).forEach(function (row) {
    row = Number(row);
    if (!(row >= 2 && row <= sh.getLastRow())) return;
    var m = String(sh.getRange(row, S.headshot + 1).getValue()).match(/[-\w]{25,}/);
    if (!m) { out[row] = ''; return; }
    var hit = cache.get('th:' + m[0]);
    if (hit) { out[row] = hit; return; }
    try {
      var b = DriveApp.getFileById(m[0]).getThumbnail();
      var d = b ? 'data:' + (b.getContentType() || 'image/png') + ';base64,' + Utilities.base64Encode(b.getBytes()) : '';
      if (d && d.length < 95000) cache.put('th:' + m[0], d, 21600);
      out[row] = d;
    } catch (e) { out[row] = ''; }
  });
  return out;
}

/* ================= self check-in (QR code at the door) ================= */

// which = a Show ID, or "today" to search every open show. Only bookings for TODAY are found,
// so this can't be used to look people up at other times.
function checkinLookup(which, query) {
  try {
    var q = String(query || '').trim().toLowerCase();
    var digits = q.replace(/\D/g, '').slice(-10);
    var isEmail = q.indexOf('@') !== -1;
    if (!isEmail && digits.length < 7) return { ok: false, error: 'Please enter your phone number or email.' };
    var rows = showRows_().filter(function (r) {
      return r[C.sheetId] && (which === 'today' ? yes_(r[C.open]) : String(r[C.id]) === String(which));
    });
    for (var i = 0; i < rows.length; i++) {
      var show = getShow_(rows[i][C.id]), ss = SpreadsheetApp.openById(show.sheetId);
      var today = Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'yyyy-MM-dd');
      var sh = ss.getSheetByName('Signups');
      if (!sh || sh.getLastRow() < 2) continue;
      var vals = sh.getRange(2, 1, sh.getLastRow() - 1, SHOW_TABS.Signups.length).getValues();
      for (var j = 0; j < vals.length; j++) {
        var r = vals[j];
        if (/cancel/i.test(String(r[S.status])) || String(r[S.slotId]).slice(0, 10) !== today) continue;
        var hit = isEmail ? String(r[S.email]).trim().toLowerCase() === q
                          : String(r[S.phone]).replace(/\D/g, '').slice(-10) === digits;
        if (!hit) continue;
        var token = newKey_();
        CacheService.getScriptCache().put('ci_' + token, JSON.stringify({ show: show.id, row: j + 2 }), 1800);
        var tz = ss.getSpreadsheetTimeZone();
        return { ok: true, token: token, title: show.title, firstName: String(r[S.first]), slot: String(r[S.slot]),
                 calendar: buildCalendar_(ss), rehearsalNote: String(getSettings_(ss)['Rehearsal schedule'] || ''),
                 marks: parseMarks_(r[S.marks]), details: String(r[S.details]), conflicts: String(r[S.conflicts]),
                 alreadyIn: r[S.checkedIn] instanceof Date ? Utilities.formatDate(r[S.checkedIn], tz, 'h:mm a') : '' };
      }
    }
    return { ok: false, error: "We couldn't find an audition for today under that phone number or email. Please check in at the table." };
  } catch (err) {
    return { ok: false, error: String(err.message || err) };
  }
}

function checkinConfirm(token, b) {
  return withLock_(function () {
    var ref = CacheService.getScriptCache().get('ci_' + String(token || ''));
    if (!ref) return { ok: false, error: 'This check-in timed out. Please search for your name again.' };
    ref = JSON.parse(ref);
    var show = getShow_(ref.show), ss = SpreadsheetApp.openById(show.sheetId), sh = ss.getSheetByName('Signups');
    var set = function (col, v) { sh.getRange(ref.row, col + 1).setValue(v); };
    set(S.conflicts, s_(b.conflicts)); set(S.lateEarly, s_(b.lateEarly)); set(S.absent, s_(b.absent));
    set(S.details, s_(b.availableNote)); set(S.marks, JSON.stringify(cleanMarks_(b.marks)));
    set(S.checkedIn, new Date());
    return { ok: true };
  });
}

/* ================= self-service helpers ================= */

function newKey_() { return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 8); }
function manageUrl_(key) {
  var base = String(SIGNUP_PAGE_URL || '').trim();
  if (base) return base + (base.indexOf('?') === -1 ? '?' : '&') + 'manage=' + key;
  return WEB_APP_URL + '?manage=' + key;
}

function findByKey_(key) {
  key = String(key || '');
  if (key.length < 20) return null;
  var shows = showRows_();
  for (var i = 0; i < shows.length; i++) {
    if (!shows[i][C.sheetId]) continue;
    var ss = SpreadsheetApp.openById(shows[i][C.sheetId]);
    var sh = ss.getSheetByName('Signups');
    if (!sh || sh.getLastRow() < 2 || sh.getLastColumn() <= S.key) continue;
    var keys = sh.getRange(2, S.key + 1, sh.getLastRow() - 1, 1).getValues();
    for (var j = 0; j < keys.length; j++) {
      if (String(keys[j][0]) === key) {
        var rowNum = j + 2;
        return { ss: ss, show: getShow_(shows[i][C.id]), rowNum: rowNum,
                 row: sh.getRange(rowNum, 1, 1, SHOW_TABS.Signups.length).getValues()[0] };
      }
    }
  }
  return null;
}

function cutoffHours_(settings) {
  var h = Number(settings['Change cutoff (hours)']);
  return isNaN(h) || settings['Change cutoff (hours)'] === '' || settings['Change cutoff (hours)'] == null ? 24 : h;
}

// True when the booked slot starts within the cutoff window.
function isLocked_(slotId, ss) {
  var m = String(slotId || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})(\d{2})/);
  if (!m) return false;
  var tz = ss.getSpreadsheetTimeZone();
  var start = Utilities.parseDate(m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5], tz, 'yyyy-MM-dd HH:mm');
  return start.getTime() - Date.now() < cutoffHours_(getSettings_(ss)) * 3600 * 1000;
}

function cleanMarks_(m) {
  var out = {};
  if (m && typeof m === 'object') Object.keys(m).slice(0, 200).forEach(function (k) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(k) && /^(late|early|absent)$/.test(m[k])) out[k] = m[k];
  });
  return out;
}
function parseMarks_(v) { try { return cleanMarks_(JSON.parse(String(v || '{}'))); } catch (e) { return {}; } }

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (e) { return { ok: false, error: 'The server is busy. Please try again in a moment.' }; }
  try { return fn(); } catch (err) { return { ok: false, error: String(err.message || err) }; }
  finally { lock.releaseLock(); }
}

function notify_(f, what) {
  try {
    var to = getSettings_(f.ss)['Notify email'];
    if (to) MailApp.sendEmail(to, f.show.title + ': ' + f.row[S.first] + ' ' + f.row[S.last] + ' changed their audition',
      f.row[S.first] + ' ' + f.row[S.last] + ' (' + f.row[S.email] + ') ' + what + '\n\nSignups tab: ' + f.ss.getUrl());
  } catch (e) {}
}

function mailActor_(f, subject, body) {
  try {
    var st = getSettings_(f.ss);
    sendActorMail_(st, String(f.row[S.email]), subject, 'Hi ' + f.row[S.first] + ',\n\n' + body +
      '\n\nYour private link to make more changes: ' + manageUrl_(f.row[S.key]) + '\n\nBreak a leg!',
      st['Notify email']);
  } catch (e) {}
}

// Pictures in the show's "Schedule images" folder, sent inline so they need no public sharing.
function scheduleImages_(show) {
  var out = [];
  try {
    var parents = DriveApp.getFolderById(show.sidesId).getParents();
    if (!parents.hasNext()) return out;
    var it = parents.next().getFoldersByName('Schedule images');
    if (!it.hasNext()) return out;
    var files = it.next().getFiles(), list = [];
    while (files.hasNext()) list.push(files.next());
    list.sort(function (a, b) { return a.getName().localeCompare(b.getName()); });
    list.slice(0, 6).forEach(function (f) {
      var type = f.getMimeType();
      if (!/^image\//.test(type) || f.getSize() > 4 * 1024 * 1024) return;
      out.push({ name: f.getName().replace(/\.[^.]+$/, ''),
                 src: 'data:' + type + ';base64,' + Utilities.base64Encode(f.getBlob().getBytes()) });
    });
  } catch (e) { /* folder missing or unreadable: show nothing */ }
  return out;
}

/* ================= production calendar ================= */

// Rows are ranges: From, To, Days (Sun-Thu), Type, Time, Notes. Later rows win, so a
// single-date row can change or cancel ("Off") one day inside an earlier range.
var CAL_TYPES = { rehearsal: 'Rehearsal', tech: 'Tech', dress: 'Dress', performance: 'Performance',
                  show: 'Performance', 'dry tech': 'Dry tech', off: 'Off' };

function buildCalendar_(ss) {
  var tab = ss.getSheetByName('Production calendar') || makeCalTab_(ss);
  if (tab.getLastRow() < 2) return [];
  var tz = ss.getSpreadsheetTimeZone();
  var range = tab.getRange(2, 1, tab.getLastRow() - 1, 6);
  var vals = range.getValues(), shown = range.getDisplayValues();
  var byDate = {};
  vals.forEach(function (r, i) {
    var from = toDate_(r[0], tz), to = toDate_(r[1], tz) || from;
    if (!from) return;
    var typeKey = String(r[3] || 'Rehearsal').trim().toLowerCase();
    var type = CAL_TYPES[typeKey] || String(r[3]).trim();
    var days = parseDays_(r[2]);
    for (var d = new Date(from.getTime()), n = 0; d <= to && n < 400; d.setDate(d.getDate() + 1), n++) {
      if (days && days.indexOf(d.getDay()) === -1) continue;
      var iso = d.getFullYear() + '-' + pad_(d.getMonth() + 1) + '-' + pad_(d.getDate());
      if (type === 'Off') { delete byDate[iso]; continue; }
      byDate[iso] = { date: iso, type: type, time: String(shown[i][4] || ''), note: String(r[5] || '') };
    }
  });
  return Object.keys(byDate).sort().map(function (k) { return byDate[k]; });
}

function toDate_(v, tz) {
  if (!v) return null;
  var iso = v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v).trim();
  var m = iso.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], 12);
  var d = new Date(iso);
  return isNaN(d) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
}

// "Sun-Thu", "Fri, Sat", "Mon Wed" -> [0,4,...]; blank -> null (every day)
function parseDays_(v) {
  var names = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'];
  var s = String(v || '').toLowerCase().trim();
  if (!s) return null;
  var out = [];
  s.split(/[,\s]+/).forEach(function (part) {
    var ends = part.split('-').map(function (x) { return names.indexOf(x.slice(0, 2)); });
    if (ends.length === 2 && ends[0] >= 0 && ends[1] >= 0) {
      for (var i = ends[0], k = 0; k < 7; i = (i + 1) % 7, k++) { out.push(i); if (i === ends[1]) break; }
    } else if (ends[0] >= 0) out.push(ends[0]);
  });
  return out.length ? out : null;
}

function makeCalTab_(ss) {
  var tab = ss.getSheetByName('Production calendar') || ss.insertSheet('Production calendar');
  if (tab.getLastRow() === 0) {
    tab.appendRow(SHOW_TABS['Production calendar']);
    tab.getRange(1, 1, 1, 6).setFontWeight('bold').setWrap(true);
    tab.setFrozenRows(1);
  }
  if (tab.getLastRow() === 1) {
    tab.getRange(2, 1, 4, 6).setValues([
      ['2027-01-03', '2027-02-04', 'Sun-Thu', 'Rehearsal', '6:30-10pm', 'Example: replace with real dates'],
      ['2027-02-05', '2027-02-06', '', 'Dry tech', '', 'No actors called'],
      ['2027-02-07', '2027-02-17', 'Sun-Thu', 'Tech', '6:30-11pm', ''],
      ['2027-02-18', '2027-03-07', 'Thu-Sun', 'Performance', 'Call 6:30pm', '']
    ]);
    tab.getRange('A2:B').setNumberFormat('ddd, mmm d, yyyy');
  }
  return tab;
}

/* ================= audition times ================= */

// The "Audition times" tab holds blocks (e.g. Jan 10, 6:00 PM to 9:00 PM, 15 minutes each).
// Each block is cut into slots here. A slot is taken once it has as many signups
// (not marked Cancelled in the Status column) as "Actors per slot".
function buildSlots_(ss) {
  var tab = ss.getSheetByName('Audition times') || makeTimesTab_(ss);
  if (tab.getLastRow() < 2) return [];
  var tz = ss.getSpreadsheetTimeZone();
  var range = tab.getRange(2, 1, tab.getLastRow() - 1, 7);
  var vals = range.getValues(), shown = range.getDisplayValues();

  var out = [];
  vals.forEach(function (r, i) {
    if (!r[0] || (r[6] !== '' && !yes_(r[6]))) return;
    var date = r[0] instanceof Date ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd') : String(r[0]).trim();
    var from = minutes_(shown[i][1]), to = minutes_(shown[i][2]);
    var step = Number(r[3]) || 15, cap = Number(r[4]) || 1, loc = String(r[5] || '').trim();
    if (from === null) return;
    if (to === null || to <= from) to = from + step;
    for (var m = from; m + step <= to; m += step) {
      var time = date + 'T' + pad_(Math.floor(m / 60)) + pad_(m % 60);
      var start = clock_(m);
      out.push({ id: time, time: time, date: date, start: start, location: loc, cap: cap,
                 label: niceDate_(date, tz) + ', ' + start + (loc ? ' @ ' + loc : '') });
    }
  });
  // A slot's ID is its date and start time (2027-01-15T1800). The location is added only when two
  // rooms audition at the same time, so renaming the Location no longer strands earlier bookings.
  var perTime = {};
  out.forEach(function (s) { perTime[s.time] = (perTime[s.time] || 0) + 1; });
  out.forEach(function (s) { if (perTime[s.time] > 1) s.id = s.time + (s.location ? '-' + slug_(s.location) : ''); });
  var booked = {};
  rows_(ss, 'Signups').forEach(function (r) {
    if (!r[8] || /cancel/i.test(String(r[15]))) return;
    var hit = findSlot_(out, r[8]);
    if (hit) booked[hit.id] = (booked[hit.id] || 0) + 1;
  });
  out.forEach(function (s) { s.remaining = s.cap - (booked[s.id] || 0); });
  out.sort(function (a, b) { return a.id < b.id ? -1 : 1; });
  return out;
}

// Finds the slot for a slot ID saved on a signup row, including IDs saved before v22, which always
// ended in the location ("2027-01-15T1800-main-stage"). Exact match first; then the same date and
// start time when only one room has that time; then the same time in a room whose name still matches.
function findSlot_(slots, id) {
  id = String(id || '').trim();
  if (!id) return null;
  var exact = slots.filter(function (s) { return s.id === id; })[0];
  if (exact) return exact;
  var m = id.match(/^(\d{4}-\d{2}-\d{2}T\d{4})(?:-(.*))?$/);
  if (!m) return null;
  var same = slots.filter(function (s) { return s.time === m[1]; });
  if (same.length === 1) return same[0];
  return same.filter(function (s) { return m[2] && s.location && slug_(s.location) === m[2]; })[0] || null;
}

// The slot ID the pages should see for a signup row: the current slot's ID when it still exists.
function currentSlotId_(slots, id) {
  var hit = findSlot_(slots, id);
  return hit ? hit.id : String(id || '');
}

function makeTimesTab_(ss) {
  var tab = ss.getSheetByName('Audition times') || ss.insertSheet('Audition times');
  if (tab.getLastRow() === 0) {
    tab.appendRow(SHOW_TABS['Audition times']);
    tab.getRange(1, 1, 1, 7).setFontWeight('bold');
    tab.setFrozenRows(1);
  }
  if (tab.getLastRow() === 1) {
    tab.getRange(2, 1, 1, 7).setValues([['2027-01-10', '6:00 PM', '9:00 PM', 30, 5, 'Main stage', 'Y']]);
    tab.getRange('A2:A').setNumberFormat('ddd, mmm d, yyyy');
  }
  return tab;
}

// "6:30 PM", "18:30", "6pm" -> minutes after midnight
function minutes_(s) {
  var m = String(s || '').trim().toLowerCase().match(/^(\d{1,2})(?::(\d{2}))?(?::\d{2})?\s*(am|pm|a|p)?/);
  if (!m) return null;
  var h = Number(m[1]), min = Number(m[2] || 0), ap = m[3];
  if (ap && ap[0] === 'p' && h < 12) h += 12;
  if (ap && ap[0] === 'a' && h === 12) h = 0;
  return h * 60 + min;
}
function clock_(m) {
  var h = Math.floor(m / 60), mm = m % 60;
  return ((h % 12) || 12) + ':' + pad_(mm) + (h < 12 ? ' AM' : ' PM');
}
function niceDate_(iso, tz) {
  var d = new Date(iso + 'T12:00:00');
  return isNaN(d) ? iso : Utilities.formatDate(d, tz, 'EEE, MMM d');
}
function pad_(n) { return (n < 10 ? '0' : '') + n; }

// Writes a "Schedule" tab in each open show's sheet: every slot, in order, with who is booked.
// Bookings whose time is no longer offered (after you shrink or change a block) are listed at the end.
function refreshSchedules() {
  var done = [];
  showRows_().filter(function (r) { return yes_(r[C.open]); }).forEach(function (r) {
    var ss = SpreadsheetApp.openById(r[C.sheetId]);
    var slots = buildSlots_(ss);
    var who = {};
    rows_(ss, 'Signups').forEach(function (s) {
      if (!s[8] || /cancel/i.test(String(s[15]))) return;
      var sid = currentSlotId_(slots, s[8]);
      (who[sid] = who[sid] || []).push({ name: s[1] + ' ' + s[2], email: s[3], phone: s[4], roles: s[7], label: s[9], conflicts: s[12] });
    });
    var out = [['Date', 'Time', 'Location', 'Actor', 'Email', 'Phone', 'Roles', 'Schedule conflicts']];
    var seen = {};
    slots.forEach(function (sl) {
      seen[sl.id] = true;
      var list = who[sl.id] || [];
      if (!list.length) out.push([niceDate_(sl.date, ss.getSpreadsheetTimeZone()), sl.start, sl.location, '(open)', '', '', '', '']);
      list.forEach(function (a) { out.push([niceDate_(sl.date, ss.getSpreadsheetTimeZone()), sl.start, sl.location, a.name, a.email, a.phone, a.roles, a.conflicts]); });
    });
    Object.keys(who).filter(function (id) { return !seen[id]; }).forEach(function (id) {
      who[id].forEach(function (a) { out.push(['NOT OFFERED ANYMORE', a.label, '', a.name, a.email, a.phone, a.roles, a.conflicts]); });
    });
    var tab = ss.getSheetByName('Schedule') || ss.insertSheet('Schedule');
    tab.clear();
    tab.getRange(1, 1, out.length, 8).setValues(out);
    tab.getRange(1, 1, 1, 8).setFontWeight('bold');
    tab.setColumnWidth(8, 420); tab.getRange('H:H').setWrap(true);
    tab.setFrozenRows(1);
    done.push(String(r[C.title]));
  });
  SpreadsheetApp.getUi().alert(done.length ? 'Updated the Schedule tab for: ' + done.join(', ') : 'No open shows.');
}

/* ================= helpers ================= */

function showRows_() {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHOWS_TAB);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, SHOWS_HEADERS.length).getValues();
}

function getShow_(id) {
  var r = showRows_().filter(function (row) { return String(row[C.id]) === String(id || ''); })[0];
  if (!r || !r[C.sheetId]) throw new Error('Show not found.');
  return { id: String(r[C.id]), title: String(r[C.title]), open: yes_(r[C.open]),
           sheetId: r[C.sheetId], sidesId: r[C.sidesId], headshotsId: r[C.headshotsId], resumesId: r[C.resumesId] };
}

function saveFile_(f, folderId, baseName) {
  if (!f || !f.data) return '';
  var bytes = Utilities.base64Decode(f.data);
  if (bytes.length > MAX_FILE_BYTES) throw new Error('Each file must be under 5 MB.');
  var allowed = /^(image\/(jpeg|png|webp|heic)|application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document)$/;
  if (!allowed.test(f.type || '')) throw new Error('Files must be JPG, PNG, PDF or Word.');
  var ext = (String(f.name || '').match(/\.[A-Za-z0-9]{1,5}$/) || [''])[0];
  return DriveApp.getFolderById(folderId).createFile(Utilities.newBlob(bytes, f.type, baseName + ext)).getUrl();
}

function ensureShared_(file) {
  try {
    var a = file.getSharingAccess();
    if (a !== DriveApp.Access.ANYONE_WITH_LINK && a !== DriveApp.Access.ANYONE) {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    }
  } catch (e) { /* org policy may block public links */ }
}

function getRootFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('ROOT_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  // Make the Auditions folder next to this control sheet (works in a shared drive too).
  var parents = DriveApp.getFileById(SpreadsheetApp.getActiveSpreadsheet().getId()).getParents();
  var folder = (parents.hasNext() ? parents.next() : DriveApp.getRootFolder()).createFolder('Auditions');
  props.setProperty('ROOT_FOLDER_ID', folder.getId());
  return folder;
}

function getSettings_(ss) {
  var out = {};
  rows_(ss, 'Settings').forEach(function (r) { if (r[0]) out[String(r[0]).trim()] = r[1]; });
  return out;
}

function rows_(ss, name) {
  var sh = ss.getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, sh.getLastColumn()).getValues();
}

function slug_(t) {
  return String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'show';
}

function yes_(v) { return /^(y|yes|true|1)$/i.test(String(v).trim()); }
function s_(v) { return String(v == null ? '' : v).slice(0, 2000).replace(/^[=+\-@]/, "'$&"); }
function clean_(v) { return String(v || '').replace(/[^\w-]/g, '').slice(0, 40) || 'actor'; }
