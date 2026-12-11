---
name: lun3cy-portfolio
description: "Build or adapt a complete personal portfolio in the LuN3cy design style with a compact centered homepage, featured frames and project cards, articles, experience, contact, split previews and bottom navigation. Use the recipient's own content and configurable theme; includes a standalone runnable starter and optional music controls."
metadata:
  version: "1.0.4"
---

# lun3cy design

Build the recipient's own website with the supplied page layouts and interaction system. This package is self-contained: do not clone the author's website, fetch their assets, or reuse their biography, projects, articles, logo, contact details or music. The default showcase is branded lun3cy design; its projects and experiences are explicitly fictional examples.

## Start

For a new site, use the complete [starter](assets/starter/index.html), not a new interpretation of a screenshot. Resolve this skill's actual installation directory, then run:

```sh
node "<skill-directory>/scripts/create-site.mjs" --output "<new-site-directory>"
```

The output must be new or empty; the script refuses to overwrite an existing site. An optional `--content <json-file>` replaces the example configuration. The equivalent manual path is to copy `assets/starter/` in full, including its local media and licenses. Serve the result over HTTP; opening index.html with file:// cannot load its modules and JSON reliably.

For an existing website, port the same page contracts into its existing framework, retaining its authored content and content workflow. Do not replace its project with the static starter. Installation alone does not authorize publishing.

Use [the customization guide](references/customization.md) for the data map and authoring examples. Change content in `content.json`; change approved design tokens in `customize.css`. Keep the layout components and interactions stable unless the recipient explicitly requests a redesign. Missing personal content stays empty or is marked as sample content; do not invent their employment, awards or project outcomes.

## Fixed page contracts

- **Home and work are one continuous page.** A short central motto, four frameless discovery entries, a compact featured rail, then the archive. Work navigation goes to the archive; scrolling back reveals the same hero. Header wordmark uses the recipient's name or supplied logo. Respect wordmarkCase; the default lun3cy design showcase preserves its lowercase branding. Do not add another large central name, editorial preambles or decorative taglines.
- **Four discovery entries.** Media, design, development and articles by default. Keep square touch areas without rectangular fills or borders. Hover and keyboard focus lift and shrink the icon slightly, turn it green and replace its sans-serif label with a short upright serif hint. Retain visible category names for touch users. The media entry can combine photo/film while the archive keeps separate filters.
- **Featured work.** Editorially selected by data, never fabricated rankings. Use landscape artwork frames with a solid white information inset, including in dark mode. Never make that inset translucent. The desktop strip is compact; the default phone frame is 176px high with the white inset on the right. The rail scrolls horizontally only; vertical gestures can continue scrolling the page. Keep real author-supplied cover composition; do not substitute a gallery crop. One outer rounded clip owns the silhouette, with hover zoom inside it and an inset focus ring. Below the rail use one long current chip and dots for other pages, plus reachable previous/next arrows. No autoplay or oscillating selection during smooth scroll.
- **Archive.** Three columns on desktop, one on phones; aligned 4:3 media frames, title, category and concise summary. No decorative rules at the card bottom. Filtering and transparent search update immediately. Honor coverFit:contain where the author designed a complete cover. Tiny vector icons remain vectors; never enlarge an em-sized bitmap export.
- **Articles.** A category sidebar on desktop and a vertical thumbnail list with date sorting on the right. On phones categories become a horizontally swipeable row without a visible bottom scrollbar. Keep category selection and ordering usable by keyboard; do not turn articles into another undifferentiated project grid. The starter can render local article files as well as external links.
- **Experience.** A chronological, grouped timeline with institution, role, dates and short description. Optional honors expand in place. Show only the recipient's real information in a customized site; an empty timeline has an honest empty state.
- **Contact.** A clear heading, a modest upright serif email beside a sans-serif label, location, and configured social links: one row on desktop, a two-column grid on phones with larger28px icons and16px labels. The email itself is mailto; do not add redundant email/copy-email tiles. Preserve recognizable platform hover/focus colors. Footer contains the recipient's wordmark and year.

## Shared visual rules

Default to near-white, near-black, quiet gray and a small green accent. Use the semantic tokens in customize.css for custom colors and dimensions instead of changing many selectors. Preserve contrast in both themes. Sans-serif carries interface labels and primary information; serif is a restrained partner for motto accents, hover hints and email, not a standalone heading system. The starter self-hosts Google Sans for Latin UI text and the wordmark. Keep upright serif accents for the motto, discovery hints and email in both languages. It includes small Noto Serif SC accent subsets and uses system Chinese fonts for broader character coverage. Use customize.css to configure font stacks.

Use one quiet rounded edge per surface, especially in dark mode. Avoid bright fallback art under loaded covers, stacked translucent borders, inset white highlights or halos around flat cards. Cards use opaque surfaces; light glass is reserved for floating controls. Keep rounded clips stable at fractional widths rather than applying global GPU transforms to mask artifacts. Cached/fast images should appear sharp directly; a genuine slow image may use a small fixed-size mosaic fading into a sharp image, without full-image blur/zoom on refresh. Do not add a fake loading delay.

Keep the first screen compact enough to reveal selected work and the start of the archive on a typical laptop. Maintain the established alignment and proportions; do not fill a tall viewport with empty hero space.

## Navigation, theme and optional music

Use the short EN / 中 language switch and theme toggle. The default showcase has a green Skill action linking to the bundled local skill.html guide. Recipients can replace headerAction or omit it to restore Contact → contact; do not hardcode the showcase brand into the layout. The default theme follows local time (dark 18:30–06:00); a manual selection overrides it until the next period. Localized strings are data, not duplicated layouts.

The bottom down cue expands into four navigation tabs with a sliding selected pill. Back to top always scrolls the current page; only the wordmark returns home. Use a vertical up arrow without its own fill or divider. Keep actual touch targets at least44px. Work and Home must not run a whole-page transition between their anchors.

With music enabled, **phones use one shared bottom dock**: navigation on the left and music at the right, with its invitation above the dock and horizontally centered on phones. The default expanded width is min(360px,100vw -24px), compact width116px. In the compact two-icon state, center the expanded player as well; when the navigation row expands, align the player to its music slot. Animate shell position with shell size so closing returns to the same icon. The PC navigation remains550px and the music control stays independently at the lower right. The same audio element and player shell persist across pages and breakpoints. Only the dock width grows; keep navigation items at their final widths and reveal them through the opening frame, avoiding cramped intermediate text.

Music is optional via configuration. The bundled short audio is an original synthesized demonstration, not the author's playlist. Keep one shell that morphs from its48px button into a player at the same bottom-right anchor, without separately scaling/translating its contents. Never autoplay. A small invitation may appear once per visit; keep 👋, compact rectangular PC accept/decline buttons, and a separate X plus native slide-to-play on phones. As the thumb approaches, letters progressively blur; passing letters hides them; reversing restores them. Short/cancelled swipes reset; deliberate end-and-release or keyboard confirmation starts playback. Pause background music on video play. Keep controls functional when invitation is disabled, and remove the complete music slot when music.enabled is false.

Page transitions are subtle blur-to-clear, immediate in semantic state, and optional when the browser lacks View Transitions. Persistent docks/music own snapshots above the page; new/old blending must not allow content to paint through controls. Clip a glass island's own surface, not an expanded player outside it. Handle expected rejection of all native transition promises. If capture stalls, apply the action once and skip only its animation; a new action must first flush any earlier pending action so a language change and route change both take effect. Respect prefers-reduced-motion in CSS and JS scrolling. Preserve an existing project's elastic scrollbar algorithm when adapting it; the dependency-free starter uses a thin native scrollbar rather than claiming to include that custom algorithm.

## Project preview

Open the selected project immediately in a fixed rounded native dialog, with no full-screen waiting stage or full-width header. Move visible surrounding components out of view, keep the background unchanged without a gray veil, and reverse their motion on close. Lock the page, then restore its exact scroll position and trigger focus. Escape and an inside upper-right44px X close it. Reserve64px above the pane sharing that corner so the close button and scrollbar never collide. There is no dividing line between panes.

Desktop is approximately7:3 media/information; phones stack media above information. Only information independently scrolls. Video, gallery and demo stages fit the media pane without an outer scrollbar. Video does not autoplay and keeps native controls/fullscreen. A demo iframe mounts automatically with a local loading placeholder and original link; a load event does not prove a third-party app works. Never add a second Load demo gate.

Galleries show one image at a time, contain portrait/landscape images in the same constant-height frame, provide44px prev/next controls and an exact1/N count. Render one clickable marker for every image, including the active long chip, not a seven-marker window. Support Left/Right/Home/End and a deliberate horizontal pointer swipe, one image per gesture, with the same380ms blur-to-clear motion on desktop and phone. Start that motion when the selected image is ready, not when its request begins; otherwise slower images can miss the entire effect. Preserve native vertical pan and pinch; suppress the synthetic click after a swipe so it does not accidentally open a lightbox. Do not animate the first gallery image or image loading as if it were a user switch; reduced motion is immediate. No slideshow autoplay. The starter has no additional full-image lightbox; preserve one if the recipient's existing app already has it. Choose one primary media mode: valid video, demo, gallery, then cover.

## Finish and handoff

Run `node validate-content.mjs content.json` in the generated site to check content, stable IDs, references and local assets. Do not treat text as HTML or allow javascript:/file:/data: URLs. Keep relative assets portable to a deployment subdirectory; external demos and links must use real web URLs.

Validate the actual generated artifact at desktop and phone widths: four pages, work/home continuity, category/filter/sort, custom logo/name/theme, empty content, preview open/close/focus, all gallery dots, optional music on/off and audio continuity, navigation, English, dark mode and reduced motion. Report what was actually tested. For third-party media, distinguish an iframe load from playback or application readiness.

Deliver the runnable local preview and the small standalone skill package, explaining where the recipient edits content and theme. Do not publish, install into unrelated tools, or copy the original website repository without a separate request. Preserve [the Lucide license](assets/starter/LUCIDE-LICENSE.txt) for the included icon paths.
