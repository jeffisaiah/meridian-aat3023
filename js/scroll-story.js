/**
 * scroll-story.js: the scroll-driven story ("The Sky Fills In", Dec 6-7).
 *
 * From 1024px wide, with motion allowed and without ?calm in the address, the page plays as one
 * night you scroll through. GSAP's ScrollTrigger places each scene's motion along the scroll: a
 * scene's changes of state play through on their own once the scroll passes their point (so
 * wherever the scroll stops, the scene is whole), while the film's rise, the lines that draw and
 * the band of names follow the scroll itself (no extra smoothing: js/weighted-scroll.js already
 * weights the wheel). CSS sticky positioning holds
 * each scene's stage on screen while its track scrolls (css/scroll-story.css). The clicker's keys
 * (js/site.js) then step through beats placed inside the motion instead of section tops.
 *
 * Everywhere else (phones, reduced motion, no JavaScript, ?calm) the page keeps its static
 * layout: html.ss is only on while the story runs, every layout rule in css/scroll-story.css is
 * scoped under it, and gsap.matchMedia undoes every tween and trigger when the window narrows or
 * motion is turned off.
 *
 * Loaded with defer after GSAP, ScrollTrigger, js/weighted-scroll.js and js/features.js, and
 * before js/site.js, which reads window.MeridianStory:
 *   active    true while the story runs.
 *   beats()   the clicker's stops, [{ y, seconds, name }] sorted by y (page px).
 * It sends "meridian:story" on document when the story starts or stops, and "meridian:loops"
 * when a hold on a muted loop lifts (js/site.js then starts it).
 */
(function () {
  "use strict";

  const win = window;
  const doc = document;
  const html = doc.documentElement;

  const calm = new URLSearchParams(win.location.search).has("calm");
  if (calm) html.classList.add("calm");

  const api = {
    active: false,
    beats: () => [],
  };
  win.MeridianStory = api;

  const gsap = win.gsap;
  const ST = win.ScrollTrigger;
  // The head's inline script turns story mode's layout on before the first paint; without GSAP
  // there is no story to play, so the static layout comes back.
  if (calm || !gsap || !ST) {
    html.classList.remove("ss");
    return;
  }
  gsap.registerPlugin(ST);

  const $ = (sel, root) => (root || doc).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || doc).querySelectorAll(sel));
  const clamp01 = (n) => Math.min(1, Math.max(0, n));

  /* Elements the story animates itself: js/site.js's reveal-once leaves anything already marked,
     and css/site.css only animates "waiting" and "seen", so "ss" shows them as they are. It takes
     over even an element site.js already revealed (a page opened narrow, then widened), whose
     filled CSS animation would otherwise win over the story's styles. */
  function own(el) {
    if (el) el.dataset.reveal = "ss";
  }

  // The research figures as the page wrote them, before any count-up touches them.
  $$("#story .meter-value").forEach((v) => {
    if (!v.dataset.final) v.dataset.final = v.textContent.trim();
  });

  /* A constellation that draws itself (css/site.css .cst-sky[data-reveal]): hidden until the story
     reaches it, then played once. */
  function holdSky(sky) {
    if (sky) sky.dataset.reveal = "waiting";
  }

  function playSky(sky) {
    if (sky && sky.dataset.reveal === "waiting") sky.dataset.reveal = "seen";
  }

  function sendLoops() {
    doc.dispatchEvent(new Event("meridian:loops"));
  }

  /* The header's height (css/site.css --land on the root), where held stages stick under it. */
  function landPx() {
    return lengthVar(html, "--land", 72);
  }

  /* A length custom property of el (in vh, vw or px) as px. */
  function lengthVar(el, name, fallback) {
    const raw = getComputedStyle(el).getPropertyValue(name).trim();
    const n = parseFloat(raw);
    if (!Number.isFinite(n)) return fallback;
    if (raw.endsWith("vh")) return (n * win.innerHeight) / 100;
    if (raw.endsWith("vw")) return (n * win.innerWidth) / 100;
    return n;
  }

  /* The live galaxy on the Your sky phone (js/features.js): its renderer's new-entry ripple for the
     made-up journal's entry at the centre of its sky, or, where the renderer isn't running, a
     ring of light on the drawn galaxy. */
  // The Aug 31 entry of the made-up journal (app/august.json): exactly three stars, Travel and New
  // Beginnings, Gratitude and Korea, so three stars drop in and three are born.
  const BIRTH_ENTRY = "5e5c5c60-2dff-4710-a8d6-b5d56b951713";
  let lastBirth = 0;

  function phoneScreen() {
    return $("#ft-sky .gx-screen");
  }

  function birth() {
    const screen = phoneScreen();
    if (!screen) return;
    // The renderer duplicates its scatters if a birth starts within about 5.5 s of the last.
    const now = Date.now();
    if (now - lastBirth < 6000) return;
    lastBirth = now;
    const frame = screen.querySelector("iframe.gx-live");
    if (screen.getAttribute("data-live") === "on" && frame) {
      try {
        const w = frame.contentWindow;
        if (w && typeof w.birthEntry === "function") {
          // A star is born once per 10 minutes by default; let a second pass replay it.
          if (w.CFG) w.CFG.bornTTLms = 0;
          w.birthEntry(BIRTH_ENTRY);
          return;
        }
      } catch (e) {
        // The frame went away: fall through to the drawn ripple.
      }
    }
    const ring = doc.createElement("span");
    ring.className = "ss-ripple";
    ring.setAttribute("aria-hidden", "true");
    screen.appendChild(ring);
    ring.addEventListener("animationend", () => ring.parentNode && ring.parentNode.removeChild(ring), { once: true });
  }

  /* ═══ Scenes ═══════════════════════════════════════════════════════════════════════════════
     Each builds its tweens and triggers inside the matchMedia context (so they are undone with it)
     and returns its beats as a function, read after every refresh. */

  /* ── Watch: the film takes the sky ──────────────────────────────────────────────────────────
     Rise (the track's top from the bottom of the screen to the top): the film fills the screen's
     width, centred, its top and bottom feathered into the night, and fades up out of the sky with
     the scroll.
     Hold (the track's top at the top of the screen, for --ss-hold): the film holds the screen, and
     a little way in it settles into its frame on its own, a moment that plays through (see the
     settle below); the heading, its constellation, the phone and the row under the film arrive,
     and the short starts once its phone has landed. */
  function watchScene() {
    const section = $("#watch");
    const stage = section && $(".ss-stage", section);
    const film = section && $(".film-stage", section);
    if (!section || !stage || !film) return null;
    const text = $(".chapter-text", section);
    const sky = $(".chapter-sky", section);
    const skyArt = sky && $(".cst-svg", sky);
    const media = $(".watch-media", section);
    const reel = $(".reel", section);
    const under = $(".film-under", section);
    // The film's "Play the film" pill fades in as it settles; its round pause button is left to
    // css/scroll-story.css (hidden until settled, then its own hover and focus rules).
    const controls = $$(".play-film", film);

    own(text);
    own(media);
    holdSky(sky);
    if (reel) reel.setAttribute("data-ss-hold", "");

    // Hover to focus (css) only after the pointer really moves over the media: a clicker's glide
    // re-hovers whatever the parked pointer is over, which would dim the short as it starts.
    const pointerOn = () => section.classList.add("ss-pointer");
    const pointerOff = () => section.classList.remove("ss-pointer");
    if (media) media.addEventListener("pointermove", pointerOn);
    win.addEventListener("keydown", pointerOff, true);
    win.addEventListener("scroll", pointerOff, { passive: true });

    // The loop fills the screen here, so it plays the 1080p cut (same frames as film-loop.mp4),
    // and starts on the poster's frame (3.5 s) rather than on the cut's first black frames.
    const loop = $("#film-loop");
    if (loop && !loop.dataset.ssHd) {
      loop.dataset.ssHd = "1";
      loop.poster = "media/film-poster-1080.jpg";
      loop.src = "media/film-loop-1080.mp4";
      loop.addEventListener("loadedmetadata", () => {
        if (loop.currentTime < 0.5) loop.currentTime = 3.5;
      }, { once: true });
    }

    // Where the film's box would have to be to fill the screen's width, centred on the stage: as a
    // translate and scale from its settled place. Measured fresh at every refresh.
    const cover = { x: 0, y: 0, s: 1 };
    const measure = () => {
      const was = film.style.transform;
      film.style.transform = "none";
      const f = film.getBoundingClientRect();
      const st = stage.getBoundingClientRect();
      film.style.transform = was;
      if (!f.width) return;
      const s = st.width / f.width;
      cover.s = s;
      cover.x = st.left + st.width / 2 - (f.left + f.width / 2);
      cover.y = st.top + st.height / 2 - (f.top + f.height / 2);
    };

    // css/site.css .film-stage: border-radius clamp(12px, 1.4vw, 20px).
    const radius = () => Math.min(20, Math.max(12, win.innerWidth * 0.014)).toFixed(2) + "px";
    const shadowOn = "0 0 0 1px rgba(255,255,255,0.12), 0 40px 100px -20px rgba(0,0,0,0.55), 0 18px 40px -16px rgba(0,0,0,0.4)";
    const shadowOff = "0 0 0 1px rgba(255,255,255,0), 0 40px 100px -20px rgba(0,0,0,0), 0 18px 40px -16px rgba(0,0,0,0)";

    // Rise: out of the night.
    gsap.fromTo(film, { opacity: 0.05 }, {
      opacity: 1,
      ease: "power1.out",
      scrollTrigger: {
        trigger: section,
        start: "top bottom",
        end: "top 25%",
        scrub: true,
        invalidateOnRefresh: true,
      },
    });

    // The hold: the track's top at the top of the screen, for --ss-hold. The clicker's two stops
    // here are its start (the film filling the screen) and 0.9 of it (the settled frame).
    const holdLen = () => Math.max(1, section.offsetHeight - win.innerHeight);
    const hold = ST.create({
      trigger: section,
      start: "top top",
      end: () => "+=" + holdLen(),
    });
    const settledY = () => hold.start + (hold.end - hold.start) * 0.9;

    /* The settle, a moment that plays through on its own once the scroll is SETTLE_AT of the way
       into the hold, and rewinds if the scroll goes back above that point. Nothing here follows the
       scroll frame by frame, so wherever the scroll stops the scene is whole: the film filling the
       screen, or the settled frame (Jeff, Dec 7, of the entry's scrubbed scene; the rehearsal found
       the same here). About 1.5 s: the film settles into its frame, the heading and its
       constellation arrive, the phone rises into its corner, then the row under the film and the
       Play pill. Once it is whole the short starts. */
    const SETTLE_AT = 0.3;
    let settled = false;
    const settle = (on) => {
      settled = on;
      // Hover-to-focus and the round pause button only once the frame has settled (css).
      section.classList.toggle("ss-settled", on);
      if (on) playSky(sky);
      if (!reel) return;
      // The short waits for its phone, and waits again while the scroll takes the phone away: it
      // carries on from where it was when the frame settles again.
      const held = reel.hasAttribute("data-ss-hold");
      if (on && held) {
        reel.removeAttribute("data-ss-hold");
        sendLoops();
      } else if (!on && !held) {
        reel.setAttribute("data-ss-hold", "");
        sendLoops();
      }
    };

    // Built from the measured cover; rebuilt at each refresh, keeping its state.
    const makeMoment = () => {
      const t = gsap.timeline({ paused: true, onComplete: () => settle(true) });
      t.fromTo(film, {
        x: cover.x,
        y: cover.y,
        scale: cover.s,
        borderRadius: 0,
        "--ss-feather": "16%",
        boxShadow: shadowOff,
      }, {
        x: 0,
        y: 0,
        scale: 1,
        borderRadius: radius(),
        "--ss-feather": "0%",
        boxShadow: shadowOn,
        duration: 1.1,
        ease: "power2.inOut",
      }, 0);
      if (text) t.fromTo(text, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.5, ease: "power2.out" }, 0.55);
      // The constellation draws itself the first time (css/site.css, data-reveal), and comes and
      // goes with the heading after that: its drawing fades, since a scroll-driven CSS animation
      // owns the sky box's own opacity (css/site.css, skyAfterHill).
      if (skyArt) t.fromTo(skyArt, { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "power2.out" }, 0.55);
      if (sky) t.call(() => playSky(sky), null, 0.6);
      if (reel) t.fromTo(reel, { opacity: 0, yPercent: 70, rotation: 5 }, { opacity: 1, yPercent: 0, rotation: 0, duration: 0.7, ease: "power3.out" }, 0.75);
      if (under) t.fromTo(under, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, 1.05);
      controls.forEach((c) => t.fromTo(c, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: "none" }, 1.05));
      return t;
    };
    let moment = null;
    const rebuild = (played) => {
      if (moment) moment.kill();
      measure();
      moment = makeMoment();
      moment.progress(played ? 1 : 0, true);
      settle(played);
    };
    rebuild(false);

    const momentAt = ST.create({
      trigger: section,
      start: () => "top+=" + Math.round(holdLen() * SETTLE_AT) + " top",
      onEnter: () => moment.timeScale(1).play(),
      onLeaveBack: () => {
        settle(false);
        moment.timeScale(1.6).reverse();
      },
      onRefresh: (self) => rebuild(self.scroll() >= self.start),
    });

    // Tabbing into the film's controls before they have settled (they are see-through until then)
    // glides to the settled frame, so the focused control and its ring are on screen.
    const onFocus = (e) => {
      if (settled || win.scrollY >= momentAt.start) return;
      if (!(e.target && e.target.matches && e.target.matches(":focus-visible"))) return;
      if (win.MeridianSite) win.MeridianSite.glideTo(settledY(), 1.2);
      else win.scrollTo(0, settledY());
    };
    section.addEventListener("focusin", onFocus);

    return {
      beats() {
        return [
          { y: hold.start, seconds: 1.7, name: "watch:film" },
          { y: settledY(), seconds: 1.9, name: "watch:settled" },
        ];
      },
      destroy() {
        hold.kill();
        momentAt.kill();
        if (moment) moment.kill();
        // Only what the settle set, so the still layout is the page's own.
        gsap.set([film, text, reel, under, ...controls].filter(Boolean), {
          clearProps: "transform,opacity,borderRadius,boxShadow,--ss-feather",
        });
        if (skyArt) gsap.set(skyArt, { clearProps: "opacity" });
        if (reel) reel.removeAttribute("data-ss-hold");
        sendLoops();
        // The still layout shows the constellation (it waited for the story to reach it).
        playSky(sky);
        section.classList.remove("ss-settled", "ss-pointer");
        section.removeEventListener("focusin", onFocus);
        if (media) media.removeEventListener("pointermove", pointerOn);
        win.removeEventListener("keydown", pointerOff, true);
        win.removeEventListener("scroll", pointerOff);
      },
    };
  }

  /* ── The 3:07 AM entry: the app behind the film ─────────────────────────────────────────────
     Nothing here follows the scroll frame by frame, so wherever the scroll stops the scene is
     whole (Jeff, Dec 7: the scrubbed scene, stopped mid-scroll, showed in-between frames). Two
     moments play through on their own once the scroll passes their point, and rewind if it goes
     back above it:
     1. Once the stage has held a little: the Write screen turns to Saved, folds into a point of
        light, and the point splits into her entry's three stars, which arc out to their places
        (apart, as the film and the app show them) with their names. About 2.6 s.
     2. As the features section (which starts over the held stage) comes a third of the way up:
        the scene fades and the three stars fly into the Your sky phone, as copies in a layer over
        the page, where the renderer plays its new-entry ripple. About 1.4 s. */
  function entryScene() {
    const section = $("#entry");
    const stage = section && $(".ss-stage", section);
    const card = section && $(".entry-card", section);
    if (!section || !stage || !card) return null;
    const text = $(".entry-text", section);
    const scene = $(".entry-scene", section);
    const shot = $(".entry-shot", section);
    const write = $(".entry-card-write", section);
    const saved = $(".entry-card-saved", section);
    const sky = $(".entry-sky", section);
    const head = $(".entry-sky-head", section);
    const stars = $$(".entry-star", section);
    const names = stars.map((st) => $(".entry-star-name", st));
    const inner = $(".entry-inner", section) || stage;
    const features = $("#features");

    own(text);
    own(scene);

    const spark = doc.createElement("span");
    spark.className = "ss-spark";
    spark.setAttribute("aria-hidden", "true");
    stage.appendChild(spark);

    const flight = doc.createElement("div");
    flight.className = "ss-flight";
    flight.setAttribute("aria-hidden", "true");
    const clones = stars.map((st) => {
      const c = doc.createElement("span");
      c.className = "ss-flight-star" + (st.classList.contains("is-grey") ? " is-grey" : "");
      flight.appendChild(c);
      return c;
    });
    // Under the fixed header too (.root is the page's stacking context; z-index in css).
    (doc.querySelector(".root") || doc.body).appendChild(flight);

    // Where each star rests and where the card's centre is, in stage px while the stage is held,
    // and the spark's place in the stage. Read without the transforms the story puts on them.
    const geo = { card: { x: 0, y: 0 }, stars: stars.map(() => ({ x: 0, y: 0 })), from: stars.map(() => ({ x: 0, y: 0 })) };

    const measure = () => {
      const st = stage.getBoundingClientRect();
      const c = card.getBoundingClientRect(); // its scale is about its centre, so the centre holds
      const sk = sky.getBoundingClientRect();
      geo.card = { x: c.left + c.width / 2 - st.left, y: c.top + c.height / 2 - st.top };
      stars.forEach((star, i) => {
        const x = sk.left + star.offsetLeft - st.left;
        const y = sk.top + star.offsetTop - st.top;
        geo.stars[i] = { x, y };
        geo.from[i] = { x: geo.card.x - x, y: geo.card.y - y };
      });
      gsap.set(spark, { left: geo.card.x, top: geo.card.y });
    };

    const ownPx = () => lengthVar(section, "--ss-own", win.innerHeight);

    // Moment 1, built from the measured places; rebuilt at each refresh, keeping its state.
    const makeMoment = () => {
      const t = gsap.timeline({ paused: true });
      t.fromTo(saved, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "power1.out" }, 0)
        .fromTo(write, { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "none" }, 0.12)
        .fromTo(shot, { filter: "brightness(1)" }, { filter: "brightness(0.55)", duration: 0.8, ease: "power1.inOut" }, 0.7)
        .fromTo(card, { scale: 1, opacity: 1, filter: "blur(0px) brightness(1)" },
          { scale: 0.04, filter: "blur(5px) brightness(2.4)", duration: 0.55, ease: "power3.in" }, 0.75)
        .to(card, { opacity: 0, duration: 0.12, ease: "none" }, 1.22)
        .fromTo(spark, { scale: 0, opacity: 0 }, { scale: 1.5, opacity: 1, duration: 0.25, ease: "power2.out" }, 1.15)
        .to(spark, { scale: 0.3, opacity: 0, duration: 0.45, ease: "power1.in" }, 1.45)
        .fromTo(head, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, 2.0);
      // One tween per star and name at its own time (a staggered fromTo only sets its first
      // target's starting state up front). Out of the spark on arcs: x eases out gently, y snaps up.
      stars.forEach((star, i) => {
        const at = 1.35 + i * 0.12;
        t.fromTo(star, { x: geo.from[i].x }, { x: 0, duration: 0.95, ease: "sine.out" }, at)
          .fromTo(star, { y: geo.from[i].y }, { y: 0, duration: 0.95, ease: "power3.out" }, at)
          .fromTo(star, { scale: 0.25, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: "power2.out" }, at);
      });
      names.forEach((n, i) => t.fromTo(n, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.45, ease: "power2.out" }, 2.05 + i * 0.12));
      return t;
    };
    let moment = null;
    const rebuild = (played) => {
      if (moment) moment.kill();
      measure();
      moment = makeMoment();
      moment.progress(played ? 1 : 0);
    };
    rebuild(false);

    const momentAt = ST.create({
      trigger: section,
      start: () => "top+=" + Math.round(ownPx() * 0.12) + " top",
      onEnter: () => moment.timeScale(1).play(),
      onLeaveBack: () => moment.timeScale(1.7).reverse(),
      onRefresh: (self) => rebuild(self.scroll() >= self.start),
    });

    // Moment 2: the flight, 0 (each star at rest in the scene) to 1 (in the phone), placed each
    // frame against the phone's current place, so it lands even while the page still moves.
    const fp = { e: 0 };
    const arc = gsap.parseEase("power2.inOut");
    const place = () => {
      const st = stage.getBoundingClientRect();
      const screen = phoneScreen();
      let tx = st.left + st.width * 0.7;
      let ty = st.top + st.height * 0.6;
      if (screen) {
        const r = screen.getBoundingClientRect();
        tx = r.left + r.width * 0.5;
        ty = r.top + r.height * 0.58;
      }
      const e = arc(fp.e);
      const shown = fp.e > 0.001 && fp.e < 0.999;
      clones.forEach((c, i) => {
        const sx = st.left + geo.stars[i].x;
        const sy = st.top + geo.stars[i].y;
        const lift = Math.sin(Math.PI * e) * -60; // up first, then down into the screen
        gsap.set(c, {
          x: sx + (tx - sx) * e,
          y: sy + (ty - sy) * e + lift,
          scale: 1 - 0.45 * e,
          autoAlpha: shown ? (fp.e > 0.92 ? (1 - fp.e) / 0.08 : 1) : 0,
        });
      });
    };
    let flying = null;
    const fly = (toPhone) => {
      if (flying) flying.kill();
      // Moment 1 is whole before the stars leave (a fast scroll can arrive while it still plays).
      if (toPhone && moment.progress() < 1) moment.progress(1);
      section.classList.add("ss-flying"); // the resting stars hide while their copies fly
      gsap.to(inner, { opacity: toPhone ? 0 : 1, duration: toPhone ? 0.5 : 0.6, ease: "power1.inOut", overwrite: true });
      flying = gsap.to(fp, {
        e: toPhone ? 1 : 0,
        duration: toPhone ? 1.35 : 0.9,
        ease: "none",
        onUpdate: place,
        onComplete: () => {
          place();
          if (toPhone) birth();
          else section.classList.remove("ss-flying");
        },
      });
    };
    const hand = ST.create({
      trigger: features || section,
      start: "top 66%",
      onEnter: () => fly(true),
      onLeaveBack: () => fly(false),
      // A refresh, or a page opened past this point, puts the scene in the state its place calls for.
      onRefresh: (self) => {
        const past = self.scroll() >= self.start;
        if (flying) flying.kill();
        fp.e = past ? 1 : 0;
        gsap.set(inner, { opacity: past ? 0 : 1 });
        section.classList.toggle("ss-flying", past);
        place();
      },
    });

    return {
      beats() {
        const start = momentAt.start - Math.round(ownPx() * 0.12);
        const len = ownPx();
        return [
          { y: start + len * 0.03, seconds: 1.8, name: "entry:card" },
          { y: start + len * 0.45, seconds: 1.6, name: "entry:stars" },
        ];
      },
      destroy() {
        momentAt.kill();
        hand.kill();
        if (flying) flying.kill();
        if (moment) moment.kill();
        if (spark.parentNode) spark.parentNode.removeChild(spark);
        if (flight.parentNode) flight.parentNode.removeChild(flight);
        // Only what the story set: "all" would empty the style attribute, and with it the stars'
        // own places (--sx, --sy, written inline in index.html).
        gsap.set([inner, card, write, saved, shot, head, ...stars, ...names], { clearProps: "transform,opacity,filter" });
        section.classList.remove("ss-flying");
      },
    };
  }

  /* ── Features: the app, pinned ──────────────────────────────────────────────────────────────
     The section is a track of four quarters, one per tab (Your sky, App Lock, Patterns, Circles),
     with the tab bar and the frame held under the header (.ft-inner, sticky in CSS). The scroll
     picks the tab (window.MeridianFeatures.select, which never moves focus), with a little
     hysteresis at each boundary; a tab clicked, or chosen with the arrow keys, glides the page to
     the middle of its quarter instead. A hairline under the tab bar fills with the tour. Short
     windows scale the held stage down to fit under the header. */
  const TABS = ["ft-sky", "ft-lock", "ft-patterns", "ft-circles"];

  function featuresScene() {
    const section = $("#features");
    const inner = section && $(".ft-inner", section);
    const tablist = section && $(".ft-tabs", section);
    if (!section || !inner || !tablist || !win.MeridianFeatures) return null;
    const tabs = $$('[role="tab"]', tablist);

    const bar = doc.createElement("span");
    bar.className = "ss-tour";
    bar.setAttribute("aria-hidden", "true");
    bar.innerHTML = '<span class="ss-tour-fill"></span>';
    tablist.appendChild(bar);
    const fill = bar.firstChild;

    const panelOf = (i) => doc.getElementById(TABS[i]);
    const chosen = () => Math.max(0, tabs.findIndex((t) => t.getAttribute("aria-selected") === "true"));
    let cur = chosen();
    let gliding = false; // a tab's own glide: the scroll doesn't pick while it runs

    // The held stage, scaled to fit under the header (its own height ignores the scale).
    const fit = () => {
      inner.style.setProperty("--ss-ft-scale", "1");
      const top = parseFloat(getComputedStyle(inner).top) || 0;
      const room = win.innerHeight - top - 10;
      const h = inner.offsetHeight;
      const s = h > room ? Math.max(0.7, room / h) : 1;
      inner.style.setProperty("--ss-ft-scale", s.toFixed(4));
    };

    const trigger = ST.create({
      trigger: section,
      start: () => "top " + landPx(),
      end: "bottom bottom",
      invalidateOnRefresh: true,
      onRefreshInit: fit,
      onUpdate(self) {
        fill.style.transform = "scaleX(" + self.progress.toFixed(4) + ")";
        if (gliding) return;
        const q = self.progress * TABS.length;
        let next = cur;
        if (q >= cur + 1 + 0.06) next = Math.min(TABS.length - 1, Math.floor(q));
        else if (q < cur - 0.06) next = Math.max(0, Math.floor(q));
        if (next === cur) return;
        // Someone working a real control in the open panel (the Circles slider, say) keeps it. A
        // click on anything else focuses the panel itself (tabindex 0), which must not stop the tour.
        const panel = panelOf(cur);
        const a = doc.activeElement;
        if (panel && a && a !== panel && panel.contains(a) &&
            a.matches('input, select, textarea, [role="slider"], [contenteditable="true"]')) return;
        cur = next;
        win.MeridianFeatures.select(TABS[cur]);
        // A tab focused from the keyboard would keep acting on the old tab: let it go.
        if (tablist.contains(doc.activeElement)) doc.activeElement.blur();
      },
    });

    // The middle of tab i's quarter, in page px.
    const quarterY = (i) => trigger.start + ((i + 0.5) / TABS.length) * (trigger.end - trigger.start);

    const glideToTab = (i) => {
      cur = i;
      gliding = true;
      const site = win.MeridianSite;
      const done = () => {
        gliding = false;
      };
      if (site && site.glideTo) site.glideTo(quarterY(i), 1.2).then(done, done);
      else if (win.WeightedScroll) win.WeightedScroll.glideTo(quarterY(i), { seconds: 1.2 }).then(done, done);
      else {
        win.scrollTo(0, quarterY(i));
        done();
      }
    };

    // js/features.js has already chosen the tab by the time these run (its listeners came first).
    const onClick = (e) => {
      const tab = e.target.closest ? e.target.closest('[role="tab"]') : null;
      if (!tab) return;
      const i = tabs.indexOf(tab);
      if (i < 0) return;
      // A tab focused by a pointer would keep the clicker's side arrows for the whole tour.
      if (e.detail > 0) tab.blur();
      glideToTab(i);
    };
    const onKey = (e) => {
      if (!e.defaultPrevented || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      glideToTab(chosen());
    };
    tablist.addEventListener("click", onClick);
    tablist.addEventListener("keydown", onKey);

    return {
      beats() {
        return TABS.map((id, i) => ({ y: quarterY(i), seconds: i === 0 ? 2 : 1.4, name: "features:" + id }));
      },
      // Where an address like #ft-lock lands: the middle of that tab's quarter.
      landing(id) {
        const i = TABS.indexOf(id);
        return i >= 0 ? quarterY(i) : null;
      },
      destroy() {
        tablist.removeEventListener("click", onClick);
        tablist.removeEventListener("keydown", onKey);
        if (bar.parentNode) bar.parentNode.removeChild(bar);
        inner.style.removeProperty("--ss-ft-scale");
      },
    };
  }

  /* ── Brand story: the constellation draws itself ──────────────────────────────────────────────
     The heading holds (CSS sticky) while the five beats scroll past. Each lights as its top crosses
     66% of the screen and dims again if you scroll back above it; each rose link scrubs from its
     star to the next one's; the research, the 1:48 AM loop and the GIF join their beats (under
     each beat's line) and come in with them. When Why lights, the research counts up. */
  function storyScene() {
    const section = $("#story");
    const inner = section && $(".chapter-inner", section);
    const items = section ? $$(".starlist-item", section) : [];
    if (!section || !inner || items.length < 2) return null;
    const text = $(".chapter-text", section);
    const list = $(".starlist", section);
    const name = $(".starlist-name", section);
    const assets = $$("[data-beat-for]", section);
    const loop = $("#story-loop");

    own(text);
    own(list);
    assets.forEach(own);
    if (loop && loop.dataset.src && !loop.getAttribute("src")) {
      loop.poster = loop.dataset.poster || "";
      loop.src = loop.dataset.src;
    }

    // "0 of 8": eight stars, none lit.
    const figure = $(".stat-figure", section);
    let eight = null;
    if (figure && !$(".ss-eight", section)) {
      eight = doc.createElement("span");
      eight.className = "ss-eight";
      eight.setAttribute("aria-hidden", "true");
      eight.innerHTML = "<i></i>".repeat(8);
      figure.insertAdjacentElement("afterend", eight);
    }

    // Each asset joins its beat, under the beat's line (as the character sheet already sits under
    // Who), and goes back to its own place when the story stops.
    const homes = assets.map((a) => ({ a, parent: a.parentNode, next: a.nextSibling }));
    assets.forEach((a) => {
      const it = items[Number(a.dataset.beatFor)];
      const slot = it && $(".starlist-text", it);
      if (slot) slot.appendChild(a);
    });

    // The research counts up once, the first time Why lights.
    const values = $$(".meter-value", section);
    const bars = $$(".meter > span", section);
    let counted = false;
    const countUp = () => {
      if (counted) return;
      counted = true;
      values.forEach((v) => {
        // The page's own figure, recorded at load, so a count-up never starts from its own digits.
        const final = v.dataset.final || v.textContent.trim();
        const target = parseFloat(final);
        if (!Number.isFinite(target)) return;
        const o = { n: 0 };
        gsap.to(o, {
          n: target,
          duration: 1.4,
          ease: "power2.out",
          onUpdate: () => { v.textContent = o.n.toFixed(1) + "%"; },
          onComplete: () => { v.textContent = final; },
        });
      });
      bars.forEach((b) => gsap.fromTo(b, { scaleX: 0 }, { scaleX: 1, transformOrigin: "0 50%", duration: 1.4, ease: "power2.out" }));
    };

    const light = (i, on) => {
      items[i].toggleAttribute("data-lit", on);
      assets.forEach((a) => {
        if (Number(a.dataset.beatFor) === i) a.toggleAttribute("data-lit", on);
      });
      if (i === 0 && on) countUp();
      if (i === items.length - 1 && name) name.toggleAttribute("data-lit", on);
    };

    const lights = items.map((it, i) => ST.create({
      trigger: it,
      start: "top 66%",
      onEnter: () => light(i, true),
      onLeaveBack: () => light(i, false),
      onRefresh: (self) => light(i, self.progress > 0 || self.scroll() > self.start),
    }));

    items.forEach((it, i) => {
      const link = $(".starlist-link", it);
      const next = items[i + 1];
      if (!link || !next) return;
      gsap.fromTo(link, { clipPath: "inset(-4px -4px 100% -4px)" }, {
        clipPath: "inset(-4px -4px 0% -4px)",
        ease: "none",
        scrollTrigger: { trigger: it, start: "top 66%", endTrigger: next, end: "top 66%", scrub: true, invalidateOnRefresh: true },
      });
    });

    const docTop = (el) => el.getBoundingClientRect().top + win.scrollY;
    const card = $(".card-data", section);
    return {
      beats() {
        // Each stop puts its beat a little above the middle, so the asset under it shows whole.
        const at = (i) => docTop(items[i]) - win.innerHeight * 0.36;
        // Why carries the tallest asset (the research, stacked in narrow columns): in a short
        // window its stop moves down just enough for the card's foot to show, as long as the Why
        // line stays clear of the header.
        let why = at(0);
        if (card) {
          // The card's layout box: without the entry offset it and its beat's text carry until Why
          // lights (css translate), so the stop is the same lit or unlit.
          const ty = (el) => {
            const t = el ? getComputedStyle(el).translate : "none";
            return t && t !== "none" ? parseFloat(t.split(" ")[1]) || 0 : 0;
          };
          const foot = card.getBoundingClientRect().bottom - ty(card) - ty(card.parentElement) + win.scrollY;
          const keepLine = docTop(items[0]) - landPx() - 24;
          why = Math.min(Math.max(why, foot - win.innerHeight + 24), Math.max(why, keepLine));
        }
        return [
          { y: why, seconds: 2.2, name: "story:why" },
          { y: at(2), seconds: 1.9, name: "story:conflict" },
          { y: at(items.length - 1), seconds: 1.9, name: "story:outcome" },
        ];
      },
      destroy() {
        lights.forEach((t) => t.kill());
        items.forEach((it) => it.removeAttribute("data-lit"));
        assets.forEach((a) => a.removeAttribute("data-lit"));
        homes.forEach((h) => h.parent.insertBefore(h.a, h.next));
        if (name) name.removeAttribute("data-lit");
        if (eight && eight.parentNode) eight.parentNode.removeChild(eight);
        // The figures as the page wrote them, and the bars at their full share.
        values.forEach((v) => {
          if (v.dataset.final) v.textContent = v.dataset.final;
        });
        gsap.set(bars, { clearProps: "transform" });
      },
    };
  }

  /* ── Her constellations' names, between the app and her story ─────────────────────────────────
     One giant line (heyclicky's marquee): it slides right to left as the band crosses the screen,
     and leans with the scroll's speed, settling back upright when the scroll stops. */
  function marqueeScene() {
    const band = $(".ss-marquee");
    const track = band && $(".ss-marquee-track", band);
    if (!band || !track) return null;
    gsap.fromTo(track, { x: () => win.innerWidth * 0.12 }, {
      x: () => -(track.scrollWidth / 2) + win.innerWidth * 0.08,
      ease: "none",
      scrollTrigger: { trigger: band, start: "top bottom", end: "bottom top", scrub: true, invalidateOnRefresh: true },
    });
    const lean = gsap.quickTo(track, "skewX", { duration: 0.5, ease: "power3.out" });
    let settle = null;
    const st = ST.create({
      trigger: band,
      start: "top bottom",
      end: "bottom top",
      onUpdate(self) {
        lean(gsap.utils.clamp(-9, 9, self.getVelocity() / -260));
        if (settle) settle.kill();
        settle = gsap.delayedCall(0.14, () => lean(0));
      },
      onToggle: (self) => {
        if (!self.isActive) lean(0);
      },
    });
    return {
      beats: () => [],
      destroy() {
        st.kill();
        if (settle) settle.kill();
        gsap.set(track, { clearProps: "transform" });
      },
    };
  }

  /* ── The thread home: from the Outcome star down to her gold star ────────────────────────────
     One SVG line over the page, drawn by the scroll from when the Outcome star is at the middle of
     the screen to when the gold star is; when it arrives the gold star blooms (css). */
  function homeScene() {
    const outcome = $$("#story .starlist-star").pop();
    const endSky = $(".end-sky");
    const endStar = endSky && $(".end-star", endSky);
    if (!outcome || !endStar) return null;

    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "ss-thread");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML =
      '<defs><linearGradient id="ss-thread-grad" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" stop-color="#f4a6c8" stop-opacity="0.85"/><stop offset="1" stop-color="#ffd98a" stop-opacity="1"/>' +
      '</linearGradient></defs><path pathLength="1" stroke="url(#ss-thread-grad)"/>';
    // In the page's own stacking context (.root, at the page's origin), under the fixed header.
    (doc.querySelector(".root") || doc.body).appendChild(svg);
    const path = svg.querySelector("path");

    const centre = (el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2 + win.scrollX, y: r.top + r.height / 2 + win.scrollY };
    };
    const lay = () => {
      const a = centre(outcome);
      const b = centre(endStar);
      const pad = 40;
      const left = Math.min(a.x, b.x) - pad;
      const top = a.y + 16;
      const w = Math.abs(b.x - a.x) + pad * 2;
      const h = Math.max(1, b.y - 14 - top);
      gsap.set(svg, { left, top, width: w, height: h });
      svg.setAttribute("viewBox", `0 0 ${w.toFixed(1)} ${h.toFixed(1)}`);
      const ax = a.x - left;
      const bx = b.x - left;
      // Down from the star, then a long ease across to the gold star.
      path.setAttribute("d", `M${ax.toFixed(1)} 0 C${ax.toFixed(1)} ${(h * 0.45).toFixed(1)}, ${bx.toFixed(1)} ${(h * 0.55).toFixed(1)}, ${bx.toFixed(1)} ${h.toFixed(1)}`);
    };

    const draw = gsap.fromTo(path, { strokeDashoffset: 1 }, {
      strokeDashoffset: 0,
      autoRound: false, // GSAP rounds px values: a pathLength-1 dash would only jump from 1 to 0
      ease: "none",
      scrollTrigger: {
        trigger: outcome,
        start: "center 50%",
        endTrigger: endSky,
        end: "center 52%",
        scrub: true,
        invalidateOnRefresh: true,
        onRefreshInit: lay,
        onUpdate(self) {
          endSky.classList.toggle("ss-bloom", self.progress > 0.985);
        },
      },
    });

    // designmill's small reward: pointing at the gold star sends a few tiny stars up.
    let lastSparks = 0;
    const sparks = () => {
      const now = Date.now();
      if (now - lastSparks < 900) return;
      lastSparks = now;
      for (let i = 0; i < 7; i++) {
        const p = doc.createElement("span");
        p.className = "ss-spark-up";
        p.style.setProperty("--dx", (Math.random() * 90 - 45).toFixed(0) + "px");
        p.style.setProperty("--dy", (-50 - Math.random() * 70).toFixed(0) + "px");
        p.style.setProperty("--d", (1.1 + Math.random() * 0.8).toFixed(2) + "s");
        p.style.animationDelay = (i * 0.06).toFixed(2) + "s";
        p.addEventListener("animationend", () => p.parentNode && p.parentNode.removeChild(p), { once: true });
        endStar.appendChild(p);
      }
    };
    // On the star itself, and only for a pointer that really moves: a clicker's glide re-hovers
    // whatever the parked pointer is over, which must not set the sparks off.
    endStar.addEventListener("pointermove", sparks);

    return {
      beats() {
        const se = doc.scrollingElement || html;
        return [{ y: Math.max(0, se.scrollHeight - se.clientHeight), seconds: 2.4, name: "end" }];
      },
      destroy() {
        if (draw.scrollTrigger) draw.scrollTrigger.kill();
        if (svg.parentNode) svg.parentNode.removeChild(svg);
        endSky.classList.remove("ss-bloom");
        endStar.removeEventListener("pointermove", sparks);
      },
    };
  }

  /* ═══ The story ═════════════════════════════════════════════════════════════════════════════ */

  const SCENES = [watchScene, entryScene, featuresScene, marqueeScene, storyScene, homeScene];

  // The same query as the head's inline script. A window taller than 4:5 is a portrait tablet,
  // where the hero has its tall, still layout (css/site.css), so the story stays off there too.
  const STORY_QUERY = "(min-width: 1024px) and (min-aspect-ratio: 4/5) and (prefers-reduced-motion: no-preference)";
  if (!win.matchMedia(STORY_QUERY).matches) html.classList.remove("ss");

  /* Where the reader is, as a section and how far into it, kept current as the page scrolls. A
     change of window (zooming in or out, going full screen, a projector), a switch between the
     story's layout and the still one (a window crossing 1024px, Reduce Motion turned on) or
     printing re-flows the page; the place recorded before it is restored once the page has settled,
     instead of the page dropping back to the hero or ahead. */
  const nextFrame = (fn) => win.requestAnimationFrame(() => win.requestAnimationFrame(fn));

  function readingPlace() {
    const probe = win.scrollY + win.innerHeight * 0.3;
    let best = null;
    $$("main > section[id], footer#credits").forEach((el) => {
      const r = el.getBoundingClientRect();
      const top = r.top + win.scrollY;
      if (r.height > 0 && top <= probe) best = { id: el.id, frac: clamp01((probe - top) / r.height) };
    });
    return win.scrollY < 4 ? { id: "", frac: 0 } : best;
  }

  function goToPlace(place) {
    if (!place) return;
    if (!place.id) {
      win.scrollTo(0, 0);
      return;
    }
    const el = doc.getElementById(place.id);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const top = r.top + win.scrollY;
    win.scrollTo(0, Math.max(0, top + place.frac * r.height - win.innerHeight * 0.3));
  }

  // The place as of the last scroll, read one frame late (a resize's own re-flow comes before
  // that frame and never counts), and not while a resize, a switch or a print moves the page.
  let lastPlace = null;
  let holding = false;
  let trackFrame = 0;
  win.addEventListener("scroll", () => {
    if (holding || trackFrame) return;
    trackFrame = win.requestAnimationFrame(() => {
      trackFrame = 0;
      if (!holding) lastPlace = readingPlace();
    });
  }, { passive: true });

  // Back to the held place once the window has settled: after the last resize, after ScrollTrigger
  // has measured again, then the place.
  let settleTimer = 0;
  function settleSoon(ms) {
    holding = true;
    win.clearTimeout(settleTimer);
    settleTimer = win.setTimeout(() => {
      ST.refresh();
      nextFrame(() => {
        goToPlace(lastPlace);
        nextFrame(() => {
          holding = false;
        });
      });
    }, ms);
  }
  win.addEventListener("resize", () => settleSoon(320));
  win.addEventListener("beforeprint", () => {
    holding = true;
    win.clearTimeout(settleTimer);
  });
  win.addEventListener("afterprint", () => settleSoon(60));

  let firstBuild = true;

  const mm = gsap.matchMedia();
  mm.add(STORY_QUERY, () => {
    html.classList.add("ss");
    const built = SCENES.map((scene) => scene()).filter(Boolean);
    api.active = true;
    api.beats = () => {
      const list = built.flatMap((b) => (b.beats ? b.beats() : [])).filter((b) => Number.isFinite(b.y));
      list.sort((a, b) => a.y - b.y);
      return list.filter((b, i) => i === 0 || b.y - list[i - 1].y > 8);
    };
    doc.dispatchEvent(new CustomEvent("meridian:story", { detail: { active: true } }));
    // Layout changed with html.ss: measure every trigger once fonts and media have settled too.
    ST.refresh();

    if (!firstBuild) {
      // Back from the still layout: the same place, in the story's layout.
      settleSoon(60);
    } else {
      firstBuild = false;
      // An address with a #section jumped before the story's layout settled: land it again once
      // the page has loaded (after js/features.js's own landing for #ft-*), where the story puts
      // it. A reload always starts at the top (README, Present), unless the address names a
      // feature tab, which still opens on that tab.
      const hash = (() => {
        try {
          return decodeURIComponent(win.location.hash.slice(1));
        } catch (e) {
          return win.location.hash.slice(1);
        }
      })();
      const nav = (win.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0]) || {};
      const reloading = nav.type === "reload";
      if (hash && doc.getElementById(hash) && (!reloading || TABS.includes(hash))) {
        const land = () => nextFrame(() => {
          ST.refresh();
          let y = null;
          built.forEach((b) => {
            if (y === null && b.landing) y = b.landing(hash);
          });
          if (y !== null) win.scrollTo(0, y);
          else doc.getElementById(hash).scrollIntoView({ block: "start", behavior: "instant" });
        });
        if (doc.readyState === "complete") land();
        else win.addEventListener("load", land, { once: true });
      }
    }

    return () => {
      // Leaving the story: hold the place recorded before the switch, and find it again in the
      // still layout once that has settled.
      holding = true;
      api.active = false;
      api.beats = () => [];
      built.forEach((b) => b.destroy && b.destroy());
      html.classList.remove("ss");
      doc.dispatchEvent(new CustomEvent("meridian:story", { detail: { active: false } }));
      settleSoon(60);
    };
  });

  // Media and fonts change heights after load: measure again then.
  win.addEventListener("load", () => ST.refresh());
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(() => ST.refresh());
})();
