/* Show calendar. Reads every event from events.csv (one line per performance)
   and draws a month grid. To add an event, add a line to events.csv. */
(function () {
  var MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  var DEFAULT_COLOR = "#6b4a8c";
  var root = document.getElementById("showcal");
  if (!root) return;
  var gridEl = root.querySelector(".grid7"), titleEl = root.querySelector(".cal-title"),
      tabsEl = root.querySelector(".cal-tabs"), info = document.getElementById("dayinfo"),
      legendEl = document.querySelector(".legend");
  var now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Chicago" }));
  var today = iso(now.getFullYear(), now.getMonth(), now.getDate());
  var byDate = {}, view = null, minYear, maxYear, selected = null;

  function pad(n) { return String(n).padStart(2, "0"); }
  function iso(y, m, d) { return y + "-" + pad(m + 1) + "-" + pad(d); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function safeUrl(u) { return /^https?:\/\//i.test(u) ? u : ""; }
  function safeColor(c) { return /^#[0-9a-f]{3,8}$/i.test(c) ? c : DEFAULT_COLOR; }

  function parseCSV(text) {
    var rows = [], row = [], f = "", q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { row.push(f); f = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && text[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
      else f += ch;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function minutes(t) {
    var m = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m?\.?\s*$/i.exec(t || "");
    if (!m) return 24 * 60;
    var h = (+m[1]) % 12 + (/p/i.test(m[3]) ? 12 : 0);
    return h * 60 + (+(m[2] || 0));
  }

  function load(text) {
    var rows = parseCSV(text).filter(function (r) { return r.join("").trim() && !/^\s*#/.test(r[0]); });
    var head = rows.shift().map(function (h) { return h.trim().toLowerCase(); });
    var col = function (r, name) { var i = head.indexOf(name); return i < 0 ? "" : (r[i] || "").trim(); };
    var legend = {};
    rows.forEach(function (r) {
      var date = col(r, "date");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
      var title = col(r, "title") || "Event";
      var ev = { date: date, time: col(r, "time"), title: title, label: col(r, "label") || title,
                 url: safeUrl(col(r, "tickets")), color: safeColor(col(r, "color")) };
      ev.min = minutes(ev.time);
      ev.mat = ev.min >= 6 * 60 && ev.min < 17 * 60;
      (byDate[date] = byDate[date] || []).push(ev);
      if (!legend[title]) legend[title] = ev.color;
    });
    Object.keys(byDate).forEach(function (d) { byDate[d].sort(function (a, b) { return a.min - b.min; }); });
    var dates = Object.keys(byDate).sort();
    minYear = Math.min(now.getFullYear(), dates.length ? +dates[0].slice(0, 4) : now.getFullYear());
    maxYear = Math.max(now.getFullYear(), dates.length ? +dates[dates.length - 1].slice(0, 4) : now.getFullYear());
    legendEl.innerHTML = Object.keys(legend).map(function (t) {
      return '<span class="key" style="--show:' + legend[t] + '"><i></i>' + esc(t) + "</span>";
    }).join("");
    var next = dates.filter(function (d) { return d >= today; })[0];
    var start = next || today;
    view = { y: +start.slice(0, 4), m: +start.slice(5, 7) - 1 };
    draw();
    pick(next || null);
  }

  function draw() {
    var y = view.y, m = view.m;
    titleEl.textContent = MONTHS[m] + " " + y;
    tabsEl.innerHTML = MONTHS.map(function (name, i) {
      var has = Object.keys(byDate).some(function (d) { return d.slice(0, 7) === y + "-" + pad(i + 1); });
      return '<button type="button" data-m="' + i + '" aria-pressed="' + (i === m) + '" class="' + (has ? "hasshows" : "") + '">' + name.slice(0, 3) + "</button>";
    }).join("");
    root.querySelector(".cal-prev").disabled = y === minYear && m === 0;
    root.querySelector(".cal-next").disabled = y === maxYear && m === 11;
    var first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate();
    var html = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(function (w) { return '<div class="wd">' + w + "</div>"; }).join("");
    for (var i = 0; i < first; i++) html += '<div class="cd out" aria-hidden="true"></div>';
    for (var d = 1; d <= days; d++) {
      var k = iso(y, m, d), evs = byDate[k], cls = (k < today ? " past" : "") + (k === today ? " today" : "") + (k === selected ? " sel" : "");
      if (evs) {
        var label = evs.map(function (e) { return e.title + (e.time ? " at " + e.time : ""); }).join("; ");
        html += '<button type="button" class="cd has' + cls + '" data-date="' + k + '" aria-pressed="' + (k === selected) + '" aria-label="' + esc(MONTHS[m] + " " + d + ": " + label) + '"><b>' + d + "</b>" +
          evs.map(function (e) { return '<span class="pill" style="--show:' + e.color + '">' + esc(e.label) + (e.time ? " " + esc(e.time.replace(/\s*[ap]\.?m\.?$/i, "")) : "") + "</span>"; }).join("") + "</button>";
      } else {
        html += '<div class="cd' + cls + '"><b>' + d + "</b></div>";
      }
    }
    gridEl.innerHTML = html;
  }

  function pick(k) {
    selected = k;
    gridEl.querySelectorAll(".cd.has").forEach(function (c) {
      var on = c.getAttribute("data-date") === k;
      c.classList.toggle("sel", on); c.setAttribute("aria-pressed", on);
    });
    if (!k) { info.innerHTML = "<p>Tap a date with a show to see times and tickets.</p>"; return; }
    var p = k.split("-"), dt = new Date(+p[0], +p[1] - 1, +p[2]);
    var h = "<h3>" + dt.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) + "</h3>";
    (byDate[k] || []).forEach(function (e) {
      var btn = k < today ? '<span class="gone">Past</span>' : (e.url ? '<a class="btn" href="' + esc(e.url) + '">Tickets</a>' : "");
      h += '<div class="dshow" style="--show:' + e.color + '"><div><b>' + esc(e.title) + "</b><span>" + esc(e.time) +
        (e.mat ? ' <em class="mat">Matinee</em>' : "") + "</span></div>" + btn + "</div>";
    });
    info.innerHTML = h;
  }

  root.addEventListener("click", function (ev) {
    var t = ev.target.closest("button");
    if (!t) return;
    if (t.classList.contains("cal-prev")) { if (--view.m < 0) { view.m = 11; view.y--; } draw(); }
    else if (t.classList.contains("cal-next")) { if (++view.m > 11) { view.m = 0; view.y++; } draw(); }
    else if (t.hasAttribute("data-m")) { view.m = +t.getAttribute("data-m"); draw(); }
    else if (t.hasAttribute("data-date")) pick(t.getAttribute("data-date"));
  });

  fetch(root.getAttribute("data-src"), { cache: "no-cache" })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
    .then(load)
    .catch(function () { info.innerHTML = '<p>The calendar couldn\'t load right now. See the <a href="season.html">2027 season</a> for dates.</p>'; });
})();
