(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  // ---- mobile menu
  var btn = $('.menu-btn'), nav = $('#site-nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }


  // ---- scrollable tables must be reachable by keyboard (WCAG 2.1.1). Also covers tables drawn later by scripts.
  var fixScroll = function () {
    $$('.table-wrap:not([data-kb])').forEach(function (w) {
      w.setAttribute('data-kb', '1');
      if (w.scrollWidth > w.clientWidth + 1 || true) { w.setAttribute('tabindex', '0'); w.setAttribute('role', 'region'); if (!w.getAttribute('aria-label')) w.setAttribute('aria-label', 'Equipment table, scrolls sideways on small screens'); }
    });
  };
  fixScroll();
  if (window.MutationObserver) new MutationObserver(function () { fixScroll(); }).observe(document.body, { childList: true, subtree: true });

  // ---- links into the existing app (hidden until configured)
  var cfg = window.ASSETTAP_CONFIG || {};
  var map = { 'staff-signin': 'staffSignInUrl', 'manager-signin': 'managerSignInUrl', 'subscribe': 'subscribeUrl', 'privacy': 'privacyUrl', 'terms': 'termsUrl' };
  $$('[data-app]').forEach(function (a) {
    var key = a.getAttribute('data-app');
    var url = key === 'signin' ? (cfg.managerSignInUrl || cfg.staffSignInUrl) : cfg[map[key]];
    if (url) { a.href = url; a.hidden = false; }
  });

  // ---- hero board: a realistic live board that moves through the 3:00 pm handover
  var hb = $('#hero-board');
  if (hb) {
    var esc = function (v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
    var P = { ok: 'Available', out: 'With staff', late: 'Overdue' };
    // [item, state, label, holder, due]
    var frames = [
      { feed: '2:48 pm · Shared tablet returned by Tom R.', rows: [['Ward 4 phone', 'out', 'With staff', 'Priya S.', '3:00 pm'], ['Radio 2', 'ok', 'Available', '—', '—'], ['Treatment room keys', 'out', 'With staff', 'Mei L.', '5:00 pm'], ['Shared tablet', 'ok', 'Available', '—', '—']] },
      { feed: '3:05 pm · Ward 4 phone is 5 minutes overdue', rows: [['Ward 4 phone', 'late', 'Overdue 5 min', 'Priya S.', '3:00 pm'], ['Radio 2', 'out', 'With staff', 'Tom R.', '3:30 pm'], ['Treatment room keys', 'out', 'With staff', 'Mei L.', '5:00 pm'], ['Shared tablet', 'ok', 'Available', '—', '—']] },
      { feed: '3:12 pm · Ward 4 phone returned by Priya S.', rows: [['Ward 4 phone', 'ok', 'Available', '—', '—'], ['Radio 2', 'out', 'With staff', 'Tom R.', '3:30 pm'], ['Treatment room keys', 'out', 'With staff', 'Mei L.', '5:00 pm'], ['Shared tablet', 'ok', 'Available', '—', '—']] }
    ];
    var fi = 0, timer = null;
    var drawHero = function (animate) {
      var f = frames[fi], c = { ok: 0, out: 0, late: 0 };
      f.rows.forEach(function (r) { c[r[1]]++; });
      $('#hb-stats').innerHTML = '<div><b>' + c.ok + '</b><span>Available</span></div><div><b>' + c.out + '</b><span>With staff</span></div><div class="' + (c.late ? 'is-late' : '') + '"><b>' + c.late + '</b><span>Overdue</span></div>';
      $('#hb-rows').innerHTML = f.rows.map(function (r) { return '<tr><th scope="row">' + esc(r[0]) + '</th><td><span class="pill pill-' + r[1] + '">' + esc(r[2]) + '</span></td><td>' + esc(r[3]) + '</td><td class="mono">' + esc(r[4]) + '</td></tr>'; }).join('');
      var feed = $('#hb-feed'); feed.textContent = f.feed;
      if (animate) { feed.classList.remove('flash'); void feed.offsetWidth; feed.classList.add('flash'); }
    };
    drawHero(false);
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var start = function () { if (!reduce && !timer) timer = setInterval(function () { fi = (fi + 1) % frames.length; drawHero(true); }, 3600); };
    var stop = function () { clearInterval(timer); timer = null; };
    start();
    hb.addEventListener('mouseenter', stop); hb.addEventListener('mouseleave', start);
    hb.addEventListener('focusin', stop); hb.addEventListener('focusout', start);
  }

  // ---- one phone through a shift
  var story = $('#story');
  if (story) {
    var names = { hospital: { item: 'Ward 4 phone', place: 'Ward 4' }, aged: { item: 'Wing B phone', place: 'Wing B' } };
    var S = { sector: 'hospital', i: 0 };
    var moments = [
      { time: '7:00 am', short: 'Collected', title: 'Collected at the start of shift',
        text: function () { return 'A staff member scans the phone’s QR label, enters their Employee ID and PIN, and collects it. AssetTap confirms the collection and shows when it is due back.'; } },
      { time: '3:05 pm', short: 'Overdue', title: 'The manager sees who has it',
        text: function () { return 'The live board shows the phone is five minutes overdue and who is holding it, so the manager knows who to ask before handover.'; } },
      { time: '3:12 pm', short: 'Returned', title: 'Returned on the shared tablet',
        text: function () { return 'The holder returns it on the shared tablet with their Employee ID and PIN. The phone is available again and the history keeps both events.'; } }
    ];
    var tablet = function (n, i) {
      if (i === 0) return '<h3>Collected</h3><div class="big">' + n.item + '</div><span class="pill pill-out">With you</span><div><div class="kv"><span>Employee</span><span class="mono">1042</span></div><div class="kv"><span>Collected</span><span class="mono">7:00 am</span></div><div class="kv"><span>Due back</span><span class="mono">3:00 pm</span></div></div>';
      if (i === 1) return '<h3>Shared tablet</h3><div class="big">Scan a label or choose equipment</div><div class="callout callout-neutral">Then sign in with your Employee ID and PIN to collect or return.</div>';
      return '<h3>Returned</h3><div class="big">' + n.item + '</div><span class="pill pill-ok">Available again</span><div><div class="kv"><span>Returned by</span><span class="mono">Employee 1042</span></div><div class="kv"><span>Returned</span><span class="mono">3:12 pm</span></div></div>';
    };
    var board = function (n, i) {
      var pill = ['<span class="pill pill-out">With staff</span>', '<span class="pill pill-late">Overdue 5 min</span>', '<span class="pill pill-ok">Available</span>'][i];
      var holder = i === 2 ? 'None' : 'Employee 1042';
      var due = i === 2 ? 'Returned 3:12 pm' : '3:00 pm';
      var call = i === 1 ? '<div class="callout callout-late">Needs attention at handover: ' + n.item + ' is with Employee 1042.</div>' : '<div class="callout callout-ok">Nothing needs attention.</div>';
      var led = [['7:00 am', 'Collected by Employee 1042']];
      if (i === 2) led.push(['3:12 pm', 'Returned by Employee 1042']);
      return '<h3>Live board · ' + n.place + '</h3><div class="table-wrap" style="margin-top:12px"><table class="board compact" style="min-width:0"><thead><tr><th>Item</th><th>Status</th><th>Holder</th><th>Due</th></tr></thead><tbody><tr><td><strong>' + n.item + '</strong></td><td>' + pill + '</td><td>' + holder + '</td><td class="mono">' + due + '</td></tr></tbody></table></div><div style="margin-top:12px">' + call + '</div><h4 style="margin:16px 0 0;font:600 .95rem var(--body)">History</h4><ul class="ledger">' + led.map(function (l) { return '<li><span class="mono">' + l[0] + '</span><span>' + l[1] + '</span></li>'; }).join('') + '</ul>';
    };
    var draw = function () {
      var n = names[S.sector], m = moments[S.i];
      $('#tablet-screen').innerHTML = tablet(n, S.i);
      $('#board-screen').innerHTML = board(n, S.i);
      $('#story-title').textContent = m.time + '. ' + m.title;
      $('#story-range').setAttribute('aria-valuetext', m.time + ', ' + m.short);
      $('#story-text').textContent = m.text();
      $('#story-range').value = S.i;
      $('#story-range').setAttribute('aria-valuetext', m.time + ', ' + m.short);
      $$('.timeline button', story).forEach(function (b, k) { b.setAttribute('aria-pressed', k === S.i ? 'true' : 'false'); });
      $$('.seg button', story).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-sector') === S.sector ? 'true' : 'false'); });
    };
    $('#story-range').addEventListener('input', function (e) { S.i = +e.target.value; draw(); });
    $$('.timeline button', story).forEach(function (b, k) { b.addEventListener('click', function () { S.i = k; draw(); }); });
    $$('.seg button', story).forEach(function (b) { b.addEventListener('click', function () { S.sector = b.getAttribute('data-sector'); draw(); }); });
    draw();
  }
})();
