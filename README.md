# Meridian · Somewhere in Between

The brand highlight site for the AAT3023 AI-driven Storytelling final project (Jeff Gutierrez, Sogang University, Fall 2026). One page plays the film in place (the short's phone shows a placeholder until the short is cut), shows the real app's features as tabs, tells the midterm's brand story with the constellations GIF by its Outcome, and ends on her gold star with where to get Meridian and what is AI. There is no gallery and no slide counter; the images sit where they mean something.

It borrows how journalmeridian.com's homepage behaves: the hero's load animation and breathing, the look-up into the sky as you scroll, a constellation for each section with dashed threads drawn by the scroll between them, the weighted wheel glide, and the homepage's framed card on the night sky around the features (the film and the brand story sit on the open sky). The features section is the homepage's own four feature sections, ported, with the app's real galaxy renderer running on the phone. One timing differs: the hill sinks faster than on the homepage, so it has gone before Watch's heading arrives.

It is plain HTML, CSS and JavaScript with no build step, no frameworks and no requests to other sites, so it runs offline from the laptop and from any static host. The only outside address on the page is the link to journalmeridian.com, which opens only when clicked.

## Online (GitHub Pages)

The site is published from a public GitHub repository that holds only this folder's files, and GitHub Pages serves it at `https://<user>.github.io/<repository>/` (for a repository named `meridian-aat3023`, that is `https://<user>.github.io/meridian-aat3023/`). It opens for anyone, with no login. Every path on the page is relative, so it works under that subpath, and the empty `.nojekyll` file tells Pages to serve the files as they are, without running Jekyll.

The first time:

1. Create a public repository on GitHub (for example `meridian-aat3023`).
2. Push this folder's contents to its `main` branch with git (GitHub Desktop or the command line), so `index.html` sits at the top of the repository. The website's "Upload files" won't work here, since it refuses files over 25 MB (`media/film.mp4` is about 35 MB) and Finder hides `.nojekyll`, which has to go up too.
3. In the repository's Settings, open Pages, set the source to "Deploy from a branch" with `main` and `/ (root)`, and save. The address shows there once the first deploy finishes, usually within a few minutes.

To update the site later, replace the changed files in your local copy of the repository, then commit and push. Pages publishes the new version by itself within a few minutes; if the browser still shows the old one, reload with Cmd+Shift+R.

GitHub warns about files over 50 MB and refuses files over 100 MB. The largest file here is `media/film.mp4`, at about 35 MB.

## Run it on the laptop

You need Node 18 or newer (nothing to install).

```bash
cd meridian-aat3023   # "Highlight Site" on Jeff's laptop
node serve.mjs
```

Then open http://localhost:4180/ in Chrome. `node serve.mjs --port 5000` picks another port, and Ctrl+C stops it. The server only answers this computer, and it supports byte ranges, so the film can be scrubbed.

Opening `index.html` straight from Finder also works, except the live galaxy on the features phone: a page opened from a file can't load the app's renderer, so the phone shows the drawn galaxy and its note says so. The published site or the server is the tested way to present.

Use Chrome. The look-up and the threads are CSS scroll-driven animations; browsers without them (Firefox, older Safari) get the homepage's own fallback, where the hero scrolls away as a still frame and the threads draw on a timer. Safari hasn't been checked.

## Present

Before class, open the page, make the window full screen and reload once at the top, so the hero's load animation (the trail drawing up to her gold star) plays as you start. A reload always comes back to the top, whatever section the address names; only a feature tab's address (`#ft-circles` and the others) still opens the features section on that tab. Opening an address fresh with a section on the end, such as `…/#story`, lands on that section (`#watch`, `#features`, `#story`), and Back and Forward glide between the sections the header's links visited.

The page has five stops: the top, Watch, Features, the story and the footer.

| Key | What it does |
| :---- | :---- |
| PageDown, Space, ArrowRight | Glide to the next stop (in a window too short for a section, a first short stop shows the rest of it) |
| PageUp, Shift+Space, ArrowLeft | Glide to the previous stop (from the middle of a section, back to its start) |
| Home, End | The top and the end |
| ArrowUp, ArrowDown, the wheel, a trackpad | Scroll as usual (the wheel glides, as on the homepage) |
| Escape | Closes the viewer |

A presentation clicker sends PageDown and PageUp (or the side arrows), so it moves stop to stop, and pressing twice quickly moves two. The header's links (Watch, Features, Story) glide to their sections the same way. Mirroring to a 720p projector shrinks the window to 1280x720, where the features and the story each need one extra short stop to show their ends; in macOS's Displays settings, mirroring with "Optimize for" set to the built-in display keeps the laptop's size.

The feature tabs: click one, or with a tab focused use ArrowLeft and ArrowRight to move between the four (they wrap around), and Home and End for the first and last. While a tab or the comparison slider in Circles has focus and is on screen, the side arrows, Home and End belong to it, so after clicking one, move on with PageDown, Space or the clicker (or click anywhere on the page first). Once the page has moved past it, every key is the page's again.

The keys stand down while the viewer is open, while focus is in a video's controls, and Space presses a focused button (a tab, a play button), as it always does.

The film plays in place as a muted loop of the 3:07 AM turn; "Play the film" opens the full film (1:44) with sound and controls in the viewer. The short's phone opens larger the same way. The scene stills under the film, Lyra's character sheet and the constellations GIF open larger too. Escape, the close button or a click outside closes the viewer, and the page stays where it was.

With the system's Reduce Motion setting on, nothing moves on its own: the page shows still frames, the loops and the feature clips show their play buttons and wait for a click, the Patterns slides don't turn, the Circles share demo is a still frame, and the constellations GIF shows its last drawn frame (in the viewer too).

## The page, top to bottom

Five stops. Watch, Features and the story each light one of the constellations from the end of the film, the footer lights her gold star, and a dashed thread joins each one to the next as you scroll. A thread that starts under a section's media or frame leaves from a small star of its own; the story's runs from its Outcome star down to the gold star.

1. **Hero** (`#top`). The midterm hero, in the homepage's live layers: "Every entry becomes a star."
2. **Watch** (`#watch`, 3AM Spirals). The film on the open sky, with the short's phone standing over its lower right corner (stacked on phones). The film loops the 3:07 AM turn; under it, its title and runtime, a line on what is AI-generated, and three of its scenes (Day 1, Day 40, Day 101). The short sits in the phone and is a placeholder until it's cut (see "The short").
3. **Features** (`#features`, Finding My People, in the app's teal). The real app behind the film, as four tabs, each the homepage's own section: Your sky ("What is Meridian?", with the app's galaxy renderer live on the phone), App Lock, Patterns and Circles. Your sky and App Lock each carry a clip from the film's Day 67 recorded in the real app. The constellation hangs between the heading and the tab bar.
4. **Brand story** (`#story`, The Move to Seoul). The midterm's Brand Story Summary, word for word, as five stars (Why, Who, Conflict, Resolution, Outcome), with Lyra's character sheet by the Who beat, the constellations GIF by the Outcome beat and the research behind the Why beside them, on the open sky. Under 1024px wide the GIF hangs under the list, in line with the beats, as the sheet does; from 1024px it sits at the foot of the left column, level with the Outcome beat, with its caption beside it, so the section is no taller than before and still lands in one stop.
5. **Footer** (`#credits`). Back to her gold star and "Every entry becomes a star.", a link to journalmeridian.com so visitors know where to get Meridian, the credits, and two lines on what is AI-generated and what is real.

## The GIF

`media/gif/constellations.gif` is the course's GIF deliverable: four of Lyra's constellations (The Move to Seoul, 3AM Spirals, Calling Home More and Learning to Let Go) drawing themselves, from the film's ending. It is 800x450 at 12 fps, 52 frames in a 4.3-second loop, about 640 KB, and it loads lazily. Its sky is a frame from a Gemini Omni clip in Google Flow, recoloured in code, and its lines and names were drawn in code with Claude Code.

`media/gif/constellations-still.jpg` is the GIF's last drawn frame (frame 49 of 52; the last three dissolve back to the bare sky the loop starts on). A `<picture>` shows it in place of the GIF with Reduce Motion on, and the viewer does the same (the link's `data-still`). In the page it wears the character sheet's frame and width: up to 330px, or 250px from 1024px wide in windows 820px tall or less.

## The short

The short (Lyra's friend from the film's Day 66 table: Day 1 their frustrations, Day 2 Lyra recommends Meridian, Day 50 their constellations; 30 s, 9:16) isn't cut yet. Until it is, the phone in Watch shows a still from the film's Day 66 scene, cropped 9:16 and dimmed under an "In production" label in the film's story-card type, and opens it larger. Search `index.html` for `data-placeholder="short-1"`.

To swap in the finished short:

1. Make the site copy as a 9:16 MP4 (H.264 with AAC sound, 720x1280, under 10 MB) and save it as `media/short.mp4`, with its poster frame as `media/short-poster.jpg`.
2. In the `<figure class="reel">`, point the link at the video: on `<a class="reel-link">` set `href="media/short.mp4"`, add `data-poster="media/short-poster.jpg"`, and update `data-title`, `data-credit`, `data-alt` and `aria-label` (it then opens in the viewer with sound and controls).
3. Replace the `<img id="short-1-media" ...>` inside `.phone-screen` with the loop:
   `<video id="short-1-media" class="reel-media" data-loop src="media/short.mp4" poster="media/short-poster.jpg" muted loop playsinline preload="none" width="720" height="1280" aria-label="(what the short shows)"></video>`.
   The page then plays it muted in place while it's on screen and shows its pause button (the `.loop-toggle` already points at `short-1-media`).
4. Remove `data-placeholder="short-1"` from the figure (that also lifts the dimming and turns the label back into the small pill at the foot of the screen), change the hint's text from "In production" to "Open" (or "Play with sound"), and change the caption ("In production.") and the Watch body if their wording changes.
5. Commit and push (see "Online").

A second short is a copy of the whole `<figure class="reel">` with its own ids (`short-2-media`, and the toggle's `aria-controls`); the row makes room for it by itself.

## The features section

It is one module: the `<section id="features">` in `index.html`, `css/features.css` and `js/features.js`. Every rule in `css/features.css` is scoped to the section (its classes start with `ft-`, `gx-`, `al-`, `pt-` or `cc-`, and the Circles share demo's own classes sit under `.ft`), so its styles and the rest of the page's never touch each other; only its constellation uses the page's shared look (`.cst-*` in `css/site.css`). The script starts itself; `window.MeridianFeatures.select("ft-circles")` opens a tab from the console (`ft-sky`, `ft-lock`, `ft-patterns`, `ft-circles`).

- **The live galaxy.** `app/` holds byte-identical copies of the files the homepage serves for its galaxy (the renderer the iOS app ships, three.js, and a made-up journal's August). The frame loads once the section is within a screen of the window and Your sky is the chosen tab, and it only runs while the phone is on screen, its tab is chosen and the viewer is closed. If it can't run (no WebGL, a page opened from a file, nothing after 20 s) the phone keeps the drawn galaxy, which is the homepage's SVG number for number, and the note under the text says which one is showing.
- **Motion.** The clips, the Patterns slides and the Circles share demo play only while their tab is chosen and on screen, and pause while the viewer is open; the frame's drifting stars pause while the section is off screen.
- **Without JavaScript** the tab bar hides and the four panels show one after another.
- **Short windows.** From 1024px wide the section is sized to fit the screen under the header. From 1180px wide it fits any window 830px tall or taller (from 1280 to 1440px wide, 800px is enough). In shorter windows (a 1366x768 laptop, a 1280x720 projector, or a 1440x900 screen with the window not full screen) the bottom 10 to 60px of the frame runs off the screen, because the phone stops shrinking at 0.9 so its names stay readable; there PageDown takes one short extra stop to show it. From 1024 to 1179px wide the tab bar wraps under the heading, so the frame needs about 870px of height. Present full screen on the laptop.
- **Circles.** The comparison's "What you sent" and "What you see back" labels sit in a legend over the widget, so they don't cover the screens' own headers (on the homepage they sit on the screens).
- **Headings.** From 1024px every tab's heading starts at the same place in the frame, and each visual stays centred beside it, so nothing jumps as the tabs change.
- Three of the homepage's screens (`split-left`, `split-right` and `screen-insights-3`) show a first name, exactly as they do on the public homepage.

## File map

| Path | What it is |
| :---- | :---- |
| `index.html` | The page: the hero, Watch, Features, the brand story and the footer, plus the viewer |
| `css/site.css` | The page's styles. The hero, look-up and header are ported from the homepage's `galaxy.module.css` with its class names kept; the constellations and threads from `story.module.css` |
| `css/features.css` | The features section only (the homepage's `GalaxyFeatures`, `features/` and their CSS modules, ported) |
| `js/site.js` | Measures and marks: where the hero copy ends, the reveals, the threads between sections, the header's current link, the presenter keys, the muted loops (they play only on screen) and the viewer |
| `js/features.js` | The feature tabs, the live galaxy, the clips, the Patterns slides and the Circles widgets |
| `js/weighted-scroll.js` | The homepage's weighted wheel and gliding links, as a plain script with a small API (`WeightedScroll.glideTo`), which the keys use |
| `serve.mjs` | The local server (no dependencies) |
| `.nojekyll` | Empty; tells GitHub Pages to serve the files as they are |
| `app/` | The app's galaxy renderer (`galaxy.html`, `three.min.js`, `august.json`, about 950 KB), copied from the homepage; loads only near the features |
| `art/` | The homepage's layered hero art (sky and ground, 16:9 and 9:16, AVIF and WebP), the Meridian mark at 80px (header and footer) and the favicon |
| `art/screens/` | The homepage's feature screens (App Lock, Patterns, Circles) and the six App Lock app icons, as WebP |
| `fonts/` | Bricolage Grotesque Bold, Figtree Regular, Instrument Serif Italic |
| `fonts/OFL.txt` | The fonts' license (SIL Open Font License 1.1) |
| `media/film.mp4` | The main video, with sound (1:44, 1920x1080) |
| `media/film-loop.mp4`, `media/film-poster.jpg` | The muted 3:07 AM loop and the film's poster |
| `media/short-1-placeholder.jpg` | The short's placeholder: the film's Day 66 friends, cropped 9:16 |
| `media/gallery/02-lyra-character-sheet.jpg` | Lyra's character sheet (Brand story, by the Who beat) |
| `media/gallery/04-day-1-the-note.jpg`, `06-day-40-call-home.jpg`, `09-day-101-gold-star.jpg` | The film's Day 1, Day 40 and Day 101 scenes (Watch): the strip shows their 480px copies (`*-480.jpg`), the viewer the full frames |
| `media/gif/constellations.gif`, `media/gif/constellations-still.jpg` | The constellations GIF and its still (Brand story, by the Outcome beat) |
| `media/features/` | The two real-app clips in the features (`stars-land.mp4`, `write-entry.mp4`) and their posters |

### Not in this folder

The PNG and JPG masters the art's AVIF and WebP copies were made from, the art coordinates (`stage.json`), the images of the cut Behind it section (the App Store page, her first entry, the midterm hero and the homepage capture) and version 1's leftovers (its other stills and GIFs and the placeholder shorts) are kept outside the published folder, next to it in the course folder in `Highlight Site v1 leftovers`, under the same paths. This folder holds only what the page uses, plus this README, `serve.mjs`, `.nojekyll` and the fonts' license.

## What is AI and what is real

The footer says it in two lines, and the page says it where each piece appears. Lyra, her Seoul, the hill and the night sky are AI-generated (Nano Banana Pro stills and Gemini Omni video in Google Flow); her voice is Gemini TTS and the music is Lyria 3. The Meridian app screens, the live galaxy on the features phone, the two Day 67 clips (recorded in the Xcode Simulator, typed one key at a time; the line she types is from the film's script), the App Store page in the film and the brand system are real. Claude Code wrote the Flow prompts and her voice lines with Jeff (the line she types in the app is one of them), and the edit, the story cards, the constellations and this site were built in code by Jeff with Claude Code, reusing the art and motion of his homepage.
