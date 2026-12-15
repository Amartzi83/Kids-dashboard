/* =========================================================
   היומן המשפחתי – קריאה בלבד מהיומן של אפליקציית family-shopping
   (אותו פרויקט Firebase). מציג את האירועים של היום.
   ========================================================= */
(function () {
  "use strict";

  var FB = {
    apiKey: "AIzaSyDGP5nqOB39ENoeRIMpFo_B3Ya2RBE99sg",
    dbUrl: "https://family-shopping-9f8a6-default-rtdb.firebaseio.com",
    path: "calendar/events"
  };
  /* מציגים אירועים של כל המשפחה, וגם כל אירוע שכולל את שקד או את גפן.
     אירוע אישי של ההורים בלבד (רק אמא, רק אבא, או שניהם) לא מוצג.
     כל שורה = בן משפחה אחד, עם כל השמות שבהם הוא יכול להופיע ביומן */
  var FAMILY = [["אבא", "אהרון"], ["אמא", "אורית"], ["גפן"], ["שקד"]];
  var KIDS = ["גפן", "שקד"];
  function has(mem, names) {
    for (var n = 0; n < names.length; n++) for (var m = 0; m < mem.length; m++)
      if (String(mem[m]).replace(/^\s+|\s+$/g, "") === names[n]) return true;
    return false;
  }
  function showOnDashboard(ev) {
    var mem = ev.members;
    if (!mem || !mem.length) return true;          /* בלי שמות = לכולם */
    if (typeof mem === "string") mem = [mem];
    if (has(mem, KIDS)) return true;               /* כולל את אחת הבנות */
    for (var f = 0; f < FAMILY.length; f++) if (!has(mem, FAMILY[f])) return false;
    return true;                                    /* כל המשפחה */
  }

  var MEMBERS = {
    "אבא": "#3b82f6", "אמא": "#ec4899", "גפן": "#10b981", "שקד": "#f59e0b"
  };

  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function ds(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function pd(s) { var p = s.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  function xhr(method, url, body, ok, fail) {
    var x = new XMLHttpRequest();
    x.open(method, url, true);
    x.timeout = 20000;
    if (body) x.setRequestHeader("Content-Type", body.indexOf("{") === 0 ? "application/json" : "application/x-www-form-urlencoded");
    x.onload = function () {
      var j = null; try { j = JSON.parse(x.responseText); } catch (e) {}
      if (x.status >= 200 && x.status < 300) ok(j); else fail(x.status);
    };
    x.onerror = x.ontimeout = function () { fail(0); };
    x.send(body || null);
  }

  /* כניסה אנונימית (כמו באפליקציית היומן) – נשמרת בטאבלט כדי לא ליצור משתמש חדש בכל פעם */
  var token = null, tokenExp = 0;
  function getToken(cb) {
    if (token && Date.now() < tokenExp) return cb(token);
    var refresh = null; try { refresh = localStorage.getItem("kd_fb_refresh"); } catch (e) {}
    function store(idTok, ref, exp) {
      token = idTok; tokenExp = Date.now() + (parseInt(exp, 10) || 3600) * 1000 - 120000;
      try { localStorage.setItem("kd_fb_refresh", ref); } catch (e) {}
      cb(token);
    }
    function signUp() {
      xhr("POST", "https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + FB.apiKey, '{"returnSecureToken":true}',
        function (r) { store(r.idToken, r.refreshToken, r.expiresIn); }, function () { cb(null); });
    }
    if (refresh) {
      xhr("POST", "https://securetoken.googleapis.com/v1/token?key=" + FB.apiKey,
        "grant_type=refresh_token&refresh_token=" + encodeURIComponent(refresh),
        function (r) { store(r.id_token, r.refresh_token, r.expires_in); }, signUp);
    } else signUp();
  }

  /* האם האירוע מתרחש בתאריך מסוים (אותה לוגיקה כמו באפליקציית היומן) */
  function occursOn(ev, dateStr) {
    if (!ev || !ev.date) return false;
    var base = pd(ev.date), day = pd(dateStr);
    if (base > day) return false;
    var rep = ev.repeat || "none";
    if (rep === "none") return ev.date === dateStr;
    if (ev.endDate && pd(ev.endDate) < day) return false;
    if (rep === "range") return !!ev.endDate;
    var diff = Math.round((day - base) / 86400000);
    if (rep === "daily") return true;
    if (rep === "weekly") return diff % 7 === 0;
    if (rep === "custom") return diff % (ev.customDays || 7) === 0;
    if (rep === "monthly") return base.getDate() === day.getDate();
    return false;
  }

  var events = null, failed = false;

  function render() {
    var box = $("calList"); if (!box) return;
    if (events === null) { box.innerHTML = '<div class="cal-empty">' + (failed ? "אין חיבור ליומן 😕" : "טוען...") + "</div>"; return; }
    var today = ds(new Date()), list = [];
    for (var i = 0; i < events.length; i++) if (occursOn(events[i], today) && showOnDashboard(events[i])) list.push(events[i]);
    /* מאחד אירועים כפולים (אותו שם ואותה שעה) לשורה אחת, עם כל השמות */
    var seen = {}, uniq = [];
    for (var u = 0; u < list.length; u++) {
      var key = String(list[u].title || "").replace(/\s+/g, " ").replace(/^ | $/g, "") + "|" + (list[u].allDay ? "all" : (list[u].time || ""));
      if (!seen[key]) { seen[key] = { ev: list[u], members: (list[u].members || []).slice() }; uniq.push(seen[key]); continue; }
      var mm = list[u].members || [];
      for (var z = 0; z < mm.length; z++) if (seen[key].members.indexOf(mm[z]) < 0) seen[key].members.push(mm[z]);
    }
    list = [];
    for (var w = 0; w < uniq.length; w++) {
      var copy = {}; for (var kk in uniq[w].ev) if (uniq[w].ev.hasOwnProperty(kk)) copy[kk] = uniq[w].ev[kk];
      copy.members = uniq[w].members; list.push(copy);
    }
    list.sort(function (a, b) {
      if (!!a.allDay !== !!b.allDay) return a.allDay ? -1 : 1;
      return (a.time || "") < (b.time || "") ? -1 : 1;
    });
    if (!list.length) { box.innerHTML = '<div class="cal-empty">אין אירועים היום 🌈</div>'; return; }
    var nowHM = pad(new Date().getHours()) + ":" + pad(new Date().getMinutes()), html = "";
    for (var k = 0; k < list.length; k++) {
      var ev = list[k], who = "";
      var mem = ev.members || [];
      if (mem.length && mem.length < 4) for (var m = 0; m < mem.length; m++)
        who += '<span class="cal-who" style="background:' + (MEMBERS[mem[m]] || "#888") + '">' + esc(mem[m]) + "</span>";
      if (mem.length >= 4) who = '<span class="cal-who" style="background:#6c4bd8">כל המשפחה</span>';
      var past = !ev.allDay && ev.time && ev.time < nowHM;
      html += '<div class="cal-ev' + (past ? " past" : "") + '" style="border-right-color:' + (ev.color || "#6366f1") + '">' +
        '<div class="cal-time">' + (ev.allDay ? "כל היום" : esc(ev.time)) + "</div>" +
        '<div class="cal-body"><div class="cal-title">' + esc(ev.title) + "</div>" +
        (who ? '<div class="cal-members">' + who + "</div>" : "") + "</div></div>";
    }
    box.innerHTML = html;
  }

  function load() {
    getToken(function (tok) {
      var url = FB.dbUrl + "/" + FB.path + ".json" + (tok ? "?auth=" + encodeURIComponent(tok) : "");
      xhr("GET", url, null, function (data) {
        var arr = [];
        for (var k in data) if (data.hasOwnProperty(k)) arr.push(data[k]);
        events = arr; failed = false;
        try { localStorage.setItem("kd_cal_cache", JSON.stringify(arr)); } catch (e) {}
        render();
      }, function (st) {
        if (st === 401) { token = null; try { localStorage.removeItem("kd_fb_refresh"); } catch (e) {} }
        if (events === null) {
          try { events = JSON.parse(localStorage.getItem("kd_cal_cache")); } catch (e) {}
          failed = !events;
        }
        render();
      });
    });
  }

  render();
  load();
  /* עדכון היומן: בהפעלה, ואחר כך כל לילה ב-00:00 */
  window.atTimes(["00:00"], load);
  setInterval(render, 60 * 1000);
})();
