(function () {
  'use strict';
  var esc = function (v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pill = function (bg, fg) { return 'display:inline-block;align-self:flex-start;background:' + bg + ';color:' + fg + ';font-weight:600;font-size:13px;padding:5px 12px;border-radius:999px'; };
  var P = { use: pill('#DDE5FF', '#1B33B8'), free: pill('#D6F5E3', '#0B5A2E'), due: pill('#FFE8B8', '#7A4A00') };
  var D = { use: '#2447F5', free: '#1E9E5A', due: '#FFB800' };
  var base = [
    { name: 'Hilti TE 70 Rotary Hammer', tag: 'AT-04F2', status: 'In use', p: 'use', who: 'M. Reyes', where: 'Level 3, Bay 3', service: 'In 14 days', action: 'Check in', x: 22, y: 30, history: [
      { t: 'Today 08:12', text: 'M. Reyes checked it out at the yard' }, { t: 'Today 08:40', text: 'Tapped at Level 3, Bay 3' }, { t: 'Mon 16:55', text: 'Returned to the workshop by J. Okafor' }] },
    { name: 'ThinkPad T14, Design', tag: 'AT-7710', status: 'Available', p: 'free', who: 'Unassigned', where: 'IT cage', service: 'None due', action: 'Check out', x: 74, y: 22, history: [
      { t: 'Today 07:30', text: 'Returned by S. Patel' }, { t: 'Fri 09:05', text: 'Checked out by S. Patel' }, { t: 'Last week', text: 'Battery swapped in the IT cage' }] },
    { name: 'Transit Van 2', tag: 'AT-22C9', status: 'Service due', p: 'due', who: 'J. Okafor', where: 'Yard', service: 'Overdue 3 days', action: 'Send to repair', x: 40, y: 76, history: [
      { t: 'Today 06:50', text: 'Parked in the yard by J. Okafor' }, { t: 'Tue 17:20', text: 'Service flagged overdue' }, { t: 'Mon 07:10', text: 'Checked out by J. Okafor' }] },
    { name: 'Makita Table Saw', tag: 'AT-9B31', status: 'In use', p: 'use', who: 'D. Chen', where: 'Workshop', service: 'In 30 days', action: 'Check in', x: 74, y: 52, history: [
      { t: 'Today 09:02', text: 'D. Chen checked it out' }, { t: 'Wed 15:40', text: 'Blade replaced' }, { t: 'Last week', text: 'Returned to the workshop' }] },
    { name: 'Scissor Lift SL-4', tag: 'AT-31E8', status: 'Available', p: 'free', who: 'Unassigned', where: 'Yard', service: 'In 9 days', action: 'Check out', x: 84, y: 78, history: [
      { t: 'Yesterday', text: 'Inspection passed by A. Novak' }, { t: 'Mon 14:15', text: 'Returned by M. Reyes' }, { t: 'Last week', text: 'Moved to the east yard' }] }
  ];
  var ucs = [
    { label: 'Construction', title: 'Know which crew has the saw.', body: 'Tools walk off sites every week. A tap at the gate and at the bay keeps every drill, lift and laser level accounted for.', points: [{ t: 'Check tools out to a crew in one tap' }, { t: 'Flag overdue returns by end of shift' }, { t: 'Log inspections for lifts and ladders' }] },
    { label: 'IT and offices', title: 'Laptops, monitors and badges, all found.', body: 'Hand out hardware without a form. Tap on handover, tap on return, and keep a clean record for every employee.', points: [{ t: 'Assign devices to people, not desks' }, { t: 'Track warranty and refresh dates' }, { t: 'Offboard a leaver with a single audit' }] },
    { label: 'Fleet', title: 'Every vehicle, every service, on time.', body: 'Tag the van, the trailer and the fuel card. Service reminders follow mileage or date, and drivers tap in at the start of a shift.', points: [{ t: 'Service reminders by date or use' }, { t: 'Driver check-in and check-out' }, { t: 'Full history for resale and insurance' }] },
    { label: 'Events', title: 'Load in. Load out. Nothing left behind.', body: 'Tap each case onto the truck and again at the venue. The load-out audit takes minutes, and missing gear shows before the doors close.', points: [{ t: 'Pack lists that update as you tap' }, { t: 'Venue and truck locations' }, { t: 'Damage notes with photos' }] }
  ];
  var S = { sel: 0, tick: 0, uc: 0 };

  function model() {
    var assets = base.map(function (a, i) {
      var on = i === S.sel;
      return Object.assign({}, a, {
        pillStyle: P[a.p],
        pinLabel: a.name + ', ' + a.status,
        pinStyle: 'position:absolute;left:calc(' + a.x + '% - 22px);top:calc(' + a.y + '% - 22px);width:44px;height:44px;background:none;border:0;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;font-family:inherit',
        dotStyle: 'display:block;border-radius:50%;background:' + D[a.p] + ';width:' + (on ? 22 : 14) + 'px;height:' + (on ? 22 : 14) + 'px;box-shadow:0 0 0 ' + (on ? 6 : 3) + 'px ' + (on ? 'rgba(10,16,32,0.9)' : 'rgba(255,255,255,0.95)'),
        tagStyle: 'position:absolute;top:44px;left:50%;transform:translateX(-50%);white-space:nowrap;font-family:JetBrains Mono,monospace;font-size:11px;padding:3px 8px;border-radius:8px;' + (on ? 'background:#0A1020;color:#fff' : 'background:#fff;color:#4A5468;border:1px solid #D9DEE7')
      });
    });
    var events = assets.map(function (a) { return { text: a.who !== 'Unassigned' ? a.who + ' tapped ' + a.name + ' at ' + a.where : a.name + ' is available at ' + a.where }; });
    var tabs = ucs.map(function (u, i) {
      return { label: u.label, style: 'cursor:pointer;font-family:inherit;font-weight:600;font-size:16px;padding:12px 22px;min-height:44px;border-radius:999px;' + (i === S.uc ? 'background:#0A1020;color:#fff;border:1px solid #0A1020' : 'background:#fff;color:#0A1020;border:1px solid #C3CBDA') };
    });
    return { assets: assets, events: events, tabs: tabs, cur: assets[S.sel], ev: events[S.tick % events.length], uc: ucs[S.uc] };
  }
  function get(scope, path) {
    return path.split('.').reduce(function (o, k) { return o == null ? '' : o[k]; }, scope);
  }
  function fill(tpl, scope) {
    return tpl.replace(/\{\{\s*([\w.$]+)\s*\}\}/g, function (_, p) { return esc(get(scope, p)); });
  }
  function render() {
    var m = model();
    document.querySelectorAll('[data-b]').forEach(function (el) { var v = String(get(m, el.getAttribute('data-b'))); if (el.textContent !== v) el.textContent = v; });
    document.querySelectorAll('[data-bs]').forEach(function (el) { el.style.cssText = get(m, el.getAttribute('data-bs')); });
    document.querySelectorAll('[data-list]').forEach(function (w) {
      var list = get(m, w.getAttribute('data-list')), v = w.getAttribute('data-as'), t = w.querySelector('template').innerHTML;
      var out = w.querySelector('.out');
      if (!out) { out = document.createElement('div'); out.className = 'out'; out.style.display = 'contents'; w.appendChild(out); }
      var h = list.map(function (item, i) { var sc = Object.assign({}, m, { $index: i }); sc[v] = item; return fill(t, sc); }).join('');
      if (out.getAttribute('data-h') !== h) { out.innerHTML = h; out.setAttribute('data-h', h); }
    });
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el) return;
    var a = el.getAttribute('data-act'), i = +el.getAttribute('data-i');
    if (a === 'pickAsset') S.sel = i;
    else if (a === 'pickTab') S.uc = i;
    else if (a === 'next') S.sel = (S.sel + 1) % base.length;
    render();
  });
  render();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(function () { S.tick++; render(); }, 3200);
  // loss calculator
  var A = document.getElementById('calc-assets');
  if (A) {
    var Pc = document.getElementById('calc-pct'), C = document.getElementById('calc-cost'), O = document.getElementById('calc-out'), L = document.getElementById('calc-lost');
    var fmt = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
    var calc = function () {
      var a = Math.max(0, +A.value || 0), p = Math.min(100, Math.max(0, +Pc.value || 0)), c = Math.max(0, +C.value || 0);
      var lost = a * p / 100;
      L.textContent = fmt.format(Math.round(lost));
      O.textContent = fmt.format(Math.round(lost * c));
    };
    [A, Pc, C].forEach(function (el) { el.addEventListener('input', calc); });
    calc();
  }
  // condensed bar after the hero
  var bar = document.getElementById('sbar');
  if (bar) {
    var tick = function () { bar.classList.toggle('on', window.scrollY > 700); };
    window.addEventListener('scroll', tick, { passive: true }); tick();
  }
})();
