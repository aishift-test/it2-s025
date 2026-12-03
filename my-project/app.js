/* =========================================================
   Leave Tracker — app logic
   Plain JavaScript. No libraries, no server.
   Everything is saved in this browser with localStorage.
   ========================================================= */

(function () {
  "use strict";

  /* ---------------------------------------------------------
     1. small helpers
     --------------------------------------------------------- */

  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function uid(prefix) {
    return prefix + "-" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }

  function today() {
    var d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }

  function iso(date) {
    var m = date.getMonth() + 1;
    var d = date.getDate();
    return date.getFullYear() + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
  }

  function parseDate(text) {
    if (!text) return null;
    var p = String(text).split("-");
    if (p.length !== 3) return null;
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    return isNaN(d.getTime()) ? null : d;
  }

  function fmtShort(date) {
    return date.getDate() + " " + MON[date.getMonth()] + " " + date.getFullYear();
  }

  function fmtLong(date) {
    return DAY[date.getDay()] + " " + fmtShort(date);
  }

  function fmtRange(fromText, toText) {
    var a = parseDate(fromText);
    var b = parseDate(toText);
    if (!a || !b) return "—";
    if (fromText === toText) return fmtLong(a);
    return fmtShort(a) + " – " + fmtShort(b);
  }

  function dayNames(count) {
    return count + (count === 1 ? " working day" : " working days");
  }

  /* Count only Monday to Friday. */
  function workingDays(fromText, toText) {
    var a = parseDate(fromText);
    var b = parseDate(toText);
    if (!a || !b || b < a) return 0;
    var total = 0;
    var walk = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    while (walk <= b) {
      var w = walk.getDay();
      if (w !== 0 && w !== 6) total += 1;
      walk.setDate(walk.getDate() + 1);
    }
    return total;
  }

  function initials(name) {
    var parts = String(name || "?").trim().split(/\s+/);
    var first = parts[0] ? parts[0][0] : "?";
    var last = parts.length > 1 ? parts[parts.length - 1][0] : "";
    return (first + last).toUpperCase();
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  /* ---------------------------------------------------------
     2. icons (inline SVG, never emoji)
     --------------------------------------------------------- */

  var I = {
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 13 4 4L19 7"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 10 6 6 6-6"/></svg>',
    sort: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 9 4-4 4 4M8 15l4 4 4-4"/></svg>',
    inbox: '<svg class="empty__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4Z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></svg>'
  };

  /* ---------------------------------------------------------
     3. the data
     --------------------------------------------------------- */

  var STORE_KEY = "leaveTracker.v3";
  var ME_KEY = "leaveTracker.v3.me";
  var DEMO_NAME = "CF";

  function makeDemoData() {
    var base = today();

    function on(offsetDays) {
      var d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
      d.setDate(d.getDate() + offsetDays);
      return iso(d);
    }

    /* managerId says who a person reports to. "" means the top.
       seesAll says a manager may look at the whole company, not only their team. */
    var people = [
      { id: "p-1", name: "Apurv", title: "Founder", role: "manager", allowance: 24, managerId: "", seesAll: true },
      { id: "p-2", name: "Sonia", title: "GM", role: "manager", allowance: 24, managerId: "p-1", seesAll: true },
      { id: "p-3", name: "Bhaskar", title: "Deliverables Manager", role: "manager", allowance: 24, managerId: "", seesAll: false },
      { id: "p-4", name: "Maglina", title: "", role: "employee", allowance: 20, managerId: "p-2", seesAll: false },
      { id: "p-5", name: "Alex", title: "", role: "employee", allowance: 20, managerId: "p-2", seesAll: false },
      { id: "p-6", name: "Anupam", title: "", role: "employee", allowance: 20, managerId: "p-2", seesAll: false },
      { id: "p-7", name: "Bill", title: "", role: "employee", allowance: 18, managerId: "p-3", seesAll: false },
      { id: "p-8", name: "Dikshant", title: "", role: "employee", allowance: 22, managerId: "p-3", seesAll: false }
    ];

    function req(id, personId, from, to, status, reason, decidedBy) {
      return {
        id: id,
        personId: personId,
        from: on(from),
        to: on(to),
        days: workingDays(on(from), on(to)),
        reason: reason,
        status: status,
        decidedBy: status === "pending" ? "" : (decidedBy || "p-1"),
        decidedAt: status === "pending" ? "" : on(from - 6),
        createdAt: on(from - 12)
      };
    }

    var requests = [
      req("r-1", "p-4", -18, -14, "approved", "Family wedding", "p-2"),
      req("r-2", "p-5", -9, -5, "approved", "Moving house", "p-2"),
      req("r-3", "p-6", -3, -1, "approved", "Rest after a long project", "p-2"),
      req("r-4", "p-7", 6, 10, "approved", "Half term with the children", "p-3"),
      req("r-5", "p-8", 12, 16, "pending", "Holiday with family", ""),
      req("r-6", "p-4", 20, 21, "pending", "Dentist and a check-up", ""),
      req("r-7", "p-5", -40, -38, "rejected", "Asked during our busiest week", "p-2"),
      req("r-8", "p-2", -30, -27, "approved", "Cousin's graduation", "p-1")
    ];

    return { version: 1, workspace: DEMO_NAME, people: people, requests: requests };
  }

  var memory = null; /* used only if localStorage is not allowed */

  function readStore() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.people) || !Array.isArray(data.requests)) return null;
      return data;
    } catch (err) {
      return memory;
    }
  }

  function writeStore(data) {
    memory = data;
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(data));
    } catch (err) {
      /* private mode: the demo still works, it just forgets on reload */
    }
  }

  function readMe() {
    try {
      return window.localStorage.getItem(ME_KEY) || "";
    } catch (err) {
      return state.meId || "";
    }
  }

  function writeMe(id) {
    try {
      if (id) window.localStorage.setItem(ME_KEY, id);
      else window.localStorage.removeItem(ME_KEY);
    } catch (err) { /* ignore */ }
  }

  /* ---------------------------------------------------------
     4. app state
     --------------------------------------------------------- */

  var state = {
    data: readStore() || makeDemoData(),
    meId: "",
    tab: "mine",
    sort: { key: "name", dir: "asc" },
    q: "",
    team: ""
  };

  if (!readStore()) writeStore(state.data);

  /* ---------------------------------------------------------
     5. the maths
     --------------------------------------------------------- */

  function personById(id) {
    for (var i = 0; i < state.data.people.length; i += 1) {
      if (state.data.people[i].id === id) return state.data.people[i];
    }
    return null;
  }

  function me() {
    return personById(state.meId);
  }

  function isManager() {
    var p = me();
    return !!p && p.role === "manager";
  }

  function managerOf(person) {
    return person && person.managerId ? personById(person.managerId) : null;
  }

  function managerName(person) {
    var boss = managerOf(person);
    return boss ? boss.name : "";
  }

  /* what we call this person on screen */
  function personTitle(person) {
    if (!person) return "";
    if (person.title) return person.title;
    return person.role === "manager" ? "Manager" : "Employee";
  }

  function canApprove(person) {
    return !!person && person.role === "manager";
  }

  /* is this person somewhere below that manager? */
  function isUnder(person, managerId) {
    var step = person ? person.managerId : "";
    var guard = 0;
    while (step && guard < 30) {
      if (step === managerId) return true;
      var boss = personById(step);
      step = boss ? boss.managerId : "";
      guard += 1;
    }
    return false;
  }

  /* a manager and everybody below them: the people they look after */
  function branchOf(manager) {
    if (!manager) return [];
    return state.data.people.filter(function (p) {
      return p.id === manager.id || isUnder(p, manager.id);
    });
  }

  /* What may this person see on the dashboard?
     Employees see only themselves. A manager sees their own team,
     unless "sees the whole company" is ticked for them. */
  function visiblePeople() {
    var person = me();
    if (!person) return [];
    if (!canApprove(person)) return [person];
    if (person.seesAll) return state.data.people.slice();
    return branchOf(person);
  }

  /* Whose requests may this person approve? Their own team, and nobody else. */
  function queueIds() {
    var ids = {};
    var person = me();
    if (!person) return ids;
    if (!canApprove(person)) {
      ids[person.id] = true;
      return ids;
    }
    branchOf(person).forEach(function (p) { ids[p.id] = true; });
    return ids;
  }

  /* the managers whose teams this person may look at, for the Team box */
  function teamChoices() {
    var allowed = {};
    visiblePeople().forEach(function (p) { allowed[p.id] = true; });
    return state.data.people.filter(function (p) {
      if (!allowed[p.id]) return false;
      return state.data.people.some(function (other) {
        return other.managerId === p.id && allowed[other.id];
      });
    });
  }

  /* the people the team filter is showing */
  function peopleInTeam() {
    var allowed = visiblePeople();

    if (state.team) {
      var boss = personById(state.team);
      var ok = boss && allowed.some(function (p) { return p.id === boss.id; });
      if (!ok) state.team = "";
    }

    if (!state.team) return allowed;

    var boss2 = personById(state.team);
    return allowed.filter(function (p) {
      return p.id === boss2.id || isUnder(p, boss2.id);
    });
  }

  /* the people list in tree order: a manager, then the people under them */
  function peopleTree() {
    var out = [];
    var seen = {};

    function walk(person, depth) {
      if (seen[person.id]) return;
      seen[person.id] = true;
      out.push({ person: person, depth: depth });
      state.data.people.forEach(function (child) {
        if (child.managerId === person.id) walk(child, depth + 1);
      });
    }

    state.data.people.forEach(function (p) {
      if (!p.managerId || !personById(p.managerId)) walk(p, 0);
    });
    state.data.people.forEach(function (p) {
      if (!seen[p.id]) walk(p, 0);
    });

    return out;
  }

  /* approved, pending and left days for one person */
  function summaryOf(person) {
    var approved = 0;
    var pending = 0;
    state.data.requests.forEach(function (r) {
      if (r.personId !== person.id) return;
      if (r.status === "approved") approved += r.days;
      if (r.status === "pending") pending += r.days;
    });
    return {
      approved: approved,
      pending: pending,
      left: person.allowance - approved,
      leftAfterPending: person.allowance - approved - pending
    };
  }

  function requestsOf(personId) {
    return state.data.requests.filter(function (r) { return r.personId === personId; });
  }

  function pendingCount() {
    var ids = queueIds();
    return state.data.requests.filter(function (r) {
      return r.status === "pending" && ids[r.personId];
    }).length;
  }

  function byStartAsc(a, b) {
    return (a.from < b.from ? -1 : a.from > b.from ? 1 : 0);
  }

  /* ---------------------------------------------------------
     6. shared little pieces of markup
     --------------------------------------------------------- */

  function statusBadge(status) {
    if (status === "approved") return '<span class="badge badge--ok">' + I.check + "Approved</span>";
    if (status === "rejected") return '<span class="badge badge--bad">' + I.x + "Rejected</span>";
    return '<span class="badge badge--warn">' + I.clock + "Waiting</span>";
  }

  function avatarOf(person) {
    return '<span class="avatar" aria-hidden="true">' + esc(initials(person.name)) + "</span>";
  }

  function personCell(person) {
    return '<span class="person">' + avatarOf(person) +
      "<span><span class=\"person__name\">" + esc(person.name) + "</span>" +
      '<span class="person__sub">' + esc(personTitle(person)) + "</span></span></span>";
  }

  function emptyState(title, text) {
    return '<div class="empty">' + I.inbox + "<h3>" + esc(title) + "</h3><p>" + esc(text) + "</p></div>";
  }

  /* one request card. showWho = add the person's name (for managers) */
  function requestCard(r, opts) {
    opts = opts || {};
    var person = personById(r.personId);
    var who = person ? person.name : "Removed person";
    var decider = r.decidedBy ? personById(r.decidedBy) : null;

    var meta = dayNames(r.days);
    if (opts.showWho) {
      var boss = managerName(person);
      meta = who + (boss ? " (under " + boss + ")" : "") + " · " + meta;
    }
    if (person && person.id === state.meId) meta = "Your own request · " + meta;

    var why = r.reason
      ? '<p class="req__why">' + esc(r.reason) + "</p>"
      : "";

    var actions = "";

    if (opts.canDecide && r.status === "pending") {
      actions =
        '<button class="btn btn--ok btn--sm" type="button" data-act="approve" data-id="' + esc(r.id) + '">' +
        I.check + "Approve</button>" +
        '<button class="btn btn--bad btn--sm" type="button" data-act="reject" data-id="' + esc(r.id) + '">' +
        I.x + "Reject</button>";
    }

    if (opts.canWithdraw && r.status === "pending") {
      actions += '<button class="btn btn--ghost btn--sm" type="button" data-act="withdraw" data-id="' +
        esc(r.id) + '">Withdraw</button>';
    }

    if (opts.canUndo && r.status !== "pending") {
      actions += '<button class="linkbtn" type="button" data-act="undo" data-id="' + esc(r.id) +
        '">Undo this decision</button>';
    }

    var decidedLine = "";
    if (r.status !== "pending") {
      decidedLine = '<p class="req__meta">' +
        (decider ? "Decided by " + esc(decider.name) : "Decided") +
        (r.decidedAt ? " on " + esc(fmtShort(parseDate(r.decidedAt))) : "") +
        "</p>";
    }

    return '<article class="req">' +
      '<div class="req__body">' +
        '<div class="req__top">' +
          '<span class="req__when">' + esc(fmtRange(r.from, r.to)) + "</span>" +
          statusBadge(r.status) +
        "</div>" +
        '<p class="req__meta">' + esc(meta) + "</p>" +
        why +
        decidedLine +
      "</div>" +
      (actions ? '<div class="req__actions">' + actions + "</div>" : "") +
      "</article>";
  }

  /* ---------------------------------------------------------
     7. tab: my leave
     --------------------------------------------------------- */

  function viewMine() {
    var person = me();
    var s = summaryOf(person);
    var mine = requestsOf(person.id).sort(byStartAsc);
    var open = mine.filter(function (r) { return r.status === "pending"; });
    var past = mine.filter(function (r) { return r.status !== "pending"; }).reverse();

    var html = "";

    html += '<div class="head"><h2>My leave</h2><p>Ask for time off and follow your days. Weekends are not counted.</p></div>';

    html += '<div class="stats">' +
      '<div class="stat"><span class="stat__label">Days a year</span>' +
        '<span class="stat__value num">' + person.allowance + "</span></div>" +
      '<div class="stat stat--ok"><span class="stat__label">Approved</span>' +
        '<span class="stat__value num">' + s.approved + "</span></div>" +
      '<div class="stat stat--warn"><span class="stat__label">Waiting</span>' +
        '<span class="stat__value num">' + s.pending + "</span></div>" +
      '<div class="stat stat--brand"><span class="stat__label">Days left</span>' +
        '<span class="stat__value num">' + s.left + "</span>" +
        '<p class="stat__foot">' + (s.pending ? s.leftAfterPending + " left if all waiting days are approved" : "Nothing waiting") + "</p></div>" +
      "</div>";

    html += '<div class="grid grid--2" style="margin-top:24px">';

    /* ask for leave */
    html += '<section class="panel">' +
      '<div class="panel__head"><div><h3>Ask for leave</h3>' +
      "<p>Pick the first and the last day you will be away.</p></div></div>" +
      '<form class="form" id="applyForm" data-form="apply" novalidate>' +
        '<div class="form__row">' +
          '<div class="field" id="field-from">' +
            '<label for="from">First day <span class="must">*</span></label>' +
            '<input type="date" id="from" name="from" required>' +
            '<p class="error" id="err-from"></p>' +
          "</div>" +
          '<div class="field" id="field-to">' +
            '<label for="to">Last day <span class="must">*</span></label>' +
            '<input type="date" id="to" name="to" required>' +
            '<p class="error" id="err-to"></p>' +
          "</div>" +
        "</div>" +
        '<div class="field" id="field-reason">' +
          '<label for="reason">Reason <span class="hint">(optional)</span></label>' +
          '<textarea id="reason" name="reason" rows="3" placeholder="For example: family wedding"></textarea>' +
        "</div>" +
        '<p class="form__preview" id="daysOut">' + I.sun + "<span>Pick your dates to see the number of working days.</span></p>" +
        '<p class="error" id="err-form"></p>' +
        '<div class="form__actions">' +
          '<button class="btn btn--primary" type="submit">Send request</button>' +
          '<button class="btn btn--ghost" type="reset">Clear</button>' +
        "</div>" +
      "</form>" +
    "</section>";

    /* what I asked for */
    html += '<section class="panel">' +
      '<div class="panel__head"><div><h3>My requests</h3>' +
      "<p>" + (mine.length ? mine.length + " in total" : "Nothing yet") + "</p></div></div>";

    if (open.length) {
      html += '<div class="list">' + open.map(function (r) {
        return requestCard(r, { canWithdraw: true });
      }).join("") + "</div>";
    } else {
      html += emptyState("No request waiting", "When you ask for leave, it shows here until a manager decides.");
    }

    if (past.length) {
      html += '<h4 style="margin:20px 0 10px;font-size:.8rem;letter-spacing:.04em;text-transform:uppercase;color:#667085">Already decided</h4>';
      html += '<div class="list">' + past.map(function (r) {
        return requestCard(r, {});
      }).join("") + "</div>";
    }

    html += "</section></div>";

    return html;
  }

  /* ---------------------------------------------------------
     8. tab: dashboard (managers)
     --------------------------------------------------------- */

  var COLS = [
    { key: "name", label: "Name", num: false },
    { key: "title", label: "Job title", num: false },
    { key: "reportsTo", label: "Reports to", num: false },
    { key: "allowance", label: "Days a year", num: true },
    { key: "approved", label: "Approved", num: true },
    { key: "pending", label: "Waiting", num: true },
    { key: "left", label: "Days left", num: true }
  ];

  function dashboardRows(useSearch) {
    var rows = peopleInTeam().map(function (p) {
      var s = summaryOf(p);
      return {
        person: p,
        name: p.name,
        title: personTitle(p),
        reportsTo: managerName(p) || "—",
        allowance: p.allowance,
        approved: s.approved,
        pending: s.pending,
        left: s.left
      };
    });

    if (useSearch && state.q.trim()) {
      var q = state.q.trim().toLowerCase();
      rows = rows.filter(function (r) {
        return r.name.toLowerCase().indexOf(q) !== -1;
      });
    }

    var key = state.sort.key;
    var dir = state.sort.dir === "asc" ? 1 : -1;

    rows.sort(function (a, b) {
      var x = a[key];
      var y = b[key];
      if (typeof x === "string") {
        return x.localeCompare(y) * dir;
      }
      if (x === y) return a.name.localeCompare(b.name);
      return (x < y ? -1 : 1) * dir;
    });

    return rows;
  }

  /* the table on its own, so the search box can refresh it without losing focus */
  var SORT_CHOICES = [
    { key: "name", dir: "asc", label: "Name (A to Z)" },
    { key: "name", dir: "desc", label: "Name (Z to A)" },
    { key: "left", dir: "desc", label: "Days left (most first)" },
    { key: "left", dir: "asc", label: "Days left (fewest first)" },
    { key: "approved", dir: "desc", label: "Approved (most first)" },
    { key: "pending", dir: "desc", label: "Waiting (most first)" },
    { key: "allowance", dir: "desc", label: "Days a year (most first)" },
    { key: "title", dir: "asc", label: "Job title" },
    { key: "reportsTo", dir: "asc", label: "Reports to" }
  ];

  function tableView() {
    var rows = dashboardRows(true);
    var html = "";

    if (!rows.length) {
      html += emptyState("Nobody found", "Try another name, or clear the search box.");
    } else {
      html += '<div class="tablewrap"><table class="table">' +
        "<caption class=\"sr-only\">Leave days for each person</caption><thead><tr>";

      COLS.forEach(function (col) {
        var active = state.sort.key === col.key;
        var arrow = active ? (state.sort.dir === "asc" ? I.up : I.down) : I.sort;
        html += '<th scope="col" class="' + (col.num ? "num" : "") + '" aria-sort="' +
          (active ? (state.sort.dir === "asc" ? "ascending" : "descending") : "none") + '">' +
          '<button class="sortbtn" type="button" data-sort="' + col.key + '" data-active="' + active + '">' +
          esc(col.label) + arrow + "</button></th>";
      });

      html += "</tr></thead><tbody>";

      rows.forEach(function (r) {
        var share = r.allowance > 0 ? Math.min(100, Math.round((r.approved / r.allowance) * 100)) : 100;
        var fillClass = r.approved >= r.allowance ? "bar__fill bar__fill--full" : "bar__fill";
        html += "<tr>" +
          '<td data-label="Name">' + personCell(r.person) + "</td>" +
          '<td data-label="Job title">' + esc(r.title) + "</td>" +
          '<td data-label="Reports to">' + esc(r.reportsTo) + "</td>" +
          '<td class="num" data-label="Days a year">' + r.allowance + "</td>" +
          '<td class="num" data-label="Approved">' + r.approved + "</td>" +
          '<td class="num" data-label="Waiting">' + r.pending + "</td>" +
          '<td class="num" data-label="Days left">' +
            '<span class="bar-cell"><span class="bar" aria-hidden="true"><span class="' + fillClass +
            '" style="width:' + share + '%"></span></span>' + r.left + "</span>" +
          "</td>" +
        "</tr>";
      });

      var totalAllowance = 0;
      var totalApproved = 0;
      var totalPending = 0;
      var totalLeft = 0;
      rows.forEach(function (r) {
        totalAllowance += r.allowance;
        totalApproved += r.approved;
        totalPending += r.pending;
        totalLeft += r.left;
      });

      html += "</tbody><tfoot><tr>" +
        '<td data-label="Total">Total</td>' +
        '<td data-label="Job title">' + rows.length + " people</td>" +
        '<td data-label="Reports to"></td>' +
        '<td class="num" data-label="Days a year">' + totalAllowance + "</td>" +
        '<td class="num" data-label="Approved">' + totalApproved + "</td>" +
        '<td class="num" data-label="Waiting">' + totalPending + "</td>" +
        '<td class="num" data-label="Days left">' + totalLeft + "</td>" +
        "</tr></tfoot></table></div>";
    }

    html += '<div class="form__actions" style="margin-top:16px">' +
      '<button class="btn btn--ghost btn--sm" type="button" data-act="csv">Download as a spreadsheet (CSV)</button>' +
      '<span class="tablecount">Showing ' + rows.length + " of " + peopleInTeam().length + " people</span>" +
      "</div>";

    return html;
  }

  function viewDashboard() {
    var team = peopleInTeam();

    var totalAllowance = 0;
    var totalApproved = 0;
    var totalPending = 0;
    var totalLeft = 0;
    team.forEach(function (p) {
      var s = summaryOf(p);
      totalAllowance += p.allowance;
      totalApproved += s.approved;
      totalPending += s.pending;
      totalLeft += s.left;
    });

    var viewer = me();
    var boss = state.team ? personById(state.team) : null;
    var everyone = viewer && viewer.seesAll;

    var who;
    if (boss) who = "The people under " + boss.name + " in " + state.data.workspace + ".";
    else if (everyone) who = "Everybody in " + state.data.workspace + " and how many days they have left.";
    else who = "Your team in " + state.data.workspace + " and how many days they have left.";

    var teams = teamChoices();

    var html = "";

    html += '<div class="head head--row">' +
      "<div><h2>Dashboard</h2><p>" + esc(who) + "</p></div>";

    if (teams.length) {
      html += '<div class="field field--team">' +
        '<label for="team">Team</label>' +
        '<select id="team">' +
          '<option value=""' + (state.team ? "" : " selected") + ">" +
            (everyone ? "Everyone" : "My whole team") + "</option>" +
          teams.map(function (m) {
            return '<option value="' + esc(m.id) + '"' + (state.team === m.id ? " selected" : "") + ">" +
              "Under " + esc(m.name) + "</option>";
          }).join("") +
        "</select></div>";
    }

    html += "</div>";

    html += '<div class="stats">' +
      '<div class="stat"><span class="stat__label">People</span><span class="stat__value num">' +
        team.length + "</span></div>" +
      '<div class="stat stat--ok"><span class="stat__label">Approved</span><span class="stat__value num">' +
        totalApproved + "</span>" +
        '<p class="stat__foot">of ' + totalAllowance + " days a year</p></div>" +
      '<div class="stat stat--warn"><span class="stat__label">Waiting</span><span class="stat__value num">' +
        totalPending + "</span>" +
        '<p class="stat__foot">' + (totalPending ? "needs a decision" : "all clear") + "</p></div>" +
      '<div class="stat stat--brand"><span class="stat__label">Days left</span><span class="stat__value num">' +
        totalLeft + "</span></div>" +
      "</div>";

    html += '<section class="panel" style="margin-top:24px">' +
      '<div class="panel__head">' +
        "<div><h3>Who has how many days left</h3>" +
        "<p>Weekends are not counted. You can sort the table.</p></div>" +
        '<div class="filters">' +
          '<div class="field field--search">' +
            '<label for="search">Search a name</label>' +
            '<input type="search" id="search" value="' + esc(state.q) + '" placeholder="For example: Mei">' +
          "</div>" +
          '<div class="field field--sort">' +
            '<label for="sortby">Sort by</label>' +
            '<select id="sortby">' + SORT_CHOICES.map(function (c) {
              var on = state.sort.key === c.key && state.sort.dir === c.dir;
              return '<option value="' + c.key + ":" + c.dir + '"' + (on ? " selected" : "") + ">" +
                esc(c.label) + "</option>";
            }).join("") + "</select>" +
          "</div>" +
        "</div>" +
      "</div>" +
      '<div id="tableArea">' + tableView() + "</div>" +
      "</section>";

    return html;
  }

  /* ---------------------------------------------------------
     9. tab: requests (managers)
     --------------------------------------------------------- */

  function viewRequests() {
    var ids = queueIds();
    var all = state.data.requests.filter(function (r) { return ids[r.personId]; });
    var waiting = all.filter(function (r) { return r.status === "pending"; }).sort(byStartAsc);
    var decided = all.filter(function (r) { return r.status !== "pending"; });
    decided.sort(function (a, b) { return (b.decidedAt || "").localeCompare(a.decidedAt || ""); });

    var html = "";

    html += '<div class="head"><h2>Requests</h2>' +
      "<p>You only see the people under you. The name of the person who decided is saved.</p></div>";

    html += '<section class="panel">' +
      '<div class="panel__head"><div><h3>Waiting for a decision</h3>' +
      "<p>" + (waiting.length ? waiting.length + " to look at" : "Nothing waiting") + "</p></div></div>";

    html += waiting.length
      ? '<div class="list">' + waiting.map(function (r) {
          return requestCard(r, { showWho: true, canDecide: true });
        }).join("") + "</div>"
      : emptyState("All clear", "When somebody under you asks for leave, the request arrives here.");

    html += "</section>";

    html += '<section class="panel" style="margin-top:20px">' +
      '<div class="panel__head"><div><h3>Already decided</h3>' +
      "<p>" + decided.length + " in total</p></div></div>";

    html += decided.length
      ? '<div class="list">' + decided.slice(0, 12).map(function (r) {
          return requestCard(r, { showWho: true, canUndo: true });
        }).join("") + "</div>"
      : emptyState("Nothing decided yet", "Approved and rejected requests from your people are listed here.");

    html += "</section>";

    return html;
  }

  /* ---------------------------------------------------------
     10. tab: people (managers)
     --------------------------------------------------------- */

  function viewPeople() {
    var html = "";

    html += '<div class="head"><h2>People</h2>' +
      "<p>Add the people in your company. Give each one a job title, days a year, and say who they report to.</p></div>";

    html += '<section class="panel">' +
      '<div class="panel__head"><div><h3>Add a person</h3>' +
      "<p>They can then sign in and ask for leave.</p></div></div>" +
      '<form class="form" data-form="addPerson" novalidate>' +
        '<div class="form__row">' +
          '<div class="field" id="field-newName">' +
            '<label for="newName">Full name <span class="must">*</span></label>' +
            '<input type="text" id="newName" name="newName" autocomplete="off" required>' +
            '<p class="error" id="err-newName"></p>' +
          "</div>" +
          '<div class="field">' +
            '<label for="newTitle">Job title</label>' +
            '<input type="text" id="newTitle" name="newTitle" autocomplete="off" placeholder="For example: Designer">' +
          "</div>" +
        "</div>" +
        '<div class="form__row">' +
          '<div class="field" id="field-newDays">' +
            '<label for="newDays">Days a year <span class="must">*</span></label>' +
            '<input type="number" id="newDays" name="newDays" min="0" max="365" step="1" value="20" required>' +
            '<p class="error" id="err-newDays"></p>' +
          "</div>" +
          '<div class="field">' +
            '<label for="newRole">Can approve leaves?</label>' +
            '<select id="newRole" name="newRole">' +
              '<option value="employee">No — they only ask for their own leave</option>' +
              '<option value="manager">Yes — they are a manager</option>' +
            "</select>" +
          "</div>" +
        "</div>" +
        '<div class="field">' +
          '<label for="newManager">Reports to</label>' +
          '<select id="newManager" name="newManager">' +
            '<option value="">Nobody (top of the company)</option>' +
            state.data.people.map(function (p) {
              return '<option value="' + esc(p.id) + '">' + esc(p.name) + "</option>";
            }).join("") +
          "</select>" +
          '<p class="hint">A manager only sees requests from the people below them in this line.</p>' +
        "</div>" +
        '<label class="check">' +
          '<input type="checkbox" name="newSeesAll"> ' +
          "<span>Can see the whole company on the dashboard</span>" +
        "</label>" +
        '<div class="form__actions"><button class="btn btn--primary" type="submit">Add person</button></div>' +
      "</form>" +
    "</section>";

    html += '<section class="panel" style="margin-top:20px">' +
      '<div class="panel__head"><div><h3>The team</h3>' +
      "<p>People are shown under the manager they report to.</p></div></div>";

    html += '<div class="list">' + peopleTree().map(function (row) {
      var p = row.person;
      var s = summaryOf(p);
      var boss = managerName(p);
      var can = canApprove(p);
      return '<article class="req' + (row.depth ? " req--lvl" + Math.min(row.depth, 2) : "") + '">' +
        '<div class="req__body">' +
          '<div class="req__top">' +
            '<span class="person">' + avatarOf(p) +
              '<span><span class="person__name">' + esc(p.name) + "</span>" +
              '<span class="person__sub">' + esc(personTitle(p)) + " · " + s.approved +
              " used · " + s.left + " left</span>" +
              (boss ? '<span class="person__sub">Reports to ' + esc(boss) + "</span>"
                    : '<span class="person__sub">Top of the company</span>') +
              "</span>" +
            "</span>" +
          "</div>" +
        "</div>" +
        '<div class="req__actions">' +
          '<form class="mini mini--stack" data-form="setPerson" data-id="' + esc(p.id) + '">' +
            '<div class="mini__row">' +
              '<label for="title-' + esc(p.id) + '">Job title</label>' +
              '<input type="text" id="title-' + esc(p.id) + '" name="title" autocomplete="off" value="' +
                esc(p.title || "") + '">' +
            "</div>" +
            '<div class="mini__row">' +
              '<label for="days-' + esc(p.id) + '">Days a year</label>' +
              '<input type="number" id="days-' + esc(p.id) + '" name="days" min="0" max="365" step="1" value="' +
                p.allowance + '">' +
            "</div>" +
            '<label class="check">' +
              '<input type="checkbox" name="canApprove"' + (can ? " checked" : "") + "> " +
              "<span>Can approve leaves</span>" +
            "</label>" +
            '<label class="check">' +
              '<input type="checkbox" name="seesAll"' + (p.seesAll ? " checked" : "") + "> " +
              "<span>Can see the whole company</span>" +
            "</label>" +
            '<div class="mini__save">' +
              '<button class="btn btn--ghost btn--sm" type="submit">Save</button>' +
            "</div>" +
          "</form>" +
        "</div>" +
      "</article>";
    }).join("") + "</div>";

    html += "</section>";

    return html;
  }

  /* ---------------------------------------------------------
     11. drawing the app
     --------------------------------------------------------- */

  var elSignin = document.getElementById("signin");
  var elApp = document.getElementById("app");
  var elMain = document.getElementById("main");
  var elTabs = document.getElementById("tabs");
  var elWorkspace = document.getElementById("workspaceName");
  var elMeName = document.getElementById("meName");
  var elMeRole = document.getElementById("meRole");
  var elWho = document.getElementById("who");
  var elToast = document.getElementById("toast");

  function tabsFor() {
    var tabs = [{ id: "mine", label: "My leave" }];
    if (isManager()) {
      tabs.push({ id: "dashboard", label: "Dashboard" });
      tabs.push({ id: "requests", label: "Requests", count: pendingCount() });
      tabs.push({ id: "people", label: "People" });
    }
    return tabs;
  }

  function renderTabs() {
    var tabs = tabsFor();
    var ok = tabs.some(function (t) { return t.id === state.tab; });
    if (!ok) state.tab = "mine";

    elTabs.innerHTML = tabs.map(function (t) {
      return '<button class="tab" type="button" data-tab="' + t.id + '"' +
        (state.tab === t.id ? ' aria-current="page"' : "") + ">" +
        esc(t.label) +
        (t.count ? '<span class="tabs__count">' + t.count + "</span>" : "") +
        "</button>";
    }).join("");
  }

  function renderMain() {
    if (!isManager() && state.tab !== "mine") state.tab = "mine";

    if (state.tab === "dashboard") elMain.innerHTML = viewDashboard();
    else if (state.tab === "requests") elMain.innerHTML = viewRequests();
    else if (state.tab === "people") elMain.innerHTML = viewPeople();
    else elMain.innerHTML = viewMine();

    var search = document.getElementById("search");
    if (search) {
      search.addEventListener("input", function () {
        state.q = search.value;
        var area = document.getElementById("tableArea");
        if (area) area.innerHTML = tableView();
      });
    }

    var sortby = document.getElementById("sortby");
    if (sortby) {
      sortby.addEventListener("change", function () {
        var parts = sortby.value.split(":");
        state.sort.key = parts[0];
        state.sort.dir = parts[1];
        var area = document.getElementById("tableArea");
        if (area) area.innerHTML = tableView();
      });
    }

    var teamBox = document.getElementById("team");
    if (teamBox) {
      teamBox.addEventListener("change", function () {
        state.team = teamBox.value;
        renderMain();
      });
    }
  }

  function render() {
    renderTabs();
    renderMain();
  }

  function showApp() {
    elSignin.hidden = true;
    elApp.hidden = false;

    var person = me();
    elWorkspace.textContent = state.data.workspace || "Leave Tracker";
    elMeName.textContent = person ? person.name : "";
    elMeRole.textContent = person ? personTitle(person) : "";

    render();
  }

  function showSignin() {
    elApp.hidden = true;
    elSignin.hidden = false;

    elWho.innerHTML = state.data.people.map(function (p) {
      return '<option value="' + esc(p.id) + '">' + esc(p.name) + " — " + esc(personTitle(p)) + "</option>";
    }).join("");

    var first = state.data.people[0];
    if (first) elWho.value = first.id;
  }

  function toast(message) {
    elToast.hidden = false;
    elToast.textContent = message;
    window.requestAnimationFrame(function () {
      elToast.setAttribute("data-show", "true");
    });
    window.clearTimeout(toast.timer);
    toast.timer = window.setTimeout(function () {
      elToast.setAttribute("data-show", "false");
      window.setTimeout(function () { elToast.hidden = true; }, 250);
    }, 3600);
  }

  /* ---------------------------------------------------------
     12. asking for leave
     --------------------------------------------------------- */

  function setFieldError(fieldId, errorId, message) {
    var field = document.getElementById(fieldId);
    var error = document.getElementById(errorId);
    if (field) field.setAttribute("data-invalid", message ? "true" : "false");
    if (error) error.textContent = message || "";
  }

  function clearErrors() {
    setFieldError("field-from", "err-from", "");
    setFieldError("field-to", "err-to", "");
    setFieldError("field-reason", "err-reason", "");
    var form = document.getElementById("err-form");
    if (form) form.textContent = "";
  }

  function updateDaysPreview() {
    var box = document.getElementById("daysOut");
    if (!box) return;
    var from = document.getElementById("from");
    var to = document.getElementById("to");
    var days = workingDays(from.value, to.value);
    var text;
    if (!from.value || !to.value) {
      text = "Pick your dates to see the number of working days.";
    } else if (days <= 0) {
      text = "That is not a working day. Weekends are free.";
    } else {
      text = dayNames(days) + " will be taken.";
    }
    box.innerHTML = I.sun + "<span>" + esc(text) + "</span>";
  }

  /* returns an object of errors, empty when the request is fine */
  function validateRequest(person, from, to) {
    var errors = {};

    if (!from) errors.from = "Please pick the first day.";
    if (!to) errors.to = "Please pick the last day.";

    if (!errors.from && !errors.to) {
      if (to < from) errors.to = "The last day cannot be before the first day.";

      var days = workingDays(from, to);
      if (days <= 0) errors.to = "Those days are all weekend. Please pick working days.";

      if (!errors.to) {
        var clash = state.data.requests.filter(function (r) {
          if (r.personId !== person.id) return false;
          if (r.status === "rejected") return false;
          return !(r.to < from || r.from > to);
        });
        if (clash.length) {
          errors.from = "You already have a request for those days: " +
            fmtRange(clash[0].from, clash[0].to) + ".";
        }

        var s = summaryOf(person);
        if (!errors.from && days > s.leftAfterPending) {
          errors.to = "You only have " + s.leftAfterPending + " " +
            (s.leftAfterPending === 1 ? "day" : "days") +
            " free. Please pick fewer days, or ask a manager for more.";
        }
      }
    }

    return errors;
  }

  function onApply(form) {
    clearErrors();

    var person = me();
    if (!person) return;

    var from = form.from.value;
    var to = form.to.value;
    var errors = validateRequest(person, from, to);

    if (errors.from || errors.to) {
      setFieldError("field-from", "err-from", errors.from || "");
      setFieldError("field-to", "err-to", errors.to || "");
      var firstBad = document.getElementById(errors.from ? "from" : "to");
      if (firstBad) firstBad.focus();
      return;
    }

    state.data.requests.push({
      id: uid("r"),
      personId: person.id,
      from: from,
      to: to,
      days: workingDays(from, to),
      reason: (form.reason.value || "").trim(),
      status: "pending",
      decidedBy: "",
      decidedAt: "",
      createdAt: iso(today())
    });

    writeStore(state.data);
    toast("Request sent. A manager will decide soon.");
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------------------------------------------------
     13. deciding a request
     --------------------------------------------------------- */

  /* keep the phone sort dropdown in step with the column headings */
  function syncSortSelect() {
    var box = document.getElementById("sortby");
    if (!box) return;
    var want = state.sort.key + ":" + state.sort.dir;
    for (var i = 0; i < box.options.length; i += 1) {
      if (box.options[i].value === want) { box.value = want; return; }
    }
    box.value = state.sort.key + ":" + (state.sort.dir === "asc" ? "asc" : "desc");
  }

  function findRequest(id) {
    for (var i = 0; i < state.data.requests.length; i += 1) {
      if (state.data.requests[i].id === id) return state.data.requests[i];
    }
    return null;
  }

  function decide(id, status) {
    var r = findRequest(id);
    var person = me();
    if (!r || !person) return;

    /* a manager may only decide for their own team */
    if (!queueIds()[r.personId]) {
      toast("That person does not report to you.");
      return;
    }

    r.status = status;
    r.decidedBy = person.id;
    r.decidedAt = iso(today());

    writeStore(state.data);
    toast(status === "approved" ? "Approved. The days are now taken." : "Rejected. The days are free again.");
    render();
  }

  function undoDecision(id) {
    var r = findRequest(id);
    if (!r) return;
    r.status = "pending";
    r.decidedBy = "";
    r.decidedAt = "";
    writeStore(state.data);
    toast("Back to waiting.");
    render();
  }

  function withdraw(id) {
    var person = me();
    var r = findRequest(id);
    if (!person || !r || r.personId !== person.id) return;

    var at = state.data.requests.indexOf(r);
    if (at > -1) state.data.requests.splice(at, 1);

    writeStore(state.data);
    toast("Request withdrawn.");
    render();
  }

  function setPerson(personId, form) {
    var person = personById(personId);
    if (!person) return;

    var days = Math.round(Number(form.days.value));
    if (isNaN(days) || days < 0 || days > 365) {
      toast("Please type a whole number of days from 0 to 365.");
      return;
    }

    var wasManager = person.role === "manager";
    var isNowManager = !!form.canApprove.checked;

    person.title = (form.title.value || "").trim();
    person.allowance = days;
    person.role = isNowManager ? "manager" : "employee";
    person.seesAll = isNowManager && !!form.seesAll.checked;

    writeStore(state.data);
    toast("Saved. " + person.name + " now has " + days + " days a year.");

    /* a manager who stops being one cannot stay on a manager-only tab */
    if (wasManager && !isNowManager && person.id === state.meId && state.tab !== "mine") {
      state.tab = "mine";
    }
    render();
  }

  function addPerson(form) {
    var name = (form.newName.value || "").trim();
    var title = (form.newTitle.value || "").trim();
    var role = form.newRole.value === "manager" ? "manager" : "employee";
    var days = Math.round(Number(form.newDays.value));
    var bossId = form.newManager.value;

    var bad = false;
    setFieldError("field-newName", "err-newName", "");
    setFieldError("field-newDays", "err-newDays", "");

    if (name.length < 2) {
      setFieldError("field-newName", "err-newName", "Please type a full name.");
      bad = true;
    } else {
      var same = state.data.people.some(function (p) {
        return p.name.toLowerCase() === name.toLowerCase();
      });
      if (same) {
        setFieldError("field-newName", "err-newName", "Somebody with this name is already in the list.");
        bad = true;
      }
    }

    if (isNaN(days) || days < 0 || days > 365) {
      setFieldError("field-newDays", "err-newDays", "Please type a whole number of days from 0 to 365.");
      bad = true;
    }

    if (bad) return;

    state.data.people.push({
      id: uid("p"),
      name: name,
      title: title,
      role: role,
      allowance: days,
      managerId: personById(bossId) ? bossId : "",
      seesAll: role === "manager" && !!form.newSeesAll.checked
    });

    writeStore(state.data);
    toast(name + " was added.");
    render();
  }

  /* ---------------------------------------------------------
     14. files: CSV, JSON, reset
     --------------------------------------------------------- */

  function csvText() {
    /* the whole team, even if a name is typed in the search box */
    var rows = dashboardRows(false);
    var lines = [["Name", "Job title", "Reports to", "Can approve", "Days a year", "Approved", "Waiting", "Days left"]];

    rows.forEach(function (r) {
      lines.push([
        r.name, r.title, r.reportsTo,
        canApprove(r.person) ? "Yes" : "No",
        r.allowance, r.approved, r.pending, r.left
      ]);
    });

    return lines.map(function (line) {
      return line.map(function (cell) {
        var text = String(cell);
        return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
      }).join(",");
    }).join("\r\n");
  }

  function downloadCsv() {
    download("leave-days-" + iso(today()) + ".csv", csvText(), "text/csv;charset=utf-8");
    toast("Spreadsheet downloaded.");
  }

  function downloadJson() {
    download("leave-tracker-" + iso(today()) + ".json", JSON.stringify(state.data, null, 2), "application/json");
    toast("Data downloaded. Keep this file safe.");
  }

  var elFile = document.getElementById("fileInput");

  document.getElementById("exportJson").addEventListener("click", downloadJson);

  document.getElementById("importJson").addEventListener("click", function () {
    elFile.click();
  });

  elFile.addEventListener("change", function () {
    var file = elFile.files && elFile.files[0];
    if (!file) return;

    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(String(reader.result));
        if (!data || !Array.isArray(data.people) || !Array.isArray(data.requests)) {
          throw new Error("bad shape");
        }
        state.data = data;
        writeStore(state.data);
        state.q = "";
        state.team = "";
        if (!personById(state.meId)) {
          state.meId = "";
          writeMe("");
        }
        toast("Data loaded from the file.");
        if (state.meId) { showApp(); } else { showSignin(); }
      } catch (err) {
        toast("That file could not be read. Please pick the file you exported.");
      }
      elFile.value = "";
    };
    reader.readAsText(file);
  });

  document.getElementById("resetData").addEventListener("click", function () {
    var sure = window.confirm("Reset the demo? All your people and requests will be replaced with the demo data.");
    if (!sure) return;

    state.data = makeDemoData();
    writeStore(state.data);
    state.q = "";
    state.team = "";
    state.tab = "mine";
    toast("The demo data is back.");
    if (state.meId) { showApp(); } else { showSignin(); }
  });

  document.getElementById("signOut").addEventListener("click", function () {
    state.meId = "";
    writeMe("");
    showSignin();
  });

  /* ---------------------------------------------------------
     15. wiring
     --------------------------------------------------------- */

  document.addEventListener("submit", function (event) {
    var form = event.target.closest("form[data-form]");
    if (!form) return;
    event.preventDefault();

    var kind = form.getAttribute("data-form");

    if (kind === "signin") {
      var id = document.getElementById("who").value;
      if (!personById(id)) return;
      state.meId = id;
      writeMe(id);
      state.tab = "mine";
      showApp();
      return;
    }

    if (kind === "apply") { onApply(form); return; }
    if (kind === "addPerson") { addPerson(form); return; }

    if (kind === "setPerson") {
      setPerson(form.getAttribute("data-id"), form);
    }
  });

  document.addEventListener("click", function (event) {
    var sortBtn = event.target.closest("[data-sort]");
    if (sortBtn) {
      var key = sortBtn.getAttribute("data-sort");
      if (state.sort.key === key) {
        state.sort.dir = state.sort.dir === "asc" ? "desc" : "asc";
      } else {
        state.sort.key = key;
        state.sort.dir = key === "name" || key === "title" ? "asc" : "desc";
      }
      var area = document.getElementById("tableArea");
      if (area) {
        area.innerHTML = tableView();
        var again = area.querySelector('[data-sort="' + key + '"]');
        if (again) again.focus();
      }
      syncSortSelect();
      return;
    }

    var tabBtn = event.target.closest("[data-tab]");
    if (tabBtn) {
      state.tab = tabBtn.getAttribute("data-tab");
      state.q = "";
      render();
      var active = document.querySelector('[data-tab="' + state.tab + '"]');
      if (active) active.focus();
      return;
    }

    var actBtn = event.target.closest("[data-act]");
    if (!actBtn) return;

    var act = actBtn.getAttribute("data-act");
    var id = actBtn.getAttribute("data-id");

    if (act === "approve" || act === "reject") {
      decide(id, act === "approve" ? "approved" : "rejected");
    } else if (act === "undo") {
      undoDecision(id);
    } else if (act === "withdraw") {
      withdraw(id);
    } else if (act === "csv") {
      downloadCsv();
    }
  });

  /* the small preview under the dates */
  document.addEventListener("input", function (event) {
    if (event.target.id === "from" || event.target.id === "to") updateDaysPreview();
  });

  document.addEventListener("reset", function (event) {
    if (event.target.id !== "applyForm") return;
    window.setTimeout(function () {
      clearErrors();
      updateDaysPreview();
    }, 0);
  });

  /* if the search box is rebuilt, ignore clicks inside it */
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && event.target.id === "search" && state.q) {
      state.q = "";
      renderMain();
      var box = document.getElementById("search");
      if (box) box.focus();
    }
  });

  /* ---------------------------------------------------------
     16. start
     --------------------------------------------------------- */

  var stored = readMe();
  if (stored && personById(stored)) {
    state.meId = stored;
    showApp();
  } else {
    state.meId = "";
    showSignin();
  }
})();
