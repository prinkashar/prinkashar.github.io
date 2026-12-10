/* Priyanka Sharma — site interactions.
   Plain JavaScript, no dependencies. Every feature is optional: the pages
   remain fully readable if this file fails to load or stops part-way. */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (selector, scope = document) => scope.querySelector(selector);
  const $$ = (selector, scope = document) => Array.from(scope.querySelectorAll(selector));

  // Older Safari only has addListener on media queries.
  const onMediaChange = (query, handler) => {
    if (query.addEventListener) query.addEventListener('change', handler);
    else if (query.addListener) query.addListener(handler);
  };

  /* ---- Fade sections in as they scroll into view -------------------------- */

  // Long lists on the inner pages (CV entries, publications, project
  // screenshots, contact links) fade in item by item, unless a block around
  // them already fades in as a whole.
  $$('main .entry, main .work, main .pub, main .shot, main .contact-link').forEach((item) => {
    if (item.closest('.reveal')) return;
    item.classList.add('reveal');
    if (!item.style.getPropertyValue('--d')) {
      const index = Array.from(item.parentElement.children).indexOf(item);
      item.style.setProperty('--d', `${(index % 4) * 70}ms`);
    }
  });

  const revealItems = $$('.reveal');
  const showAll = () => revealItems.forEach((item) => item.classList.add('is-in'));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Inner-page titles: the label, intro text and buttons rise in one after
  // another as the page opens (the heading itself slides up word by word).
  if (!reducedMotion) {
    $$('.page-hero .wrap > :not(div):not(h1), .page-hero .wrap > div > :not(h1)').forEach((item, i) => {
      item.classList.add('intro');
      item.style.setProperty('--i', String(i));
    });
  }

  if ('IntersectionObserver' in window && !reducedMotion) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -7% 0px', threshold: 0 }
    );
    revealItems.forEach((item) => observer.observe(item));
  } else {
    showAll();
  }
  window.addEventListener('beforeprint', showAll);

  /* ---- Headings that slide up word by word, like the rotating roles -------
     Each word is wrapped in a clipped box and slides up into place when the
     heading scrolls into view. The text itself is unchanged for screen readers. */

  const splitTargets = $$('.display, .page-hero h1, .cv__header h1, main h2:not(.visually-hidden)');
  if (splitTargets.length && 'IntersectionObserver' in window && !reducedMotion) {
    const split = (heading) => {
      let index = 0;
      const wrapWords = (node) => {
        Array.from(node.childNodes).forEach((child) => {
          if (child.nodeType === Node.TEXT_NODE) {
            const parts = child.textContent.split(/(\s+)/);
            const fragment = document.createDocumentFragment();
            parts.forEach((part) => {
              if (!part) return;
              if (/^\s+$/.test(part)) {
                fragment.appendChild(document.createTextNode(part));
                return;
              }
              const outer = document.createElement('span');
              outer.className = 'w';
              const inner = document.createElement('span');
              inner.className = 'w__i';
              inner.style.setProperty('--i', String(index++));
              inner.textContent = part;
              outer.appendChild(inner);
              fragment.appendChild(outer);
            });
            child.replaceWith(fragment);
          } else if (child.nodeType === Node.ELEMENT_NODE && !(child instanceof SVGElement) && child.getAttribute('aria-hidden') !== 'true') {
            wrapWords(child);
          }
        });
      };
      wrapWords(heading);
      heading.classList.add('wsplit');
    };

    const headingObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-wsplit-in');
            headingObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0 }
    );
    splitTargets.forEach((heading) => {
      split(heading);
      headingObserver.observe(heading);
    });
    window.addEventListener('beforeprint', () => splitTargets.forEach((heading) => heading.classList.add('is-wsplit-in')));
  }

  /* ---- Header: hairline once the page is scrolled ------------------------- */

  const header = $('.site-header');
  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---- Mobile menu -------------------------------------------------------- */

  const navToggle = $('.nav-toggle');
  const nav = $('#site-nav');
  if (navToggle && nav) {
    const isOpen = () => nav.classList.contains('is-open');
    const setOpen = (open) => {
      nav.classList.toggle('is-open', open);
      navToggle.setAttribute('aria-expanded', String(open));
      navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };

    navToggle.addEventListener('click', () => setOpen(!isOpen()));

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && isOpen()) {
        setOpen(false);
        navToggle.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (isOpen() && header && !header.contains(event.target)) setOpen(false);
    });

    // tabbing out of the header closes the menu, so focus never ends up hidden behind it
    if (header) {
      header.addEventListener('focusout', (event) => {
        if (isOpen() && event.relatedTarget && !header.contains(event.relatedTarget)) setOpen(false);
      });
    }

    // a page restored from the back/forward cache should not come back with the menu open
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) setOpen(false);
    });

    // keep in step with the menu breakpoint in style.css (60em)
    onMediaChange(window.matchMedia('(min-width: 60.01em)'), (event) => {
      if (event.matches) setOpen(false);
    });
  }

  /* ---- Image viewer (lightbox) --------------------------------------------
     Any link with data-lightbox="group" opens its image in a viewer.
     Links that share a group name can be stepped through with the arrows. */

  const triggers = $$('a[data-lightbox]');
  if (triggers.length && typeof HTMLDialogElement === 'function') {
    const icon = (paths) =>
      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

    const dialog = document.createElement('dialog');
    dialog.className = 'lightbox';
    dialog.setAttribute('aria-label', 'Image viewer');
    dialog.innerHTML = `
      <div class="lightbox__inner">
        <div class="lightbox__stage"><img class="lightbox__img" alt=""></div>
        <div class="lightbox__bar">
          <p class="lightbox__caption" aria-live="polite"></p>
          <div class="lightbox__controls">
            <button type="button" class="lightbox__btn" data-lb="prev" aria-label="Previous image">${icon('<path d="m15 18-6-6 6-6"/>')}</button>
            <span class="lightbox__count"></span>
            <button type="button" class="lightbox__btn" data-lb="next" aria-label="Next image">${icon('<path d="m9 18 6-6-6-6"/>')}</button>
            <button type="button" class="lightbox__btn" data-lb="close" aria-label="Close image viewer">${icon('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>')}</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(dialog);

    const stage = $('.lightbox__stage', dialog);
    const image = $('.lightbox__img', dialog);
    const caption = $('.lightbox__caption', dialog);
    const count = $('.lightbox__count', dialog);
    const prev = $('[data-lb="prev"]', dialog);
    const next = $('[data-lb="next"]', dialog);
    const close = $('[data-lb="close"]', dialog);

    // a large image can take a moment: say so instead of showing an empty screen
    const doneLoading = () => stage.classList.remove('is-loading');
    image.addEventListener('load', doneLoading);
    image.addEventListener('error', doneLoading);

    let group = [];
    let index = 0;
    let opener = null;

    const show = (position) => {
      index = (position + group.length) % group.length;
      const link = group[index];
      const thumb = $('img', link);
      const text = link.dataset.caption || (thumb && thumb.alt) || '';
      image.src = link.href;
      stage.classList.toggle('is-loading', !image.complete);
      image.alt = (thumb && thumb.alt) || text;
      const many = group.length > 1;
      prev.hidden = next.hidden = count.hidden = !many;
      count.textContent = many ? `${index + 1} / ${group.length}` : '';
      caption.textContent = text;
    };

    triggers.forEach((link) => {
      link.addEventListener('click', (event) => {
        // leave modified clicks alone so "open in new tab" still works
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        opener = link;
        group = triggers.filter((item) => item.dataset.lightbox === link.dataset.lightbox);
        show(group.indexOf(link));
        dialog.showModal();
        close.focus();
      });
    });

    prev.addEventListener('click', () => show(index - 1));
    next.addEventListener('click', () => show(index + 1));
    close.addEventListener('click', () => dialog.close());

    // clicking the area around the image closes the viewer
    dialog.addEventListener('click', (event) => {
      const target = event.target;
      if (target === dialog || target.classList.contains('lightbox__inner') || target.classList.contains('lightbox__stage')) {
        dialog.close();
      }
    });

    dialog.addEventListener('keydown', (event) => {
      if (group.length < 2) return;
      if (event.key === 'ArrowLeft') show(index - 1);
      if (event.key === 'ArrowRight') show(index + 1);
    });

    dialog.addEventListener('close', () => {
      image.removeAttribute('src');
      doneLoading();
      if (opener) opener.focus();
    });
  }

  /* ---- Document previews (Industry page) -----------------------------------
     The Google Slides / Drive viewer is only loaded when a visitor asks for
     it, which keeps the page fast and avoids third-party requests up front. */

  $$('.sample').forEach((sample) => {
    const box = $('.embed[data-embed-src]', sample);
    if (!box) return;
    const buttons = $$('[data-embed-load]', sample);

    const load = () => {
      if (box.dataset.loaded) return;
      box.dataset.loaded = 'true';
      const frame = document.createElement('iframe');
      frame.src = box.dataset.embedSrc;
      frame.title = box.dataset.embedTitle || 'Document preview';
      frame.allowFullscreen = true;
      box.replaceChildren(frame);
      // the button that was pressed is gone now: hand keyboard focus to the preview
      frame.focus();
      buttons.forEach((button) => {
        if (!box.contains(button)) button.hidden = true;
      });
    };

    buttons.forEach((button) => button.addEventListener('click', load));
  });

  /* ---- Contact form -------------------------------------------------------
     With a Formspree form ID in data-formspree, messages are posted to Formspree and shown as sent on the page.
     Without one, the form opens the visitor's email app with the message filled in. */

  $$('form.contact-form').forEach((form) => {
    const status = $('.contact-form__status', form);
    const button = $('button[type="submit"]', form);
    const say = (text, isError) => {
      status.textContent = text;
      status.classList.toggle('is-error', Boolean(isError));
    };

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const fields = Array.from(form.querySelectorAll('input[required], textarea[required]'));
      let firstBad = null;
      fields.forEach((field) => {
        const bad = !field.value.trim() || (field.type === 'email' && !field.checkValidity());
        field.setAttribute('aria-invalid', String(bad));
        if (bad && !firstBad) firstBad = field;
      });
      if (firstBad) {
        say('Please fill in every field, with a valid email address.', true);
        firstBad.focus();
        return;
      }
      if (form.elements._gotcha && form.elements._gotcha.value) return;

      const data = new FormData(form);
      const id = (form.dataset.formspree || '').trim();
      if (!id) {
        const body = `${data.get('message')}\n\n— ${data.get('name')} (${data.get('email')})`;
        window.location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent(data.get('subject'))}&body=${encodeURIComponent(body)}`;
        say('Your email app should open with the message ready to send.');
        return;
      }

      button.disabled = true;
      say('Sending…');
      try {
        const response = await fetch(`https://formspree.io/f/${encodeURIComponent(id)}`, {
          method: 'POST',
          body: data,
          headers: { Accept: 'application/json' },
        });
        if (!response.ok) throw new Error(String(response.status));
        form.reset();
        say('Thank you. Your message has been sent.');
      } catch (error) {
        say(`The message could not be sent. Please email ${form.dataset.mailto} instead.`, true);
      } finally {
        button.disabled = false;
      }
    });
  });

  /* ---- Numbers that count up when they come into view (<span data-count="10">10</span>) ---- */

  const counters = $$('[data-count]');
  if (counters.length && 'IntersectionObserver' in window && !reducedMotion) {
    const run = (node) => {
      const target = Number(node.dataset.count);
      const start = performance.now();
      const duration = 1400;
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        node.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
        if (t < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const countObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            run(entry.target);
            countObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.6 }
    );
    counters.forEach((node) => {
      node.textContent = '0';
      countObserver.observe(node);
    });
    // a printed page should show the real figures
    window.addEventListener('beforeprint', () => counters.forEach((node) => (node.textContent = node.dataset.count)));
  }

  /* ---- Reading progress in the header, and a back-to-top button ----------- */

  if (header) {
    const bar = document.createElement('div');
    bar.className = 'scroll-progress';
    bar.setAttribute('aria-hidden', 'true');
    header.appendChild(bar);

    const toTop = document.createElement('button');
    toTop.type = 'button';
    toTop.className = 'to-top';
    toTop.setAttribute('aria-label', 'Back to top');
    toTop.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>';
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' });
      const target = $('#top') || document.body;
      if (target.focus) target.focus({ preventScroll: true });
    });
    document.body.appendChild(toTop);

    let ticking = false;
    const update = () => {
      ticking = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      bar.style.setProperty('--progress', progress.toFixed(4));
      toTop.classList.toggle('is-visible', window.scrollY > window.innerHeight * 0.9);
    };
    update();
    window.addEventListener('scroll', () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    }, { passive: true });
    window.addEventListener('resize', update, { passive: true });
  }

  /* ---- Small helpers ------------------------------------------------------ */

  // "Copy" buttons: <button data-copy="text to copy">
  $$('[data-copy]').forEach((button) => {
    const original = button.textContent;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
        button.textContent = 'Copied';
      } catch (error) {
        // select the address so that the keyboard shortcut has something to copy
        const address = button.previousElementSibling;
        if (address) window.getSelection().selectAllChildren(address);
        button.textContent = 'Address selected';
      }
      setTimeout(() => {
        button.textContent = original;
      }, 2200);
    });
  });

  // Print buttons: <button data-print>
  $$('[data-print]').forEach((button) => button.addEventListener('click', () => window.print()));

  // Keeps the footer year current.
  $$('[data-year]').forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });

  /* ---- Home: focus areas on a cube tumbling across a payoff matrix --------
     The cube rolls one square at a time in a random direction. Each face shows
     a focus area; whenever a face is underneath, it takes an area that is not
     on the cube yet, so all eight come round. The large label beside the board
     names the area on the face turned most towards the reader. */

  const game = $('.game');
  if (game && 'DOMMatrix' in window) {
    const board = $('.game__board', game);
    const mover = $('.game__mover', game);
    const hop = $('.game__hop', game);
    const shadow = $('.game__shadow', game);
    const cube = $('.game__cube', game);
    const faces = $$('.game__face', game);
    const areas = $$('.focus-game__list li').map((li) => li.innerHTML);
    const areaNames = $$('.focus-game__list li').map((li) => li.textContent.trim());
    const nameBox = $('.focus-game__name');
    const numEl = $('.focus-game__num');
    const pips = $$('.focus-game__pips li');

    const ROLL = 1000; // ms per roll; keep in step with --roll in the CSS
    const PAUSE = 1500; // ms the cube rests between rolls
    game.style.setProperty('--roll', `${ROLL}ms`);

    // Outward direction of each face before any roll (x right, y towards the
    // reader, z up off the board), in the order of .game__face--0 … --5.
    const NORMALS = [[0, 0, 1], [0, 0, -1], [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 1, 0]];
    const light = [-0.35, 0.7, 0.8];
    const lightLength = Math.hypot(...light);
    const LIGHT = light.map((v) => v / lightLength);

    // Where the reader looks from, in board coordinates (undo the board's tilt).
    const tilt = new DOMMatrix(getComputedStyle(board).transform).inverse();
    const viewPoint = tilt.transformPoint(new DOMPoint(0, 0, 1, 0));
    const VIEW = [viewPoint.x, viewPoint.y, viewPoint.z];

    const faceArea = faces.map((_, i) => i); // the HTML starts the faces on areas 1–6
    let orient = new DOMMatrix();
    let col = 1;
    let row = 2;
    let lastMove = null;
    let shownArea = -1;

    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const normalOf = (i) => {
      const p = orient.transformPoint(new DOMPoint(...NORMALS[i], 0));
      return [p.x, p.y, p.z];
    };
    // Every roll is a quarter turn, so the matrix entries are always 0 or ±1:
    // rounding them keeps floating-point error from building up.
    const snap = (m) => DOMMatrix.fromFloat64Array(Float64Array.from(m.toFloat64Array(), Math.round));
    const cubeTransform = () => `translateZ(calc(var(--s) / 2)) matrix3d(${orient.toFloat64Array().join(',')})`;

    const shade = () => {
      faces.forEach((face, i) => {
        const lit = Math.max(0, dot(normalOf(i), LIGHT));
        face.style.setProperty('--shade', ((1 - lit) * 0.2).toFixed(3));
      });
    };

    const pick = (score) => {
      let best = 0;
      faces.forEach((_, i) => { if (score(i) > score(best)) best = i; });
      return best;
    };

    const caption = (animate) => {
      const area = faceArea[pick((i) => dot(normalOf(i), VIEW))];
      if (area === shownArea) return;
      shownArea = area;
      numEl.textContent = `${String(area + 1).padStart(2, '0')} / ${String(areas.length).padStart(2, '0')}`;
      pips.forEach((pip, i) => pip.classList.toggle('is-on', i === area));
      const old = nameBox.firstElementChild;
      const next = document.createElement('span');
      next.textContent = areaNames[area];
      if (!animate || !old || !old.animate) {
        nameBox.replaceChildren(next);
        return;
      }
      old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-100%)', opacity: 0 }],
        { duration: 280, easing: 'cubic-bezier(0.5, 0, 0.75, 0)' }).onfinish = () => {
        nameBox.replaceChildren(next);
        next.animate([{ transform: 'translateY(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 520, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' });
      };
    };

    // The face now on the board takes an area that is not showing anywhere on the cube.
    const swapUnderside = () => {
      const under = pick((i) => -normalOf(i)[2]);
      const free = areas.map((_, a) => a).filter((a) => !faceArea.includes(a));
      if (!free.length) return;
      const area = free[Math.floor(Math.random() * free.length)];
      faceArea[under] = area;
      faces[under].innerHTML = areas[area];
    };

    // [step across, step down, rotation axis, angle]: rolling right turns the
    // cube about y, rolling towards the reader turns it about x.
    const MOVES = [[1, 0, [0, 1, 0], 90], [-1, 0, [0, 1, 0], -90], [0, 1, [1, 0, 0], -90], [0, -1, [1, 0, 0], 90]];

    const roll = () => {
      const options = MOVES.filter(([dx, dy]) => {
        const c = col + dx;
        const r = row + dy;
        const back = lastMove && dx === -lastMove[0] && dy === -lastMove[1];
        return c >= 0 && c <= 3 && r >= 0 && r <= 3 && !back;
      });
      const move = options[Math.floor(Math.random() * options.length)];
      const [dx, dy, axis, angle] = move;
      lastMove = move;
      col += dx;
      row += dy;
      orient = snap(new DOMMatrix().rotateAxisAngle(...axis, angle).multiply(orient));

      mover.style.setProperty('--col', col);
      mover.style.setProperty('--row', row);
      cube.style.transform = cubeTransform();
      // the centre of a rolling cube rises as it tips over its edge
      const lift = cube.offsetWidth * 0.21;
      hop.animate([{ transform: 'none' }, { transform: `translateZ(${lift}px)` }, { transform: 'none' }],
        { duration: ROLL, easing: 'ease-in-out' });
      shadow.animate([{ opacity: 1, transform: 'translateZ(1px)' }, { opacity: 0.55, transform: 'translateZ(1px) scale(0.86)' }, { opacity: 1, transform: 'translateZ(1px)' }],
        { duration: ROLL, easing: 'ease-in-out' });
      shade();
      window.setTimeout(() => {
        swapUnderside();
        caption(true);
      }, ROLL);
    };

    cube.style.transform = cubeTransform();
    shade();
    caption(false);

    if (!reducedMotion) {
      let timer = 0;
      let onScreen = false;
      const loop = () => {
        roll();
        timer = window.setTimeout(loop, ROLL + PAUSE);
      };
      const update = () => {
        window.clearTimeout(timer);
        if (onScreen && !document.hidden) timer = window.setTimeout(loop, 700);
      };
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
          onScreen = entries[0].isIntersecting;
          update();
        }).observe(game);
      } else {
        onScreen = true;
        update();
      }
      document.addEventListener('visibilitychange', update);
    }
  }

  // Tells the inline script in <head> that this file ran to the end (see the safety net there).
  // It is set last on purpose: if anything above throws, the safety net still restores the plain
  // layout. "js" is added again in case the safety net had already removed it on a slow connection.
  root.classList.add('js', 'js-ready');
})();
