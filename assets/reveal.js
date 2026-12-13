/* Cards ease in as they scroll into view. Content is only hidden by this script, so without JavaScript (or with reduced motion) everything is simply visible. */
(function () {
  if (!('IntersectionObserver' in window)) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var items = document.querySelectorAll('.lift');
  var vh = window.innerHeight || 800;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  Array.prototype.forEach.call(items, function (el, i) {
    if (el.getBoundingClientRect().top < vh) return;          // already on screen: leave it alone
    el.classList.add('reveal');
    el.style.transitionDelay = (i % 4) * 60 + 'ms';
    io.observe(el);
  });
  // Cards injected later (live pricing) get the same treatment.
  new MutationObserver(function (muts) {
    muts.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) {
      if (n.nodeType === 1 && n.classList && n.classList.contains('lift') && n.getBoundingClientRect().top >= vh) { n.classList.add('reveal'); io.observe(n); }
    }); });
  }).observe(document.body, { childList: true, subtree: true });
})();
