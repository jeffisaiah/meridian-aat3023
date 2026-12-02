/* features.js: the features section of the course site (index.html, <section id="features">).
 *
 * Meridian's homepage features as one tabbed module (css/features.css says how it looks). Plain
 * script, no dependencies, safe to load with defer anywhere on the page: it starts itself on every
 * [data-ft] section once the page has parsed. window.MeridianFeatures.init(el) starts one added
 * later, and window.MeridianFeatures.select("ft-circles") opens a tab by its panel's id.
 *
 * What it does:
 * - The tabs (WAI-ARIA tabs with automatic activation): a click, or Left, Right, Home and End on
 *   a focused tab, picks one. Those keys are preventDefault-ed, so js/site.js's presenter keys
 *   (which skip a defaultPrevented key) leave them alone, but only while the tab is on screen: a
 *   tab the page has moved past takes no keys. Only the chosen panel shows; the others stay laid
 *   out, hidden and inert. Panels crossfade and the frame eases to the new height.
 * - "Your sky": the app's galaxy renderer, live (homepage features/LiveGalaxy.tsx), and the drawn
 *   galaxy's draw-in until it has drawn (features/AppGalaxy.tsx).
 * - Patterns: the slides (features/Patterns.tsx). Circles: the strip's dots, the drag widget and
 *   the share demo (features/Circles.tsx). The campaign clips beside "Your sky" and App Lock.
 * - The homepage's fade-up as the section arrives.
 * - An address naming a panel (#ft-circles) opens that tab and lands the section under the header.
 * Everything that moves runs only while its tab is showing, it is on screen and the page isn't
 * covered (its browser tab hidden, or the site's viewer open over it), and nothing moves on its
 * own with reduced motion (followed live). Without this script the four panels show one after
 * another, at rest. The section's constellation, its threads and the page keys are js/site.js's.
 */
(function () {
  "use strict";

  const doc = document;
  const win = window;
  const motion = win.matchMedia("(prefers-reduced-motion: reduce)");
  const wide = win.matchMedia("(min-width: 1024px)");
  const reduced = () => motion.matches;
  const canObserve = typeof win.IntersectionObserver === "function";

  /** Calls back with whether `el` is in view (always true where IntersectionObserver is missing). */
  function watch(el, options, callback) {
    if (!canObserve) {
      callback(true);
      return null;
    }
    const observer = new IntersectionObserver((entries) => {
      // A slow frame can bring two entries at once; the last is where it is now.
      callback(entries[entries.length - 1].isIntersecting);
    }, options);
    observer.observe(el);
    return observer;
  }

  function onMotionChange(fn) {
    if (motion.addEventListener) motion.addEventListener("change", fn);
    else if (motion.addListener) motion.addListener(fn);
  }

  /** Whether `el` is wholly above or below the window (the page has moved past it). */
  function offScreen(el) {
    const r = el.getBoundingClientRect();
    return r.bottom <= 0 || r.top >= win.innerHeight;
  }

  /* The page is "covered" while its tab is hidden or a modal <dialog> is open over it (the site's
   * viewer, playing the film with sound): then nothing here plays, as the site's own loops pause
   * for the viewer (js/site.js). onCover(fn) calls fn whenever that may have changed. */
  const coverFns = [];

  function covered() {
    return doc.hidden || !!doc.querySelector("dialog[open]");
  }

  function onCover(fn) {
    coverFns.push(fn);
  }

  function coverChanged() {
    coverFns.forEach((fn) => fn());
  }

  doc.addEventListener("visibilitychange", coverChanged);

  function watchDialogs() {
    if (typeof win.MutationObserver !== "function") return;
    const observer = new MutationObserver(coverChanged);
    doc.querySelectorAll("dialog").forEach((dialog) => observer.observe(dialog, { attributes: true, attributeFilter: ["open"] }));
  }

  /* ── The live galaxy (homepage features/LiveGalaxy.tsx) ──────────────────────────────────────
   * The renderer the Meridian app ships (app/galaxy.html and its three.min.js, copied from the
   * homepage's public/galaxy/app, which copies the iOS app's), framed the way the app's web host
   * frames it and handed a made-up journal's August (app/august.json). The frame loads once the
   * section is within a screen of the window (and "Your sky" is showing), and runs only while the
   * phone is on screen and its tab is chosen. Before it draws, it is told its screen is a phone's
   * and given a few settings for the small phone, and its names get their own style. If it can't
   * run (no WebGL, or nothing within 20 seconds), the frame goes and the drawn galaxy stays. */

  const GALAXY_SRC = "app/galaxy.html";
  const GALAXY_DATA = "app/august.json";
  const INSETS = { top: 140, right: 0, bottom: 186, left: 0 };
  const PHONE_SCREEN = { width: 440, height: 952 };
  const TUNING = {
    labelGapPx: 26,
    lineWidthPx: 1.7,
    constellationLineOpacity: 0.42,
    autoRotateDelayMs: 600,
    autoRotateSpeed: 0.05,
  };
  const NAMES = `#overlay .cname {
  font-size: 17px;
  color: #f6f3fc;
  max-width: 280px;
  text-shadow: 0 0 2px rgba(6, 3, 16, 0.95), 0 0 6px rgba(6, 3, 16, 0.8), 0 0 12px rgba(6, 3, 16, 0.55);
  transition: opacity 0.35s ease-out;
}
#overlay .cname[style*="display: none"] {
  display: block !important;
  opacity: 0 !important;
  visibility: hidden;
  transition: opacity 0.35s ease-out, visibility 0s linear 0.35s;
}
@starting-style {
  #overlay .cname { opacity: 0 !important; }
}
@media (prefers-reduced-motion: reduce) {
  #overlay .cname,
  #overlay .cname[style*="display: none"] { transition: none; }
}`;
  const GIVE_UP_MS = 20000;

  function galaxyPart(screen, root) {
    const canvas = screen.querySelector(".gx-canvas");
    const controls = screen.querySelector(".gx-controls");
    let active = false;
    let onScreen = false;
    let shown30 = false;

    // The draw-in (AppGalaxy.tsx useDrawIn): a phone still below the screen at load waits, then
    // draws once 30% of it shows on the chosen tab. Otherwise it stays the finished picture.
    let drawing = false;
    if (canObserve && !reduced() && screen.getBoundingClientRect().top >= win.innerHeight) {
      drawing = true;
      screen.setAttribute("data-draw", "waiting");
      watch(screen, { threshold: 0.3 }, (on) => {
        shown30 = on;
        playDraw();
      });
    }
    function playDraw() {
      if (!drawing || !active || !shown30) return;
      drawing = false;
      screen.setAttribute("data-draw", "play");
    }

    // The breathing and the shooting stars pause unless the phone is showing.
    function hold() {
      screen.toggleAttribute("data-hold", !(active && onScreen && !covered()));
    }

    // From a file:// page the frame and the month can't be read (each file is its own origin), so
    // the phone keeps its drawn galaxy, and its note says so. The tested way to present is node
    // serve.mjs.
    const live = win.location.protocol !== "file:" && !!canvas;
    if (!live) screen.setAttribute("data-live", "off");

    let near = false;
    let iframe = null;
    let galaxy = null;
    let started = false;
    let over = false;
    let giveUp = 0;

    function off(cause) {
      if (over || screen.getAttribute("data-live") === "on") return;
      over = true;
      console.error("The phone's live galaxy can't run, so it keeps the drawn one.", cause);
      screen.setAttribute("data-live", "off");
      stopLive();
      if (iframe) {
        iframe.remove();
        iframe = null;
      }
    }

    function stopLive() {
      win.clearTimeout(giveUp);
      win.removeEventListener("message", onMessage);
      if (iframe) iframe.removeEventListener("load", onLoad);
    }

    function frameWindow() {
      try {
        return iframe ? iframe.contentWindow : null;
      } catch (e) {
        return null;
      }
    }

    function syncView() {
      const w = frameWindow();
      if (!started || over || !w) return;
      try {
        if (typeof w.setViewActive === "function") w.setViewActive(active && onScreen && !covered());
      } catch (e) {
        // The frame went away.
      }
    }

    async function start() {
      const w = frameWindow();
      if (started || over || !w) return;
      let ready = false;
      try {
        ready = typeof w.initGalaxy === "function";
      } catch (e) {
        ready = false;
      }
      // No initGalaxy yet: still the frame's first blank page, or the renderer stopped (no WebGL).
      if (!ready) return;
      started = true;
      let data;
      try {
        data = await galaxy;
      } catch (e) {
        return; // off() has it.
      }
      if (over) return;
      try {
        if (w.CFG) Object.assign(w.CFG, TUNING);
        else console.warn(GALAXY_SRC + " doesn't share its settings, so the phone shows the app's.");
        if (typeof w.updateLineUniforms === "function") w.updateLineUniforms();
        const style = w.document.createElement("style");
        style.textContent = NAMES;
        w.document.head.appendChild(style);
        // The app's order: insets, the galaxy, its names, the view, then on.
        if (typeof w.setInsets === "function") w.setInsets(INSETS);
        w.initGalaxy(JSON.stringify(data.payload));
        if (typeof w.setLabels === "function") w.setLabels(data.labels);
        if (typeof w.setViewMode === "function") w.setViewMode("month");
      } catch (error) {
        off(error);
        return;
      }
      win.clearTimeout(giveUp);
      syncView();
      // Shown once it has drawn a frame or two.
      win.requestAnimationFrame(() =>
        win.requestAnimationFrame(() => {
          if (!over) screen.setAttribute("data-live", "on");
        }),
      );
    }

    function onMessage(event) {
      if (!iframe || event.source !== iframe.contentWindow) return;
      if (event.origin !== win.location.origin) return;
      const data = event.data;
      if (data && data.source === "meridian-galaxy" && data.payload && data.payload.type === "ready") start();
    }

    function onLoad() {
      start();
      if (started || over) return;
      const w = frameWindow();
      let ready = false;
      try {
        ready = !!w && typeof w.initGalaxy === "function";
      } catch (e) {
        ready = false;
      }
      if (!ready) off(new Error("The renderer stopped before it was ready (no WebGL?)."));
    }

    function load() {
      iframe = doc.createElement("iframe");
      iframe.className = "gx-live";
      iframe.title = "";
      iframe.setAttribute("aria-hidden", "true");
      iframe.tabIndex = -1;
      iframe.src = GALAXY_SRC;
      canvas.insertBefore(iframe, controls);
      // Give the frame a phone's screen before the renderer's page arrives. A frame keeps its first,
      // blank window when a page from the same site loads into it, so the renderer reads this one
      // and lays the month out as on an iPhone, filling the screen's height.
      try {
        Object.defineProperty(iframe.contentWindow, "screen", { value: PHONE_SCREEN, configurable: true });
      } catch (e) {
        // The renderer lays the month out for the visitor's screen instead.
      }
      galaxy = fetch(GALAXY_DATA).then((response) => {
        if (!response.ok) throw new Error(GALAXY_DATA + ": " + response.status);
        return response.json();
      });
      galaxy.catch(off);
      giveUp = win.setTimeout(() => {
        if (!started) off(new Error("The renderer didn't start within " + GIVE_UP_MS / 1000 + "s."));
      }, GIVE_UP_MS);
      win.addEventListener("message", onMessage);
      iframe.addEventListener("load", onLoad);
      start();
    }

    function maybeLoad() {
      if (live && !iframe && !over && near && active) load();
    }

    if (live) {
      if (canObserve) {
        const nearby = new IntersectionObserver(
          (entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            nearby.disconnect();
            near = true;
            maybeLoad();
          },
          { rootMargin: "100% 0px 100% 0px" },
        );
        nearby.observe(root);
      } else {
        near = true;
      }
    }

    watch(screen, { threshold: 0 }, (on) => {
      onScreen = on;
      hold();
      syncView();
    });
    onCover(() => {
      hold();
      syncView();
    });

    return {
      setActive(on) {
        active = on;
        hold();
        playDraw();
        maybeLoad();
        syncView();
      },
    };
  }

  /* ── The campaign clips ──────────────────────────────────────────────────────────────────────
   * A muted loop plays while its tab is chosen and a fifth of it is on screen, and the button
   * pauses it. With reduced motion it waits for a click and then plays until it leaves the screen
   * or the tab changes, as the site's other loops do. */
  function videoPart(video) {
    const toggle = video.parentElement.querySelector(".ft-play");
    let active = false;
    let inView = false;
    let userPaused = false;
    let userPlayed = false;

    const wants = () => active && inView && !covered() && (reduced() ? userPlayed : !userPaused);

    function show() {
      if (!toggle) return;
      const playing = !video.paused && !video.ended;
      toggle.setAttribute("data-state", playing ? "playing" : reduced() || userPaused ? "paused" : "idle");
      toggle.setAttribute("aria-label", (playing ? "Pause" : "Play") + " the clip");
    }

    function sync() {
      if (wants()) {
        if (video.paused) {
          const playing = video.play();
          if (playing && playing.catch) playing.catch(show);
        }
      } else if (!video.paused) {
        video.pause();
      }
      show();
    }

    video.addEventListener("play", show);
    video.addEventListener("pause", show);
    if (toggle) {
      toggle.addEventListener("click", () => {
        if (!video.paused) {
          userPaused = true;
          userPlayed = false;
        } else {
          userPaused = false;
          userPlayed = true;
        }
        sync();
      });
    }
    watch(video, { threshold: 0.2 }, (on) => {
      inView = on;
      if (!on) userPlayed = false;
      sync();
    });
    onCover(sync);
    onMotionChange(sync);
    show();

    return {
      setActive(on) {
        active = on;
        if (!on) userPlayed = false;
        sync();
      },
    };
  }

  /* ── Patterns (homepage features/Patterns.tsx) ───────────────────────────────────────────────
   * The slides turn every 4 seconds while the block is on screen and its tab is chosen, and stop for
   * good once the visitor picks one with an arrow or the list; never on their own with reduced
   * motion. The words of the current slide are announced only after a pick. */
  function patternsPart(el) {
    const slides = Array.from(el.querySelectorAll(".pt-slide"));
    const insights = Array.from(el.querySelectorAll(".pt-insight"));
    const picks = Array.from(el.querySelectorAll(".pt-pick"));
    const bars = Array.from(el.querySelectorAll(".pt-bar"));
    const words = el.querySelector(".pt-insights");
    const count = slides.length;
    let slide = 0;
    let auto = true;
    let active = false;
    let inView = false;
    let timer = 0;

    function render() {
      slides.forEach((node, index) => {
        let pos = (index - slide + count) % count;
        if (pos > Math.floor(count / 2)) pos -= count;
        const isCenter = pos === 0;
        const isAdjacent = Math.abs(pos) === 1;
        node.style.transform =
          "translateX(" + pos * 32 + "%) scale(" + (isCenter ? 1 : isAdjacent ? 0.82 : 0.65) + ")" +
          (isCenter ? "" : " rotateY(" + pos * -12 + "deg)");
        node.style.zIndex = isCenter ? "10" : isAdjacent ? "5" : "1";
        node.style.opacity = isCenter ? "1" : isAdjacent ? "0.45" : "0";
        // No filter on the centre slide, so its screenshot stays sharp (see Patterns.tsx).
        node.style.filter = isCenter ? "" : "blur(2px) drop-shadow(0 8px 16px rgba(0,0,0,0.3))";
        // A slide more than one place out hides (none with three; the homepage's rule, as CSS, so
        // an inline "visible" can't show through a hidden panel).
        node.toggleAttribute("data-far", Math.abs(pos) > 1);
        node.toggleAttribute("data-center", isCenter);
        node.setAttribute("aria-hidden", isCenter ? "false" : "true");
      });
      insights.forEach((node, i) => node.setAttribute("data-active", String(i === slide)));
      picks.forEach((node, i) => {
        if (i === slide) node.setAttribute("aria-current", "true");
        else node.removeAttribute("aria-current");
      });
      bars.forEach((node, i) => node.toggleAttribute("data-on", i === slide));
    }

    function schedule() {
      win.clearTimeout(timer);
      timer = 0;
      const running = active && inView && !covered();
      el.toggleAttribute("data-hold", !running);
      if (!auto || !running || reduced()) return;
      timer = win.setTimeout(() => {
        slide = (slide + 1) % count;
        render();
        schedule();
      }, 4000);
    }

    function pick(next) {
      auto = false;
      if (words) words.setAttribute("aria-live", "polite");
      slide = (next + count) % count;
      render();
      schedule();
    }

    const prev = el.querySelector(".pt-prev");
    const next = el.querySelector(".pt-next");
    if (prev) prev.addEventListener("click", () => pick(slide - 1));
    if (next) next.addEventListener("click", () => pick(slide + 1));
    picks.forEach((button, i) => button.addEventListener("click", () => pick(i)));

    watch(el, { threshold: 0.3 }, (on) => {
      inView = on;
      schedule();
    });
    onCover(schedule);
    onMotionChange(schedule);
    render();

    return {
      setActive(on) {
        active = on;
        schedule();
      },
    };
  }

  /* ── Circles (homepage features/Circles.tsx) ─────────────────────────────────────────────── */

  /** The strip's dots follow the panel nearest the strip's centre, and scroll to their panel. */
  function stripPart(el) {
    const strip = el.querySelector(".cc-strip");
    const dots = Array.from(el.querySelectorAll(".cc-dot"));
    if (!strip || !dots.length) return;
    const panels = Array.from(strip.children);

    function light(index) {
      dots.forEach((dot, i) => {
        if (i === index) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
    }

    function nearest() {
      if (strip.clientWidth === 0) return;
      const box = strip.getBoundingClientRect();
      const centre = box.left + box.width / 2;
      let best = 0;
      let bestGap = Infinity;
      panels.forEach((panel, index) => {
        const rect = panel.getBoundingClientRect();
        const gap = Math.abs(rect.left + rect.width / 2 - centre);
        if (gap < bestGap) {
          bestGap = gap;
          best = index;
        }
      });
      light(Math.min(dots.length - 1, best));
    }

    strip.addEventListener("scroll", nearest, { passive: true });
    dots.forEach((dot, index) => {
      dot.addEventListener("click", () => {
        const panel = panels[index];
        if (!panel) return;
        const box = strip.getBoundingClientRect();
        const rect = panel.getBoundingClientRect();
        strip.scrollTo({
          left: strip.scrollLeft + rect.left - box.left - (box.width - rect.width) / 2,
          behavior: reduced() ? "auto" : "smooth",
        });
      });
    });
    light(0);
  }

  /** "What you sent" and "What you see back", split by a handle you drag (or move with keys). Their
   * labels sit in the legend over the widget, in the same panel. */
  function dragPart(box) {
    if (!box) return;
    const legend = box.closest(".cc-panel") || box;
    const sent = legend.querySelector(".cc-drag-sent");
    const back = legend.querySelector(".cc-drag-backlabel");
    let pos = 50;
    let dragging = false;

    function set(value) {
      pos = Math.max(0, Math.min(100, value));
      box.style.setProperty("--pos", pos + "%");
      if (sent) sent.style.opacity = String(Math.max(0, Math.min(1, (pos - 10) / 15)));
      if (back) back.style.opacity = String(Math.max(0, Math.min(1, (90 - pos) / 15)));
      const now = Math.round(pos);
      box.setAttribute("aria-valuenow", String(now));
      box.setAttribute("aria-valuetext", now + "% what you sent, " + (100 - now) + "% what you see back");
    }

    function fromPointer(clientX) {
      const rect = box.getBoundingClientRect();
      if (rect.width > 0) set(((clientX - rect.left) / rect.width) * 100);
    }

    box.addEventListener("pointerdown", (e) => {
      dragging = true;
      try {
        box.setPointerCapture(e.pointerId);
      } catch (err) {
        // Not capturable (a synthetic event): the drag still follows while over the widget.
      }
      fromPointer(e.clientX);
    });
    box.addEventListener("pointermove", (e) => {
      if (dragging) fromPointer(e.clientX);
    });
    const end = (e) => {
      if (!dragging) return;
      dragging = false;
      try {
        box.releasePointerCapture(e.pointerId);
      } catch (err) {
        // Already released.
      }
    };
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", end);
    // The arrows, Home and End move the handle while the widget is on screen. PageUp, PageDown and
    // Space are left to the page (js/site.js), so a clicker still moves on after a drag.
    box.addEventListener("keydown", (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (offScreen(box)) return;
      let value = null;
      if (e.key === "ArrowRight" || e.key === "ArrowUp") value = pos + 5;
      else if (e.key === "ArrowLeft" || e.key === "ArrowDown") value = pos - 5;
      else if (e.key === "Home") value = 0;
      else if (e.key === "End") value = 100;
      if (value === null) return;
      e.preventDefault();
      set(value);
    });
    set(50);
  }

  /** The share demo: a cursor opens "Only me", picks two names and sets the audience, on a loop. */
  function sharePart(box) {
    if (!box) return { setActive() {} };
    const stage = box.querySelector(".v2-social-stage");
    const screen2 = stage.querySelector(".screen2");
    const onlyMe = stage.querySelector(".nav-only-me");
    const done = stage.querySelector(".done-btn");
    const cursor = stage.querySelector(".cursor");
    const rows = Array.from(stage.querySelectorAll(".person-row"));
    let active = false;
    let visible = false;
    let run = null;

    // The stage's scale is CSS (100cqw over 520px); where that can't be worked out, set it here.
    if (!(win.CSS && CSS.supports && CSS.supports("scale: tan(atan2(100cqw, 1px))"))) {
      const fit = () => stage.style.setProperty("--cc-scale", String(box.clientWidth / 520 || 1));
      fit();
      if (typeof win.ResizeObserver === "function") new ResizeObserver(fit).observe(box);
      else win.addEventListener("resize", fit);
    }

    const scale = () => stage.getBoundingClientRect().width / 520 || 1;

    function getPos(el) {
      const sr = stage.getBoundingClientRect();
      const er = el.getBoundingClientRect();
      const s = scale();
      return { x: (er.left - sr.left + er.width / 2) / s, y: (er.top - sr.top + er.height / 2) / s };
    }

    function moveCursor(x, y, duration) {
      return new Promise((resolve) => {
        cursor.style.transition =
          "left " + duration + "ms cubic-bezier(0.4,0,0.2,1), top " + duration + "ms cubic-bezier(0.4,0,0.2,1)";
        cursor.style.left = x - 11 + "px";
        cursor.style.top = y - 11 + "px";
        win.setTimeout(resolve, duration);
      });
    }

    function click() {
      return new Promise((resolve) => {
        cursor.classList.add("clicking");
        win.setTimeout(() => {
          cursor.classList.remove("clicking");
          win.setTimeout(resolve, 120);
        }, 180);
      });
    }

    function selectRow(index) {
      const row = rows[index];
      if (!row) return;
      row.classList.add("selected");
      const radio = row.querySelector(".radio");
      if (radio) radio.classList.add("checked");
      done.classList.add("active");
    }

    function resetState() {
      screen2.classList.remove("visible");
      screen2.style.transition = "none";
      rows.forEach((row) => {
        row.classList.remove("selected");
        const radio = row.querySelector(".radio");
        if (radio) radio.classList.remove("checked");
      });
      done.classList.remove("active", "pressing");
      onlyMe.classList.remove("highlighted");
      cursor.style.display = "none";
    }

    // With reduced motion, one still frame: the audience sheet up, two friends picked.
    function still() {
      resetState();
      screen2.classList.add("visible");
      selectRow(0);
      selectRow(2);
    }

    async function loop(token) {
      // A wait that never ends once this run is cancelled, as the homepage's does.
      const wait = (ms) =>
        new Promise((resolve) => {
          win.setTimeout(() => {
            if (!token.cancelled) resolve();
          }, ms);
        });
      while (!token.cancelled) {
        resetState();
        await wait(400);
        cursor.style.transition = "none";
        cursor.style.left = "380px";
        cursor.style.top = "400px";
        cursor.style.display = "block";
        cursor.style.opacity = "0";
        await wait(100);
        cursor.style.transition = "opacity 0.3s";
        cursor.style.opacity = "1";
        await wait(400);

        const button = getPos(onlyMe);
        await moveCursor(button.x, button.y, 700);
        if (token.cancelled) return;
        onlyMe.classList.add("highlighted");
        await wait(350);
        await click();
        await wait(200);

        screen2.style.transition = "transform 0.42s cubic-bezier(0.32, 0.72, 0, 1)";
        screen2.classList.add("visible");
        await wait(500);

        for (const index of [0, 2]) {
          const row = rows[index];
          if (!row) continue;
          const at = getPos(row);
          await moveCursor(at.x, at.y, 600);
          await wait(200);
          await click();
          if (token.cancelled) return;
          selectRow(index);
          await wait(index === 0 ? 500 : 600);
        }

        const target = getPos(done);
        await moveCursor(target.x, target.y, 700);
        await wait(250);
        done.classList.add("pressing");
        await click();
        await wait(180);
        done.classList.remove("pressing");

        cursor.style.transition = "opacity 0.35s";
        cursor.style.opacity = "0";
        await wait(400);
        cursor.style.display = "none";

        screen2.style.transition = "transform 0.42s cubic-bezier(0.32, 0.72, 0, 1)";
        screen2.classList.remove("visible");
        await wait(500);
        await wait(1200);
      }
    }

    function sync() {
      if (reduced()) {
        if (run) run.cancelled = true;
        run = null;
        still();
        return;
      }
      const go = active && visible && !covered();
      if (go && !run) {
        run = { cancelled: false };
        loop(run);
      } else if (!go && run) {
        run.cancelled = true;
        run = null;
        resetState();
      }
    }

    // The page's HTML holds the still frame (for no JavaScript); with motion the demo starts from
    // the empty Write screen, as on the homepage.
    if (!reduced()) resetState();
    watch(box, { threshold: 0.4 }, (on) => {
      visible = on;
      sync();
    });
    onCover(sync);
    onMotionChange(() => {
      if (!reduced()) resetState();
      sync();
    });

    return {
      setActive(on) {
        active = on;
        sync();
      },
    };
  }

  /* ── The section ─────────────────────────────────────────────────────────────────────────── */

  const sections = [];

  function init(root) {
    if (!root || root.hasAttribute("data-ft-ready")) return;
    const tablist = root.querySelector('[role="tablist"]');
    if (!tablist) return;
    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const panels = tabs.map((tab) => doc.getElementById(tab.getAttribute("aria-controls")));
    if (!tabs.length || panels.some((panel) => !panel)) return;
    const box = panels[0].parentElement;
    const frame = root.querySelector(".ft-frame");
    const head = root.querySelector(".ft-head");
    root.setAttribute("data-ft-ready", "");

    // What moves in each panel, told when its tab is chosen or left.
    const parts = panels.map((panel) => {
      const list = [];
      const screen = panel.querySelector(".gx-screen");
      if (screen) list.push(galaxyPart(screen, root));
      panel.querySelectorAll("video[data-ft-video]").forEach((video) => list.push(videoPart(video)));
      const patterns = panel.querySelector(".pt");
      if (patterns) list.push(patternsPart(patterns));
      const circles = panel.querySelector(".cc");
      if (circles) {
        stripPart(circles);
        dragPart(circles.querySelector(".cc-drag"));
        list.push(sharePart(circles.querySelector(".cc-share")));
      }
      return list;
    });

    // The first tab, or the one the address names (#ft-circles, say).
    let current = Math.max(0, tabs.findIndex((tab) => tab.getAttribute("aria-selected") === "true"));
    const named = win.location.hash ? panels.findIndex((panel) => "#" + panel.id === win.location.hash) : -1;
    if (named >= 0) {
      current = named;
      // The browser's own jump lands the panel under the header, with the heading and the tabs
      // above the screen; once the page has loaded, land the section instead, as its link does.
      const land = () => win.requestAnimationFrame(() => root.scrollIntoView({ block: "start", behavior: "instant" }));
      if (doc.readyState === "complete") land();
      else win.addEventListener("load", land, { once: true });
    }

    function setState(panel, state) {
      panel.setAttribute("data-ft-state", state);
      panel.inert = state === "off" || state === "leaving";
    }

    function markTabs() {
      tabs.forEach((tab, i) => {
        const on = i === current;
        tab.setAttribute("aria-selected", String(on));
        tab.tabIndex = on ? 0 : -1;
      });
    }

    // The pill under the chosen tab.
    function placePill(animate) {
      const tab = tabs[current];
      if (!tab.offsetWidth) return;
      tablist.style.setProperty("--x", tab.offsetLeft + "px");
      tablist.style.setProperty("--w", tab.offsetWidth + "px");
      tablist.setAttribute("data-ind", animate && !reduced() ? "moving" : "");
    }

    // The height a panel may take (css/features.css --ft-avail): measured here from 1024px.
    function measure() {
      if (!wide.matches || !frame || !head) {
        root.style.removeProperty("--ft-avail-js");
        return;
      }
      const rs = getComputedStyle(root);
      const fs = getComputedStyle(frame);
      const hs = getComputedStyle(head);
      const land = parseFloat(rs.getPropertyValue("--ft-land")) || 0;
      // The top padding counts twice: the bottom padding is taller (a header's height, so nothing
      // shows through the header when the story lands), but what passes the top padding's height
      // sits below the fold at this section's landing.
      const chrome =
        2 * parseFloat(rs.paddingTop) +
        head.offsetHeight + parseFloat(hs.marginTop) + parseFloat(hs.marginBottom) +
        parseFloat(fs.paddingTop) + parseFloat(fs.paddingBottom) +
        parseFloat(fs.borderTopWidth) + parseFloat(fs.borderBottomWidth);
      const avail = Math.max(360, Math.round(win.innerHeight - land - chrome));
      root.style.setProperty("--ft-avail-js", avail + "px");
    }

    let moveTimer = 0;

    function settle() {
      win.clearTimeout(moveTimer);
      moveTimer = 0;
      panels.forEach((panel, i) => setState(panel, i === current ? "on" : "off"));
      box.style.height = "";
      box.removeAttribute("data-moving");
    }

    function select(index, focus) {
      if (index < 0 || index >= tabs.length || index === current) {
        if (focus && tabs[index]) tabs[index].focus();
        return;
      }
      const from = current;
      current = index;
      markTabs();
      placePill(true);
      if (focus) tabs[index].focus();
      parts[from].forEach((part) => part.setActive(false));

      if (reduced()) {
        settle();
      } else {
        // The crossfade: the old panel fades out over the new one while the frame eases from the
        // old panel's height to the new one's.
        const h0 = box.getBoundingClientRect().height;
        win.clearTimeout(moveTimer);
        box.removeAttribute("data-moving");
        box.style.height = "";
        panels.forEach((panel, i) => setState(panel, i === index ? "entering" : i === from ? "leaving" : "off"));
        const h1 = box.getBoundingClientRect().height;
        if (Math.abs(h1 - h0) >= 1) {
          box.style.height = h0 + "px";
          void box.offsetHeight;
          box.setAttribute("data-moving", "");
          box.style.height = h1 + "px";
        }
        moveTimer = win.setTimeout(settle, 560);
      }
      parts[index].forEach((part) => part.setActive(true));
    }

    tablist.addEventListener("click", (e) => {
      const tab = e.target.closest ? e.target.closest('[role="tab"]') : null;
      if (tab) select(tabs.indexOf(tab), false);
    });

    tablist.addEventListener("keydown", (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const i = tabs.indexOf(doc.activeElement);
      if (i < 0) return;
      // A tab the page has moved past (clicked, then PageDown) takes no keys: they move the page.
      if (offScreen(tabs[i])) return;
      let next;
      switch (e.key) {
        case "ArrowRight":
          next = (i + 1) % tabs.length;
          break;
        case "ArrowLeft":
          next = (i - 1 + tabs.length) % tabs.length;
          break;
        case "Home":
          next = 0;
          break;
        case "End":
          next = tabs.length - 1;
          break;
        default:
          return;
      }
      // Taken here, so the page's own keys (js/site.js skips a defaultPrevented key) leave it.
      e.preventDefault();
      select(next, true);
    });

    markTabs();
    panels.forEach((panel, i) => setState(panel, i === current ? "on" : "off"));
    parts[current].forEach((part) => part.setActive(true));
    measure();
    placePill(false);

    let resizeFrame = 0;
    const relayout = () => {
      if (resizeFrame) return;
      resizeFrame = win.requestAnimationFrame(() => {
        resizeFrame = 0;
        measure();
        placePill(false);
      });
    };
    win.addEventListener("resize", relayout);
    if (typeof win.ResizeObserver === "function") new ResizeObserver(relayout).observe(tablist);
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(relayout);

    // The frame's drifting stars pause while the section is off screen.
    watch(root, { threshold: 0 }, (on) => root.toggleAttribute("data-ft-offscreen", !on));

    // The homepage's fade-up, once, for what is still below the screen (not with reduced motion).
    if (canObserve && !reduced()) {
      const waiting = Array.from(root.querySelectorAll("[data-ft-rise]")).filter(
        (el) => el.getBoundingClientRect().top >= win.innerHeight,
      );
      if (waiting.length) {
        waiting.forEach((el) => el.setAttribute("data-ft-reveal", "waiting"));
        const rise = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              entry.target.setAttribute("data-ft-reveal", "seen");
              rise.unobserve(entry.target);
            }
          },
          { rootMargin: "0px 0px -8% 0px" },
        );
        waiting.forEach((el) => rise.observe(el));
      }
    }

    sections.push({
      root,
      select(id) {
        const index = panels.findIndex((panel) => panel.id === id);
        if (index >= 0) select(index, false);
      },
    });
  }

  function boot() {
    watchDialogs();
    doc.querySelectorAll("[data-ft]").forEach(init);
  }

  win.MeridianFeatures = {
    init,
    /** Opens the tab whose panel has this id ("ft-sky", "ft-lock", "ft-patterns", "ft-circles"). */
    select(id) {
      sections.forEach((section) => section.select(id));
    },
  };

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
