(function () {
  'use strict';
  var esc = function (v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pill = function (bg, fg) { return 'display:inline-block;align-self:flex-start;background:' + bg + ';color:' + fg + ';font-weight:600;font-size:13px;padding:5px 12px;border-radius:999px'; };
  var P = { use: pill('#DDE5FF', '#1B33B8'), free: pill('#D6F5E3', '#0B5A2E'), due: pill('#FFE8B8', '#7A4A00') };
  var D = { use: '#2447F5', free: '#1E9E5A', due: '#FFB800' };
  var base = [
    { name: 'DD cabinet key', tag: 'AT-0DD1', status: 'In use', p: 'use', who: 'RN S. Patel', where: 'Ward 2', service: 'Handover due 14:00', action: 'Hand over', x: 22, y: 30, history: [
      { t: 'Today 07:00', text: 'Handed over by RN A. Novak to RN S. Patel' }, { t: 'Yesterday 19:00', text: 'Accepted by RN A. Novak at night handover' }, { t: 'Yesterday 07:02', text: 'Accepted by RN S. Patel at morning handover' }] },
    { name: 'Medication fridge key', tag: 'AT-0FK2', status: 'Available', p: 'free', who: 'Unassigned', where: 'Medication room', service: 'Next check tonight', action: 'Check out', x: 74, y: 22, history: [
      { t: 'Today 06:55', text: 'Returned by EN L. Nguyen' }, { t: 'Yesterday 18:10', text: 'Checked out by EN L. Nguyen' }, { t: 'Mon 07:05', text: 'Returned by RN A. Novak' }] },
    { name: 'Patient hoist H-4', tag: 'AT-0H04', status: 'Service due', p: 'due', who: 'Wing B', where: 'Wing B', service: 'Overdue 3 days', action: 'Send to repair', x: 40, y: 76, history: [
      { t: 'Today 06:50', text: 'Seen in Wing B corridor' }, { t: 'Tue 17:20', text: 'Safety check flagged overdue' }, { t: 'Last month', text: 'Safety check passed by facilities' }] },
    { name: 'Obs machine 3', tag: 'AT-0B03', status: 'Available', p: 'free', who: 'Unassigned', where: 'Equipment store', service: 'Calibration in 30 days', action: 'Check out', x: 74, y: 46, history: [
      { t: 'Today 08:20', text: 'Returned to the equipment store by EN L. Nguyen' }, { t: 'Today 06:10', text: 'Taken to Ward 2 for the morning round' }, { t: 'Last week', text: 'Calibration passed' }] },
    { name: 'Ward 2 duty phone', tag: 'AT-0P12', status: 'In use', p: 'use', who: 'RN M. Osei', where: 'Wing B', service: 'Battery check Friday', action: 'Hand over', x: 84, y: 78, history: [
      { t: 'Today 07:01', text: 'Handed over by RN A. Novak to RN M. Osei' }, { t: 'Yesterday 19:00', text: 'Charged and returned to the nurses station' }, { t: 'Mon 07:00', text: 'Handed over to RN A. Novak' }] }
  ];
  var ucs = [
    { label: 'Aged care', title: 'Every key, phone and hoist, accounted for at handover.', body: 'Shifts change fast. A tap passes the DD keys, the duty phone and the medication round tablet from one nurse to the next, with a name and a time.', points: [{ t: 'Shift handover in two taps' }, { t: 'Alerts when a key or phone is not returned' }, { t: 'Safety-check reminders for hoists and beds' }] },
    { label: 'Hospital wards', title: 'Find the obs machine before the round starts.', body: 'Shared equipment moves between wards all day. See where each item was last tapped and who had it.', points: [{ t: 'Last-seen location for shared equipment' }, { t: 'Calibration and service reminders' }, { t: 'Audit a whole ward in minutes' }] },
    { label: 'Keys and medication', title: 'Know who held the keys, every time.', body: 'DD cabinet, medication fridge and treatment room keys each get a tag. Every handover is logged with a name and a time.', points: [{ t: 'Named custody of every key' }, { t: 'Alert if a key is not returned by end of shift' }, { t: 'A history that cannot be edited' }] },
    { label: 'Community care', title: 'Phones and kit that leave the building.', body: 'Support workers take phones, tablets and mobility aids out on visits. See what is out and who has it.', points: [{ t: 'Check devices out to a named worker' }, { t: 'Reminders to return and recharge' }, { t: 'A full record for each item' }] }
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
