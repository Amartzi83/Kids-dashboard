/* הדשבורד של הבנות – קוד פשוט שעובד גם בדפדפנים ישנים (ES5) */
(function () {
  "use strict";

  var DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];
  var MONTHS = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
  var DEFAULT_CITY = { name: "ראש העין", lat: 32.0956, lon: 34.9566 };

  function $(id) { return document.getElementById(id); }

  /* מריץ פעולה בשעות קבועות ביום (למשל ["05:00","12:00"]). בודק כל 30 שניות, כך שגם אם הטאבלט "נרדם" לרגע זה עדיין קורה */
  window.atTimes = function (times, fn) {
    /* אם הטאבלט "ישן" בדיוק בשעה הזאת – מריץ מיד כשהוא מתעורר (השלמה) */
    var lastRun = Date.now();
    function lastSlot(now) {
      var best = 0;
      for (var back = 0; back < 2; back++) for (var i = 0; i < times.length; i++) {
        var p = times[i].split(":"), t = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back, +p[0], +p[1], 0).getTime();
        if (t <= now.getTime() && t > best) best = t;
      }
      return best;
    }
    function check() {
      var now = new Date(), slot = lastSlot(now);
      if (slot > lastRun) { lastRun = now.getTime(); fn(); }
    }
    setInterval(check, 30 * 1000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) check(); });
    window.addEventListener("focus", check);
  };
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function load(key, def) {
    try { var v = localStorage.getItem("kd_" + key); return v ? JSON.parse(v) : def; } catch (e) { return def; }
  }
  function save(key, v) { try { localStorage.setItem("kd_" + key, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function getJSON(url, ok, fail) {
    var x = new XMLHttpRequest();
    x.open("GET", url, true);
    x.timeout = 20000;
    x.onload = function () {
      if (x.status >= 200 && x.status < 300) { try { ok(JSON.parse(x.responseText)); } catch (e) { if (fail) fail(e); } }
      else if (fail) fail(x.status);
    };
    x.onerror = x.ontimeout = function () { if (fail) fail("net"); };
    x.send();
  }
  function toMin(hhmm) { var p = hhmm.split(":"); return (+p[0]) * 60 + (+p[1]); }

  /* המערכת של הילדה שנבחרה (שקד / גפן) */
  function SCH() {
    var list = window.SCHEDULES || [window.SCHOOL];
    return list[state.kid] || list[0];
  }

  var state = {
    kid: load("kid", 0),
    city: load("city2", null),
    group: load("group", "all"),
    photoInterval: load("photoInterval", 30),
    nightMode: load("nightMode", "auto"),
    weather: null
  };

  /* ================= שעון ותאריך ================= */
  function tickClock() {
    var d = new Date();
    $("clock").textContent = pad(d.getHours()) + ":" + pad(d.getMinutes());
    $("dateLine").textContent = "יום " + DAYS[d.getDay()] + ", " + d.getDate() + " ב" + MONTHS[d.getMonth()] + " " + d.getFullYear();
    var h = d.getHours(), g;
    if (h >= 5 && h < 12) g = "בוקר טוב! ☀️";
    else if (h >= 12 && h < 17) g = "צהריים טובים! 🌤️";
    else if (h >= 17 && h < 21) g = "ערב טוב! 🌆";
    else g = "לילה טוב! 🌙";
    $("greeting").textContent = g;
    if (window.QUOTES && QUOTES.length) {
      var dayNum = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000) + d.getFullYear() * 366;
      var qt = QUOTES[dayNum % QUOTES.length];
      if ($("quote").textContent !== qt) $("quote").textContent = qt;
    }

    var mins = h * 60 + d.getMinutes();
    var night = state.nightMode === "auto" && (mins >= 21 * 60 || mins < 6 * 60 + 30);
    $("nightShade").className = night ? "on" : "";
  }

  /* ================= תמונות רקע ================= */
  var photoList = [], photoIdx = -1, photoTimer = null, bgFront = "bgA";

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function buildPhotoList(done) {
    var list = (window.PHOTOS || []).slice();
    localPhotos.getAll(function (arr) {
      for (var i = 0; i < arr.length; i++) list.push(arr[i]);
      photoList = shuffle(list);
      $("localCount").textContent = "תמונות שנוספו מהטאבלט: " + arr.length;
      if (done) done();
    });
  }
  function nextPhoto() {
    if (!photoList.length) return;
    photoIdx = (photoIdx + 1) % photoList.length;
    var src = photoList[photoIdx];
    var img = new Image();
    img.onload = function () {
      var back = bgFront === "bgA" ? "bgB" : "bgA";
      $(back).style.backgroundImage = "url(\"" + src + "\")";
      $(back).className = "bg-layer show";
      $(bgFront).className = "bg-layer";
      bgFront = back;
    };
    img.onerror = function () { setTimeout(nextPhoto, 500); };
    img.src = src;
  }
  function restartPhotos() {
    if (photoTimer) clearInterval(photoTimer);
    nextPhoto();
    photoTimer = setInterval(nextPhoto, state.photoInterval * 1000);
  }

  /* תמונות שמוסיפים מהטאבלט – נשמרות רק במכשיר (IndexedDB) */
  var localPhotos = (function () {
    var db = null, ready = [];
    function open(cb) {
      if (db) return cb(db);
      if (!window.indexedDB) return cb(null);
      ready.push(cb);
      if (ready.length > 1) return;
      var req = indexedDB.open("kids_dashboard", 1);
      req.onupgradeneeded = function () { req.result.createObjectStore("photos", { autoIncrement: true }); };
      req.onsuccess = function () { db = req.result; var r = ready; ready = []; for (var i = 0; i < r.length; i++) r[i](db); };
      req.onerror = function () { var r = ready; ready = []; for (var i = 0; i < r.length; i++) r[i](null); };
    }
    return {
      getAll: function (cb) {
        open(function (d) {
          if (!d) return cb([]);
          var out = [], st = d.transaction("photos", "readonly").objectStore("photos");
          var c = st.openCursor();
          c.onsuccess = function () { var cur = c.result; if (cur) { out.push(cur.value); cur["continue"](); } else cb(out); };
          c.onerror = function () { cb(out); };
        });
      },
      add: function (dataUrl, cb) {
        open(function (d) {
          if (!d) return cb && cb();
          var tx = d.transaction("photos", "readwrite");
          tx.objectStore("photos").add(dataUrl);
          tx.oncomplete = function () { if (cb) cb(); };
        });
      },
      clear: function (cb) {
        open(function (d) {
          if (!d) return cb && cb();
          var tx = d.transaction("photos", "readwrite");
          tx.objectStore("photos").clear();
          tx.oncomplete = function () { if (cb) cb(); };
        });
      }
    };
  })();

  function resizeFile(file, cb) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1600, w = img.width, h = img.height, s = Math.min(1, max / Math.max(w, h));
        var c = document.createElement("canvas");
        c.width = Math.round(w * s); c.height = Math.round(h * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        cb(c.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = function () { cb(null); };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ================= מזג אוויר ================= */
  var WX = {
    0: ["☀️", "שמיים בהירים", "🌙"], 1: ["🌤️", "בהיר ברובו", "🌙"], 2: ["⛅", "מעונן חלקית", "☁️"], 3: ["☁️", "מעונן"],
    45: ["🌫️", "ערפל"], 48: ["🌫️", "ערפל"],
    51: ["🌦️", "טפטוף קל"], 53: ["🌦️", "טפטוף"], 55: ["🌧️", "טפטוף חזק"],
    56: ["🌧️", "טפטוף קפוא"], 57: ["🌧️", "טפטוף קפוא"],
    61: ["🌦️", "גשם קל"], 63: ["🌧️", "גשם"], 65: ["🌧️", "גשם חזק"],
    66: ["🌧️", "גשם קפוא"], 67: ["🌧️", "גשם קפוא"],
    71: ["🌨️", "שלג קל"], 73: ["🌨️", "שלג"], 75: ["❄️", "שלג כבד"], 77: ["🌨️", "גרגרי שלג"],
    80: ["🌦️", "ממטרים קלים"], 81: ["🌧️", "ממטרים"], 82: ["⛈️", "ממטרים חזקים"],
    85: ["🌨️", "ממטרי שלג"], 86: ["❄️", "ממטרי שלג"],
    95: ["⛈️", "סופת רעמים"], 96: ["⛈️", "סופת רעמים וברד"], 99: ["⛈️", "סופת רעמים וברד"]
  };
  function wxIcon(code, isDay) { var w = WX[code] || ["❔", ""]; return (isDay === 0 && w[2]) ? w[2] : w[0]; }
  function wxDesc(code) { return (WX[code] || ["", "לא ידוע"])[1]; }

  /* עומס חום לפי מדד אי-הנוחות (כמו בשירות המטאורולוגי) */
  function discomfort(t, rh) { return t - 0.55 * (1 - 0.01 * rh) * (t - 14.5); }
  function heatLevel(di) {
    if (di >= 28) return { lvl: 3, txt: "עומס חום כבד 🥵" };
    if (di >= 24) return { lvl: 2, txt: "עומס חום בינוני 😓" };
    if (di >= 22) return { lvl: 1, txt: "עומס חום קל 😅" };
    return { lvl: 0, txt: "נוח 😊" };
  }
  function uvText(uv) {
    if (uv >= 8) return "קרינה גבוהה מאוד";
    if (uv >= 6) return "קרינה גבוהה";
    if (uv >= 3) return "קרינה בינונית";
    return "קרינה נמוכה";
  }

  function fetchWeather() {
    var c = state.city || DEFAULT_CITY;
    $("cityName").textContent = "📍 " + c.name;
    var url = "https://api.open-meteo.com/v1/forecast?latitude=" + c.lat + "&longitude=" + c.lon +
      "" +
      "&hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,is_day" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,apparent_temperature_max" +
      "&timezone=auto&forecast_days=7";
    getJSON(url, function (data) {
      state.weather = data;
      save("lastWeather", data);
      renderWeather();
    }, function () {
      if (!state.weather) {
        var cached = load("lastWeather", null);
        if (cached) { state.weather = cached; renderWeather(); }
        else $("week").innerHTML = '<div class="no-school">אין חיבור לאינטרנט 😕</div>';
      }
    });
  }

  /* הלחות הממוצעת בשעות החמות של היום – בשביל עומס חום יומי */
  function dailyMaxDI(data, dateStr) {
    var h = data.hourly, best = 0;
    for (var i = 0; i < h.time.length; i++) {
      if (h.time[i].indexOf(dateStr) === 0) {
        var di = discomfort(h.temperature_2m[i], h.relative_humidity_2m[i]);
        if (di > best) best = di;
      }
    }
    return best;
  }

  /* איזה יום בתחזית הוא היום (לפי התאריך האמיתי, לא לפי המקום ברשימה) */
  function todayIndex(d) {
    var n = new Date(), t = n.getFullYear() + "-" + pad(n.getMonth() + 1) + "-" + pad(n.getDate());
    for (var i = 0; i < d.time.length; i++) if (d.time[i] >= t) return i;
    return 0;
  }

  function renderWeather() {
    var data = state.weather; if (!data) return;
    var d = data.daily;

    /* שבוע */
    var wh = "";
    var startIdx = todayIndex(d);
    for (var j = startIdx; j < d.time.length; j++) {
      var dt = new Date(d.time[j] + "T12:00:00");
      var dHeat = heatLevel(dailyMaxDI(data, d.time[j]));
      var off = j - startIdx;
      var name = off === 0 ? "היום" : (off === 1 ? "מחר" : DAYS[dt.getDay()]);
      var badge = d.temperature_2m_max[j] < 14 ? '<span class="hb cold">קר</span>'
        : (dHeat.lvl > 0 ? '<span class="hb heat-' + dHeat.lvl + '">' + ["", "חם קל", "חם", "חם מאוד"][dHeat.lvl] + "</span>" : "");
      wh += '<div class="day' + (off === 0 ? " today" : "") + '" data-day="' + j + '">' +
        '<div class="n">' + name + " " + badge + "</div>" +
        '<div class="l2"><span class="i">' + wxIcon(d.weather_code[j], 1) + "</span>" +
        '<span class="mx">' + Math.round(d.temperature_2m_max[j]) + "°</span>" +
        '<span class="mn">' + Math.round(d.temperature_2m_min[j]) + "°</span>" +
        ((d.precipitation_probability_max[j] || 0) >= 20 ? '<span class="r">☔' + d.precipitation_probability_max[j] + "%</span>" : "") +
        "</div></div>";
    }
    $("week").innerHTML = wh;
    var cells = $("week").getElementsByTagName("div");
    for (var c = 0; c < cells.length; c++) if (cells[c].getAttribute("data-day") !== null) cells[c].onclick = function () {
      toggleDay(+this.getAttribute("data-day"));
    };
  }

  /* עצות לבנות לפי התחזית של יום מסוים */
  function kidTips(data, j) {
    var d = data.daily, tips = [];
    var rain = d.precipitation_probability_max[j] || 0, tmax = d.temperature_2m_max[j], tmin = d.temperature_2m_min[j];
    var hl = heatLevel(dailyMaxDI(data, d.time[j])).lvl;
    if (rain >= 60) tips.push("☂️ כנראה יירד גשם – קחו מעיל גשם ומטרייה!");
    else if (rain >= 30) tips.push("🌂 אולי יירד גשם – כדאי לקחת מעיל ומטרייה קטנה.");
    if (tmin < 12) tips.push("🧥 קר בבוקר – מעיל חם, ואולי גם צעיף.");
    else if (tmin < 17) tips.push("🧶 קריר בבוקר – קחו סווצ'ר.");
    if (hl >= 2) tips.push("💧 חם מאוד – בקבוק מים גדול, כובע ולשתות הרבה!");
    else if (tmax >= 28) tips.push("🧢 חם – כובע, מים וקרם הגנה.");
    if (!tips.length) tips.push("👍 מזג אוויר נעים – אפשר להתלבש רגיל. יום כיף!");
    return tips;
  }

  /* ===== חלון פרטי יום (לחיצה פותחת, לחיצה נוספת סוגרת) ===== */
  var openDay = -1;
  function num(v, digits) { return v == null ? "-" : (digits ? Math.round(v * 10) / 10 : Math.round(v)); }
  function toggleDay(j) {
    if (openDay === j || j < 0) { openDay = -1; closeModal("dayModal"); return; }
    var data = state.weather; if (!data) return;
    openDay = j;
    var d = data.daily, h = data.hourly, date = d.time[j];
    var dt = new Date(date + "T12:00:00");
    var heat = heatLevel(dailyMaxDI(data, date));
    var cold = d.temperature_2m_max[j] < 14;
    var html = '<div class="dd-head"><span class="dd-icon">' + wxIcon(d.weather_code[j], 1) + "</span><div>" +
      '<div class="dd-name">' + (j - todayIndex(d) === 0 ? "היום, " : j - todayIndex(d) === 1 ? "מחר, " : "") + "יום " + DAYS[dt.getDay()] + " " + dt.getDate() + "/" + (dt.getMonth() + 1) + "</div>" +
      '<div class="dd-desc">' + wxDesc(d.weather_code[j]) + "</div></div></div>";
    html += '<div class="dd-grid">' +
      '<div>🌡️ <b dir="ltr">' + num(d.temperature_2m_min[j]) + "°–" + num(d.temperature_2m_max[j]) + "°</b><span>טמפרטורה</span></div>" +
      '<div>🤔 <b>' + num(d.apparent_temperature_max[j]) + "°</b><span>מרגיש כמו (שיא)</span></div>" +
      '<div>☔ <b>' + num(d.precipitation_probability_max[j]) + "%</b><span>סיכוי לגשם</span></div>" +
      "</div>";
    var tips = kidTips(data, j), tt = "";
    for (var q = 0; q < tips.length; q++) tt += '<div class="dd-tip">' + tips[q] + "</div>";
    html += '<div class="dd-tips">' + tt + "</div>";
    html += '<div class="dd-badge"><span class="badge ' + (cold ? "cold" : "heat-" + heat.lvl) + '">' + (cold ? "קר 🥶" : heat.txt) + "</span></div>";
    var hh = "";
    for (var i = 0; i < h.time.length; i++) {
      if (h.time[i].indexOf(date) !== 0) continue;
      var hr = +h.time[i].substr(11, 2);
      if (hr < 6 || hr > 21 || hr % 3 !== 0) continue;
      hh += '<div class="dd-hour"><div>' + h.time[i].substr(11, 5) + '</div><div class="i">' + wxIcon(h.weather_code[i], h.is_day[i]) +
        '</div><div class="t">' + num(h.temperature_2m[i]) + '°</div><div class="r">☔' + num(h.precipitation_probability[i]) + "%</div></div>";
    }
    if (hh) html += '<div class="dd-hours">' + hh + "</div>";
    html += '<div class="dd-close">לחיצה בכל מקום סוגרת</div>';
    $("dayBox").innerHTML = html;
    openModal("dayModal");
  }

  /* ================= מערכת שעות ================= */
  function lessonTimes(lesson) {
    var a = SCH().bells[lesson.h[0]], b = SCH().bells[lesson.h[lesson.h.length - 1]];
    return a && b ? [a[0], b[1]] : null;
  }
  function dayEnd(dayIdx) {
    var ls = SCH().days[dayIdx]; if (!ls || !ls.length) return 0;
    var t = lessonTimes(ls[ls.length - 1]); return t ? toMin(t[1]) : 14 * 60;
  }
  /* איזה יום להראות: היום עד שעה אחרי סוף הלימודים, אחר כך היום הבא */
  function whichDay() {
    var now = new Date(), wd = now.getDay(), mins = now.getHours() * 60 + now.getMinutes();
    if (wd <= 5 && SCH().days[wd] && mins < dayEnd(wd) + 60) return { idx: wd, label: "היום", today: true };
    for (var n = 1; n <= 7; n++) {
      var d = (wd + n) % 7;
      if (d <= 5 && SCH().days[d] && SCH().days[d].length) return { idx: d, label: n === 1 ? "מחר" : "ביום " + DAYS[d], today: false };
    }
    return { idx: 0, label: "", today: false };
  }
  function groupHtml(g) { var G = SCH().groups[g]; return G ? G.icon + " " + G.name : ""; }
  function colorDot(c) {
    var C = SCH().colors[c]; if (!C) return "";
    return ' <span class="color-dot" style="background:' + C.hex + '"></span> ' + C.name;
  }
  function dimFor(g) { return state.group !== "all" && g && g !== state.group; }

  function renderSchedule() {
    var w = whichDay(), lessons = SCH().days[w.idx] || [];
    var now = new Date(), mins = now.getHours() * 60 + now.getMinutes();
    $("schedTitle").textContent = "📚 המערכת של " + SCH().kid + " – " + w.label;
    renderKidSwitch();
    var first = lessons.length ? lessonTimes(lessons[0]) : null, last = lessons.length ? lessonTimes(lessons[lessons.length - 1]) : null;
    $("schedSub").textContent = "יום " + DAYS[w.idx] + (SCH().className ? " · " + SCH().className : "") +
      (first && last ? " · " + first[0] + "–" + last[1] : "");

    if (!lessons.length) { $("schedList").innerHTML = '<div class="no-school">אין לימודים 🎉</div>'; return; }
    var html = "";
    for (var i = 0; i < lessons.length; i++) {
      var L = lessons[i], tm = lessonTimes(L), cls = "lesson";
      if (w.today && tm) {
        if (mins >= toMin(tm[0]) && mins < toMin(tm[1])) cls += " current";
        else if (mins >= toMin(tm[1])) cls += " past";
      }
      var num = L.h.length > 1 ? L.h[0] + "-" + L.h[L.h.length - 1] : L.h[0];
      var body = "", ico;
      if (L.split) {
        ico = "🔀";
        for (var s = 0; s < L.split.length; s++) {
          var S = L.split[s];
          body += '<div class="split-line' + (dimFor(S.g) ? " dim" : "") + '">' + groupHtml(S.g) + " – " +
            (SUBJECT_ICONS[S.subj] || "") + " " + esc(S.subj) + (S.t ? ' <span class="meta">(' + esc(S.t) + ")</span>" : "") + "</div>";
        }
        if (L.note) body += '<div class="meta">' + esc(L.note) + "</div>";
      } else {
        ico = SUBJECT_ICONS[L.subj] || "📘";
        body = '<div class="subj"' + (dimFor(L.g) ? ' style="opacity:.45"' : "") + ">" +
          (L.g ? groupHtml(L.g) + " – " : "") + esc(L.subj) + "</div>";
        var meta = [];
        if (L.t) meta.push("👩‍🏫 " + esc(L.t));
        if (L.note) meta.push(esc(L.note));
        if (meta.length || L.color) body += '<div class="meta">' + meta.join(" · ") + (L.color ? colorDot(L.color) : "") + "</div>";
      }
      html += '<div class="' + cls + '"><div class="num">' + num + '</div><div class="ico">' + ico + '</div>' +
        '<div class="body">' + body + "</div>" +
        (tm ? '<div class="time">' + tm[0] + "<br>" + tm[1] + "</div>" : "") + "</div>";
    }
    $("schedList").innerHTML = html;

    var btns = $("groupSwitch").getElementsByTagName("button");
    for (var b = 0; b < btns.length; b++) btns[b].className = btns[b].getAttribute("data-g") === state.group ? "on" : "";
  }

  /* כפתורי בחירה בין הבנות – מופיעים רק כשיש יותר ממערכת אחת */
  function renderKidSwitch() {
    var list = window.SCHEDULES || [], box = $("kidSwitch");
    if (list.length < 2) { box.style.display = "none"; return; }
    box.style.display = "";
    var html = "";
    for (var i = 0; i < list.length; i++)
      html += '<button data-k="' + i + '" class="' + (i === state.kid || (!list[state.kid] && i === 0) ? "on" : "") + '">' + (list[i].kidIcon || "") + " " + esc(list[i].kid) + "</button>";
    box.innerHTML = html;
    var bs = box.getElementsByTagName("button");
    for (var b = 0; b < bs.length; b++) bs[b].onclick = function () {
      state.kid = +this.getAttribute("data-k"); save("kid", state.kid); renderSchedule();
      if ($("weekModal").className.indexOf("open") >= 0) renderWeekTable();
    };
  }

  function renderWeekTable() {
    $("weekClass").textContent = SCH().kid + (SCH().className ? " · " + SCH().className : "");
    var nowD = new Date(), today = nowD.getDay(), mins = nowD.getHours() * 60 + nowD.getMinutes();
    var html = '<table class="wtable"><tr><th class="hnum">שעה</th>';
    for (var d = 0; d < 6; d++) html += "<th" + (d === today ? ' class="today"' : "") + ">" + DAYS[d] + "</th>";
    html += "</tr>";
    var skip = {};
    for (var h = 1; h <= 6; h++) {
      html += '<tr><th class="hnum">' + h + "</th>";
      for (var dd = 0; dd < 6; dd++) {
        if (skip[dd + "_" + h]) continue;
        var L = null, ls = SCH().days[dd] || [];
        for (var i = 0; i < ls.length; i++) if (ls[i].h[0] === h) L = ls[i];
        var tcls = dd === today ? " today" : "";
        var tm = L ? lessonTimes(L) : null;
        if (dd === today && tm && mins >= toMin(tm[0]) && mins < toMin(tm[1])) tcls += " current";
        if (!L) { html += '<td class="empty"></td>'; continue; }
        for (var k = 1; k < L.h.length; k++) skip[dd + "_" + L.h[k]] = true;
        var inner = "";
        if (L.split) {
          for (var s = 0; s < L.split.length; s++) {
            var S = L.split[s];
            inner += '<span class="wsplit"' + (dimFor(S.g) ? ' style="opacity:.4"' : "") + ">" + groupHtml(S.g) + ' <span class="ws">' + esc(S.subj) + "</span></span>";
          }
        } else {
          inner = '<div class="ws">' + (L.g ? groupHtml(L.g) + " " : "") + (SUBJECT_ICONS[L.subj] || "") + " " + esc(L.subj) + "</div>" +
            (L.t ? '<div class="wt">' + esc(L.t) + "</div>" : "") + (L.color ? colorDot(L.color) : "");
        }
        html += '<td class="' + tcls + '" rowspan="' + L.h.length + '">' + inner + "</td>";
      }
      html += "</tr>";
    }
    html += "</table>";
    $("weekTable").innerHTML = html;
    var lg = "";
    for (var c in SCH().colors) if (SCH().colors.hasOwnProperty(c)) lg += "<span>" + colorDot(c) + "</span>";
    $("weekLegend").innerHTML = lg;
  }

  /* ================= הגדרות ================= */
  function openModal(id) { $(id).className = "modal open"; }
  function closeModal(id) { $(id).className = "modal"; }

  function setCity(c) {
    state.city = c; save("city2", c);
    $("cityResults").innerHTML = "";
    fetchWeather();
  }
  function searchCity() {
    var q = $("citySearch").value.replace(/^\s+|\s+$/g, ""); if (!q) return;
    $("cityResults").innerHTML = "מחפש...";
    getJSON("https://geocoding-api.open-meteo.com/v1/search?count=6&language=he&name=" + encodeURIComponent(q), function (r) {
      var res = r.results || [];
      if (!res.length) { $("cityResults").innerHTML = "לא נמצא 🙁"; return; }
      var box = $("cityResults"); box.innerHTML = "";
      for (var i = 0; i < res.length; i++) (function (it) {
        var b = document.createElement("button");
        b.textContent = it.name + (it.admin1 ? ", " + it.admin1 : "") + (it.country ? " (" + it.country + ")" : "");
        b.onclick = function () { setCity({ name: it.name, lat: it.latitude, lon: it.longitude }); closeModal("settingsModal"); };
        box.appendChild(b);
      })(res[i]);
    }, function () { $("cityResults").innerHTML = "שגיאה בחיפוש"; });
  }
  function useGeo(silent) {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(function (p) {
      var lat = Math.round(p.coords.latitude * 1000) / 1000, lon = Math.round(p.coords.longitude * 1000) / 1000;
      setCity({ name: "המיקום שלנו", lat: lat, lon: lon });
      if (!silent) closeModal("settingsModal");
    }, function () { if (!silent) $("cityResults").textContent = "אין הרשאת מיקום – חפשו עיר בשם"; }, { timeout: 15000 });
  }

  function bind() {
    $("btnSettings").onclick = function () { openModal("settingsModal"); };
    $("btnWeek").onclick = function () { renderWeekTable(); openModal("weekModal"); };
    var closers = document.querySelectorAll("[data-close]");
    for (var i = 0; i < closers.length; i++) closers[i].onclick = function () { closeModal(this.getAttribute("data-close")); };
    var modals = document.querySelectorAll(".modal");
    for (var m = 0; m < modals.length; m++) modals[m].onclick = function (e) { if (e.target === this) closeModal(this.id); };

    $("dayModal").onclick = function () { toggleDay(-1); };

    $("btnCitySearch").onclick = searchCity;
    $("citySearch").onkeydown = function (e) { if (e.keyCode === 13) searchCity(); };
    $("btnGeo").onclick = function () { useGeo(false); };

    $("photoInterval").value = String(state.photoInterval);
    $("photoInterval").onchange = function () { state.photoInterval = +this.value; save("photoInterval", state.photoInterval); restartPhotos(); };
    $("nightMode").value = state.nightMode;
    $("nightMode").onchange = function () { state.nightMode = this.value; save("nightMode", state.nightMode); tickClock(); };

    $("photoUpload").onchange = function () {
      var files = this.files, left = files.length, input = this;
      if (!left) return;
      $("localCount").textContent = "מוסיף תמונות...";
      for (var f = 0; f < files.length; f++) resizeFile(files[f], function (url) {
        var finish = function () { if (--left === 0) { input.value = ""; buildPhotoList(restartPhotos); } };
        if (url) localPhotos.add(url, finish); else finish();
      });
    };
    $("btnClearPhotos").onclick = function () {
      if (confirm("למחוק את התמונות שהוספתם מהטאבלט?")) localPhotos.clear(function () { buildPhotoList(restartPhotos); });
    };

    var gb = $("groupSwitch").getElementsByTagName("button");
    for (var b = 0; b < gb.length; b++) gb[b].onclick = function () {
      state.group = this.getAttribute("data-g"); save("group", state.group); renderSchedule();
    };

    $("btnFull").onclick = function () {
      var el = document.documentElement;
      var req = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen;
      var exit = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen;
      var isFull = document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement;
      if (isFull) { if (exit) exit.call(document); } else if (req) req.call(el);
    };
  }

  /* ================= הפעלה ================= */
  bind();
  tickClock();
  setInterval(tickClock, 10 * 1000);
  renderSchedule();
  setInterval(renderSchedule, 60 * 1000);
  buildPhotoList(restartPhotos);

  fetchWeather();
  /* עדכון מזג אוויר: בהפעלה, ואחר כך כל יום ב-05:00 וב-12:00 */
  window.atTimes(["05:00", "12:00"], fetchWeather);
  /* בחצות היום מתחלף מיד בתחזית, גם לפני העדכון של 05:00 */
  var shownDate = new Date().toDateString();
  setInterval(function () {
    var nd = new Date().toDateString();
    if (nd !== shownDate) { shownDate = nd; renderWeather(); }
  }, 30 * 1000);

  /* בדיקת עדכונים: כל 3 דקות בודק אם יש גרסה חדשה ב-GitHub, ואם כן – טוען מחדש */
  var myVersion = null;
  function checkVersion() {
    var x = new XMLHttpRequest();
    x.open("GET", "version.txt?t=" + Date.now(), true);
    x.onload = function () {
      if (x.status !== 200) return;
      var v = x.responseText.replace(/\s+/g, "");
      if (myVersion === null) myVersion = v;
      else if (v && v !== myVersion) location.replace(location.pathname + "?v=" + v);
    };
    x.send();
  }
  checkVersion();
  setInterval(checkVersion, 3 * 60 * 1000);

})();
