/**
 * site.js: the course site's own behaviour. A plain script (no modules, no dependencies, no network),
 * loaded with defer after js/weighted-scroll.js and js/features.js, so it also works opened straight
 * from a file.
 *
 * Like journalmeridian.com, the script only measures and marks; CSS does the motion:
 *   1. HeroFit: hands the hero copy's real bottom to CSS (HeroFit.tsx).
 *   2. Reveal once: skies, text and cards below the screen wait, then play once (useRevealOnce.ts).
 *   3. The threads between sections: measures each end and writes the dashed paths and the scroll
 *      range each one draws over (the story brief's chapter pattern).
 *   4. The header's current link.
 *   5. Keys: PageDown, Space and ArrowRight glide to the next section, PageUp, Shift+Space and
 *      ArrowLeft to the previous one (a section taller than the screen is paged through first),
 *      Home and End to the top and the end. A focused feature tab or the Circles slider keeps the
 *      side arrows, Home and End while it is on screen; ArrowUp and ArrowDown stay the browser's.
 *      Back and Forward glide to the section the address names.
 *   6. The muted loops (the film's, and the short, which plays once and holds its end card): play
 *      only while on screen, never on their own with reduced motion.
 *   7. The viewer: the film, the short and images shown large, in one <dialog>.
 *
 * The page's sections are main's <section id> children, in order (the hero, Watch, Features and the
 * story), plus the footer (#credits). Each one with a constellation (.cst-sky) joins the threads;
 * the features section's tabs and widgets are js/features.js's.
 */
(function () {
  "use strict";

  const doc = document;
  const html = doc.documentElement;
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reducedMotion = () => motion.matches;
  const canObserve = typeof IntersectionObserver !== "undefined";
  const canResize = typeof ResizeObserver !== "undefined";
  const WS = window.WeightedScroll || null;

  // A reload starts at the top, not where the page was left, so the hero's load animation is there
  // to present. (Opening an address with a #section lands on it; Back and Forward follow the
  // address, see 5.)
  try {
    history.scrollRestoration = "manual";
  } catch (error) {
    // Not allowed here; the browser restores as usual.
  }

  // The homepage's weighted wheel and its gliding header links.
  if (WS) WS.init();

  /* ── Shared measuring ───────────────────────────────────────────────────────────────────── */

  const scrollPad = () => parseFloat(getComputedStyle(html).scrollPaddingTop) || 0;
  const maxScroll = () => {
    const se = doc.scrollingElement || html;
    return Math.max(0, se.scrollHeight - se.clientHeight);
  };

  /** An element's box as laid out, without the translate a fade-up may be holding it at. */
  function layoutRect(el) {
    const r = el.getBoundingClientRect();
    const t = getComputedStyle(el).translate;
    let dx = 0;
    let dy = 0;
    if (t && t !== "none") {
      const parts = t.split(/\s+/);
      dx = parseFloat(parts[0]) || 0;
      dy = parseFloat(parts[1]) || 0;
    }
    return { left: r.left - dx, right: r.right - dx, top: r.top - dy, bottom: r.bottom - dy, width: r.width, height: r.height };
  }

  /** Where the browser's own jump to el lands: scroll-padding-top and scroll-margin-top included.
   * With atTop, a negative scroll-margin (the scroll story lands some sections deep in their
   * tracks) counts as none: that is where the section itself starts, for the header's highlight. */
  function landingOf(el, pad, max, atTop) {
    let margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    if (atTop) margin = Math.max(0, margin);
    const y = layoutRect(el).top + window.scrollY - pad - margin;
    return Math.min(max, Math.max(0, y));
  }

  /** The page's sections in order: the hero and main's other sections, then the footer. */
  const main = doc.querySelector("main");
  const sections = Array.from(main ? main.children : []).filter((el) => el.localName === "section" && el.id);
  const footer = doc.getElementById("credits");
  if (footer) sections.push(footer);

  /* ── 1. HeroFit (HeroFit.tsx) ───────────────────────────────────────────────────────────────
   * The copy's real bottom, from the hero's top, as --copy-bottom on the root. Only screens up to
   * 4:5 use it: there the scene sits 16px under the copy. Without JavaScript the CSS estimate,
   * which is never above the real bottom, stands. */
  (function heroFit() {
    const root = doc.querySelector("[data-galaxy-root]");
    const copy = doc.querySelector("[data-hero-copy]");
    const hero = copy && copy.closest("section");
    if (!root || !copy || !hero) return;
    const laidOut = (el) => el.getClientRects().length > 0;
    const fit = () => {
      const heroTop = hero.getBoundingClientRect().top;
      const bottoms = Array.prototype.filter.call(copy.children, laidOut).map((el) => el.getBoundingClientRect().bottom - heroTop);
      if (bottoms.length > 0) root.style.setProperty("--copy-bottom", Math.ceil(Math.max.apply(null, bottoms)) + "px");
    };
    fit();
    if (canResize) new ResizeObserver(fit).observe(copy);
    window.addEventListener("resize", fit);
  })();

  /* ── 2. Reveal once (useRevealOnce.ts) and the fade-ups (GalaxyFeatures.tsx) ───────────────
   * The HTML carries no mark, so without JavaScript everything simply shows. An element still
   * below the screen gets data-reveal="waiting" (CSS hides it), then "seen" as it scrolls into
   * view (CSS plays its animation once). Anything on screen or above it at load, and everything
   * with reduced motion, keeps no mark. reveal(el) marks a waiting element seen early. */
  const waiting = new Map(); // element -> { observer, onSeen }

  function reveal(el) {
    if (!el || el.dataset.reveal !== "waiting") return;
    el.dataset.reveal = "seen";
    const entry = waiting.get(el);
    if (!entry) return;
    waiting.delete(el);
    entry.observer.disconnect();
    if (entry.onSeen) entry.onSeen(el);
  }

  function revealOnce(el, rootMargin, onSeen) {
    if (!el || !canObserve || reducedMotion()) return;
    // Another script (js/features.js) may already reveal it its own way.
    if (el.dataset.reveal) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.reveal = "waiting";
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) reveal(el);
    }, { rootMargin: rootMargin || "0px 0px -8% 0px" });
    waiting.set(el, { observer, onSeen });
    observer.observe(el);
  }

  /* ── 3. The threads between sections ─────────────────────────────────────────────────────────
   * One SVG over the whole page (.ch-threads), in CSS px. A thread joins each pair of neighbouring
   * sections that both have a constellation (.cst-sky); a section without one breaks the chain
   * there, so no thread ever runs across it. From 1024px a thread runs from the previous sky's
   * exit star to this sky's entry star, or, when the previous section says data-thread-exit=
   * "under", from a small star just under its [data-thread-from] block. Narrower, it always starts
   * under that block, and it is left out where it would cross the next section's heading. CSS
   * draws each one on scroll(root) between --s0 and --s1 (px of page scroll), and lights the small
   * star as the thread sets out. */
  const SVGNS = "http://www.w3.org/2000/svg";
  const DASH = 5;
  const GAP = 7;
  const FROM_AT = 0.62; // starts drawing when its first end is 62% down the screen...
  const TO_AT = 0.5; // ...and is whole when its last end is half way down
  const FROM_HALO = 7; // the start star under a block: its halo's radius and its core's (px)
  const FROM_CORE = 2;
  const round4 = (n) => Number(n.toFixed(4));

  /* The homepage's dash pattern (GalaxyStory.tsx threadDashes), for a path of pathLength 1: the
     dashes end just short of 1, then one long gap to just past 3, so any offset from 1 to 2 hides
     the whole thread. */
  function threadDashes(length) {
    const count = Math.max(2, Math.round((length + GAP) / (DASH + GAP)));
    const dash = round4(DASH / length);
    const gap = round4((0.998 - count * dash) / (count - 1));
    const drawn = count * dash + (count - 1) * gap;
    const parts = [];
    for (let i = 0; i < count; i++) parts.push(dash, i < count - 1 ? gap : round4(3.01 - drawn));
    return parts.join(" ");
  }

  const skyOf = (section) => section.querySelector(".cst-sky");
  const toneOf = (sky) => {
    const svg = sky.querySelector(".cst-svg");
    return (svg && svg.dataset.tone) || sky.dataset.tone || "gold";
  };

  /* A sky's entry or exit star: its centre and halo radius in viewport px. An SVG sky reads the
     circle's own attributes through the svg's matrix and a star list reads the star's layout box,
     so a star that is mid-animation (scaled) measures the same as one at rest. */
  function starAt(sky, which) {
    // The 3:07 AM entry's three stars (HTML dots, index.html #entry).
    if (sky.classList.contains("entry-sky")) {
      const dots = sky.querySelectorAll(".entry-star-dot");
      const dot = dots[Math.min(dots.length - 1, Number(sky.dataset[which]) || 0)];
      const box = dot.getBoundingClientRect();
      return { x: box.left + box.width / 2, y: box.top + box.height / 2, r: 7, u: 1, tone: toneOf(sky) };
    }
    if (sky.classList.contains("end-sky")) {
      const r = sky.querySelector(".end-star").getBoundingClientRect();
      return { x: r.left, y: r.top, r: 12, u: 1, tone: "gold" };
    }
    const svg = sky.querySelector(".cst-svg");
    if (svg) {
      const stars = svg.querySelectorAll(".cst-star");
      const star = stars[Math.min(stars.length - 1, Number(svg.dataset[which]) || 0)];
      const halo = star.querySelector(".cst-halo");
      const m = svg.getScreenCTM();
      return {
        x: m.a * halo.cx.baseVal.value + m.e,
        y: m.d * halo.cy.baseVal.value + m.f,
        r: m.a * halo.r.baseVal.value,
        u: m.a,
        tone: toneOf(sky),
      };
    }
    // A star list's star scales about its centre while it lights, so its box's centre holds still.
    const stars = sky.querySelectorAll(".starlist-star");
    const star = stars[Math.min(stars.length - 1, Number(sky.dataset[which]) || 0)];
    const box = star.getBoundingClientRect();
    return {
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      r: star.offsetWidth / 2,
      u: 1,
      tone: toneOf(sky),
    };
  }

  function sectionThreads(overlay, chain) {
    const links = [];
    for (let i = 0; i + 1 < chain.length; i++) {
      const prevSky = skyOf(chain[i]);
      const nextSky = skyOf(chain[i + 1]);
      if (prevSky && nextSky) links.push({ prev: chain[i], next: chain[i + 1], prevSky, nextSky });
    }
    if (!overlay || links.length === 0) return null;

    const wide = window.matchMedia("(min-width: 1024px)");
    const animate = !reducedMotion();
    const tones = Array.from(new Set(links.flatMap((l) => [toneOf(l.prevSky), toneOf(l.nextSky)])));
    overlay.innerHTML = "<defs>" + tones.map((tone) =>
      `<radialGradient id="ch-glow-${tone}" class="tone-${tone}"><stop offset="0" class="cst-glow-core"/>` +
      '<stop offset="0.4" class="cst-glow-mid"/><stop offset="1" class="cst-glow-edge"/></radialGradient>').join("") + "</defs>";

    // A thread that starts under a section's block leaves from a small star of its own (in the
    // tone of the sky it leaves), so every thread starts at a point of light.
    const threads = links.map((link, i) => {
      const g = doc.createElementNS(SVGNS, "g");
      g.dataset.thread = String(i);
      g.innerHTML = '<circle class="cst-spark"/><circle class="cst-spark"/><path class="cst-thread" pathLength="1"/>' +
        `<g class="ch-from tone-${toneOf(link.prevSky)}"><circle class="cst-halo"/><circle class="cst-core"/></g>`;
      overlay.appendChild(g);
      return Object.assign(link, {
        g,
        path: g.querySelector("path"),
        sparks: g.querySelectorAll(".cst-spark"),
        from: g.querySelector(".ch-from"),
        off: false,
        s1: 0,
      });
    });

    const place = (spark, x, y, r, tone) => {
      spark.setAttribute("cx", x.toFixed(1));
      spark.setAttribute("cy", y.toFixed(1));
      spark.setAttribute("r", (r * 2).toFixed(1));
      spark.setAttribute("fill", `url(#ch-glow-${tone})`);
    };

    const layout = () => {
      const box = overlay.getBoundingClientRect();
      const vh = window.innerHeight;
      const sy = window.scrollY;
      const pad = scrollPad();
      const max = maxScroll();
      for (const t of threads) {
        const b = starAt(t.nextSky, "entry");
        const under = !wide.matches || t.prev.dataset.threadExit === "under";
        let a;
        if (!under) {
          a = starAt(t.prevSky, "exit");
        } else {
          const from = t.prev.querySelector("[data-thread-from]") || t.prevSky;
          const r = layoutRect(from);
          a = { x: r.left + r.width / 2, y: r.bottom + 28, r: FROM_HALO, u: 1, tone: toneOf(t.prevSky) };
        }
        // On phones a section's heading may come before its sky; a thread there would cross it.
        const text = t.next.querySelector(".chapter-text");
        t.off = !wide.matches && !!text && layoutRect(text).top < layoutRect(t.nextSky).top;
        t.g.style.display = t.off ? "none" : "";
        if (t.off) continue;

        const ax = a.x - box.left;
        const ay = a.y - box.top;
        const bx = b.x - box.left;
        const by = b.y - box.top;
        const dx = bx - ax;
        const dy = by - ay;
        const length = Math.hypot(dx, dy) || 1;
        const ux = dx / length;
        const uy = dy / length;
        const gapA = a.r ? a.r + 3 * a.u : 0; // from the edge of each halo, as on the homepage
        const gapB = b.r + 3 * b.u;
        const x1 = ax + ux * gapA;
        const y1 = ay + uy * gapA;
        const x2 = bx - ux * gapB;
        const y2 = by - uy * gapB;
        t.path.setAttribute("d", `M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}`);
        t.path.setAttribute("stroke-dasharray", threadDashes(Math.max(1, length - gapA - gapB)));
        place(t.sparks[0], ax, ay, a.r, a.tone);
        place(t.sparks[1], bx, by, b.r, b.tone);
        t.from.style.display = under ? "" : "none";
        if (under) {
          const [halo, core] = t.from.children;
          for (const c of [halo, core]) {
            c.setAttribute("cx", ax.toFixed(1));
            c.setAttribute("cy", ay.toFixed(1));
          }
          halo.setAttribute("r", String(FROM_HALO));
          core.setAttribute("r", String(FROM_CORE));
        }
        // Never while the previous section sits landed, and always whole before this one lands.
        const s0 = Math.max(0, y1 + box.top + sy - FROM_AT * vh, landingOf(t.prev, pad, max) + 2);
        const s1 = Math.max(s0 + 1, Math.min(y2 + box.top + sy - TO_AT * vh, landingOf(t.next, pad, max) - 8));
        t.g.style.setProperty("--s0", `${Math.round(s0)}px`);
        t.g.style.setProperty("--s1", `${Math.round(s1)}px`);
        t.s1 = s1;
      }
    };

    // A thread that has begun reveals the sky it leaves; one that is whole is marked joined (its
    // end stars spark once) and reveals the sky it reaches, so a fast glide or a reload mid-page
    // never leaves a thread pointing at an unlit sky. Read from the computed dash offset, so it
    // can't disagree with the CSS.
    let frame = 0;
    const check = () => {
      let left = 0;
      for (const t of threads) {
        if (!("draw" in t.g.dataset) || "joined" in t.g.dataset) continue;
        if (t.off) {
          left++;
          continue;
        }
        const offset = parseFloat(getComputedStyle(t.path).strokeDashoffset);
        if (offset < 0.999) reveal(t.prevSky);
        if (offset <= 0.001) {
          t.g.dataset.joined = "";
          reveal(t.nextSky);
        } else {
          left++;
        }
      }
      if (left === 0) {
        window.removeEventListener("scroll", onScroll);
        overlay.removeEventListener("animationend", check);
      }
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        check();
      });
    };

    let queued = 0;
    const relayout = () => {
      if (queued) return;
      queued = requestAnimationFrame(() => {
        queued = 0;
        layout();
      });
    };

    layout();
    if (animate) {
      // Like useRevealOnce: a thread already past its finish line at load is simply drawn.
      for (const t of threads) if (t.s1 > window.scrollY) t.g.dataset.draw = "";
      window.addEventListener("scroll", onScroll, { passive: true });
      overlay.addEventListener("animationend", check);
    }
    if (canResize) {
      const ro = new ResizeObserver(relayout);
      for (const t of threads) {
        ro.observe(t.prev);
        ro.observe(t.next);
      }
    }
    window.addEventListener("resize", relayout);
    wide.addEventListener("change", relayout);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(relayout);
    window.addEventListener("load", relayout);

    return {
      // Without scroll-driven animations a thread draws on a timer once its second sky lights.
      lit(sky) {
        const t = threads.find((x) => x.nextSky === sky);
        if (t) t.g.dataset.lit = "";
      },
    };
  }

  const threadApi = sectionThreads(doc.querySelector(".ch-threads"), sections);

  for (const section of sections) {
    // Each sky plays once its top reaches the middle of the screen.
    revealOnce(skyOf(section), "0px 0px -50% 0px", threadApi ? threadApi.lit : undefined);
    // Each text, card and media row fades up as its top comes 8% above the bottom of the screen,
    // a card 0.12s behind its text when they arrive together (.late).
    for (const part of section.querySelectorAll(".part, .rise")) revealOnce(part, "0px 0px -8% 0px");
  }

  /* ── 4. The header's current link ──────────────────────────────────────────────────────────
   * The section on screen is the last one whose start has come within 40% of the screen's top;
   * its link in the header gets aria-current (and CSS a small star under it). */
  let lands = [];
  let marks = []; // where each section starts, for the highlight (see landingOf's atTop)

  function measureLands() {
    const pad = scrollPad();
    const max = maxScroll();
    lands = sections.map((el) => landingOf(el, pad, max));
    marks = sections.map((el) => landingOf(el, pad, max, true));
  }

  function currentIndex(y) {
    if (y >= maxScroll() - 2) return sections.length - 1;
    const probe = y + window.innerHeight * 0.4;
    let index = 0;
    for (let k = 0; k < marks.length; k++) if (marks[k] <= probe) index = k;
    return index;
  }

  const navLinks = Array.from(doc.querySelectorAll(".navLink"));
  let shown = -1;

  function updateCurrent() {
    if (sections.length === 0) return;
    const index = currentIndex(window.scrollY);
    if (index === shown) return;
    shown = index;
    // A section without a link of its own (the 3:07 AM entry) lights the one it belongs to.
    const hash = "#" + (sections[index].dataset.nav || sections[index].id);
    for (const link of navLinks) {
      if (link.hash === hash) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  let currentFrame = 0;
  window.addEventListener("scroll", () => {
    if (currentFrame) return;
    currentFrame = requestAnimationFrame(() => {
      currentFrame = 0;
      updateCurrent();
    });
  }, { passive: true });

  let measureQueued = 0;
  const remeasure = () => {
    if (measureQueued) return;
    measureQueued = requestAnimationFrame(() => {
      measureQueued = 0;
      measureLands();
      shown = -1;
      updateCurrent();
    });
  };

  measureLands();
  updateCurrent();
  window.addEventListener("resize", remeasure);
  window.addEventListener("load", remeasure);
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(remeasure);
  if (canResize) {
    const ro = new ResizeObserver(remeasure);
    for (const el of sections) ro.observe(el);
  }

  /* ── 5. Keys ─────────────────────────────────────────────────────────────────────────────────
   * PageDown, Space and ArrowRight: the next section's start, or, while the section on screen
   * still has more below the screen, one screen further into it. PageUp, Shift+Space and
   * ArrowLeft: back the same way (from inside a section, to its start first). Home and End: the
   * top and the end. They glide as the header's links do (WeightedScroll), and a press during a
   * glide moves on from where that glide is heading, so a clicker pressed twice moves two
   * sections. ArrowUp and ArrowDown stay the browser's. Nothing is taken while the viewer is open,
   * while focus is in a form control or a video's controls, for Space on a button (Space presses
   * it), while Ctrl, Meta or Alt is held, or for a key the focused widget uses: a feature tab and
   * the Circles slider keep the side arrows, Home and End (js/features.js), but only while they
   * are on screen; focus left on one the page has moved past lets go. A key a widget has already
   * taken (defaultPrevented) is never taken twice. Back and Forward glide to the address's section. */
  let keyTarget = null;
  let keyToken = 0;

  function glideTo(y, seconds) {
    const target = Math.max(0, Math.min(maxScroll(), Math.round(y)));
    keyTarget = target;
    const token = ++keyToken;
    const done = () => {
      if (token === keyToken) keyTarget = null;
    };
    if (WS) {
      return WS.glideTo(target, seconds ? { seconds } : undefined).then(done, done);
    } else {
      window.scrollTo({ top: target, behavior: reducedMotion() ? "auto" : "smooth" });
      done();
      return Promise.resolve(true);
    }
  }

  // For js/scroll-story.js: its own glides (a feature tab's) go through here, so a key pressed
  // during one moves on from where it is heading.
  window.MeridianSite = { glideTo };

  /** Where the content of sections[index] ends, in page px (its bottom less its padding). */
  function contentEnd(index) {
    const el = sections[index];
    const pb = parseFloat(getComputedStyle(el).paddingBottom) || 0;
    return layoutRect(el).bottom + window.scrollY - pb;
  }

  function step(dir) {
    // While the scroll story runs (js/scroll-story.js), the stops are its beats, placed inside the
    // motion, each with its own glide length; the top and the end bound them.
    const story = window.MeridianStory;
    if (story && story.active) {
      // Something clicked inside a feature panel keeps focus there, and the panel would keep its
      // tab while the tour moves on: let it go.
      const active = doc.activeElement;
      if (active && active.closest && active.closest(".ft-panel")) active.blur();
      const from = keyTarget !== null && WS && WS.isGliding() ? keyTarget : window.scrollY;
      const beats = story.beats();
      let target = null;
      if (dir > 0) {
        target = beats.find((b) => b.y > from + 4) || { y: maxScroll(), seconds: 1.6 };
      } else {
        for (let k = beats.length - 1; k >= 0 && !target; k--) if (beats[k].y < from - 4) target = beats[k];
        if (!target) target = { y: 0, seconds: 1.6 };
      }
      glideTo(target.y, target.seconds);
      return;
    }
    measureLands();
    const from = keyTarget !== null && WS && WS.isGliding() ? keyTarget : window.scrollY;
    const vh = window.innerHeight;
    const page = vh - scrollPad() - 40;
    let index = 0;
    for (let k = 0; k < lands.length; k++) if (lands[k] <= from + 4) index = k;
    if (dir > 0) {
      const next = index + 1 < lands.length ? lands[index + 1] : maxScroll();
      // More of this section below the screen: one screen further, but never past the next start,
      // and no further than it takes to show the section's end (on a short screen that is often a
      // small nudge, not half of the next section). A section's end more than 8px under the screen
      // gets that nudge (24px until Dec 6, which left up to 24px of a section unseen at every stop).
      const end = contentEnd(index);
      if (end > from + vh + 8 && next - from > page + 24) glideTo(Math.min(from + page, end - vh + 24));
      else glideTo(next);
    } else {
      const start = lands[index];
      if (from > start + 4) glideTo(from - start > page + 24 ? from - page : start);
      else glideTo(index > 0 ? lands[index - 1] : 0);
    }
  }

  function keepsKey(el, key) {
    if (!el || el === doc.body || el === html) return false;
    // Focus left behind on something the page has moved past (a tab clicked, then PageDown) owns
    // no keys: it lets go, so a clicker's side arrows move the page again.
    const box = el.getBoundingClientRect();
    if (box.bottom <= 0 || box.top >= window.innerHeight) {
      if (typeof el.blur === "function") el.blur();
      return false;
    }
    if (el.isContentEditable) return true;
    const tag = el.localName;
    if (tag === "input" || tag === "textarea" || tag === "select") return true;
    if ((tag === "video" || tag === "audio") && el.hasAttribute("controls")) return true;
    const arrow = key === "ArrowLeft" || key === "ArrowRight";
    const space = key === " " || key === "Spacebar";
    // Space presses a focused button (a tab, a play button), as the browser does.
    if (space && (tag === "button" || tag === "summary" || el.getAttribute("role") === "button")) return true;
    // The features' tabs and the Circles comparison slider own the side arrows, Home and End
    // (js/features.js takes them first); PageDown, PageUp and Space still move the page from them,
    // so a click on a tab or the slider never traps a clicker.
    if (el.closest('[role="tablist"], [role="slider"]')) return arrow || key === "Home" || key === "End";
    // A list box or menu owns every key it uses.
    if (el.closest('[role="listbox"], [role="menu"]')) return true;
    // A focused scroller that scrolls sideways (the Circles strip on a phone) keeps the arrows.
    if (arrow && el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)) return true;
    return false;
  }

  const viewer = doc.getElementById("viewer");

  window.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
    let action = 0;
    switch (e.key) {
      case "PageDown":
        action = 1;
        break;
      case "PageUp":
        action = -1;
        break;
      // A clicker may send the side arrows instead of the paging keys. Shift+arrow is left alone
      // (it extends a selection).
      case "ArrowRight":
        if (e.shiftKey) return;
        action = 1;
        break;
      case "ArrowLeft":
        if (e.shiftKey) return;
        action = -1;
        break;
      case " ":
      case "Spacebar":
        action = e.shiftKey ? -1 : 1;
        break;
      case "Home":
        action = "top";
        break;
      case "End":
        action = "end";
        break;
      default:
        return;
    }
    if ((viewer && viewer.open) || doc.querySelector("dialog[open]")) return;
    if (keepsKey(doc.activeElement, e.key)) return;
    e.preventDefault();
    if (action === "top") glideTo(0);
    else if (action === "end") glideTo(maxScroll());
    else step(action);
  });

  // A header link's glide counts as a target too, so a key pressed during it moves on from there.
  doc.addEventListener("click", (e) => {
    const link = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!link) return;
    const index = sections.findIndex((el) => "#" + el.id === link.hash);
    if (index < 0) return;
    measureLands();
    keyTarget = lands[index];
    keyToken++;
  });

  // Back and Forward (between the entries the header's links add): the page follows the address,
  // to the section it names or, with none, the top. An address naming something else (#ft-circles,
  // a feature tab) is left to its own script.
  window.addEventListener("popstate", () => {
    let id = location.hash.slice(1);
    try {
      id = decodeURIComponent(id);
    } catch (error) {
      // Not valid percent-encoding: keep it as written.
    }
    measureLands();
    if (!id) {
      glideTo(0);
      return;
    }
    const index = sections.findIndex((el) => el.id === id);
    if (index >= 0) glideTo(lands[index]);
  });

  /* ── 6. The muted loops ──────────────────────────────────────────────────────────────────────
   * Every video[data-loop]: the film's 3:07 AM turn, which has the loop attribute, and the short,
   * which doesn't, so it plays once. Each plays only while a fifth of it is on screen. With reduced
   * motion none plays on its own: the poster shows, and its toggle (a .loop-toggle whose
   * aria-controls names it) starts it. A loop someone starts plays until it leaves the screen. One
   * that plays once holds its last frame (the short's end card) when it ends, and nothing starts
   * it again on its own (coming back on screen, the viewer closing, the tab returning) until its
   * toggle plays it again from the start. */
  const loops = Array.from(doc.querySelectorAll("video[data-loop]"));
  const loopState = new Map();
  const loopToggles = new Map();
  let viewerOpen = false;

  for (const video of loops) loopState.set(video, { inView: !canObserve, userPause: false, userPlay: false, played: false, done: false });

  function wantsPlay(video) {
    const s = loopState.get(video);
    if (s.done || !s.inView || viewerOpen || doc.hidden) return false;
    // The scroll story holds the short until its phone has landed (js/scroll-story.js).
    if (video.closest("[data-ss-hold]")) return false;
    return reducedMotion() ? s.userPlay : !s.userPause;
  }

  function syncLoopUi(video) {
    const playing = !video.paused && !video.ended;
    const s = loopState.get(video);
    if (playing) s.played = true;
    const toggle = loopToggles.get(video);
    if (!toggle) return;
    // With reduced motion nothing starts on its own, so the play button shows from the start
    // (as the feature clips' do in js/features.js).
    toggle.dataset.state = playing ? "playing" : s.played || reducedMotion() ? "paused" : "idle";
    toggle.setAttribute("aria-label", (playing ? "Pause " : "Play ") + toggle.dataset.name + (s.done ? " again" : ""));
  }

  function applyLoop(video) {
    if (wantsPlay(video)) {
      if (video.paused) {
        if (video.preload !== "auto") video.preload = "auto";
        const p = video.play();
        if (p && typeof p.catch === "function") p.catch(() => syncLoopUi(video));
      }
    } else if (!video.paused) {
      video.pause();
    }
    syncLoopUi(video);
  }

  for (const toggle of doc.querySelectorAll(".loop-toggle[aria-controls]")) {
    const video = doc.getElementById(toggle.getAttribute("aria-controls"));
    // A placeholder still has no loop to control: its toggle stays hidden.
    if (!video || !loopState.has(video)) continue;
    if (!toggle.dataset.name) toggle.dataset.name = "the loop";
    loopToggles.set(video, toggle);
    toggle.hidden = false;
    toggle.addEventListener("click", () => {
      const s = loopState.get(video);
      s.inView = true;
      if (video.paused) {
        s.userPause = false;
        s.userPlay = true;
        // One that has played to its end starts again from the top (play() rewinds it).
        s.done = false;
      } else {
        s.userPause = true;
        s.userPlay = false;
      }
      applyLoop(video);
    });
  }

  for (const video of loops) {
    video.addEventListener("play", () => syncLoopUi(video));
    video.addEventListener("pause", () => syncLoopUi(video));
    // Only a video without the loop attribute ends; it stays on its last frame from here.
    video.addEventListener("ended", () => {
      if (video.loop) return;
      const s = loopState.get(video);
      s.done = true;
      s.userPlay = false;
      syncLoopUi(video);
    });
    syncLoopUi(video);
  }

  if (canObserve) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        const s = loopState.get(entry.target);
        const inView = entry.isIntersecting && entry.intersectionRatio >= 0.2;
        // Off screen, a loop someone started with reduced motion waits to be started again.
        if (!inView && s.inView && reducedMotion()) s.userPlay = false;
        s.inView = inView;
        applyLoop(entry.target);
      }
    }, { threshold: [0, 0.2, 0.5] });
    for (const video of loops) io.observe(video);
  }

  const applyAll = () => loops.forEach(applyLoop);
  doc.addEventListener("visibilitychange", applyAll);
  doc.addEventListener("meridian:loops", applyAll);
  motion.addEventListener("change", applyAll);

  /* ── 7. The viewer ──────────────────────────────────────────────────────────────────────────
   * Links marked data-viewer point at the file itself, so without JavaScript they simply open it.
   * With it, they open in one modal <dialog>: "video" is the film with sound and controls, "short"
   * is the short (a video, with sound, or its placeholder still), "image" an image shown large.
   * data-shape ("16:9", "9:16") gives the picture's shape; otherwise the thumbnail's is used. The
   * picture is sized to fit the screen and the caption starts at its edge; a tall one on a wide
   * screen gets its caption beside it, so it is as tall as the screen allows. Escape, the close
   * button or a click outside closes it; the page stays put meanwhile. */
  if (viewer && typeof viewer.showModal === "function") {
    const box = viewer.querySelector(".viewer-box");
    const slot = viewer.querySelector(".viewer-media");
    const text = viewer.querySelector(".viewer-text");
    const title = viewer.querySelector(".viewer-title");
    const credit = viewer.querySelector(".viewer-credit");
    const close = viewer.querySelector(".viewer-close");
    const VIDEO_FILE = /\.(mp4|m4v|webm|mov)([?#]|$)/i;
    let aspect = 16 / 9;

    const shapeOf = (link) => {
      const m = /^\s*(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)\s*$/.exec(link.dataset.shape || "");
      if (m) return Number(m[1]) / Number(m[2]);
      const thumb = link.querySelector("img");
      if (thumb) {
        const w = thumb.naturalWidth || Number(thumb.getAttribute("width"));
        const h = thumb.naturalHeight || Number(thumb.getAttribute("height"));
        if (w && h) return w / h;
      }
      return 16 / 9;
    };

    // Fits the picture (aspect, width over height) into the screen, then the caption to it.
    const size = () => {
      const media = slot.firstElementChild;
      if (!media) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const pad = parseFloat(getComputedStyle(viewer).paddingTop) || 16;
      const beside = aspect < 1 && vw >= 700 && vw > vh * 1.05;
      if (beside) viewer.dataset.beside = "";
      else delete viewer.dataset.beside;
      const gap = 24;
      const captionW = beside ? Math.max(220, Math.min(320, vw * 0.26)) : 0;
      const maxW = Math.min(beside ? Infinity : 1280, vw - 2 * pad - (beside ? captionW + gap : 0));
      const maxH = vh - 2 * pad;
      const fit = (limitH) => {
        let w = maxW;
        let h = w / aspect;
        if (h > limitH) {
          h = limitH;
          w = h * aspect;
        }
        return { w: Math.floor(w), h: Math.floor(h) };
      };
      const apply = (s) => {
        media.style.width = s.w + "px";
        media.style.height = s.h + "px";
        text.style.width = (beside ? captionW : Math.max(s.w, Math.min(280, maxW))) + "px";
      };
      if (beside) {
        apply(fit(maxH));
        return;
      }
      // Below the picture: leave room for the caption, measure it, and shrink while it still
      // overflows. A narrower picture can narrow the caption and make it taller, so this can take
      // a second pass. (The credits live on credits.html, so the captions are a title line.)
      let s = fit(maxH - 80);
      apply(s);
      const rowGap = parseFloat(getComputedStyle(box).rowGap) || 12;
      for (let pass = 0; pass < 4; pass++) {
        const over = s.h + rowGap + text.offsetHeight - maxH;
        const limit = Math.max(120, s.h - over);
        if (over <= 0 || limit >= s.h) break;
        s = fit(limit);
        apply(s);
      }
    };

    const openViewer = (link) => {
      const kind = link.dataset.viewer;
      const src = link.getAttribute("href");
      const isVideo = kind === "video" || VIDEO_FILE.test(src);
      aspect = shapeOf(link);
      slot.textContent = "";
      let media;
      if (isVideo) {
        media = doc.createElement("video");
        media.controls = true;
        media.playsInline = true;
        media.preload = "auto";
        if (link.dataset.poster) media.poster = link.dataset.poster;
        media.setAttribute("aria-label", link.dataset.alt || link.dataset.title || "");
        media.src = src;
      } else {
        media = doc.createElement("img");
        const thumb = link.querySelector("img");
        media.alt = link.dataset.alt || (thumb ? thumb.alt : "");
        media.decoding = "async";
        // A GIF with a still (data-still) shows the still instead while reduced motion is on.
        media.src = reducedMotion() && link.dataset.still ? link.dataset.still : src;
      }
      slot.appendChild(media);
      title.textContent = link.dataset.title || "";
      credit.textContent = link.dataset.credit || "";
      credit.hidden = !link.dataset.credit;
      viewerOpen = true;
      applyAll();
      viewer.showModal();
      size();
      if (isVideo) {
        media.focus();
        const p = media.play();
        if (p && typeof p.catch === "function") p.catch(() => {});
      }
    };

    window.addEventListener("resize", () => {
      if (viewer.open) size();
    });

    viewer.addEventListener("close", () => {
      const video = slot.querySelector("video");
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      slot.textContent = "";
      delete viewer.dataset.beside;
      viewerOpen = false;
      applyAll();
    });

    // A click on the dimmed backdrop or the empty space around the picture closes it.
    viewer.addEventListener("click", (e) => {
      if (e.target === viewer || e.target === box || e.target === slot) viewer.close();
    });
    close.addEventListener("click", () => viewer.close());

    doc.addEventListener("click", (e) => {
      const link = e.target && e.target.closest ? e.target.closest("a[data-viewer]") : null;
      if (!link || e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // a new tab or window stays native
      e.preventDefault();
      openViewer(link);
    });
  }
})();
