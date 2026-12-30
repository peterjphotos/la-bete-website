/* La Bête audition signup page (static version, v20).
 * Same features as the Google version: roles and sides, audition time picker,
 * conflict calendar, questions, uploads, and the private manage link.
 * The Google script stays the back end (sheet, Drive, emails). */


// Shared helpers. The page talks to the Google script (Code.gs) through its web address,
// set in config.js. With no address set (or ?demo=1 in the link) it runs in DEMO mode with sample data.
var QS = new URLSearchParams(location.search);
var CFG = window.AUDITION_CONFIG || {};
var API_URL = CFG.apiUrl || "";
var DEMO = !API_URL || QS.get("demo") === "1";
// Keeps ?env=test on links this page makes, so a test visit stays on the TEST script.
var ENV_QS = QS.get("env") === "test" ? "&env=test" : "";

// Calls a function in Code.gs, e.g. run("getPageData", "streetcar").
// Sent as plain text so the browser makes one simple request (no CORS preflight);
// the script answers with JSON. Works inside Instagram's and Facebook's browsers.
function run(fn) {
  var args = Array.prototype.slice.call(arguments, 1);
  return fetch(API_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action: fn, args: args }),
    redirect: "follow"
  }).then(function (r) {
    if (!r.ok) throw new Error("The audition server didn't answer (" + r.status + "). Please try again.");
    return r.text();
  }).then(function (t) {
    try { return JSON.parse(t); }
    catch (e) { throw new Error("The audition server sent an unexpected answer. Please try again in a minute."); }
  }, function (e) {
    if (e && /server/.test(e.message)) throw e;
    throw new Error("Couldn't reach the audition server. Check your connection and try again.");
  });
}
var $ = function (id) { return document.getElementById(id); };
function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
}

function safeUrl(u) {
  return /^(https?:\/\/|#)/i.test(u || "") ? u : "#";
}

function fmtDay(iso) {
  var d = new Date(iso + "T12:00:00");
  if (isNaN(d)) return iso;
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}


function radio(name) {
  var c = document.querySelector('input[name="' + name + '"]:checked');
  return c ? c.value : "";
}


document.addEventListener("DOMContentLoaded", function () {
  var b = $("demo-banner");
  if (!b) return;
  if (DEMO) b.hidden = false;
  else if (CFG.env === "dev") { b.textContent = "Test site: signups go to the TEST sheet, not the real one."; b.hidden = false; }
});

/* ---------- production conflict calendar ---------- */

// Production calendar: months drawn from the sheet; actor-called dates are tappable.
var PC_CLASS = { "Rehearsal": "t-reh", "Tech": "t-tech", "Dress": "t-tech", "Performance": "t-perf", "Dry tech": "t-dry" };
var pcMarks = {};

function drawProdCal(items) {
  pcMarks = {};
  var by = {}, months = [], types = [];
  items.forEach(function (it) {
    by[it.date] = it;
    var k = it.date.slice(0, 7);
    if (months.indexOf(k) === -1) months.push(k);
    if (types.indexOf(it.type) === -1) types.push(it.type);
  });
  $("pc-legend").innerHTML = types.map(function (t) {
    return '<span><i class="' + (PC_CLASS[t] || "t-other") + '"></i>' + esc(t) + (t === "Dry tech" ? " (no actors)" : "") + "</span>";
  }).join("");
  $("pc-months").innerHTML = months.map(function (k) {
    var y = +k.slice(0, 4), mo = +k.slice(5, 7) - 1;
    var first = new Date(y, mo, 1), n = new Date(y, mo + 1, 0).getDate();
    var h = '<div class="pc-month"><div class="pc-title">' + esc(first.toLocaleDateString(undefined, { month: "long", year: "numeric" })) + '</div><div class="pc-grid">';
    "SMTWTFS".split("").forEach(function (d) { h += '<div class="pc-dow">' + d + "</div>"; });
    for (var i = 0; i < first.getDay(); i++) h += "<div></div>";
    for (var d = 1; d <= n; d++) {
      var iso = k + "-" + (d < 10 ? "0" : "") + d, it = by[iso];
      if (!it) { h += '<div class="pc-day">' + d + "</div>"; continue; }
      var tip = it.type + (it.time ? ", " + it.time : "") + (it.note ? " (" + it.note + ")" : "");
      if (it.type === "Dry tech") { h += '<div class="pc-day t-dry" title="' + esc(tip) + '">' + d + "</div>"; continue; }
      h += '<button type="button" class="pc-day ' + (PC_CLASS[it.type] || "t-other") + '" data-pc="' + iso + '" title="' + esc(tip) + '">' + d + "</button>";
    }
    return h + "</div></div>";
  }).join("");
  Array.prototype.forEach.call($("pc-months").querySelectorAll("[data-pc]"), function (b) {
    b.addEventListener("click", function (ev) { ev.stopPropagation(); openPcMenu(b); });
  });
  pcBy = by;
  drawPcList();
}
var pcBy = {};
var PC_LABEL = { late: "Late", early: "Leave early", absent: "Absent" };

function pcDate(k) {
  return new Date(k + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

function closePcMenu() { var m = document.querySelector(".pc-menu"); if (m) m.remove(); }
document.addEventListener("click", function (e) { if (!e.target.closest(".pc-menu")) closePcMenu(); });
document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePcMenu(); });

function openPcMenu(btn) {
  closePcMenu();
  var k = btn.getAttribute("data-pc"), it = pcBy[k], cur = pcMarks[k] || "";
  var m = document.createElement("div");
  m.className = "pc-menu";
  m.innerHTML = "<p>" + esc(pcDate(k)) + "<small>" + esc(it.type + (it.time ? ", " + it.time : "")) + "</small></p>" +
    ["late", "early", "absent"].map(function (v) {
      return '<button type="button" data-v="' + v + '" class="' + (cur === v ? "on" : "") + '">' +
        { late: "🕐 I'll be late", early: "🚪 I'll leave early", absent: "✖ I'll be absent" }[v] + "</button>";
    }).join("") + (cur ? '<button type="button" data-v="" class="clear">Clear this date</button>' : "");
  document.body.appendChild(m);
  var r = btn.getBoundingClientRect();
  var left = Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - m.offsetWidth - 8);
  m.style.left = Math.max(8, left) + "px";
  m.style.top = (window.scrollY + r.bottom + 6) + "px";
  Array.prototype.forEach.call(m.querySelectorAll("button"), function (o) {
    o.addEventListener("click", function (ev) {
      ev.stopPropagation();
      setPcMark(k, o.getAttribute("data-v"));
      closePcMenu();
    });
  });
}

function setPcMark(k, v) {
  if (v) pcMarks[k] = v; else delete pcMarks[k];
  if (v) {
    var yes = document.querySelector('input[name="hasConflicts"][value="Yes"]');
    if (yes && !yes.checked) { yes.checked = true; yes.closest(".yn").classList.remove("invalid"); }
  }
  var b = $("pc-months").querySelector('[data-pc="' + k + '"]');
  if (b) ["late", "early", "absent"].forEach(function (x) { b.classList.toggle("m-" + x, v === x); });
  drawPcList();
}

function drawPcList() {
  var keys = Object.keys(pcMarks).sort();
  $("pc-list").innerHTML = keys.map(function (k) {
    return "<li><span>" + esc(pcDate(k)) + " · " + esc(pcBy[k].type) + ' · <b class="pc-k-' + pcMarks[k] + '">' +
      PC_LABEL[pcMarks[k]] + '</b></span><button type="button" class="x" data-x="' + k + '" aria-label="Remove">✕</button></li>';
  }).join("");
  $("pc-empty").hidden = keys.length > 0;
  Array.prototype.forEach.call($("pc-list").querySelectorAll("[data-x]"), function (x) {
    x.addEventListener("click", function () { setPcMark(x.getAttribute("data-x"), ""); });
  });
}

// The same text is shown to the actor and saved to the Signups sheet.
function grid(kind) {
  return Object.keys(pcMarks).sort().filter(function (k) { return pcMarks[k] === kind; }).map(function (k) {
    return pcDate(k) + " (" + pcBy[k].type + ")";
  }).join("; ");
}

function conflictText() {
  if (radio("hasConflicts") !== "Yes") return radio("hasConflicts") === "No" ? "None" : "";
  return Object.keys(pcMarks).sort().map(function (k) {
    return pcDate(k) + " (" + pcBy[k].type + "): " + PC_LABEL[pcMarks[k]];
  }).join("; ");
}


/* ---------- signup and manage page ---------- */

(function () {
  "use strict";

  // ?show=SHOW-ID picks a show; ?manage=KEY is the actor's private link from the confirmation email.
  var SHOW = (QS.get("show") || "").replace(/[^\w-]/g, "").slice(0, 60);
  var MANAGE = (QS.get("manage") || "").replace(/[^a-f0-9]/g, "").slice(0, 64);
  var MAX_BYTES = 5 * 1024 * 1024;

  // Sample data shown only in demo mode (before the backend is connected).
  var DEMO_SHOWS = [
    { id: "la-bete-2027", title: "La Bête (sample)" },
    { id: "spring-rep-2027", title: "Spring Rep: La Bête + The Misanthrope (sample)" }
  ];
  var DEMO_SLOTS = [
    { id: "S1", date: "2027-01-10", start: "6:00 PM", end: "6:15 PM", location: "Main stage", remaining: 5 },
    { id: "S2", date: "2027-01-10", start: "6:15 PM", end: "6:30 PM", location: "Main stage", remaining: 5 },
    { id: "S3", date: "2027-01-10", start: "6:30 PM", end: "6:45 PM", location: "Main stage", remaining: 5 },
    { id: "S4", date: "2027-01-11", start: "10:00 AM", end: "10:15 AM", location: "Rehearsal room", remaining: 5 },
    { id: "S5", date: "2027-01-11", start: "10:15 AM", end: "10:30 AM", location: "Rehearsal room", remaining: 5 }
  ];
  var LB = [
    { production: "La Bête", name: "Elomire", breakdown: "Male, 35-55", description: "Leader of the troupe. Principled, proud, allergic to fools.", sides: ["Elomire - Valere"] },
    { production: "La Bête", name: "Valere", breakdown: "Male, 30-50", description: "A street clown with a gift for endless talk, and the play's comic engine. His opening monologue runs nearly half an hour in rhymed couplets, so we're looking for an actor with stamina, precise verse technique, and fearless physical comedy.\n\nValere should be infuriating and irresistible at the same time: the audience has to enjoy him even while Elomire can't stand him. Strong improv skills are a plus.", sides: ["Valere monologue", "Elomire - Valere"] },
    { production: "La Bête", name: "Prince Conti", breakdown: "Any gender, 40-60", description: "The patron. Charming, capricious, holds all the power.", sides: ["Conti"] },
    { production: "La Bête", name: "Dorine", breakdown: "Female, 20-40", description: "The troupe's servant, who can only speak in rhyming one-syllable words.", sides: [] }
  ];
  var DEMO_DATA = {
    "la-bete-2027": {
      ok: true, title: "La Bête (sample)", open: true, slots: DEMO_SLOTS, roles: LB,
      casting: "La Bête Productions is committed to inclusive casting. We strongly encourage People of Color and Indigenous actors to audition. Unless otherwise noted, roles are open to all ethnicities.",
      compensation: "All actors and crew will receive a stipend.",
      callbackDates: "Friday, January 15 or Saturday, January 16, 10am-4pm",
      perfNote: "NO ABSENCES will be permitted during tech/dress rehearsals or performances. Performances will be July 30 - August 16.",
      rolesNote: "Prepare one side from the audition sides packet for the role you're most interested in. You don't need to memorize it.",
      sidesLink: "https://example.com/sides.pdf", sidesLinkLabel: "Download the audition sides (PDF)",
      rehearsalNote: "Rehearsals are Sunday-Thursday from June 14 - July 29, 6:30pm-10pm (until 11 on tech week). July 19 is a long day, 1-9pm.",
      calendar: (function () {
        var out = [], add = function (from, to, days, type, time) {
          for (var d = new Date(from + "T12:00:00"); d <= new Date(to + "T12:00:00"); d.setDate(d.getDate() + 1)) {
            if (days.indexOf(d.getDay()) === -1) continue;
            out.push({ date: d.toISOString().slice(0, 10), type: type, time: time, note: "" });
          }
        };
        add("2027-01-03", "2027-02-04", [0, 1, 2, 3, 4], "Rehearsal", "6:30-10pm");
        add("2027-02-05", "2027-02-06", [5, 6], "Dry tech", "");
        add("2027-02-07", "2027-02-17", [0, 1, 2, 3, 4], "Tech", "6:30-11pm");
        add("2027-02-18", "2027-03-07", [4, 5, 6, 0], "Performance", "Call 6:30pm");
        return out;
      })(),
      intro: "Auditions are open! Read about the roles, download a side, and book a time. (Sample text: edit it in the show's Settings tab.)",
      sides: [
        { title: "Character breakdown", url: "#" },
        { title: "Conti", url: "#" },
        { title: "Elomire - Valere", url: "#" },
        { title: "Valere monologue", url: "#" }
      ]
    },
    "spring-rep-2027": {
      ok: true, title: "Spring Rep: La Bête + The Misanthrope (sample)", open: true, slots: DEMO_SLOTS,
      intro: "One audition for both shows in rep. Tell us which roles interest you. (Sample data.)",
      roles: LB.slice(0, 2).concat([
        { production: "The Misanthrope", name: "Alceste", breakdown: "Male, 30-50", description: "Hates hypocrisy, loves someone who embodies it.", sides: ["Alceste - Philinte"] },
        { production: "The Misanthrope", name: "Célimène", breakdown: "Female, 20-35", description: "Witty, admired, and a little dangerous.", sides: [] }
      ]),
      sides: [
        { title: "Alceste - Philinte", url: "#" },
        { title: "Elomire - Valere", url: "#" },
        { title: "Valere monologue", url: "#" }
      ]
    }
  };

  var form = $("form");

  function api(showId) {
    if (DEMO) {
      if (!showId) return Promise.resolve({ ok: true, shows: DEMO_SHOWS });
      return Promise.resolve(DEMO_DATA[showId] || { ok: false, error: "Show not found." });
    }
    return run("getPageData", showId || "");
  }

  function load() { return api(SHOW); }

  function renderShowList(shows) {
    $("loading").hidden = true;
    $("intro").textContent = shows.length ? "Choose a show to see roles, sides and audition times." : "There are no open auditions right now. Check back soon.";
    $("show-title").textContent = "Auditions";
    document.querySelector(".steps").hidden = true;
    $("show-list").innerHTML = shows.map(function (s) {
      return '<li><strong>' + esc(s.title) + '</strong><a class="btn-link" href="#" data-show="' + esc(s.id) + '">Sign up</a></li>';
    }).join("");
    Array.prototype.forEach.call($("show-list").querySelectorAll("a[data-show]"), function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        SHOW = a.getAttribute("data-show");
        try { history.replaceState(null, "", "?show=" + encodeURIComponent(SHOW) + ENV_QS); } catch (e2) {}
        $("shows").hidden = true;
        $("loading").hidden = false;
        document.querySelector(".steps").hidden = false;
        load().then(function (d) { if (!d.ok) throw new Error(d.error); render(d); }).catch(loadFailed);
        window.scrollTo(0, 0);
      });
    });
    $("shows").hidden = !shows.length;
  }

  function render(data) {
    $("loading").hidden = true;
    document.title = data.title + " Auditions";
    $("show-title").textContent = data.title;
    $("intro").textContent = data.intro;

    var sideByTitle = {};
    data.sides.forEach(function (s) { sideByTitle[s.title] = s; });

    // Line under "Roles" + the sides packet button (Settings: Roles note, Sides link, Sides link label)
    if (data.rolesNote) $("roles-note").textContent = data.rolesNote;
    var sl = safeUrl(data.sidesLink || "");
    $("roles-sides").innerHTML = sl ? '<a class="side-btn big" href="' + esc(sl) + '" target="_blank" rel="noopener">\u2B07 ' +
      esc(data.sidesLinkLabel || "Download the audition sides (PDF)") + "</a>" : "";
    $("roles-sides").hidden = !sl;

    // Roles, grouped by production when one audition covers several shows
    var prods = [];
    data.roles.forEach(function (r) { if (prods.indexOf(r.production || "") === -1) prods.push(r.production || ""); });
    var multi = prods.length > 1;
    // A side goes with a role if it's listed in the role's Sides column, or if the
    // file name contains the role's name (e.g. "Valere monologue.pdf", "Elomire - Valere.pdf").
    var used = {};
    if (data.sidesLinkTitle) used[data.sidesLinkTitle] = 1; // the packet is already linked at the top
    var sidesFor = function (r) {
      var out = [], seen = {};
      var add = function (title, url) { var k = title + "|" + url; if (!seen[k]) { seen[k] = 1; out.push({ title: title, url: url }); } };
      (r.sides || []).forEach(function (t, i) {
        if (sideByTitle[t]) { add(t, sideByTitle[t].url); used[t] = 1; }
        else if (/^https?:\/\//i.test(t)) add("Side " + (i + 1), t);
      });
      var name = r.name.toLowerCase();
      data.sides.forEach(function (sd) {
        var re = new RegExp("(^|[^\\p{L}])" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}])", "iu");
        if (re.test(sd.title)) { add(sd.title, sd.url); used[sd.title] = 1; }
      });
      return out;
    };
    var card = function (r) {
      var sd = sidesFor(r);
      var links = sd.map(function (x) {
        return '<a class="side-btn" href="' + esc(safeUrl(x.url)) + '" target="_blank" rel="noopener">⬇ ' + esc(x.title) + "</a>";
      }).join("");
      return '<article class="card"><h3>' + esc(r.name) + "</h3>" +
        (r.breakdown ? '<p class="breakdown">' + esc(r.breakdown) + "</p>" : "") +
        (r.description ? '<p class="desc">' + esc(r.description) + "</p>" : "") +
        (links ? '<div class="side-links"><span>Sides</span>' + links + "</div>" : "") + "</article>";
    };
    $("role-list").innerHTML = prods.map(function (p) {
      var rs = data.roles.filter(function (r) { return (r.production || "") === p; });
      return (multi ? '<h3 class="prod">' + esc(p) + "</h3>" : "") + '<div class="cards">' + rs.map(card).join("") + "</div>";
    }).join("") || '<p class="muted">Roles will be posted soon.</p>';
    $("roles").hidden = false;

    // Other downloads: files not attached to any role (e.g. a character breakdown)
    var others = data.sides.filter(function (x) { return !used[x.title]; });
    $("side-list").innerHTML = others.map(function (x) {
      return "<li><div><strong>" + esc(x.title) + "</strong></div>" +
        '<a class="btn-link" href="' + esc(safeUrl(x.url)) + '" target="_blank" rel="noopener" download>Download</a></li>';
    }).join("");
    $("sides").hidden = !others.length;
    var navSides = document.querySelector('.steps a[href="#sides"]');
    if (navSides) navSides.hidden = !others.length;

    // Role checkboxes
    $("role-checks").innerHTML = data.roles.map(function (r) {
      var v = multi ? r.name + " (" + r.production + ")" : r.name;
      return '<label><input type="checkbox" name="roles" value="' + esc(v) + '"> ' + esc(v) + "</label>";
    }).join("");
    var allBtn = $("roles-all");
    var boxes = function () { return form.querySelectorAll('input[name="roles"]'); };
    var syncAll = function () {
      var all = Array.prototype.every.call(boxes(), function (c) { return c.checked; });
      allBtn.textContent = all && boxes().length ? "Clear all roles" : "Select all roles";
    };
    allBtn.hidden = !data.roles.length;
    allBtn.onclick = function () {
      var all = Array.prototype.every.call(boxes(), function (c) { return c.checked; });
      Array.prototype.forEach.call(boxes(), function (c) { c.checked = !all; });
      syncAll();
    };
    $("role-checks").onchange = syncAll;
    syncAll();

    renderSlots(data.slots);
    renderExtras(data);

    $("signup").hidden = false;
    if (!data.open) {
      $("closed").hidden = false;
      form.hidden = true;
    }
  }

  // Calendar: month grid, days with open times are clickable; picking a day lists its times.
  var cal = { byDay: {}, months: [], m: 0, day: "" };

  function renderSlots(slots) {
    cal.byDay = {};
    slots.forEach(function (s) { (cal.byDay[s.date] = cal.byDay[s.date] || []).push(s); });
    var days = Object.keys(cal.byDay).sort();
    cal.months = [];
    days.forEach(function (d) { var k = d.slice(0, 7); if (cal.months.indexOf(k) === -1) cal.months.push(k); });
    if (cal.day && !cal.byDay[cal.day]) cal.day = "";
    cal.m = Math.max(0, cal.months.indexOf((cal.day || days[0] || "").slice(0, 7)));
    form.setAttribute("data-has-slots", days.length ? "1" : "");
    $("no-slots").hidden = days.length > 0;
    $("slot-instr").hidden = !days.length;
    drawCal();
  }

  function drawCal() {
    var box = $("slot-picker");
    if (!cal.months.length) { box.innerHTML = ""; return; }
    var ym = cal.months[cal.m].split("-"), y = +ym[0], mo = +ym[1] - 1;
    var first = new Date(y, mo, 1), daysIn = new Date(y, mo + 1, 0).getDate();
    var title = first.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    var html = '<div class="cal"><div class="cal-head">' +
      '<button type="button" class="cal-nav" data-nav="-1"' + (cal.m === 0 ? " disabled" : "") + ' aria-label="Previous month">‹</button>' +
      "<strong>" + esc(title) + "</strong>" +
      '<button type="button" class="cal-nav" data-nav="1"' + (cal.m >= cal.months.length - 1 ? " disabled" : "") + ' aria-label="Next month">›</button></div>' +
      '<div class="cal-grid">';
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(function (d) { html += '<div class="cal-dow">' + d + "</div>"; });
    for (var i = 0; i < first.getDay(); i++) html += "<div></div>";
    for (var d = 1; d <= daysIn; d++) {
      var iso = y + "-" + (mo < 9 ? "0" : "") + (mo + 1) + "-" + (d < 10 ? "0" : "") + d;
      var open = cal.byDay[iso];
      if (open) {
        var spots = open.reduce(function (n, s) { return n + (s.remaining || 1); }, 0);
        html += '<button type="button" class="cal-day open' + (cal.day === iso ? " sel" : "") + '" data-day="' + iso + '">' +
          d + "<small>" + spots + (spots === 1 ? " spot" : " spots") + "</small></button>";
      } else {
        html += '<div class="cal-day">' + d + "</div>";
      }
    }
    html += "</div></div>";
    if (cal.day) {
      html += '<div class="day"><h4>Times on ' + esc(fmtDay(cal.day)) + ' <span class="muted small">(choose one)</span></h4><div class="slots">' +
        cal.byDay[cal.day].map(function (s) {
          var left = s.remaining > 1 ? " · " + s.remaining + " spots left" : s.remaining === 1 ? " · 1 spot left" : "";
          return '<label class="slot"><input type="radio" name="slotId" value="' + esc(s.id) + '"> ' +
            esc(s.start) + "<small>" + esc((s.location || "") + left).replace(/^ · /, "") + "</small></label>";
        }).join("") + "</div></div>";
    } else {
      html += '<p class="muted">Times will appear here after you tap a date.</p>';
    }
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll("[data-nav]"), function (b) {
      b.addEventListener("click", function () { cal.m += +b.getAttribute("data-nav"); drawCal(); });
    });
    Array.prototype.forEach.call(box.querySelectorAll("[data-day]"), function (b) {
      b.addEventListener("click", function () { cal.day = b.getAttribute("data-day"); drawCal(); });
    });
  }

  function renderExtras(data) {
    var ci = [data.casting, data.compensation ? "Compensation: " + data.compensation : ""].filter(Boolean);
    $("casting-info").innerHTML = ci.map(function (t) { return "<p>" + esc(t) + "</p>"; }).join("");
    $("casting-info").hidden = !ci.length;

    Array.prototype.forEach.call(form.querySelectorAll(".yn"), function (row) {
      var q = row.getAttribute("data-q");
      if (row.querySelector(".opts")) return;
      var choices = q === "local" ? ["Yes", "No", "No, but I have local housing"] : ["Yes", "No"];
      row.insertAdjacentHTML("beforeend", '<div class="opts">' + choices.map(function (v) {
        return '<label class="slot"><input type="radio" name="' + q + '" value="' + v + '"> ' + v + "</label>";
      }).join("") + "</div>");
      row.addEventListener("change", function () { row.classList.remove("invalid"); });
    });

    var cal2 = data.calendar || [];
    // Callback dates: shown as-is once filled in; while the Settings cell still has a [placeholder], say "to be announced".
    var cb = String(data.callbackDates || "").trim();
    $("callback-note").innerHTML = cb ? "<b>Callbacks:</b> " + (/\[[^\]]*\]/.test(cb) ? "dates to be announced." : esc(cb)) : "";
    $("callback-note").hidden = !cb;
    $("perf-note").textContent = data.perfNote || "";
    $("perf-note").hidden = !data.perfNote;
    var imgs = data.scheduleImages || [];
    $("sched-imgs").innerHTML = imgs.map(function (im) {
      return '<img src="' + esc(im.src) + '" alt="' + esc(im.name) + '">';
    }).join("");
    $("reh-note").textContent = data.rehearsalNote || "";
    $("reh-note").hidden = !data.rehearsalNote;
    var showAvail = !!(data.perfNote || cal2.length || imgs.length);
    $("availability").hidden = !showAvail;
    form.setAttribute("data-avail", showAvail ? "1" : "");
    $("reh-block").hidden = !cal2.length;
    form.setAttribute("data-cal", cal2.length ? "1" : "");
    drawProdCal(cal2);
    // Calendar is always visible. Marking a date answers Yes; answering No clears the marks.
    form.querySelector('.yn[data-q="hasConflicts"]').addEventListener("change", function () {
      if (radio("hasConflicts") === "No") Object.keys(pcMarks).forEach(function (k) { setPcMark(k, ""); });
    });
  }

  // Photos are shrunk on the phone (longest side 1600 px, JPEG) before upload, so big
  // camera pictures upload fast and stay under the 5 MB limit. Other files go as they are.
  var MAX_SIDE = 1600;
  function shrinkImage(f) {
    if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(f.type || "") || !window.HTMLCanvasElement) return Promise.resolve(null);
    return new Promise(function (done) {
      var url = URL.createObjectURL(f), img = new Image(), finished = false;
      var resolve = function (v) { if (!finished) { finished = true; done(v); } };
      setTimeout(function () { resolve(null); }, 8000); // some phones never finish decoding: send the original
      img.onload = function () {
        try {
          var w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, MAX_SIDE / Math.max(w, h));
          var cv = document.createElement("canvas");
          cv.width = Math.round(w * k); cv.height = Math.round(h * k);
          var cx = cv.getContext("2d");
          cx.fillStyle = "#fff"; cx.fillRect(0, 0, cv.width, cv.height); // PNGs with no background
          cx.drawImage(img, 0, 0, cv.width, cv.height);
          var data = cv.toDataURL("image/jpeg", 0.85).split(",")[1];
          URL.revokeObjectURL(url);
          // Keep the original if shrinking didn't help (already small)
          if (!data || data.length * 0.75 >= f.size && /jpe?g/i.test(f.type)) return resolve(null);
          resolve({ name: f.name.replace(/\.[^.]+$/, "") + ".jpg", type: "image/jpeg", data: data });
        } catch (e) { URL.revokeObjectURL(url); resolve(null); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  function readFile(input) {
    var f = input.files && input.files[0];
    if (!f) return Promise.resolve(null);
    return shrinkImage(f).then(function (small) {
      if (small) return small;
      return readRaw(f);
    });
  }

  function readRaw(f) {
    if (f.size > MAX_BYTES) return Promise.reject(new Error(f.name + " is larger than 5 MB. Please use a smaller file."));
    return new Promise(function (resolve, reject) {
      var rd = new FileReader();
      rd.onload = function () {
        resolve({ name: f.name, type: f.type, data: String(rd.result).split(",")[1] });
      };
      rd.onerror = function () { reject(new Error("Couldn't read " + f.name)); };
      rd.readAsDataURL(f);
    });
  }

  function showError(msg) {
    $("form-error").textContent = msg;
    $("form-error").hidden = !msg;
  }

  function validate() {
    if (MANAGE) {
      if (radio("hasConflicts") === "Yes" && !Object.keys(pcMarks).length) return "You said you have schedule conflicts: tap those dates on the calendar (or change your answer to No).";
      return "";
    }
    var bad = [];
    ["firstName", "lastName", "email", "phone"].forEach(function (n) {
      var el = form.elements[n];
      var ok = el.value.trim() && (n !== "email" || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(el.value));
      el.classList.toggle("invalid", !ok);
      if (!ok) bad.push(el);
    });
    if (bad.length) { bad[0].focus(); return "Please fill in your name, a valid email, and your phone number."; }
    var qs = ["local", "anyRole", "understudy", "crew"];
    if (form.getAttribute("data-avail")) qs.push("availableAll");
    if (form.getAttribute("data-cal")) qs.push("hasConflicts");
    var missing = qs.filter(function (q) {
      var row = form.querySelector('.yn[data-q="' + q + '"]');
      var miss = !radio(q);
      row.classList.toggle("invalid", miss);
      return miss;
    });
    if (missing.length) return "Please answer the questions marked in red.";
    if (radio("hasConflicts") === "Yes" && !Object.keys(pcMarks).length) {
      $("pc-wrap").scrollIntoView({ behavior: "smooth", block: "center" });
      return "You said you have schedule conflicts: tap those dates on the calendar (or change your answer to No).";
    }
    var hasSlots = !!form.getAttribute("data-has-slots");
    if (hasSlots && !form.querySelector('input[name="slotId"]:checked')) {
      return "Please pick an audition time.";
    }
    return "";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var err = validate();
    showError(err);
    if (err) return;

    var btn = $("submit");
    btn.disabled = true;
    btn.textContent = "Sending… (uploads can take a minute)";

    var fd = form.elements;
    Promise.all([readFile(fd.headshot), readFile(fd.resume)]).then(function (files) {
      var checked = form.querySelector('input[name="slotId"]:checked');
      var payload = {
        show: SHOW,
        firstName: fd.firstName.value.trim(),
        lastName: fd.lastName.value.trim(),
        email: fd.email.value.trim(),
        phone: fd.phone.value.trim(),
        pronouns: fd.pronouns.value.trim(),
        ageRange: fd.ageRange.value.trim(),
        union: fd.union.value,
        roles: Array.prototype.map.call(form.querySelectorAll('input[name="roles"]:checked'), function (c) { return c.value; }),
        slotId: checked ? checked.value : "",
        notes: fd.notes.value.trim(),
        conflicts: conflictText(),
        local: radio("local"),
        anyRole: radio("anyRole"),
        understudy: radio("understudy"),
        crew: radio("crew"),
        availableAll: radio("availableAll"),
        availableNote: fd.availableNote.value.trim(),
        lateEarly: [grid("late") && "Late: " + grid("late"), grid("early") && "Leave early: " + grid("early")].filter(Boolean).join(" | "),
        absent: grid("absent"),
        marks: pcMarks,
        website: fd.website.value,
        headshot: files[0],
        resume: files[1]
      };

      if (MANAGE) {
        var upd = { slotId: payload.slotId, availableAll: payload.availableAll, availableNote: payload.availableNote,
                    conflicts: payload.conflicts, lateEarly: payload.lateEarly, absent: payload.absent, marks: pcMarks };
        if (DEMO) return { ok: true, slot: payload.slotId || "unchanged" };
        return run("updateBooking", MANAGE, upd);
      }
      if (DEMO) {
        var sl = checked && (cal.byDay[cal.day] || []).filter(function (x) { return x.id === checked.value; })[0];
        var label = sl ? fmtDay(sl.date) + ", " + sl.start : "";
        return new Promise(function (r) { setTimeout(function () { r({ ok: true, slot: label }); }, 700); });
      }
      return run("submitSignup", payload);
    }).then(function (res) {
      if (!res.ok) {
        if (res.slotTaken) load().then(function (d) { renderSlots(d.slots); });
        throw new Error(res.error || "Something went wrong.");
      }
      form.hidden = true;
      if (MANAGE) {
        $("success").querySelector("h3").textContent = "Changes saved";
        $("success-text").textContent = (res.slot ? "Your audition time is " + res.slot + ". " : "") + "We emailed you a copy.";
        $("success-more").textContent = "You can use the same link again to make more changes.";
      } else
      $("success-text").textContent = "Thanks, " + fd.firstName.value.trim() + "." +
        (res.slot ? " Your audition time is " + res.slot + "." : "");
      $("success").hidden = false;
      $("success").scrollIntoView({ behavior: "smooth", block: "center" });
    }).catch(function (e2) {
      showError(e2.message || "Something went wrong. Please try again.");
    }).then(function () {
      btn.disabled = false;
      btn.textContent = MANAGE ? "Save changes" : "Submit signup";
    });
  });

  if (MANAGE) { startManage(); return; }
  load().then(function (d) {
    if (!d.ok) throw new Error(d.error);
    if (d.shows) {
      if (d.shows.length === 1) { SHOW = d.shows[0].id; return load().then(render); }
      return renderShowList(d.shows);
    }
    render(d);
  }).catch(loadFailed);

  /* ---------- manage your audition (private link from the confirmation email) ---------- */
  function startManage() {
    document.body.classList.add("manage");
    var get = DEMO ? Promise.resolve(demoBooking()) : run("getBooking", MANAGE);
    get.then(function (d) {
      if (!d.ok) throw new Error(d.error);
      render(d);
      var bk = d.booking;
      $("signup").querySelector("h2").textContent = "Your audition";
      $("intro").textContent = "Change your time, update your schedule conflicts, or cancel.";
      var box = $("manage-box");
      box.hidden = false;
      if (bk.cancelled) {
        box.innerHTML = "<h3>" + esc(bk.firstName + " " + bk.lastName) + "</h3><p><b>This audition was cancelled.</b></p>" +
          '<p><a target="_top" href="' + esc(location.pathname + "?show=" + encodeURIComponent(d.show) + ENV_QS) + '">Sign up again</a></p>';
        form.hidden = true;
        return;
      }
      box.innerHTML = "<h3>" + esc(bk.firstName + " " + bk.lastName) + "</h3>" +
        "<p>Current audition time: <b>" + esc(bk.slot || "none yet") + "</b></p>" +
        (bk.locked ? '<p class="error">It\'s less than ' + bk.cutoffHours + " hours before your audition, so changes can't be made online. Please reply to your confirmation email. You can still cancel below.</p>"
                   : '<p class="muted small">To change your time, pick a new one below. Leave it alone to keep your current time. Changes are possible until ' + bk.cutoffHours + " hours before your audition.</p>");
      // prefill
      var setRadio = function (n, v) { var el = form.querySelector('input[name="' + n + '"][value="' + v + '"]'); if (el) el.checked = true; };
      if (bk.availableAll) setRadio("availableAll", bk.availableAll);
      form.elements.availableNote.value = bk.details || "";
      var marks = bk.marks || {};
      Object.keys(marks).forEach(function (k) { if (pcBy[k]) setPcMark(k, marks[k]); });
      setRadio("hasConflicts", Object.keys(marks).length ? "Yes" : (bk.conflicts === "None" ? "No" : ""));
      form.setAttribute("data-has-slots", "");
      var legend = form.querySelector("#slot-instr").parentNode.querySelector("legend");
      legend.textContent = "Change your audition time (optional)";
      $("submit").textContent = "Save changes";
      $("cancel-zone").hidden = false;
      if (bk.locked) {
        Array.prototype.forEach.call(form.querySelectorAll("fieldset"), function (f) { f.hidden = true; });
        $("submit").hidden = true;
      }
    }).catch(loadFailed);

    $("cancel-btn").onclick = function () { $("cancel-btn").hidden = true; $("cancel-confirm").hidden = false; };
    $("cancel-no").onclick = function () { $("cancel-btn").hidden = false; $("cancel-confirm").hidden = true; };
    $("cancel-yes").onclick = function () {
      $("cancel-yes").disabled = true;
      (DEMO ? Promise.resolve({ ok: true }) : run("cancelBooking", MANAGE)).then(function (r) {
        if (!r.ok) throw new Error(r.error);
        form.hidden = true;
        $("manage-box").innerHTML = "<h3>Your audition is cancelled</h3><p>Your spot has been released. We emailed you a confirmation. If you change your mind, you can sign up again.</p>";
        window.scrollTo(0, 0);
      }).catch(function (e) { showError(e.message); $("cancel-yes").disabled = false; });
    };
  }

  function demoBooking() {
    var d = JSON.parse(JSON.stringify(DEMO_DATA["la-bete-2027"]));
    d.calendar = DEMO_DATA["la-bete-2027"].calendar;
    d.show = "la-bete-2027";
    d.booking = { firstName: "Ann", lastName: "Lee", slot: "Sun, Jan 10, 6:30 PM @ Main stage", slotId: "S3", cancelled: false,
      availableAll: "No", details: "Can arrive 7:15 on Tuesdays", marks: { "2027-01-12": "late", "2027-01-20": "absent" },
      conflicts: "", locked: QS.get("locked") === "1", cutoffHours: 24 };
    return d;
  }

  function loadFailed(err) {
    $("loading").hidden = true;
    var msg = err && err.message ? String(err.message) : "";
    $("load-error").textContent = /closed|not found/i.test(msg) ? msg
      : "We couldn't load audition details. Please refresh the page." + (msg ? " (" + msg + ")" : "");
    $("load-error").hidden = false;
  }
})();
  