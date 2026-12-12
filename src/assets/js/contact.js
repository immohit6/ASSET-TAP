(function () {
  var q = new URLSearchParams(location.search), t = q.get('type');
  if (t) { var r = document.querySelector('input[name="enquiry"][value="' + t + '"]'); if (r) r.checked = true; }
  var n = parseInt(q.get('equipment'), 10);
  if (n > 0) { var e = document.getElementById('equipment'); if (e) e.value = n; }
  var plan = q.get('plan');
  if (plan) { var m = document.getElementById('message'); if (m && !m.value) m.value = 'I am interested in the ' + plan.slice(0, 60) + ' plan.'; }
})();
