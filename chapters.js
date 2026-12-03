// The instruments in the middle chapters. The page is built the way its
// author learns ("See it, try it, understand it"), so wherever a chapter makes
// a claim, there is something here to operate:
//
//   The Index     the whole page drawn to scale on one rule
//   About         the grade drawn to scale on a rule from 0 to 4.00
//   The plan      twelve dated steps laid out month by month, with today marked
//   Skills        a cross-reference: choose a place, see only what was done there
//   The interview six of the questions asked, each opening its answer
//   Big Five      five scores drawn to scale, each with what it says
//
// and, across the whole page: the ground colour that changes with the chapter,
// the ring on the menu button that fills as the page is read, and the links
// that carry a thought from one chapter to another.
//
// Everything reads without this file. With "reduce motion" switched on, the
// instruments still work; they just do not animate.

(() => {
  const root = document.documentElement;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const press = (buttons, chosen) => buttons.forEach((button) => button.setAttribute('aria-pressed', String(button === chosen)));

  // Runs `arrive` the first time an element is properly on screen.
  function onFirstSight(element, arrive, margin) {
    if (!('IntersectionObserver' in window)) { arrive(); return; }
    const watcher = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      watcher.disconnect();
      arrive();
    }, { rootMargin: margin || '0px 0px -18% 0px' });
    watcher.observe(element);
  }

  // ---------- The ground: the page takes the colour of the chapter being read ----------
  // Instead of a coloured box scrolling past, the whole ground turns to sky for
  // the documents and to the pale tint for the plan, then back to white.

  const grounded = Array.from(document.querySelectorAll('[data-ground]'));
  const ring = document.querySelector('.menu-ring circle');
  if (grounded.length && !calm) root.classList.add('ground-live');

  let waiting = false;
  let here = null;   // set by the Index, further down: moves its "you are here" dot
  const read = () => {
    waiting = false;
    const line = window.innerHeight * 0.55;
    if (grounded.length && !calm) {
      let ground = '';
      grounded.forEach((section) => {
        const box = section.getBoundingClientRect();
        if (box.top < line && box.bottom > line) ground = section.dataset.ground;
      });
      if (root.dataset.ground !== ground) root.dataset.ground = ground;
    }
    // The ring on the menu button: how much of the page is behind you.
    const room = root.scrollHeight - window.innerHeight;
    const share = clamp(room > 0 ? window.scrollY / room : 0, 0, 1);
    if (ring) ring.style.strokeDashoffset = (1 - share).toFixed(4);
    if (here) here(share);
  };
  const ask = () => { if (!waiting) { waiting = true; requestAnimationFrame(read); } };
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', ask);
  read();

  // ---------- The Index: the page itself, drawn to scale ----------
  // One rule stands for the whole page. Each chapter has a tick where it
  // begins; pointing at a line of the Index shows where on the page it lives.

  const reach = document.querySelector('[data-reach]');
  if (reach) {
    const rule = reach.querySelector('.reach-rule');
    const names = reach.querySelector('.reach-names');
    const says = reach.querySelector('[data-reach-says]');
    const resting = says.textContent;
    const CHAPTERS = [['index', 'Index'], ['about', 'About'], ['documents', 'Documents'], ['skills', 'Skills'], ['learning', 'Learning'], ['assignments', 'Assignments'], ['work', 'My work'], ['contact', 'Contact']];
    // How far down the page something starts, from 0 to 1.
    const place = (element) => {
      const room = root.scrollHeight - window.innerHeight;
      return room > 0 ? clamp((element.getBoundingClientRect().top + window.scrollY) / room, 0, 1) : 0;
    };
    const draw = () => {
      names.replaceChildren();
      rule.querySelectorAll('b').forEach((tick) => tick.remove());
      CHAPTERS.forEach(([id, name]) => {
        const section = document.getElementById(id);
        if (!section) return;
        const at = (place(section) * 100).toFixed(2) + '%';
        const tick = document.createElement('b');
        tick.style.left = at;
        rule.append(tick);
        const label = document.createElement('li');
        label.textContent = name;
        label.style.left = at;
        if (id === 'contact') label.classList.add('is-last');
        names.append(label);
      });
      // A name that would run into the one before it drops to a second line.
      let edge = -Infinity;
      Array.from(names.children).forEach((label) => {
        const box = label.getBoundingClientRect();
        const low = box.left < edge + 10;
        label.classList.toggle('is-low', low);
        if (!low) edge = box.right;
      });
    };
    draw();
    window.addEventListener('resize', draw);
    window.addEventListener('load', draw);
    reach.hidden = false;
    here = (share) => reach.style.setProperty('--here', (share * 100).toFixed(2) + '%');
    read();

    document.querySelectorAll('.idx a[href^="#"]').forEach((link) => {
      const target = document.getElementById(link.getAttribute('href').slice(1));
      if (!target) return;
      const point = () => {
        const share = place(target);
        reach.style.setProperty('--mark', (share * 100).toFixed(2) + '%');
        reach.classList.add('is-pointing');
        says.textContent = share < 0.005 ? 'At the very top' : Math.round(share * 100) + '% of the way down';
      };
      const rest = () => { reach.classList.remove('is-pointing'); says.textContent = resting; };
      link.addEventListener('mouseenter', point);
      link.addEventListener('focus', point);
      link.addEventListener('mouseleave', rest);
      link.addEventListener('blur', rest);
    });
  }

  // ---------- A number drawn to scale ----------
  // The mark travels along its rule from zero to where the number falls, and
  // the figure counts with it.

  document.querySelectorAll('[data-measure]').forEach((measure) => {
    const figure = measure.querySelector('[data-measure-figure]');
    const value = Number(measure.dataset.value);
    const max = Number(measure.dataset.max) || 1;
    const places = (measure.dataset.value.split('.')[1] || '').length;
    if (calm || !figure || !isFinite(value)) return;
    const set = (now) => {
      measure.style.setProperty('--p', ((now / max) * 100).toFixed(3));
      figure.textContent = now.toFixed(places);
    };
    set(0);
    onFirstSight(measure, () => {
      const started = performance.now();
      const LENGTH = 2200;
      (function step(now) {
        const t = clamp((now - started) / LENGTH, 0, 1);
        set(value * (1 - Math.pow(1 - t, 4)));   // fast at first, then settling onto the mark
        if (t < 1) requestAnimationFrame(step);
        else set(value);
      })(started);
    });
  });

  // ---------- The plan, month by month ----------

  const score = document.querySelector('[data-score]');
  if (score) {
    const steps = Array.from(score.querySelectorAll('.step'));
    const detail = score.querySelector('.score-detail');
    const lanes = score.querySelector('.score-lanes');
    const span = Number(score.dataset.span) || 9;
    const put = (name, text) => { const slot = detail.querySelector('[data-detail-' + name + ']'); if (slot) slot.textContent = text; };

    const choose = (step) => {
      press(steps, step);
      put('goal', step.closest('.lane').querySelector('h3').textContent);
      put('when', step.querySelector('.step-when').textContent);
      put('what', step.querySelector('.step-what').textContent);
      put('res', step.dataset.res || '');
    };
    steps.forEach((step) => {
      step.setAttribute('aria-pressed', 'false');
      step.addEventListener('click', () => choose(step));
      step.addEventListener('focus', () => choose(step));
      step.addEventListener('mouseenter', () => choose(step));
    });

    // Today, as a line across the schedule (only while the schedule is running).
    const [year, month] = (score.dataset.start || '2026-10').split('-').map(Number);
    const now = new Date();
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const today = (now.getFullYear() - year) * 12 + (now.getMonth() - (month - 1)) + (now.getDate() - 1) / daysInMonth;
    if (today >= 0 && today <= span && lanes) {
      const mark = document.createElement('p');
      mark.className = 'score-today';
      score.style.setProperty('--t', today.toFixed(3));
      score.classList.add('has-today');
      const label = document.createElement('span');
      label.textContent = 'Today, ' + now.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
      mark.append(label);
      if (today > span * 0.7) mark.classList.add('is-late');   // the label flips to the left near the end
      (score.querySelector('.score-chart') || lanes).append(mark);
    }

    // Open on the step that comes next: the earliest one that has not ended yet.
    const ends = (step) => Number(step.style.getPropertyValue('--b'));
    const ahead = steps.filter((step) => ends(step) >= today).sort((a, b) => ends(a) - ends(b));
    choose(ahead[0] || steps[steps.length - 1]);
    detail.hidden = false;
    score.classList.add('is-live');

    // The lines are drawn across once, when the schedule is first reached.
    if (!calm) {
      score.classList.add('will-draw');
      onFirstSight(score, () => {
        score.classList.add('is-in');
        window.setTimeout(() => score.classList.remove('will-draw', 'is-in'), 2600);
      });
    }
  }

  // ---------- Skills: choose a place, see what was done there ----------

  const xref = document.querySelector('[data-xref]');
  if (xref) {
    const places = Array.from(xref.querySelectorAll('.place'));
    const rows = Array.from(xref.querySelectorAll('.skill-rows > li'));
    const sum = xref.querySelector('[data-xref-sum]');
    const link = xref.querySelector('[data-xref-link]');
    const resting = sum ? sum.textContent : '';
    const GO = {
      dion: ['#dion', 'See Dion below'],
      nust: ['#attendance', 'See the attendance platform below'],
      clients: ['#clients', 'See the client websites below'],
      ids: ['#ids', 'See the detector below'],
      uni: ['#beyond', 'See certificates and competitions below'],
    };
    let current = '';

    const show = (place) => {
      current = place;
      xref.dataset.at = place;
      places.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.place === place)));
      rows.forEach((row) => {
        const here = place ? row.querySelector('.skill-at[data-place="' + place + '"]') : null;
        row.classList.toggle('is-off', Boolean(place) && !here);
        row.querySelector('.skill-all').hidden = Boolean(here);
        row.querySelectorAll('.skill-at').forEach((text) => { text.hidden = text !== here; });
        row.querySelectorAll('.used li').forEach((cell) => cell.classList.toggle('is-at', cell.dataset.place === place));
      });
      if (!sum) return;
      const button = places.find((candidate) => candidate.dataset.place === place);
      if (button) {
        sum.textContent = 'At ' + button.dataset.name + ': ' + button.dataset.count + ' of the ' + rows.length + ' skills.';
        if (link && GO[place]) { link.href = GO[place][0]; link.textContent = GO[place][1]; link.hidden = false; }
      } else {
        sum.textContent = resting;
        if (link) link.hidden = true;
      }
    };

    places.forEach((button) => button.addEventListener('click', () => show(current === button.dataset.place ? '' : button.dataset.place)));
    // The marks in the grid choose their place too.
    xref.addEventListener('click', (event) => {
      const cell = event.target.closest('.used li[data-place]');
      if (cell && !cell.classList.contains('no')) show(current === cell.dataset.place ? '' : cell.dataset.place);
    });
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && current && xref.contains(document.activeElement)) show(''); });
    xref.classList.add('is-live');
  }

  // ---------- The interview: a question, and what he said ----------

  document.querySelectorAll('[data-ask]').forEach((block) => {
    const questions = Array.from(block.querySelectorAll('.ask-q button'));
    const answer = block.querySelector('[data-ask-answer]');
    if (!answer) return;
    questions.forEach((question) => question.addEventListener('click', () => {
      if (question.getAttribute('aria-pressed') === 'true') return;
      press(questions, question);
      answer.textContent = question.dataset.answer;
      if (calm) return;
      answer.classList.remove('is-said');
      void answer.offsetWidth;
      answer.classList.add('is-said');
    }));
    block.classList.add('is-live');
  });

  // ---------- Big Five: a score, and what it says ----------

  document.querySelectorAll('[data-traits]').forEach((block) => {
    const traits = Array.from(block.querySelectorAll('.trait'));
    const level = block.querySelector('[data-traits-level]');
    const text = block.querySelector('[data-traits-text]');
    const choose = (trait) => {
      press(traits, trait);
      if (level) level.textContent = trait.querySelector('.trait-name').textContent + ': ' + trait.dataset.level.toLowerCase();
      if (text) text.textContent = trait.dataset.says;
    };
    traits.forEach((trait) => {
      trait.addEventListener('click', () => choose(trait));
      trait.addEventListener('mouseenter', () => choose(trait));
      trait.addEventListener('focus', () => choose(trait));
    });
    if (!calm) {
      block.classList.add('will-draw');
      onFirstSight(block, () => {
        block.classList.add('is-in');
        window.setTimeout(() => block.classList.remove('will-draw', 'is-in'), 2200);
      });
    }
  });

  // ---------- Threads: a link that carries a thought to another chapter ----------
  // The place it lands is washed in sky for a moment, so the eye finds it.

  document.addEventListener('click', (event) => {
    const thread = event.target.closest('a.thread[href^="#"]');
    if (!thread) return;
    const target = document.getElementById(thread.getAttribute('href').slice(1));
    if (!target) return;
    event.preventDefault();
    target.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    target.classList.remove('is-hit');
    void target.offsetWidth;
    target.classList.add('is-hit');
    window.setTimeout(() => target.classList.remove('is-hit'), 2600);
  });
})();
