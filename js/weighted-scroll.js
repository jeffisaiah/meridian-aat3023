/**
 * weighted-scroll.js: the weighted wheel scroll of Meridian's homepage (journalmeridian.com),
 * ported from website/src/galaxy/weightedScrollCore.ts to one plain script with no modules and no
 * dependencies. Load it with <script src="js/weighted-scroll.js" defer></script>, then call
 * WeightedScroll.init() from a script that runs after it (another deferred script, say).
 *
 * On a computer, a wheel step or a trackpad swipe glides to rest instead of jumping, after
 * loerarchitecten.com. Loer moves what you see 10% of the way to the real scroll position each
 * frame, without allowing for the frame rate. Here that curve is a time constant instead (0.158 s,
 * which is 10% a frame at 60Hz), so a 120Hz screen feels the same: one 100px wheel step covers
 * half the distance in about 0.1 s, 90% in 0.36 s and 99% in 0.73 s, and lands exactly on it once
 * within half a pixel.
 *
 * Loer pins its page and slides the content with a transform. This moves the page's real scroll
 * position a little each frame instead, so everything tied to that position follows the same
 * motion: CSS scroll-driven animations on the root scroll timeline, scroll listeners,
 * IntersectionObservers and sticky elements.
 *
 * Only the wheel is smoothed. Touch, the keyboard, dragging the scrollbar, middle-click autoscroll,
 * find-in-page and focus moves stay native. So do a wheel with a modifier key (ctrl is pinch zoom,
 * shift scrolls sideways), mostly sideways input (a sideways swipe strip, a Mac's swipe back), a
 * wheel over anything that can still scroll that way itself or sits inside [data-native-scroll],
 * and a push past either end of the page with nothing moving (where a Mac bounces). After any
 * scroll this script didn't make, it starts again from wherever the page really is, and a key that
 * scrolls or a pointer press stops the motion where it is.
 *
 * Same-page #links clicked with a mouse or trackpad glide to the exact spot the browser's own jump
 * would land on, scroll-padding-top and each section's scroll-margin-top included. A new wheel
 * during a glide takes it over from where it is, but what's left of a swipe made before the click
 * (a trackpad's momentum) doesn't. A tap on a touch screen, keyboard activation, modified clicks
 * and links that open elsewhere stay native. With reduced motion all of it is off, following the
 * setting live.
 *
 * The API, on window.WeightedScroll:
 *
 *   init(options)  Starts it and returns WeightedScroll. options.wheel (default true): false leaves
 *       the wheel to the browser, and glides still work. options.links (default true): false
 *       leaves same-page #links to the browser's own jump. Calling it again changes the options;
 *       nothing is added twice.
 *   glideTo(y, options)  Glides the page to y (px from the top) in 0.9 to 1.5 s, scaled by the
 *       distance, as the homepage's header links do, and lands exactly where the browser's own
 *       window.scrollTo(0, y) would. Returns a Promise that resolves true once the page lands
 *       there, or false if something cut the glide short: the wheel, a key or a press, cancel()
 *       or destroy(), a scroll by something else, or a glide to somewhere else. options.seconds
 *       sets the time instead. It works on touch screens too, and with reduced motion it jumps at
 *       once (and resolves true). An element or a selector in place of y goes to glideToElement.
 *   glideToElement(el, options)  The same, to where the browser's own jump to el would land:
 *       scroll-padding-top and el's scroll-margin-top included. el may be a selector. Resolves
 *       false at once if el is missing or not laid out. options.seconds as above; options.hash:
 *       true adds el's #id to the address as a link would ("replace" swaps it in without a new
 *       history entry); options.focus: true moves focus as the jump would.
 *   isGliding()  Whether a glide (glideTo, glideToElement or a #link) is moving the page.
 *   isMoving()   Whether this script is moving the page at all: a glide or the wheel's ease.
 *   cancel()     Stops the motion where it is. Returns whether there was any.
 *   destroy()    Stops, and removes every listener and the inline style it may have set.
 *   TIME_CONSTANT, glideSeconds(distance, screenHeight)  The numbers it works by, to read.
 *
 * What this adds to the homepage's behaviour, which has no API and no key handling of its own:
 *
 * - A glide started while this script is already moving the page carries on from the speed the
 *   page has, so calling glideTo during a glide retargets it smoothly. Toward the spot the glide
 *   in flight is already headed for, that glide carries on. Further the same way, the new glide
 *   sets off at the page's speed and eases into its spot without passing it. The other way, the
 *   page turns round at once, as it does when the wheel turns against a glide. With nothing
 *   moving, a glide is exactly the homepage's: from rest, on the same curve and timing.
 * - A key that scrolls stops the motion before the browser scrolls, as on the homepage, unless
 *   the page's own key handler takes it (calls preventDefault) or answers it with glideTo. So
 *   arrow keys or a clicker that glide chapter to chapter retarget smoothly instead of stopping.
 *   Such a handler should call preventDefault, so the key's own scroll never starts.
 */
(function (win) {
  "use strict";

  if (!win || !win.document || win.WeightedScroll) return;

  // -----------------------------------------------------------------------------------------
  // The numbers and the maths (the homepage's, unchanged)
  // -----------------------------------------------------------------------------------------

  /** Seconds for the gap to the target to shrink by a factor of e: Loer's 10% a frame at 60Hz. */
  const TIME_CONSTANT = 0.158;

  /** The longest frame counted, in seconds, so a tab that stalls doesn't leap when it resumes. */
  const MAX_STEP = 0.1;

  /** Closer than this to the target (px), the motion covers the rest and stops. */
  const SETTLE = 0.5;

  /**
   * How far (px) the page may sit from where this script last put it before that counts as a
   * scroll by something else. Browsers round scroll positions to device pixels.
   */
  const DRIFT = 1.5;

  /** px per line, for wheels that count lines (Firefox): a 3-line notch moves 100px, as in Chrome. */
  const LINE = 100 / 3;

  /**
   * Wheel events closer together than this (ms) are one gesture. The first event that settles it
   * answers for the rest, as browsers latch a gesture to one scroller: a swipe that a nested
   * scroller or sideways input began stays the browser's, and a smoothed swipe stays smooth (with
   * one exception for sideways input, in onWheel). An event that settles nothing leaves the answer
   * to the next one: no movement, only a hint of sideways, or a push past an end with nothing
   * moving.
   */
  const GESTURE_GAP = 240;

  /** Sideways movement under this (px) is too slight to say what a gesture is. */
  const NUDGE = 2;

  /**
   * How far a glide that sets off at speed may coast on it, as a multiple of the glide's distance:
   * speed x seconds at most twice the distance. Past about 2.47 times (pi squared over 4) the curve
   * would overshoot its spot and come back, so a glide carrying more speed than this is made
   * shorter instead, and brakes into its spot.
   */
  const MAX_COAST = 2;

  /** Keys that scroll the page or move focus. */
  const SCROLL_KEYS = new Set([
    " ",
    "Spacebar",
    "PageUp",
    "PageDown",
    "Home",
    "End",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Tab",
  ]);

  /**
   * The share of the remaining distance to cover in a frame dt seconds long.
   * @param {number} dt
   */
  function smoothing(dt) {
    const step = Math.min(Math.max(dt, 0), MAX_STEP);
    return 1 - Math.exp(-step / TIME_CONSTANT);
  }

  /**
   * A wheel delta in px. deltaMode 1 counts lines, 2 counts pages (a window's height or width).
   * @param {number} delta
   * @param {number} deltaMode
   * @param {number} pageSize
   */
  function wheelPixels(delta, deltaMode, pageSize) {
    if (deltaMode === 1) return delta * LINE;
    if (deltaMode === 2) return delta * pageSize;
    return delta;
  }

  /**
   * How long a glide takes, in seconds: 0.9 for a short hop, rising toward 1.5 with the distance
   * (about 1.14 for one screen, 1.28 for two, 1.45 for five).
   * @param {number} distance
   * @param {number} screenHeight
   */
  function glideSeconds(distance, screenHeight) {
    const screens = Math.abs(distance) / Math.max(screenHeight, 1);
    return 0.9 + 0.6 * (1 - Math.exp(-screens / 2));
  }

  /** The glide's gentle ease-in-out (a half sine), from 0 to 1. @param {number} t */
  function easeInOut(t) {
    return (1 - Math.cos(Math.PI * t)) / 2;
  }

  /** easeInOut's slope at t, for handing a glide's speed on to the wheel. @param {number} t */
  function easeInOutSlope(t) {
    return (Math.PI / 2) * Math.sin(Math.PI * t);
  }

  /**
   * @typedef {object} Glide
   * @property {number} from  Where it set off, in px.
   * @property {number} to  Where the browser's own jump would land, in px.
   * @property {number} start  When it set off (ms, on performance.now()'s clock).
   * @property {number} seconds
   * @property {number} speed  The page's speed when it set off, px/s (0 from rest). The curve
   *   adds speed x seconds x t(1-t)^2 to the half sine: it starts at that speed and lands where
   *   and when the half sine does, still at rest.
   * @property {number} carry  The way a smoothed wheel gesture still arriving at the start was
   *   moving the page (1 down, -1 up), or 0 if none was. What's left of that gesture is
   *   swallowed (see onWheel).
   * @property {Array<(landed: boolean) => void>} waiting  The promises waiting for it to end.
   */

  /** How far through g is at now, from 0 to 1. @param {Glide} g @param {number} now */
  function progress(g, now) {
    return Math.min(Math.max((now - g.start) / (g.seconds * 1000), 0), 1);
  }

  /** Where g puts the page at t, heading for to. @param {Glide} g @param {number} t @param {number} to */
  function glideY(g, t, to) {
    return g.from + (to - g.from) * easeInOut(t) + g.speed * g.seconds * t * (1 - t) * (1 - t);
  }

  /** g's speed at t, px/s. @param {Glide} g @param {number} t */
  function glideSpeed(g, t) {
    return ((g.to - g.from) * easeInOutSlope(t)) / g.seconds + g.speed * (1 - t) * (1 - 3 * t);
  }

  /** @param {unknown} node @returns {node is Element} */
  const isElement = (node) => !!node && /** @type {Node} */ (node).nodeType === 1;

  // -----------------------------------------------------------------------------------------
  // State
  // -----------------------------------------------------------------------------------------

  const doc = win.document;
  const html = doc.documentElement;
  const motion = win.matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = motion.matches;

  /** The key, press and reduced-motion listeners are on (glides need them; init adds them). */
  let started = false;
  let wheelOn = false;
  let linksOn = false;

  let frame = 0;
  /** A frame is booked and html's scroll-behavior is held at auto. */
  let running = false;
  /** @type {Glide | null} */
  let glide = null;
  /** Where the page is being moved through, in px. Fractional; the browser rounds what it shows. */
  let current = 0;
  /** Where the wheel has asked to go. */
  let target = 0;
  /** scrollY as read back after the last write. */
  let written = 0;
  /** The previous frame's time (ms), or null before the first frame of a run. */
  let lastFrame = null;
  let lastWheel = -Infinity;
  /** The current wheel gesture's answer (see GESTURE_GAP), or null while nothing has settled it. */
  let gesture = null;
  /** The way the smoothed gesture last moved the page: 1 down, -1 up. */
  let direction = 0;
  /** Mostly sideways events since the smoothed gesture's last vertical one. */
  let sideways = 0;
  /** What made the last press: "mouse", "pen" or "touch". */
  let pressType = "";
  /** A key that may scroll, pressed while the page moves. The next frame looks at who took it. */
  let pendingKey = null;
  /** @type {{ value: string, priority: string, hadStyle: boolean } | null} */
  let saved = null;

  /** @param {number} y @param {number} max */
  const clamp = (y, max) => Math.min(Math.max(y, 0), max);

  const maxScroll = () => {
    const root = doc.scrollingElement || html;
    return Math.max(0, root.scrollHeight - root.clientHeight);
  };

  // A dialog that locks the page sets overflow: hidden on html or body; then nothing happens here.
  /** @param {Element | null} el */
  const locked = (el) => {
    if (!el) return false;
    const overflow = win.getComputedStyle(el).overflowY;
    return overflow === "hidden" || overflow === "clip";
  };
  const rootScrolls = () => !locked(html) && !locked(doc.body);

  // -----------------------------------------------------------------------------------------
  // Moving the page
  // -----------------------------------------------------------------------------------------

  // While this script moves the page, html's scroll-behavior is held at auto (inline, !important),
  // so a scroll-behavior: smooth from any stylesheet can't turn each write into an animation.
  function holdInstant() {
    if (saved) return;
    saved = {
      value: html.style.getPropertyValue("scroll-behavior"),
      priority: html.style.getPropertyPriority("scroll-behavior"),
      hadStyle: html.hasAttribute("style"),
    };
    html.style.setProperty("scroll-behavior", "auto", "important");
  }

  function releaseInstant() {
    if (!saved) return;
    if (saved.value) html.style.setProperty("scroll-behavior", saved.value, saved.priority);
    else html.style.removeProperty("scroll-behavior");
    if (!saved.hadStyle && html.getAttribute("style") === "") html.removeAttribute("style");
    saved = null;
  }

  /** Ends the glide in flight, if any, and tells whoever waits on it whether it landed. */
  function endGlide(landed) {
    if (!glide) return;
    const waiting = glide.waiting;
    glide = null;
    for (const resolve of waiting) resolve(landed);
  }

  function stop() {
    if (frame) win.cancelAnimationFrame(frame);
    frame = 0;
    running = false;
    pendingKey = null;
    endGlide(false);
    releaseInstant();
  }

  // The two-number form: no browser can reject it over a behavior value it doesn't know.
  /** @param {number} y */
  function write(y) {
    win.scrollTo(win.scrollX, y);
    written = win.scrollY;
  }

  /** Picks up from where the page really is, unless this script is the one moving it. */
  function sync() {
    const y = win.scrollY;
    if (running && Math.abs(y - written) <= DRIFT) return;
    current = target = clamp(y, maxScroll());
    written = y;
    endGlide(false);
  }

  function run() {
    holdInstant();
    if (running) return;
    running = true;
    lastFrame = null;
    frame = win.requestAnimationFrame(tick);
  }

  /** @param {number} now */
  function tick(now) {
    frame = 0;
    // A key that scrolls, which the page's own handler didn't take: the browser is about to
    // scroll (or just has), so the page is left to it before this frame can undo that.
    const key = pendingKey;
    pendingKey = null;
    // Something else moved the page (or it can't scroll any more): leave it there.
    if (
      reduced ||
      !rootScrolls() ||
      Math.abs(win.scrollY - written) > DRIFT ||
      (key && !key.defaultPrevented)
    ) {
      stop();
      return;
    }
    // The first frame of a run counts as a whole 60Hz frame wherever it falls, as Loer's first
    // 10% step does.
    const dt = lastFrame === null ? 1 / 60 : (now - lastFrame) / 1000;
    lastFrame = now;
    const max = maxScroll();

    if (glide) {
      const t = progress(glide, now);
      const to = Math.min(glide.to, max);
      current = clamp(glideY(glide, t, to), max);
      if (t >= 1) {
        current = target = to;
        write(to);
        endGlide(true);
        stop();
        return;
      }
    } else {
      target = clamp(target, max);
      current = clamp(current, max);
      current += (target - current) * smoothing(dt);
      if (Math.abs(target - current) < SETTLE) {
        current = target;
        write(target);
        stop();
        return;
      }
    }

    write(current);
    frame = win.requestAnimationFrame(tick);
  }

  // -----------------------------------------------------------------------------------------
  // The wheel
  // -----------------------------------------------------------------------------------------

  /**
   * Whether something under the pointer takes this wheel itself: an element that can still scroll
   * that way, or one at its end whose overscroll-behavior keeps the wheel, or anything inside
   * [data-native-scroll].
   * @param {Event} e
   * @param {number} dy
   */
  function nestedTakes(e, dy) {
    for (const node of e.composedPath()) {
      if (!isElement(node)) continue;
      if (node.hasAttribute("data-native-scroll")) return true;
      if (node === html || node === doc.body) continue;
      const style = win.getComputedStyle(node);
      const overflow = style.overflowY;
      if (overflow !== "auto" && overflow !== "scroll" && overflow !== "overlay") continue;
      const room = node.scrollHeight - node.clientHeight;
      if (room < 1) continue;
      if (dy > 0 ? node.scrollTop < room - 1 : node.scrollTop > 1) return true;
      const overscroll = style.overscrollBehaviorY;
      if (overscroll && overscroll !== "auto") return true;
    }
    return false;
  }

  /**
   * The answer for a wheel event while its gesture has none: "smooth", "native" for the rest of
   * the gesture, or null to leave this event to the browser and ask again on the next.
   * @param {WheelEvent} e
   * @param {number} dx
   * @param {number} dy
   * @returns {"smooth" | "native" | null}
   */
  function decide(e, dx, dy) {
    // Mostly sideways is the browser's (a sideways swipe strip, a Mac's swipe back). A hint of it
    // is too slight to tell: a vertical swipe can start a little askew.
    if (Math.abs(dx) > Math.abs(dy)) return Math.abs(dx) < NUDGE ? null : "native";
    if (dy === 0) return null;
    // Pinch-zoomed in: the browser pans the zoomed view first.
    if ((win.visualViewport ? win.visualViewport.scale : 1) > 1.01) return null;
    if (nestedTakes(e, dy)) return "native";
    // Pushing past an end with nothing moving: the browser's own bounce, where it has one. Only
    // this event is the browser's, so a push straight back the other way is smoothed.
    if (!running) {
      const y = win.scrollY;
      if (dy > 0 ? y >= maxScroll() - SETTLE : y <= SETTLE) return null;
    }
    return "smooth";
  }

  /** @param {WheelEvent} e */
  function onWheel(e) {
    // The mode before the deltas: Firefox reports lines only to pages that ask for the mode first.
    const mode = e.deltaMode;
    const dx = wheelPixels(e.deltaX, mode, win.innerWidth);
    const dy = wheelPixels(e.deltaY, mode, win.innerHeight);
    if (reduced || e.defaultPrevented || !e.cancelable) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (!rootScrolls()) return;

    const now = win.performance.now();
    const gap = now - lastWheel;
    lastWheel = now;
    if (gap > GESTURE_GAP) {
      gesture = null;
      direction = 0;
      sideways = 0;
    }

    // A glide started while a smoothed swipe was still arriving (a trackpad's momentum, a
    // free-spinning wheel): the rest of that swipe would take the glide over before it had begun
    // to move, and the link would seem not to work. It's swallowed until the glide lands. A pause
    // or a turn the other way is new input, and takes the glide over as usual.
    if (glide && glide.carry) {
      if (gap <= GESTURE_GAP && dy * glide.carry >= 0) {
        e.preventDefault();
        return;
      }
      glide.carry = 0;
    }

    if (gesture === null) gesture = decide(e, dx, dy);
    if (gesture !== "smooth") return;

    // Sideways input in a smoothed gesture adds nothing here. An event with no vertical part goes
    // to the browser as it is. A stray one that is mostly sideways stays smooth, but a second in a
    // row means a sideways swipe has begun (a swipe strip, a Mac's swipe back), perhaps while the
    // page still eases, and the rest of the gesture is the browser's.
    if (Math.abs(dx) > Math.abs(dy)) {
      if (Math.abs(dx) >= NUDGE) sideways += 1;
      if (sideways >= 2) {
        gesture = "native";
        return;
      }
      if (dy === 0) return;
    } else if (dy !== 0) {
      sideways = 0;
      direction = Math.sign(dy);
    }

    // Taken even when there is nothing to add, so the browser keeps the rest of the gesture here.
    e.preventDefault();
    if (dy === 0) return;
    sync();
    if (glide) {
      // A wheel during a glide takes over from where the glide is. Wheeling the same way carries
      // on at the glide's speed: the smoothing heads for a target as far ahead as that speed
      // covers in one time constant, plus this step. Wheeling against it drops that speed, so the
      // page turns round at once instead of coasting on.
      const speed = glideSpeed(glide, progress(glide, now));
      target = speed * dy > 0 ? current + speed * TIME_CONSTANT : current;
      endGlide(false);
    }
    target = clamp(target + dy, maxScroll());
    run();
  }

  // -----------------------------------------------------------------------------------------
  // Glides: same-page #links, glideTo and glideToElement
  // -----------------------------------------------------------------------------------------

  /**
   * The link a click landed on, if it's one this script may take over.
   * @param {Event} e
   * @returns {HTMLAnchorElement | null}
   */
  function linkOf(e) {
    for (const node of e.composedPath()) {
      if (!isElement(node) || node.localName !== "a") continue;
      const link = /** @type {HTMLAnchorElement} */ (node);
      // An SVG link's href isn't a string. Links that open a window or download stay native.
      if (typeof link.href !== "string" || !link.hasAttribute("href")) return null;
      if (link.hasAttribute("target") || link.hasAttribute("download")) return null;
      return link;
    }
    return null;
  }

  /** @param {string} name */
  const byFragment = (name) =>
    doc.getElementById(name) ||
    Array.from(doc.getElementsByName(name)).find((node) => node.localName === "a") ||
    null;

  /**
   * The element a link to a spot on this page points at, found the way the browser finds it.
   * @param {HTMLAnchorElement} link
   */
  function fragmentTarget(link) {
    let url;
    let here;
    try {
      url = new URL(link.href);
      here = new URL(win.location.href);
    } catch (error) {
      return null;
    }
    if (url.origin !== here.origin || url.pathname !== here.pathname) return null;
    if (url.search !== here.search) return null;
    const raw = url.hash.slice(1);
    if (!raw) return null;
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch (error) {
      // Not valid percent-encoding: only the raw name can match.
    }
    return byFragment(raw) || (decoded === raw ? null : byFragment(decoded));
  }

  /**
   * Focus as the browser's jump moves it: onto the target if it takes focus, otherwise nowhere
   * (the clicked link lets go of it).
   * @param {Element} el
   */
  function focusLikeAJump(el) {
    if (typeof (/** @type {HTMLElement} */ (el).focus) === "function") {
      /** @type {HTMLElement} */ (el).focus({ preventScroll: true });
    }
    const active = /** @type {HTMLElement | null} */ (doc.activeElement);
    if (active && active !== el && active !== doc.body && typeof active.blur === "function") {
      active.blur();
    }
  }

  /**
   * Glides to where jump() would put the page.
   * @param {() => void} jump  The browser's own jump: scrollTo or scrollIntoView.
   * @param {number | undefined} seconds  The glide's time, in place of glideSeconds.
   * @param {string | null} href  An address to move to first, as a link does.
   * @param {boolean} replace  Swap href in without a new history entry.
   * @param {Element | null} focusEl  Moves focus there, as the jump would.
   * @returns {Promise<boolean>}
   */
  function glideBy(jump, seconds, href, replace, focusEl) {
    start();
    const now = win.performance.now();
    const carry = gesture === "smooth" && now - lastWheel <= GESTURE_GAP ? direction : 0;
    sync();
    // A key whose handler asked for this glide hands the page to it, not to the browser (onKey).
    pendingKey = null;
    holdInstant();
    // Where the browser's own jump lands: make it, read it and undo it before anything paints.
    // That honours scroll-padding-top and each section's scroll-margin-top, which differ by
    // section and breakpoint, without restating any of them here.
    const x = win.scrollX;
    const y = win.scrollY;
    jump();
    const to = win.scrollY;
    win.scrollTo(x, y);
    written = win.scrollY;
    // The URL first, so the history entry being left keeps the spot the click came from.
    if (href && href !== win.location.href) {
      try {
        if (replace) win.history.replaceState(win.history.state, "", href);
        else win.history.pushState(null, "", href);
      } catch (error) {
        // A page opened from a file may refuse a new address; the glide goes ahead without it.
      }
    }
    if (focusEl) focusLikeAJump(focusEl);

    // With reduced motion, or a locked page (a dialog is open), it's the browser's own jump.
    if (reduced || !rootScrolls()) {
      write(to);
      current = target = to;
      stop();
      return Promise.resolve(true);
    }
    // Toward the spot the glide in flight is already headed for: that glide carries on.
    if (glide && Math.abs(glide.to - to) < SETTLE) {
      const same = glide;
      return new Promise((resolve) => same.waiting.push(resolve));
    }
    if (Math.abs(to - current) < SETTLE) {
      // Already there. A wheel still easing settles there instead.
      endGlide(false);
      target = to;
      if (!running) releaseInstant();
      return Promise.resolve(true);
    }

    // The speed the page already has, if this script is moving it, so a glide asked for in the
    // middle of another (or of the wheel's ease) carries on from it instead of setting off from
    // rest with a jolt. It sets off from the last frame, where the page was last put.
    const moving = running && lastFrame !== null;
    const startAt = moving ? lastFrame : now;
    let speed = 0;
    if (moving) {
      speed = glide ? glideSpeed(glide, progress(glide, startAt)) : (target - current) / TIME_CONSTANT;
    }
    const distance = to - current;
    // Moving the other way, the page turns round at once, as it does when the wheel turns
    // against a glide.
    if (speed * distance <= 0) speed = 0;
    let time = typeof seconds === "number" && seconds > 0 ? seconds : glideSeconds(distance, win.innerHeight);
    if (Math.abs(speed) * time > MAX_COAST * Math.abs(distance)) {
      time = (MAX_COAST * Math.abs(distance)) / Math.abs(speed);
    }

    endGlide(false);
    /** @type {Array<(landed: boolean) => void>} */
    const waiting = [];
    const landed = new Promise((resolve) => waiting.push(resolve));
    glide = { from: current, to, start: startAt, seconds: time, speed, carry, waiting };
    run();
    return landed;
  }

  /** @param {MouseEvent} e */
  function onClick(e) {
    // detail is 0 for a link activated from the keyboard.
    if (reduced || e.defaultPrevented || e.button !== 0 || e.detail === 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    // A tap on a touch screen (or a pen on one) keeps the browser's own jump: like the wheel's
    // weight, the glide is for a mouse or trackpad.
    if (pressType === "touch" || pressType === "pen") return;
    const link = linkOf(e);
    const el = link && fragmentTarget(link);
    // Missing targets, and ones that aren't laid out (inside closed <details>, say), stay native.
    if (!link || !el || el.getClientRects().length === 0 || !rootScrolls()) return;
    e.preventDefault();
    glideBy(() => el.scrollIntoView({ block: "start" }), undefined, link.href, false, el);
  }

  // A key that scrolls or moves focus, or any pointer press (the scrollbar, middle-click
  // autoscroll, a text selection dragged past an edge, a touch), hands the page back to the
  // browser where it is, so the next frame can't undo the browser's own scroll. A press does so
  // at once, and also notes what made it, for onClick. A key does so on the next frame, unless by
  // then the page's own handler has taken it (preventDefault) or answered it with a glide: then
  // nothing of the browser's is coming, and the motion goes on.
  /** @param {KeyboardEvent} e */
  const onKey = (e) => {
    if (running && SCROLL_KEYS.has(e.key)) pendingKey = e;
  };
  /** @param {PointerEvent} e */
  const onPointer = (e) => {
    pressType = e.pointerType;
    if (running) stop();
  };
  const onMotion = () => {
    reduced = motion.matches;
    if (!reduced) return;
    // A glide cut short would leave the page part-way with the URL already at its #section, so
    // it finishes as the browser's jump would: at once, while scroll-behavior is still held.
    if (glide) {
      write(Math.min(glide.to, maxScroll()));
      endGlide(true);
    }
    stop();
  };

  // -----------------------------------------------------------------------------------------
  // Starting and stopping
  // -----------------------------------------------------------------------------------------

  function start() {
    if (started) return;
    started = true;
    reduced = motion.matches;
    win.addEventListener("keydown", onKey, true);
    win.addEventListener("pointerdown", onPointer, true);
    motion.addEventListener("change", onMotion);
  }

  /** @param {boolean} on */
  function setWheel(on) {
    if (on === wheelOn) return;
    wheelOn = on;
    if (on) win.addEventListener("wheel", onWheel, { passive: false });
    else win.removeEventListener("wheel", onWheel);
  }

  /** @param {boolean} on */
  function setLinks(on) {
    if (on === linksOn) return;
    linksOn = on;
    if (on) win.addEventListener("click", onClick);
    else win.removeEventListener("click", onClick);
  }

  /** @param {{ wheel?: boolean, links?: boolean }} [options] */
  function init(options) {
    const o = options || {};
    start();
    setWheel(o.wheel !== false);
    setLinks(o.links !== false);
    return api;
  }

  /**
   * @param {number | Element | string} y
   * @param {{ seconds?: number }} [options]
   * @returns {Promise<boolean>}
   */
  function glideTo(y, options) {
    if (typeof y === "string" || isElement(y)) return glideToElement(y, options);
    const top = Number(y);
    if (!Number.isFinite(top)) return Promise.resolve(false);
    return glideBy(() => win.scrollTo(win.scrollX, top), options && options.seconds, null, false, null);
  }

  /**
   * @param {Element | string} el
   * @param {{ seconds?: number, hash?: boolean | "replace", focus?: boolean }} [options]
   * @returns {Promise<boolean>}
   */
  function glideToElement(el, options) {
    const o = options || {};
    let node = el;
    if (typeof el === "string") {
      try {
        node = doc.querySelector(el);
      } catch (error) {
        return Promise.resolve(false);
      }
    }
    // Missing, or not laid out (inside closed <details>, say): the browser's jump goes nowhere.
    if (!isElement(node) || node.getClientRects().length === 0) return Promise.resolve(false);
    let href = null;
    if (o.hash && node.id) {
      const url = new URL(win.location.href);
      url.hash = node.id;
      href = url.href;
    }
    const goal = node;
    return glideBy(
      () => goal.scrollIntoView({ block: "start" }),
      o.seconds,
      href,
      o.hash === "replace",
      o.focus ? goal : null,
    );
  }

  function cancel() {
    if (!running) return false;
    stop();
    return true;
  }

  function destroy() {
    stop();
    setWheel(false);
    setLinks(false);
    if (!started) return;
    started = false;
    win.removeEventListener("keydown", onKey, true);
    win.removeEventListener("pointerdown", onPointer, true);
    motion.removeEventListener("change", onMotion);
  }

  const api = Object.freeze({
    init,
    glideTo,
    glideToElement,
    isGliding: () => glide !== null,
    isMoving: () => running,
    cancel,
    destroy,
    TIME_CONSTANT,
    glideSeconds,
  });

  win.WeightedScroll = api;
})(typeof window !== "undefined" ? window : undefined);
