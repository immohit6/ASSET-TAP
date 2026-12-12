/* AssetTap hands-on demo. Every name, ID, PIN and time here is fictional and nothing is saved or sent. */
(function () {
  'use strict';
  var root = document.getElementById('demo');
  if (!root) return;
  var $ = function (s, r) { return (r || root).querySelector(s); };
  var esc = function (v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var fmt = function (m) { var h = Math.floor(m / 60) % 24, mi = m % 60, ap = h >= 12 ? 'pm' : 'am', h12 = h % 12 || 12; return h12 + ':' + (mi < 10 ? '0' : '') + mi + ' ' + ap; };
  var HOURS = 8 * 60; // demo rule: due back 8 hours after collecting

  var SECTORS = {
    hospital: { label: 'Hospital', group: 'Riverside Health (fictional group)', sites: [
      { key: 'a', name: 'Riverside Hospital', place: 'Ward 4', items: [['Ward 4 phone', 'phone'], ['Emergency department phone', 'phone'], ['Radio 1', 'radio'], ['Radio 2', 'radio'], ['Utility room keys', 'keys'], ['Ward tablet', 'tablet']] },
      { key: 'b', name: 'Eastbank Hospital', place: 'Ward 2', items: [['Ward 2 phone', 'phone'], ['Radio 1', 'radio'], ['Treatment room keys', 'keys'], ['Ward 2 tablet', 'tablet']] }] },
    aged: { label: 'Aged care', group: 'Willow Care (fictional group)', sites: [
      { key: 'a', name: 'Willow Gardens', place: 'Wing B', items: [['Wing B phone', 'phone'], ['Wing A phone', 'phone'], ['Radio 1', 'radio'], ['Radio 2', 'radio'], ['Medication trolley keys', 'keys'], ['Wing tablet', 'tablet']] },
      { key: 'b', name: 'Banksia Court', place: 'Wing 1', items: [['Wing 1 phone', 'phone'], ['Radio 1', 'radio'], ['Medication trolley keys', 'keys'], ['Wing 1 tablet', 'tablet']] }] }
  };
  var GUIDE = [['collect', 'Collect an item as staff'], ['return', 'Return an item'], ['handover', 'Offer and accept a handover'], ['shift', 'Complete a shift handover'], ['overdue', 'Spot overdue equipment as a manager'], ['site', 'Switch facility']];
  var STAFF = [{ id: '1042', pin: '2468', name: 'Priya S.', active: true }, { id: '2093', pin: '1357', name: 'Tom R.', active: true }, { id: '3310', pin: '9024', name: 'Mei L.', active: true }];

  var st;
  function fresh(sector) {
    var def = SECTORS[sector], now = 14 * 60 + 30, nid = 1, keepRole = st && st.role;
    var sites = {};
    def.sites.forEach(function (sd, si) {
      var items = sd.items.map(function (it) { return { id: nid++, name: it[0], type: it[1], out: false, holder: null, at: null, due: null, offer: null }; });
      var history = [];
      if (si === 0) {
        items[0].out = true; items[0].holder = '1042'; items[0].at = 7 * 60 + 2; items[0].due = items[0].at + HOURS;
        items[3].out = true; items[3].holder = '2093'; items[3].at = 6 * 60; items[3].due = 14 * 60;
        history = [[6 * 60, 'Collected', items[3].name, 'Tom R.'], [7 * 60 + 2, 'Collected', items[0].name, 'Priya S.']];
      } else {
        items[0].out = true; items[0].holder = '3310'; items[0].at = 13 * 60; items[0].due = 13 * 60 + 40;
        items[2].out = true; items[2].holder = '2093'; items[2].at = 9 * 60 + 15; items[2].due = 9 * 60 + 15 + HOURS;
        history = [[9 * 60 + 15, 'Collected', items[2].name, 'Tom R.'], [13 * 60, 'Collected', items[0].name, 'Mei L.']];
      }
      sites[sd.key] = { def: sd, items: items, history: history };
    });
    st = { sector: sector, site: 'a', sites: sites, role: keepRole || 'staff', now: now, items: sites.a.items, history: sites.a.history, staff: STAFF.map(function (s) { return Object.assign({}, s); }), step: 'pick', pick: null, action: null, mode: 'equipment', shift: { step: 'out', out: null, inn: null }, msg: '', result: null, label: null, nextId: nid, did: {} };
  }
  function setSite(key) { st.site = key; st.items = st.sites[key].items; st.history = st.sites[key].history; st.step = 'pick'; st.pick = null; st.msg = ''; st.label = null; st.shift = { step: 'out', out: null, inn: null }; }
  var curSite = function () { return st.sites[st.site].def; };
  var did = function (k) { st.did[k] = true; };
  function counts(site) { var c = { ok: 0, out: 0, late: 0 }; site.items.forEach(function (i) { if (!i.out) c.ok++; else if (st.now > i.due) c.late++; else c.out++; }); return c; }
  var name = function (id) { var s = st.staff.filter(function (x) { return x.id === id; })[0]; return s ? s.name : 'Unknown'; };
  var status = function (it) { if (!it.out) return ['ok', 'Available']; if (st.now > it.due) return ['late', 'Overdue ' + (st.now - it.due) + ' min']; if (it.offer) return ['warn', 'Offered to ' + name(it.offer)]; return ['out', 'With staff']; };
  var itemById = function (id) { return st.items.filter(function (i) { return i.id === id; })[0]; };
  var auth = function (id, pin) { var w = st.staff.filter(function (x) { return x.id === id && x.pin === pin; })[0]; if (!w) return { msg: 'That Employee ID and PIN do not match. Check the demo staff below and try again.' }; if (!w.active) return { msg: w.name + ' no longer has access. A manager can switch it back on.' }; return { who: w }; };
  var hint = function () { return '<div class="notice"><strong>Demo staff</strong><br>' + st.staff.map(function (s) { return '<span class="mono">' + s.id + ' / ' + s.pin + '</span> ' + esc(s.name) + (s.active ? '' : ' (access off)'); }).join('<br>') + '</div>'; };
  var creds = function (p) { p = p || ''; return '<div class="field"><label for="' + p + 'emp">Employee ID</label><input id="' + p + 'emp" inputmode="numeric" autocomplete="off" type="text"></div><div class="field"><label for="' + p + 'pin">PIN</label><input id="' + p + 'pin" inputmode="numeric" autocomplete="off" type="password" maxlength="6"></div>'; };
  var msgEl = function () { return '<p class="status-msg" role="alert" style="color:var(--late)">' + esc(st.msg) + '</p>'; };
  var pill = function (s) { return '<span class="pill pill-' + s[0] + '">' + esc(s[1]) + '</span>'; };

  // ---------- staff view
  function tabs() {
    return '<div class="seg" role="group" aria-label="Staff workflow" style="margin-bottom:14px"><button type="button" data-mode="equipment" aria-pressed="' + (st.mode === 'equipment') + '">Equipment</button><button type="button" data-mode="shift" aria-pressed="' + (st.mode === 'shift') + '">Shift handover</button></div>';
  }
  function equipmentView() {
    if (st.step === 'pick') {
      return '<h3>Shared tablet</h3><p style="color:var(--muted)">Scan an equipment QR label, or choose the item here. On a real device a label scan opens the item directly.</p><div class="stack" style="margin-top:14px">' +
        st.items.map(function (it) { var s = status(it); return '<button class="item-btn" data-pick="' + it.id + '"><span><strong>' + esc(it.name) + '</strong><br><small class="mono">' + (it.out ? 'Held by ' + esc(name(it.holder)) : 'On the shelf') + '</small></span>' + pill(s) + '</button>'; }).join('') + '</div>';
    }
    var item = itemById(st.pick);
    if (st.step === 'choose') {
      var offered = item.offer ? '<div class="callout callout-neutral">Offered to ' + esc(name(item.offer)) + ', who needs to sign in and accept.</div><button class="btn btn-primary" data-act="accept">Accept the handover</button>' : '<button class="btn btn-primary" data-act="return">Return it</button><button class="btn btn-line" data-act="offer">Hand it to a colleague</button>';
      return '<h3>' + esc(item.name) + '</h3><p style="color:var(--muted)">Held by ' + esc(name(item.holder)) + '. What would you like to do?</p><div class="stack" style="margin-top:12px">' + offered + '<button class="btn btn-line" data-back>Back</button></div>';
    }
    if (st.step === 'signin') {
      var verb = { collect: 'Collect', return: 'Return', offer: 'Offer handover of', accept: 'Accept handover of' }[st.action];
      var to = st.action === 'offer' ? '<div class="field"><label for="to">Hand over to</label><select id="to">' + st.staff.filter(function (x) { return x.id !== item.holder; }).map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + '</option>'; }).join('') + '</select></div>' : '';
      return '<h3>' + verb + ' ' + esc(item.name) + '</h3><form class="form" id="signin" style="margin-top:12px" novalidate>' + creds() + to + msgEl() + '<div class="row"><button class="btn btn-primary" type="submit">' + verb.replace(' of', '') + '</button><button class="btn btn-line" type="button" data-back>Back</button></div>' + hint() + '</form>';
    }
    return resultView();
  }
  function resultView() {
    var r = st.result;
    return '<h3>' + esc(r.title) + '</h3><p style="font:700 1.5rem var(--display)">' + esc(r.item) + '</p><div style="margin:12px 0">' + r.rows.map(function (x) { return '<div class="kv"><span>' + esc(x[0]) + '</span><span class="mono">' + esc(x[1]) + '</span></div>'; }).join('') + '</div>' + (r.note ? '<div class="callout callout-neutral" style="margin-bottom:12px">' + esc(r.note) + '</div>' : '') + '<button class="btn btn-primary" data-done>Done</button>';
  }
  function shiftView() {
    var sh = st.shift;
    if (sh.step === 'done') return resultView();
    var head = '<h3>Shift handover</h3><p style="color:var(--muted)">Where enabled. The outgoing and incoming staff each confirm, and can leave a note. It does not move any equipment.</p>';
    if (sh.step === 'out') return head + '<form class="form" id="shift-out" style="margin-top:12px" novalidate><strong>Outgoing staff</strong>' + creds('o-') + msgEl() + '<button class="btn btn-primary" type="submit">Confirm outgoing</button>' + hint() + '</form>';
    if (sh.step === 'in') return head + '<div class="callout callout-ok" style="margin:12px 0">' + esc(sh.out.name) + ' confirmed as outgoing.</div><form class="form" id="shift-in" novalidate><strong>Incoming staff</strong>' + creds('i-') + msgEl() + '<button class="btn btn-primary" type="submit">Confirm incoming</button></form>';
    return head + '<div class="callout callout-ok" style="margin:12px 0">' + esc(sh.out.name) + ' (outgoing) and ' + esc(sh.inn.name) + ' (incoming) have both confirmed.</div><form class="form" id="shift-note"><div class="field"><label for="note">Handover note (optional)</label><textarea id="note" placeholder="e.g. Radio 2 battery is low."></textarea></div><button class="btn btn-primary" type="submit">Complete shift handover</button></form>';
  }
  function staffView() { return tabs() + (st.mode === 'shift' ? shiftView() : equipmentView()); }

  // ---------- manager view
  function managerView() {
    var avail = 0, out = 0, late = 0;
    var overview = '<div class="group"><div class="group-head"><strong>' + esc(SECTORS[st.sector].group) + '</strong><span class="mono">All facilities</span></div>' + Object.keys(st.sites).map(function (k) { var site = st.sites[k], c = counts(site); return '<button type="button" class="group-row" data-site="' + k + '"' + (k === st.site ? ' aria-current="true"' : '') + '><span><strong>' + esc(site.def.name) + '</strong><small>' + esc(site.def.place) + '</small></span><span class="mini-counts"><span>' + c.ok + ' available</span><span>' + c.out + ' with staff</span><span class="' + (c.late ? 'is-late' : '') + '">' + c.late + ' overdue</span></span></button>'; }).join('') + '</div>';
    st.items.forEach(function (i) { var s = status(i)[0]; if (s === 'ok') avail++; else if (s === 'late') late++; else out++; });
    var order = { late: 0, warn: 1, out: 2, ok: 3 };
    var rows = st.items.slice().sort(function (a, b) { return order[status(a)[0]] - order[status(b)[0]]; }).map(function (i) {
      return '<tr><td><strong>' + esc(i.name) + '</strong></td><td>' + pill(status(i)) + '</td><td>' + (i.out ? esc(name(i.holder)) : '—') + '</td><td class="mono">' + (i.out ? fmt(i.due) : '—') + '</td><td><button class="btn btn-line btn-sm" data-label="' + i.id + '">QR label</button></td></tr>';
    }).join('');
    var attn = st.items.filter(function (i) { return i.out && (st.now > i.due || i.due - st.now <= 60 || i.offer); }).map(function (i) {
      var late = st.now > i.due;
      return '<li class="callout ' + (late ? 'callout-late' : 'callout-neutral') + '">' + esc(i.name) + ' with ' + esc(name(i.holder)) + ': ' + (late ? 'overdue by ' + (st.now - i.due) + ' min' : 'due back at ' + fmt(i.due)) + (i.offer ? '. Handover offered to ' + esc(name(i.offer)) + ', not yet accepted' : '') + '</li>';
    }).join('') || '<li class="callout callout-ok">Nothing needs attention at handover.</li>';
    var hist = st.history.slice(-8).reverse().map(function (h) { return '<li><span class="mono">' + fmt(h[0]) + '</span><span>' + esc(h[1]) + ': ' + esc(h[2]) + ' (' + esc(h[3]) + ')</span></li>'; }).join('');
    var label = st.label ? (function () { var it = st.items.filter(function (i) { return i.id === st.label; })[0]; return it ? '<div class="stack" style="margin-top:12px"><div class="label-card">' + qr(it.id + it.name) + '<div><strong>' + esc(it.name) + '</strong><br><small class="mono">AT-' + String(it.id).padStart(4, '0') + '</small></div></div><small>Preview only. This pattern is not a scannable code.</small></div>' : ''; })() : '';
    if (late) did('overdue');
    return overview + '<div class="grid g3" style="margin-top:16px"><div class="stat"><b>' + avail + '</b><span>Available</span></div><div class="stat"><b>' + out + '</b><span>With staff</span></div><div class="stat"><b style="color:' + (late ? 'var(--late)' : 'inherit') + '">' + late + '</b><span>Overdue</span></div></div>' +
      '<div class="grid" style="gap:24px;margin-top:20px" id="mgr-grid"><div class="stack"><h3>Live board · ' + esc(curSite().name) + ', ' + esc(curSite().place) + '</h3><div class="table-wrap"><table class="board"><thead><tr><th>Item</th><th>Status</th><th>Holder</th><th>Due back</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' + label + '</div>' +
      '<div class="stack"><h3>Needs attention at handover</h3><ul class="ledger" style="gap:8px;list-style:none;padding:0;margin:0">' + attn + '</ul><h3 style="margin-top:12px">History</h3><ul class="ledger">' + hist + '</ul></div></div>' +
      '<div class="grid g2" style="margin-top:28px"><form class="card form" id="register"><h3>Register equipment</h3><div class="field"><label for="reg-name">Name</label><input id="reg-name" type="text" placeholder="e.g. Ward 4 radio 3"></div><div class="field"><label for="reg-type">Type</label><select id="reg-type"><option>phone</option><option>radio</option><option>keys</option><option>tablet</option></select></div><button class="btn btn-primary" type="submit">Register and preview QR label</button></form>' +
      '<div class="card stack"><h3>Staff access</h3>' + st.staff.map(function (s) { return '<label class="switch"><input type="checkbox" data-staff="' + s.id + '"' + (s.active ? ' checked' : '') + '> <span>' + esc(s.name) + ' <small class="mono">' + s.id + '</small></span></label>'; }).join('') + '<small>Turn access off and that person can no longer collect or return in this demo.</small></div></div>';
  }

  function qr(seed) {
    var h = 2166136261; for (var i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    var n = 21, cells = '', f = function (x, y, ox, oy) { var dx = x - ox, dy = y - oy; return dx >= 0 && dx < 7 && dy >= 0 && dy < 7 && (dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx > 1 && dx < 5 && dy > 1 && dy < 5)); };
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      h = Math.imul(h ^ (x * 31 + y * 17), 1103515245) + 12345;
      var on = f(x, y, 0, 0) || f(x, y, n - 7, 0) || f(x, y, 0, n - 7) || ((x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9) ? false : ((h >>> 16) & 1));
      if (on) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
    }
    return '<svg class="qr" viewBox="0 0 21 21" role="img" aria-label="QR label preview" shape-rendering="crispEdges"><rect width="21" height="21" fill="#fff"/><g fill="#13201E">' + cells + '</g></svg>';
  }

  // ---------- render
  function render() {
    $('#demo-clock').textContent = fmt(st.now);
    $('#demo-banner-place').textContent = SECTORS[st.sector].label + ' · ' + curSite().name + ' · ' + curSite().place;
    root.querySelectorAll('[data-sector]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-sector') === st.sector ? 'true' : 'false'); });
    root.querySelectorAll('[data-role]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-role') === st.role ? 'true' : 'false'); });
    var fs = $('#demo-sites'); fs.innerHTML = Object.keys(st.sites).map(function (k) { return '<button type="button" data-site="' + k + '" aria-pressed="' + (k === st.site) + '">' + esc(st.sites[k].def.name) + '</button>'; }).join('');
    $('#demo-view').innerHTML = st.role === 'staff' ? '<div class="tablet" style="max-width:460px;margin:0 auto"><div class="screen" style="min-height:420px">' + staffView() + '</div></div>' : managerView();
    var done = GUIDE.filter(function (g) { return st.did[g[0]]; }).length;
    $('#demo-guide').innerHTML = '<div class="guide-head"><strong>Things to try</strong><span class="mono">' + done + ' of ' + GUIDE.length + '</span></div><ul>' + GUIDE.map(function (g) { return '<li class="' + (st.did[g[0]] ? 'is-done' : '') + '"><span class="tick" aria-hidden="true"></span>' + esc(g[1]) + (st.did[g[0]] ? '<span class="sr-only"> (done)</span>' : '') + '</li>'; }).join('') + '</ul>' + (done === GUIDE.length ? '<p class="guide-done">That is the full workflow. <a href="contact.html?type=demo">Book a demo</a> to see it with your own wards.</p>' : '');
    var g = $('#mgr-grid'); if (g && window.matchMedia('(max-width:800px)').matches) g.style.gridTemplateColumns = 'minmax(0,1fr)';
    var fi = root.querySelector('#demo-view input, #demo-view select'); if (fi && st.role === 'staff' && (st.step === 'signin' || st.mode === 'shift')) fi.focus();
  }

  root.addEventListener('click', function (e) {
    var t = e.target.closest('button'); if (!t) return;
    if (t.hasAttribute('data-sector')) { var keep = st.role; fresh(t.getAttribute('data-sector')); st.role = keep; return render(); }
    if (t.hasAttribute('data-role')) { st.role = t.getAttribute('data-role'); st.step = 'pick'; st.mode = 'equipment'; st.msg = ''; return render(); }
    if (t.hasAttribute('data-mode')) { st.mode = t.getAttribute('data-mode'); st.msg = ''; if (st.mode === 'shift' && st.shift.step === 'done') st.shift = { step: 'out', out: null, inn: null }; return render(); }
    if (t.hasAttribute('data-pick')) { st.pick = +t.getAttribute('data-pick'); st.msg = ''; var pi = itemById(st.pick); if (pi.out) { st.step = 'choose'; } else { st.action = 'collect'; st.step = 'signin'; } return render(); }
    if (t.hasAttribute('data-act')) { st.action = t.getAttribute('data-act'); st.step = 'signin'; st.msg = ''; return render(); }
    if (t.hasAttribute('data-back') || t.hasAttribute('data-done')) { if (st.mode === 'shift') st.shift = { step: 'out', out: null, inn: null }; st.step = 'pick'; st.pick = null; st.msg = ''; return render(); }
    if (t.hasAttribute('data-label')) { st.label = +t.getAttribute('data-label'); return render(); }
    if (t.id === 'demo-advance') { st.now += 30; return render(); }
    if (t.hasAttribute('data-site')) { if (t.getAttribute('data-site') !== st.site) did('site'); setSite(t.getAttribute('data-site')); return render(); }
    if (t.id === 'demo-reset') { var r = st.role, s2 = st.sector; fresh(s2); st.role = r; return render(); }
  });
  root.addEventListener('change', function (e) {
    var id = e.target.getAttribute && e.target.getAttribute('data-staff');
    if (id) { st.staff.forEach(function (s) { if (s.id === id) s.active = e.target.checked; }); render(); }
  });
  root.addEventListener('submit', function (e) {
    e.preventDefault();
    if (e.target.id === 'signin') {
      var au = auth($('#emp').value.trim(), $('#pin').value.trim());
      if (!au.who) { st.msg = au.msg; return render(); }
      var who = au.who, item = itemById(st.pick), act = st.action;
      if (act === 'collect') {
        item.out = true; item.holder = who.id; item.at = st.now; item.due = st.now + HOURS; item.offer = null;
        st.history.push([st.now, 'Collected', item.name, who.name]); did('collect');
        st.result = { title: 'Collected', item: item.name, rows: [['Collected by', who.name], ['Time', fmt(st.now)], ['Due back', fmt(item.due)]] };
      } else if (act === 'return') {
        var held = name(item.holder);
        item.out = false; item.holder = null; item.at = null; item.due = null; item.offer = null;
        st.history.push([st.now, 'Returned', item.name, who.name + (held !== who.name ? ', held by ' + held : '')]); did('return');
        st.result = { title: 'Returned', item: item.name, rows: [['Returned by', who.name], ['Time', fmt(st.now)], ['Status', 'Available again']] };
      } else if (act === 'offer') {
        if (who.id !== item.holder) { st.msg = 'Only the current holder can offer this item (' + name(item.holder) + ' has it now).'; return render(); }
        var to = $('#to').value; item.offer = to;
        st.history.push([st.now, 'Handover offered', item.name, who.name + ' to ' + name(to)]);
        st.result = { title: 'Handover offered', item: item.name, rows: [['Offered by', who.name], ['Offered to', name(to)], ['Time', fmt(st.now)]], note: name(to) + ' now needs to sign in and accept. ' + who.name + ' still holds it until then.' };
      } else if (act === 'accept') {
        if (who.id !== item.offer) { st.msg = 'This handover was offered to ' + name(item.offer) + ', who needs to sign in to accept it.'; return render(); }
        var from = name(item.holder);
        item.holder = who.id; item.offer = null;
        st.history.push([st.now, 'Handed over', item.name, from + ' to ' + who.name]); did('handover');
        st.result = { title: 'Handover accepted', item: item.name, rows: [['Now held by', who.name], ['Previously held by', from], ['Time', fmt(st.now)], ['Due back', fmt(item.due)]] };
      }
      st.step = 'result'; return render();
    }
    if (e.target.id === 'shift-out') {
      var a1 = auth($('#o-emp').value.trim(), $('#o-pin').value.trim());
      if (!a1.who) { st.msg = a1.msg; return render(); }
      st.shift.out = a1.who; st.shift.step = 'in'; st.msg = ''; return render();
    }
    if (e.target.id === 'shift-in') {
      var a2 = auth($('#i-emp').value.trim(), $('#i-pin').value.trim());
      if (!a2.who) { st.msg = a2.msg; return render(); }
      if (a2.who.id === st.shift.out.id) { st.msg = 'The incoming person needs to be someone other than the outgoing person.'; return render(); }
      st.shift.inn = a2.who; st.shift.step = 'note'; st.msg = ''; return render();
    }
    if (e.target.id === 'shift-note') {
      var note = $('#note').value.trim();
      st.history.push([st.now, 'Shift handover', curSite().place, st.shift.out.name + ' to ' + st.shift.inn.name]);
      st.result = { title: 'Shift handover recorded', item: curSite().place, rows: [['Outgoing', st.shift.out.name], ['Incoming', st.shift.inn.name], ['Time', fmt(st.now)]].concat(note ? [['Note', note]] : []), note: 'No equipment was transferred. Items stay with their current holders until they are returned or handed over.' };
      did('shift'); st.shift.step = 'done'; return render();
    }
    if (e.target.id === 'register') {
      var nm = $('#reg-name').value.trim(); if (!nm) { $('#reg-name').focus(); return; }
      var it = { id: st.nextId++, name: nm, type: $('#reg-type').value, out: false, holder: null, at: null, due: null, offer: null };
      st.items.push(it); st.history.push([st.now, 'Registered', nm, 'Manager']); st.label = it.id; render();
    }
  });
  fresh('hospital'); if (location.hash === '#manager') st.role = 'manager'; render();
})();
