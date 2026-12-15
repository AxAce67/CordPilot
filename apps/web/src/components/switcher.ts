const sized = new WeakSet<Element>();
const resize = new ResizeObserver((entries) => entries.forEach((e) => place(e.target as HTMLElement)));

function place(el: HTMLElement) {
  const active = el.querySelector<HTMLElement>(':scope > [aria-pressed="true"]');
  if (!active) {
    delete el.dataset.slide;
    return;
  }
  el.style.setProperty("--pill-x", active.offsetLeft + "px");
  el.style.setProperty("--pill-y", active.offsetTop + "px");
  el.style.setProperty("--pill-w", active.offsetWidth + "px");
  el.style.setProperty("--pill-h", active.offsetHeight + "px");
  if (el.dataset.slide !== undefined) return;
  el.dataset.slide = "";
  // Enable the transition only after the first position is painted, so tabs do not slide in on page load.
  requestAnimationFrame(() => requestAnimationFrame(() => (el.dataset.animate = "")));
}

function scan() {
  document.querySelectorAll<HTMLElement>(".switcher").forEach((el) => {
    if (!sized.has(el)) {
      sized.add(el);
      resize.observe(el);
    }
    place(el);
  });
}

export function slideSwitchers() {
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-pressed"] });
  void document.fonts.ready.then(scan);
  scan();
}
