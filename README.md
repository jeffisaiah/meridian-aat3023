# Meridian · Somewhere in Between

The brand highlight site for the AAT3023 AI-driven Storytelling final project (Jeff Gutierrez, Sogang University, Fall 2026). One page plays the film and the short in place, shows the real app's features as tabs, tells the midterm's brand story with the constellations GIF by its Outcome, and ends on her gold star with where to get Meridian. A second page, `credits.html`, holds all the credits: piece by piece, what was made with generative AI, what is the real app and what was drawn in code. There is no gallery and no slide counter; the images sit where they mean something.

It borrows how journalmeridian.com's homepage behaves: the hero's load animation and breathing, the look-up into the sky as you scroll, a constellation for each section with dashed threads drawn by the scroll between them, the weighted wheel glide, and the homepage's framed card on the night sky around the features (the film and the brand story sit on the open sky). The features section is the homepage's own four feature sections, ported, with the app's real galaxy renderer running on the phone. One timing differs: the hill sinks faster than on the homepage, so it has gone before Watch's heading arrives.

**The scroll story (v3, Dec 7, "The Sky Fills In").** On a wide screen (1024px and up, no taller than 4:5, with motion allowed) the page plays as one night you scroll through instead of six screens. The film rises out of the hero's sky and settles into its frame as the short's phone rises beside it. Lyra's 3:07 AM entry, on the real Write screen over a still from the film, folds into a point of light and splits into its three stars. They drop into the Your sky phone, where the app's renderer plays its new-entry ripple. The four features take turns in one frame held on screen while you scroll, and the brand story's five beats light one by one as a rose thread draws down through them to her gold star. `js/scroll-story.js` and `css/scroll-story.css` do it with GSAP and its ScrollTrigger plugin (copied into `vendor/`, GSAP's standard no-charge license). Phones, Reduce Motion, a portrait tablet, no JavaScript and `?calm` on the address keep the still layout described below, with the same words and pictures (apart from the 1:48 AM loop by the story's Conflict beat, which only the scroll story shows).

It is plain HTML, CSS and JavaScript with no build step, no frameworks and no requests to other sites, so it runs offline from the laptop and from any static host. The only outside address on either page is the link to journalmeridian.com, which opens only when clicked.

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

Opening `index.html` straight from Finder also works, except the live galaxy on the features phone: a page opened from a file can't load the app's renderer, so the phone shows the drawn galaxy instead. The published site or the server is the tested way to present.

Use Chrome. The look-up and the threads are CSS scroll-driven animations; browsers without them (Firefox, older Safari) get the homepage's own fallback, where the hero scrolls away as a still frame and the threads draw on a timer. Safari hasn't been checked.

## Present

Before class, open the page, make the window full screen and reload once at the top, so the hero's load animation (the trail drawing up to her gold star) plays as you start. A reload always comes back to the top, whatever section the address names; only a feature tab's address (`#ft-circles` and the others) still opens the features section on that tab. Opening an address fresh with a section on the end, such as `…/#story`, lands on that section (`#watch`, `#features`, `#story`), and Back and Forward glide between the sections the header's links visited.

In the scroll story, the clicker walks 13 stops placed inside the motion, each a glide of 1.4 to 2.4 seconds, so the room sees things move rather than cut:

1. the top (the hero)
2. the film filling the sky
3. Watch: the film settled, with the short's phone landed and playing
4. the 3:07 AM entry: the Write screen over the still
5. her entry's three stars, named
6. Your sky (the stars drop into the phone on the way, and its ripple plays)
7. App Lock
8. Patterns
9. Circles
10. the story's Why, with the research counting up
11. Conflict, with the 1:48 AM loop
12. Outcome, with the GIF and The Move to Seoul
13. the gold star

The trackpad and the wheel work at any moment and nothing snaps; a stop is only a place on the scroll. Clicking a feature tab glides to that feature. Without the scroll story (phones, Reduce Motion, `?calm`), the page has its six still stops instead: the top, Watch, the 3:07 AM entry, Features, the story and the footer (at 1280x720 the still layout takes one more short stop in Features, to show the frame's end).

If anything stutters on the projector, add `?calm` to the address (`…/index.html?calm`) for the still layout, with the same words and pictures (apart from the 1:48 AM loop) and the same keys.

| Key | What it does |
| :---- | :---- |
| PageDown, Space, ArrowRight | Glide to the next stop (in a window too short for a section, a first short stop shows the rest of it) |
| PageUp, Shift+Space, ArrowLeft | Glide to the previous stop (from the middle of a section, back to its start) |
| Home, End | The top and the end |
| ArrowUp, ArrowDown, the wheel, a trackpad | Scroll as usual (the wheel glides, as on the homepage) |
| Escape | Closes the viewer |

A presentation clicker sends PageDown and PageUp (or the side arrows), so it moves stop to stop, and pressing twice quickly moves two. The header's links (Watch, Features, Story) glide to their sections the same way. Mirroring to a 720p projector shrinks the window to 1280x720; the scroll story was checked there stop by stop (the features' held frame scales a little to fit under the header). In macOS's Displays settings, mirroring with "Optimize for" set to the built-in display keeps the laptop's size.

The feature tabs: click one, or with a tab focused use ArrowLeft and ArrowRight to move between the four (they wrap around), and Home and End for the first and last. While a tab or the comparison slider in Circles has focus and is on screen, the side arrows, Home and End belong to it, so after clicking one, move on with PageDown, Space or the clicker (or click anywhere on the page first). Once the page has moved past it, every key is the page's again.

The keys stand down while the viewer is open, while focus is in a video's controls, and Space presses a focused button (a tab, a play button), as it always does.

The film plays in place as a muted loop of the 3:07 AM turn; "Play the film" opens the full film (1:44) with sound and controls in the viewer. The short plays once in its phone, muted, while it's on screen, and stops on its end card. It pauses if you scroll away and carries on when you're back. A click on the phone opens it (0:30) with sound and controls in the viewer the same way, and its round button plays it in place again; the reload before class starts it fresh as well. The scene stills under the film, Lyra's character sheet and the constellations GIF open larger too. Escape, the close button or a click outside closes the viewer, and the page stays where it was.

The header's Credits link (and the one in the footer) opens `credits.html` in a new tab, so the presentation stays where it was in its own tab. To get back, close the credits tab (Cmd+W), or use its "Back to the site" link or the Meridian mark, which close it too when it was opened from the site.

With the system's Reduce Motion setting on, nothing moves on its own. The film's loop, the short and the feature clips show their play buttons and wait for a click, the Patterns slides don't turn, the Circles share demo is a still frame, and the constellations GIF shows its last drawn frame (in the viewer too).

## The page, top to bottom

Six stops in the still layout (13 in the scroll story; see Present). In the still layout, Watch, Features and the story each light one of the constellations from the end of the film, the footer lights her gold star, and a dashed thread joins each one to the next as you scroll (the 3:07 AM entry's three stars join in too); the scroll story hides those threads and draws its own. A thread that starts under a section's media or frame leaves from a small star of its own; the story's runs from its Outcome star down to the gold star.

1. **Hero** (`#top`). The midterm hero, in the homepage's live layers: "Every entry becomes a star."
2. **Watch** (`#watch`, 3AM Spirals). The film on the open sky, with the short's phone standing over its lower right corner (stacked on phones). The film loops the 3:07 AM turn; under it, its title and runtime and three of its scenes (Day 1, Day 40, Day 101). The short plays once in the phone and stops on its end card; under it are its title and runtime (see "The short"). In the scroll story the film rises out of the hero's sky as wide as the screen, and a little way into the scroll it settles into its frame on its own, in about a second and a half, as the heading and its constellation arrive and the short's phone rises into its corner. Like the 3:07 AM entry's moments, it plays through rather than following the scroll, and it rewinds if you scroll back above that point. The short waits whenever its phone is away and carries on when it's back.
3. **The 3:07 AM entry** (`#entry`, "The app behind the film."). A still from the film, Lyra awake in bed on Day 67 at 3:07 AM, with the real Write screen hanging over its edge as the film captured it (her first entry, and in the scroll story, Saved), and the three stars that entry lands as in the film: disconnection, solitude and November, "going to three different places". In the scroll story the card folds into light and becomes those stars, and they drop into the Your sky phone below. Each of those two moments plays through on its own once the scroll reaches it (and rewinds if you scroll back), rather than following the scroll frame by frame, so wherever the scroll stops the scene is whole. Its header link is Features.
4. **Features** (`#features`, Finding My People, in the app's teal). The real app behind the film, as four tabs, each the homepage's own section: Your sky ("What is Meridian?", with the app's galaxy renderer live on the phone), App Lock, Patterns and Circles. Your sky and App Lock each carry a clip from the film's Day 67 recorded in the real app. Its heading now belongs to the 3:07 AM entry; in the still layout its constellation sits at the frame's top left, level with the tab bar, and the scroll story hides it.
Between Features and the brand story, in the scroll story only, one giant line of Lyra's constellations' names from the film (3AM Spirals, Finding My People, The Move to Seoul, Calling Home More, Learning to Let Go) slides past with the scroll and leans with its speed.

5. **Brand story** (`#story`, The Move to Seoul). The midterm's Brand Story Summary, word for word, as five stars (Why, Who, Conflict, Resolution, Outcome), with Lyra's character sheet by the Who beat, the constellations GIF by the Outcome beat and the research behind the Why beside them, on the open sky. Under 1024px wide the GIF hangs under the list, in line with the beats, as the sheet does; from 1024px it sits at the foot of the left column, level with the Outcome beat, so the section is no taller than before and still lands in one stop.
6. **Footer** (`#credits`). Back to her gold star and "Every entry becomes a star.", a link to journalmeridian.com so visitors know where to get Meridian, the course line, the link to the credits page and the fine print. In the scroll story the rose thread from the Outcome star comes down into her gold star, which blooms, and pointing at the star sends a few tiny stars up.

## The credits page

`credits.html` gathers every credit in one place, opened from the header's Credits link and from the footer in a new tab. They all moved there on Dec 6, at Jeff's call: the main page no longer carries the AI notes and viewer credits it had beside the hero, the film, its stills, the short, the feature clips, the story's images and the footer. Later that day, also at his call, its small captions came off as well: the film's loop note, the Your sky note, the two Day 67 clips' captions, the character sheet's and the GIF's captions, and the research's two source lines. The sources are now the Sources line under This site. The page has four parts (the film, the short, this site and the course), each a list of labelled lines such as People and places, Voice, Music, Words and Edit. It uses the same type, colours, sky and header as the main page (`css/site.css`), plus `css/credits.css` for its own layout and a deeper dim over the sky, so no bright star sits inside a line of text. Its one small script is the way back: opened from the site, "Back to the site" and the Meridian mark close the credits tab, so the site's tab is still where it was; opened any other way, they are plain links. Under 768px wide the header hides its section links, as on the main page, so on a phone the footer's link is the way in.

When something on the main page changes what is AI or what is real, change its line on `credits.html` too. The short's lines come from its AI disclosure, `Short Assets/edit/short_v4_real_disclosure.txt`.

## The GIF

`media/gif/constellations.gif` is the course's GIF deliverable: four of Lyra's constellations (The Move to Seoul, 3AM Spirals, Calling Home More and Learning to Let Go) drawing themselves, from the film's ending. It is 800x450 at 12 fps, 52 frames in a 4.3-second loop, about 640 KB, and it loads lazily. Its sky is a frame from a Gemini Omni clip in Google Flow, recoloured in code, and its lines and names were drawn in code with Claude Code.

`media/gif/constellations-still.jpg` is the GIF's last drawn frame (frame 49 of 52; the last three dissolve back to the bare sky the loop starts on). A `<picture>` shows it in place of the GIF with Reduce Motion on, and the viewer does the same (the link's `data-still`). In the page it wears the character sheet's frame and width: up to 330px, or 250px from 1024px wide in windows 820px tall or less.

## The short

The short is "A Place in the Stars" (0:30, 9:16). Lyra's friend from the film's Day 66 table has the bad moments everyone has (a rejection email at a café, nerves on the train, a bus that doesn't wait), and after each one she puts it into Meridian wherever she is: typed in bed that night, said out loud on a busy street, typed on a bench at lunch. Every entry becomes a star, her sky fills in over the days that follow, and her constellation draws itself around her before Meridian's end card. Her voice speaks for everyone: "We all have days that go wrong. The no. The nerves. The bus that doesn't wait. Most of it never gets said to anyone. Here, it finally has a place. Every entry becomes a star. And over time, you start to see yourself."

In Watch, the phone plays it once, muted, while it's on screen, and stops on its end card (the Meridian mark, "Every entry becomes a star." and the store badges). It doesn't loop: the `<video id="short-1-media">` has no `loop` attribute, and once it has ended the page doesn't start it again on its own (scrolling back to it, closing the viewer or coming back to the tab). Its round button pauses it, and once the short has ended, the same button plays it again from the start; a reload also starts it fresh. A click on the phone opens it in the viewer with sound and controls, where it also stops on the end card. With Reduce Motion on, the phone shows the poster (her sky at 21.25 s) and waits for the button. Search `index.html` for `id="short-1-media"`.

The cut on the site is v4 with the real app cards, chosen Dec 6: `media/short.mp4` is `Short Assets/edit/short_v4_real_site.mp4` (720x1280, H.264 with AAC sound, 7.9 MB) and `media/short-poster.jpg` is `short_v4_real_poster.jpg` (the same frame as v4's). The windows inside its three Meridian cards were recorded in the real app in the Xcode Simulator. Its credits, from that cut's AI disclosure (`Short Assets/edit/short_v4_real_disclosure.txt`), are under "The short" on `credits.html`; the caption under the phone is its title and length.

To swap in a new cut:

1. Make the site copy as a 9:16 MP4 (H.264 with AAC sound, 720x1280, under 10 MB) and save it over `media/short.mp4`, with its poster frame over `media/short-poster.jpg`. The names stay the same, so the page needs no other change for the picture.
2. Update "The short" on `credits.html` from the new cut's AI disclosure, and the HTML comment above `<figure class="reel">` in `index.html`. If the title or the length changed, update `data-title`, `data-alt`, the link's `aria-label` and the caption (`.reel-note`) too. If the shots changed, update the video's `aria-label`, which describes them.
3. If the new cut changes what is real (code-drawn app screens, for example), note it on `credits.html` and in "What is AI and what is real" below.
4. Commit and push (see "Online"). The first commit after Dec 6 has to add four new files by name, since `git commit -a` leaves new files out: `git add credits.html css/credits.css media/short.mp4 media/short-poster.jpg`. Without them, the Credits links and the short would be missing online. A browser that has the old cut may keep showing it for a few minutes under the same name; Cmd+Shift+R reloads it.

The phone's screen is a little narrower than 9:16, so in place it shows about 83% of the short's width. The crop takes more from the right than the left (`.reel .phone-screen > video` in `css/site.css`), because the short keeps its cards, its star counter and its sky's names near the left edge and leaves the right edge to Reels' buttons; a centred crop cut the cards' left edges and "The Job Hunt". The viewer shows the whole frame. A new cut laid out the same way needs no change there.

To loop it instead, add `loop` to the `<video id="short-1-media">`, and the page repeats it while it's on screen, as it does the film's loop.

A second short is a copy of the whole `<figure class="reel">` with its own ids (`short-2-media`, and the toggle's `aria-controls`); the row makes room for it by itself. One that isn't cut yet can hold its slot with a still, as this one did until Dec 6: `data-placeholder` on the figure dims the still and turns the hint into an "In production" label in the film's story-card type (the first commit, 5f77c3b, has that markup).

## The features section

It is one module: the `<section id="features">` in `index.html`, `css/features.css` and `js/features.js`. Every rule in `css/features.css` is scoped to the section (its classes start with `ft-`, `gx-`, `al-`, `pt-` or `cc-`, and the Circles share demo's own classes sit under `.ft`), so its styles and the rest of the page's never touch each other; only its constellation uses the page's shared look (`.cst-*` in `css/site.css`). The script starts itself; `window.MeridianFeatures.select("ft-circles")` opens a tab from the console (`ft-sky`, `ft-lock`, `ft-patterns`, `ft-circles`).

- **The live galaxy.** `app/` holds byte-identical copies of the files the homepage serves for its galaxy (the renderer the iOS app ships, three.js, and a made-up journal's August). The frame loads once the section is within a screen of the window and Your sky is the chosen tab, and it only runs while the phone is on screen, its tab is chosen and the viewer is closed. If it can't run (no WebGL, a page opened from a file, nothing after 20 s) the phone keeps the drawn galaxy, which is the homepage's SVG number for number (credits.html describes both).
- **Motion.** The clips, the Patterns slides and the Circles share demo play only while their tab is chosen and on screen, and pause while the viewer is open; the frame's drifting stars pause while the section is off screen.
- **Without JavaScript** the tab bar hides and the four panels show one after another.
- **Short windows.** From 1024px wide the section is sized to fit the screen under the header. From 1180px wide it fits any window 830px tall or taller (at 1280px wide, 800px is enough; at 1440x800 the still layout takes one short extra stop). In shorter windows (a 1366x768 laptop, a 1280x720 projector, or a 1440x900 screen with the window not full screen) the bottom 10 to 60px of the frame runs off the screen, because the phone stops shrinking at 0.9 so its names stay readable; there PageDown takes one short extra stop to show it. From 1024 to 1179px wide the tab bar wraps under the heading, so the frame needs about 870px of height. Present full screen on the laptop.
- **Circles.** The comparison's "What you sent" and "What you see back" labels sit in a legend over the widget, so they don't cover the screens' own headers (on the homepage they sit on the screens).
- **Headings.** From 1024px every tab's heading starts at the same place in the frame, and each visual stays centred beside it, so nothing jumps as the tabs change.
- Three of the homepage's screens (`split-left`, `split-right` and `screen-insights-3`) show a first name, exactly as they do on the public homepage.

## File map

| Path | What it is |
| :---- | :---- |
| `index.html` | The page: the hero, Watch, the 3:07 AM entry, Features, the brand story and the footer, plus the viewer |
| `credits.html` | The credits page: what is AI-generated, what is the real app and what was drawn in code, piece by piece (one small script, for the way back) |
| `css/credits.css` | The credits page's own layout, after `css/site.css` |
| `css/site.css` | The page's styles. The hero, look-up and header are ported from the homepage's `galaxy.module.css` with its class names kept; the constellations and threads from `story.module.css` |
| `css/features.css` | The features section only (the homepage's `GalaxyFeatures`, `features/` and their CSS modules, ported) |
| `js/site.js` | Measures and marks: where the hero copy ends, the reveals, the threads between sections, the header's current link, the presenter keys, the muted loops (they play only on screen) and the viewer |
| `js/features.js` | The feature tabs, the live galaxy, the clips, the Patterns slides and the Circles widgets |
| `js/weighted-scroll.js` | The homepage's weighted wheel and gliding links, as a plain script with a small API (`WeightedScroll.glideTo`), which the keys use |
| `js/scroll-story.js` | The scroll story (wide screens only): each scene's motion against the scroll, the clicker's stops inside it (`window.MeridianStory.beats()`, read by `js/site.js`), and the `?calm` switch |
| `css/scroll-story.css` | The scroll story's layout (under `html.ss`, which only the story sets), plus the still layout of what v3 added: the 3:07 AM entry, the room the features' head row keeps for its constellation, and print |
| `vendor/gsap.min.js`, `vendor/ScrollTrigger.min.js` | GSAP 3.15 and its ScrollTrigger plugin, copied from the homepage's own dependency (GSAP's standard no-charge license; the license line is at the top of each file) |
| `serve.mjs` | The local server (no dependencies) |
| `.nojekyll` | Empty; tells GitHub Pages to serve the files as they are |
| `app/` | The app's galaxy renderer (`galaxy.html`, `three.min.js`, `august.json`, about 950 KB), copied from the homepage; loads only near the features |
| `art/` | The homepage's layered hero art (sky and ground, 16:9 and 9:16, AVIF and WebP), the Meridian mark at 80px (header and footer) and the favicon |
| `art/screens/` | The homepage's feature screens (App Lock, Patterns, Circles) and the six App Lock app icons, as WebP |
| `fonts/` | Bricolage Grotesque Bold, Figtree Regular, Instrument Serif Italic |
| `fonts/OFL.txt` | The fonts' license (SIL Open Font License 1.1) |
| `media/film.mp4` | The main video, with sound (1:44, 1920x1080) |
| `media/film-loop.mp4`, `media/film-poster.jpg` | The muted 3:07 AM loop and the film's poster |
| `media/film-loop-1080.mp4`, `media/film-poster-1080.jpg` | The same loop and poster at 1080p, for the scroll story, where the loop first fills the screen (cut from the film's master, frames 890 to 1126) |
| `media/entry/day67-bed.jpg` | The 3:07 AM entry's still: Lyra awake in bed on Day 67, typing on her phone (the film at 0:44.4, master frame 1066) |
| `media/entry/write.jpg`, `media/entry/saved.jpg` | The real Write screen with her entry, then Saved, as the film shows them (1:02.0 and 1:02.9, cropped to the editor) |
| `media/story/loop-148am.mp4`, `media/story/loop-148am.jpg` | The brand story's Conflict loop, scroll story only: the film's 1:48 AM shot (frames 409 to 452), steadied and played forward and back (3.6 s, silent), and its poster |
| `media/short.mp4`, `media/short-poster.jpg` | The short, A Place in the Stars (v4 with the real app cards: 0:30, 720x1280, with sound), and its poster (her sky at 21.25 s) |
| `media/short-1-placeholder.jpg` | The short's old placeholder (the film's Day 66 friends, cropped 9:16). The page no longer uses it, so it can join the v1 leftovers |
| `media/gallery/02-lyra-character-sheet.jpg` | Lyra's character sheet (Brand story, by the Who beat) |
| `media/gallery/04-day-1-the-note.jpg`, `06-day-40-call-home.jpg`, `09-day-101-gold-star.jpg` | The film's Day 1, Day 40 and Day 101 scenes (Watch): the strip shows their 480px copies (`*-480.jpg`), the viewer the full frames |
| `media/gif/constellations.gif`, `media/gif/constellations-still.jpg` | The constellations GIF and its still (Brand story, by the Outcome beat) |
| `media/features/` | The two real-app clips in the features (`stars-land.mp4`, `write-entry.mp4`) and their posters |

### Not in this folder

The PNG and JPG masters the art's AVIF and WebP copies were made from, the art coordinates (`stage.json`), the images of the cut Behind it section (the App Store page, her first entry, the midterm hero and the homepage capture) and version 1's leftovers (its other stills and GIFs and the placeholder shorts) are kept outside the published folder, next to it in the course folder in `Highlight Site v1 leftovers`, under the same paths. This folder holds only what the page uses (apart from the short's old placeholder, until it moves out), plus this README, `serve.mjs`, `.nojekyll` and the fonts' license.

## What is AI and what is real

`credits.html` says it piece by piece, and the main page links to it from the header and the footer instead of saying it beside each piece (Jeff's call, Dec 6). In short:

- **AI-generated:** every person and place in the film and in the short, made in Google Flow as Nano Banana Pro stills animated with Gemini Omni. In the film that is Lyra, her friends, her Seoul and the hill under the night sky where it ends; in the short, Lyra's friend from the film's Day 66 table, the people around her and her Seoul. The hero (Lyra, the hill and the night sky) and Lyra's character sheet are Nano Banana Pro stills, and the hero's motion is the site's own code. The voices are Gemini TTS and the music is Lyria 3.
- **From the film, on this site:** besides the loop and the three scene stills, the 3:07 AM still of Lyra in bed (the entry section) and the 1:48 AM loop of her scrolling (the story's Conflict beat, steadied and looped in code) are frames of its Gemini Omni clips, and the Write screen over the still is the film's own capture of the real app. The three stars that entry becomes are drawn in code, named and placed as the film shows them; where they land in the phone, the ripple is the app's own renderer animating an entry of its made-up journal.
- **Real:** the Meridian app screens, the live galaxy on the features phone, the two Day 67 clips (recorded in the Xcode Simulator, where Claude typed the entry one key at a time; the edit retimes the keys, and the app's own AI named two of its three stars), the App Store page in the film (from the App Store's website, with one web-only note taken out), the windows inside the short's three cards (recorded in the Xcode Simulator) and the brand system.
- **Written and built:** With Jeff, Claude Code wrote the film's Flow prompts, Lyra's voice lines, the words on its story cards and this site's headings and captions. For the short, Claude drafted the narration, the woman's entries, her made-up journal and the Flow prompts from Jeff's story. Claude Code built the edits, the story cards, the constellations and this site in code with Jeff, reusing the art and motion of Meridian's homepage, which the two built in November. The brand story is the midterm's Brand Story Summary, built from Jeff's September research.
