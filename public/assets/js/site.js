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

  // ---- links into the existing app (hidden until configured)
  var cfg = window.ASSETTAP_CONFIG || {};
  var map = { 'staff-signin': 'staffSignInUrl', 'manager-signin': 'managerSignInUrl', 'subscribe': 'subscribeUrl', 'privacy': 'privacyUrl', 'terms': 'termsUrl' };
  $$('[data-app]').forEach(function (a) {
    var url = cfg[map[a.getAttribute('data-app')]];
    if (url) { a.href = url; a.hidden = false; }
  });

  // ---- hero board: gentle cycle between a few example states
  var mini = $('#mini-board');
  if (mini) {
    var frames = [
      [['Ward phone', 'out', 'With staff', 'Due 3:00 pm'], ['Radio 2', 'ok', 'Available', 'In the charging dock'], ['Treatment room keys', 'ok', 'Available', 'On the key board'], ['Shared tablet', 'out', 'With staff', 'Due 3:00 pm']],
      [['Ward phone', 'late', 'Overdue', 'Due 3:00 pm'], ['Radio 2', 'out', 'With staff', 'Due 3:00 pm'], ['Treatment room keys', 'ok', 'Available', 'On the key board'], ['Shared tablet', 'out', 'With staff', 'Due 3:00 pm']],
      [['Ward phone', 'ok', 'Available', 'Returned 3:12 pm'], ['Radio 2', 'out', 'With staff', 'Due 3:00 pm'], ['Treatment room keys', 'out', 'With staff', 'Due 3:00 pm'], ['Shared tablet', 'ok', 'Available', 'Returned 2:48 pm']]
    ];
    var fi = 0;
    var drawMini = function () {
      $('.mini-grid', mini).innerHTML = frames[fi].map(function (t) {
        return '<div class="mini-tile"><div class="nm">' + t[0] + '</div><span class="pill pill-' + t[1] + '">' + t[2] + '</span><div class="meta">' + t[3] + '</div></div>';
      }).join('');
    };
    drawMini();
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setInterval(function () { fi = (fi + 1) % frames.length; drawMini(); }, 3200);
    }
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
      $('#story-text').textContent = m.text();
      $('#story-range').value = S.i;
      $('#story-range').setAttribute('aria-valuetext', m.time + ', ' + m.short);
      $$('.scrub-stops button', story).forEach(function (b, k) { b.setAttribute('aria-pressed', k === S.i ? 'true' : 'false'); });
      $$('.seg button', story).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-sector') === S.sector ? 'true' : 'false'); });
    };
    $('#story-range').addEventListener('input', function (e) { S.i = +e.target.value; draw(); });
    $$('.scrub-stops button', story).forEach(function (b, k) { b.addEventListener('click', function () { S.i = k; draw(); }); });
    $$('.seg button', story).forEach(function (b) { b.addEventListener('click', function () { S.sector = b.getAttribute('data-sector'); draw(); }); });
    draw();
  }
})();
