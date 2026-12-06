// What the page does: the pages, read by scrolling, the bars that join them,
// the ending, and the reader that opens documents in full. The globe is in globe.js.
//
// Home is the first screen and the Index. The pages follow one another down
// the screen; on a large screen each stays in place while the next slides up
// over it. Every page has its own address (#about, #plan...), so links, the
// back button and bookmarks work. Without this script the pages simply scroll.

(() => {
  const root = document.documentElement;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stacked = window.matchMedia('(min-width: 993px) and (min-height: 640px)');
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const two = (n) => String(n).padStart(2, '0');

  // ---------- The first screen, as it was ----------
  // The name crosses the screen at a steady pace, is pushed along by the
  // scroll, and turns round (easing through a standstill) when the page is
  // scrolled back. The portrait leaves more slowly than the page.

  const nameTrack = document.querySelector('.stage-track');
  if (nameTrack && !calm) {
    let unit = 0, travelled = 0, pace = 1, heading = 1, lastY = window.scrollY, shown = true;
    const measureName = () => { unit = nameTrack.firstElementChild.getBoundingClientRect().width; };
    measureName();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureName);
    window.addEventListener('resize', measureName);
    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      if (y !== lastY) heading = y > lastY ? 1 : -1;
      lastY = y;
    }, { passive: true });
    if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { shown = entry.isIntersecting; }).observe(nameTrack);
    let last = performance.now();
    (function step(time) {
      const dt = Math.min(time - last, 60);
      last = time;
      if (shown && unit) {
        pace += (heading - pace) * (1 - Math.exp(-dt / 180));
        travelled += pace * (unit / 18000) * dt;         // one name every 18 seconds
        let x = -((travelled + window.scrollY * 0.4) % unit);
        if (x > 0) x -= unit;
        nameTrack.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
      }
      requestAnimationFrame(step);
    })(last);
  }

  const stageEl = document.querySelector('.stage');
  const stagePhoto = document.querySelector('.stage-photo figure');
  const roleArrow = document.querySelector('.stage-role .arrow');
  const globeEl = document.querySelector('.globe');
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  const wideScreen = window.matchMedia('(min-width: 721px)');
  let stageH = stageEl ? stageEl.offsetHeight : 0;
  window.addEventListener('resize', () => { stageH = stageEl.offsetHeight; });
  function stageFrame() {
    if (calm || !stageEl) return;
    const y = window.scrollY;
    const vh = window.innerHeight;
    if (y > stageH) return;
    const depth = wideScreen.matches && finePointer.matches;
    if (stagePhoto) stagePhoto.style.setProperty('--drift', (depth ? y * 0.3 : 0).toFixed(1) + 'px');
    if (roleArrow) roleArrow.style.setProperty('--turn', (clamp((y - (stageH - vh)) / vh, 0, 1) * 90).toFixed(1) + 'deg');
    if (globeEl) globeEl.style.setProperty('--turn', (clamp(y / vh, 0, 1) * 90).toFixed(1) + 'deg');
  }

  // ---------- The pages ----------

  const pages = Array.from(document.querySelectorAll('.page'));
  const keys = pages.map((page) => page.id.replace(/^page-/, ''));
  const bar = document.querySelector('.pagebar');
  const foot = document.querySelector('.pagefoot');
  const track = bar.querySelector('.pb-track');
  const now = bar.querySelector('[data-pb-now]');
  const prev = foot.querySelector('.pf-prev');
  const next = foot.querySelector('.pf-next');
  const closing = document.querySelector('.closing');
  bar.querySelector('[data-pb-all]').textContent = two(pages.length);
  bar.hidden = false;
  foot.hidden = false;

  // One mark on the line for every page; pointing at one shows its name.
  const marks = pages.map((page, i) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = `#${keys[i]}`;
    a.dataset.name = page.dataset.short;
    a.setAttribute('aria-label', page.dataset.short);
    li.append(a);
    track.append(li);
    return a;
  });

  let current = -2; // the page being read; -1 before the pages begin

  function setCurrent(index) {
    if (index === current) return;
    current = index;
    if (index < 0) return;
    const page = pages[index];
    now.textContent = two(index + 1);
    marks.forEach((mark, i) => {
      mark.classList.toggle('is-past', i < index);
      if (i === index) mark.setAttribute('aria-current', 'page');
      else mark.removeAttribute('aria-current');
    });
    prev.href = index > 0 ? `#${keys[index - 1]}` : '#index';
    prev.querySelector('.pf-name').textContent = index > 0 ? pages[index - 1].dataset.short : 'Index';
    next.href = index < pages.length - 1 ? `#${keys[index + 1]}` : '#contact';
    next.querySelector('.pf-name').textContent = index < pages.length - 1 ? pages[index + 1].dataset.short : 'Contact';
    root.dataset.tone = ['sky', 'tint', 'dark'].find((t) => page.classList.contains(`tone-${t}`)) || 'white';
  }

  // A page taller than the window scrolls instead of staying in place.
  const inners = pages.map((page) => page.querySelector('.page-in'));
  const covers = pages.map(() => 0);
  let talls = pages.map(() => false);
  function measure() {
    pages.forEach((page) => page.classList.remove('is-tall'));
    // A page is too tall when what it holds does not fit between the bars.
    talls = pages.map((page, i) => {
      if (!stacked.matches) return false;
      const style = getComputedStyle(page);
      const room = window.innerHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
      let top = Infinity, bottom = -Infinity;
      for (const child of inners[i].querySelectorAll('*')) {
        if (!child.offsetParent && child.tagName !== 'svg') continue;
        const box = child.getBoundingClientRect();
        top = Math.min(top, box.top);
        bottom = Math.max(bottom, box.bottom);
      }
      return bottom - top > room + 2;
    });
    pages.forEach((page, i) => page.classList.toggle('is-tall', talls[i]));
  }

  // ---------- The ending: the curve flattens as the dark block comes up ----------

  const curve = document.querySelector('.curve i');
  const closingMove = document.querySelector('.closing-move');
  const closingArrow = document.querySelector('.closing-top .arrow');
  const slid = document.querySelector('[data-slide]');
  const wide = window.matchMedia('(min-width: 721px)');
  const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  let waiting = false;
  function frame() {
    waiting = false;
    stageFrame();
    const vh = window.innerHeight;
    const tops = pages.map((page) => page.getBoundingClientRect().top);
    const endTop = closing ? closing.getBoundingClientRect().top : Infinity;

    // The page being read is the last one whose top has passed the middle of the window.
    let index = -1;
    tops.forEach((top, i) => { if (top <= vh * 0.5) index = i; });
    setCurrent(index);
    root.classList.toggle('bars-on', index >= 0 && endTop > vh * 0.55);

    // A page being covered dims and settles back.
    // Only the page being covered changes, and only when its value does.
    if (!calm) {
      pages.forEach((page, i) => {
        const coverTop = i < pages.length - 1 ? tops[i + 1] : endTop;
        let cover = stacked.matches && !talls[i] ? clamp(1 - coverTop / vh, 0, 1) : 0;
        cover = Math.round(cover * 200) / 200;
        if (cover === covers[i]) return;
        covers[i] = cover;
        const inner = inners[i];
        if (cover === 0) {
          inner.style.transform = '';
          inner.style.opacity = '';
          inner.style.willChange = '';
        } else {
          inner.style.willChange = 'transform, opacity';
          inner.style.transform = `translate3d(0, ${(-cover * 4 * vh / 100).toFixed(1)}px, 0) scale(${(1 - cover * 0.05).toFixed(4)})`;
          inner.style.opacity = (1 - cover * 0.55).toFixed(3);
        }
      });
    }

    if (closing && !calm && endTop < vh * 1.2) {
      const box = closing.getBoundingClientRect();
      const done = clamp((vh - box.top) / box.height, 0, 1);
      const depth = wide.matches && pointer.matches;
      if (curve) curve.style.setProperty('--curve', ((1 - done) * (wide.matches ? 10 : 7.5)).toFixed(2) + 'vh');
      if (closingMove) closingMove.style.setProperty('--rise', (depth ? -(1 - done) * box.height * 0.4 : 0).toFixed(1) + 'px');
      if (slid) slid.style.setProperty('--slide', (depth ? (1 - done) * box.height * 0.1 : 0).toFixed(1) + 'px');
      if (closingArrow) closingArrow.style.setProperty('--turn', ((1 - done) * 15).toFixed(1) + 'deg');
    }
  }
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(frame); } };
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', () => { measure(); ask(); });
  measure();
  frame();
  // Pictures that arrive late can make a page taller.
  window.addEventListener('load', () => { measure(); ask(); });

  // ---------- A page's words rise into place the first time it arrives ----------

  if (!calm && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove('is-waiting');
        entry.target.classList.add('is-arriving');
        seen.unobserve(entry.target);
      });
    }, { threshold: 0, rootMargin: '0px 0px -12% 0px' }); // start as the page comes in, so it is settled by the time it covers the window
    pages.forEach((page) => {
      if (page.getBoundingClientRect().top < window.innerHeight * 0.7) return; // already on screen
      page.classList.add('is-waiting');
      seen.observe(page);
    });
  }

  // ---------- Links, keys ----------

  let chosenAt = 0; // a document chosen from the Index stays in front while the page scrolls under the pointer
  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    // The Index card for the cover letter brings the letter to the front.
    if (link.dataset.front) {
      const sheets = document.querySelector('#page-documents .sheets');
      if (sheets) sheets.dataset.front = link.dataset.front;
      chosenAt = Date.now();
    }
  });

  // Arrow keys go to the next or previous page; Escape goes back to the Index.
  const go = (id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    history.pushState(null, '', `#${id}`);
  };
  document.addEventListener('keydown', (event) => {
    if (current < 0 || root.classList.contains('is-reading')) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'ArrowRight') { event.preventDefault(); go(current < pages.length - 1 ? keys[current + 1] : 'contact'); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); go(current > 0 ? keys[current - 1] : 'index'); }
    else if (event.key === 'Escape') { go('index'); }
  });

  // ---------- Sheets: point at one to bring it to the front ----------

  document.querySelectorAll('.sheets').forEach((sheets) => {
    const page = sheets.closest('.page');
    page.querySelectorAll('[data-sheet]').forEach((item) => {
      const front = () => { sheets.dataset.front = item.dataset.sheet; };
      item.addEventListener('pointerenter', () => { if (Date.now() - chosenAt > 2500) front(); });
      item.addEventListener('focusin', front);
    });
  });

  // ---------- The time in Beirut ----------

  const clock = document.querySelector('[data-beirut-time]');
  if (clock && window.Intl) {
    try {
      const format = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Beirut', hour: '2-digit', minute: '2-digit', hour12: true, timeZoneName: 'short' });
      const tell = () => { clock.textContent = format.format(new Date()); };
      tell();
      window.setInterval(tell, 1000);
    } catch (error) { /* keep the fallback text */ }
  }

  // ---------- The reader ----------

  const reader = document.querySelector('.reader');
  if (reader) {
    const title = reader.querySelector('#reader-title');
    const body = reader.querySelector('.reader-body');
    const download = reader.querySelector('.reader-download');
    const canModal = typeof reader.showModal === 'function';
    let openedBy = null;

    function openDocument(id, opener) {
      const template = document.getElementById(id);
      if (!template || !template.content) return;
      title.textContent = template.dataset.title || '';
      body.replaceChildren(template.content.cloneNode(true));
      if (template.dataset.download) {
        download.href = template.dataset.download;
        download.hidden = false;
      } else {
        download.hidden = true;
      }
      openedBy = opener || null;
      if (canModal) reader.showModal();
      else reader.setAttribute('open', '');
      reader.focus({ preventScroll: true });
      reader.scrollTop = 0;
      root.classList.add('is-reading');
    }

    function closeDocument() {
      if (canModal && reader.open) reader.close();
      else reader.removeAttribute('open');
    }

    function afterClose() {
      root.classList.remove('is-reading');
      body.replaceChildren(); // stops a video that is still playing
      if (openedBy && document.contains(openedBy)) openedBy.focus({ preventScroll: true });
      openedBy = null;
    }

    document.addEventListener('click', (event) => {
      const opener = event.target.closest('[data-open]');
      if (opener) {
        event.preventDefault();
        openDocument(opener.dataset.open, opener);
      }
    });
    reader.querySelector('.reader-close').addEventListener('click', closeDocument);
    reader.addEventListener('click', (event) => { if (event.target === reader) closeDocument(); });
    reader.addEventListener('close', afterClose);
    if (!canModal) {
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && reader.hasAttribute('open')) { closeDocument(); afterClose(); }
      });
    }
  }
})();
