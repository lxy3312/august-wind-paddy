(() => {
  const body = document.body, ui = document.getElementById('ui');
  const reveal = document.getElementById('reveal'), guide = document.getElementById('guide');
  const hold = new Set();
  let open = false, timer;
  const hidden = () => body.classList.contains('no-ui') || body.classList.contains('hidden');
  function renew() {
    if (!open) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (guide.open || hold.size || ui.querySelector(':focus-visible')) renew();
      else setOpen(false);
    }, 4300);
  }
  function setOpen(wanted) {
    open = wanted && !hidden();
    body.classList.toggle('hud-open', open);
    reveal.setAttribute('aria-expanded', String(open));
    reveal.setAttribute('aria-label', open ? '收起操作' : '显示操作');
    ui.inert = !open;
    clearTimeout(timer);
    if (open) renew();
  }
  reveal.addEventListener('click', () => setOpen(!open));
  ui.addEventListener('pointermove', renew);
  ui.addEventListener('focusin', renew);
  ui.addEventListener('pointerdown', e => { hold.add(e.pointerId); renew(); });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    window.addEventListener(type, e => { if (hold.delete(e.pointerId)) renew(); });
  }
  window.addEventListener('blur', () => { hold.clear(); renew(); });
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && open && !guide.open) {
      const fromDock = ui.contains(document.activeElement);
      setOpen(false);
      if (fromDock) reveal.focus();
    }
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hold.clear(); setOpen(false); }
  });
  new MutationObserver(() => {
    if (hidden() && open) setOpen(false);
    else if (!open && !ui.inert) ui.inert = true;
  }).observe(body, {attributes: true, attributeFilter: ['class']});
})();
