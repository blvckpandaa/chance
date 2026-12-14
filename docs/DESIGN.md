---
name: chance
description: Breast-cancer screening for Uzbekistan, laid out like the covered market under the Chorsu dome.
colors:
  dome: "#0f5e6e"
  dome-deep: "#0a4855"
  dome-ink: "#d9eff1"
  glaze: "#2aa3b3"
  glaze-soft: "#d3ecef"
  ground: "#eef4f3"
  stall: "#ffffff"
  line: "#d3e2e0"
  line-strong: "#b5cbc8"
  ink: "#1c2a2e"
  ink-2: "#47585c"
  ink-3: "#5f7073"
  pomegranate: "#c4314b"
  pomegranate-soft: "#f9e3e7"
  apricot: "#e8933a"
  apricot-ink: "#8f4c0c"
  apricot-soft: "#fcecd9"
  herb: "#4f8a3c"
  herb-ink: "#3a6a2b"
  herb-soft: "#e3f0dc"
  saffron: "#f2c14e"
  saffron-ink: "#4d3a08"
  plum: "#5b4a8a"
  plum-soft: "#ebe7f5"
typography:
  display:
    fontFamily: "Unbounded Variable, Golos Text Variable, sans-serif"
    fontSize: "clamp(2rem, 1.4rem + 3vw, 3.25rem)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.035em"
  numeral:
    fontFamily: "Unbounded Variable, Golos Text Variable, sans-serif"
    fontSize: "clamp(1.75rem, 1.4rem + 1.8vw, 2.5rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.035em"
  wordmark:
    fontFamily: "Unbounded Variable, Golos Text Variable, sans-serif"
    fontSize: "1.375rem"
    fontWeight: 750
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Golos Text Variable, Segoe UI, sans-serif"
    fontSize: "clamp(1.5rem, 1.2rem + 1.4vw, 2rem)"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Golos Text Variable, Segoe UI, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  subtitle:
    fontFamily: "Golos Text Variable, Segoe UI, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 650
    lineHeight: 1.2
  body:
    fontFamily: "Golos Text Variable, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Golos Text Variable, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.5
  small:
    fontFamily: "Golos Text Variable, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  mark: "3px"
  ctl-sm: "10px"
  ctl: "12px"
  tile: "14px"
  figure: "16px"
  stall: "20px"
  pill: "999px"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  base: "1rem"
  lg: "1.25rem"
  xl: "1.5rem"
  2xl: "2rem"
components:
  button-primary:
    backgroundColor: "{colors.dome}"
    textColor: "{colors.stall}"
    typography: "{typography.label}"
    rounded: "{rounded.ctl}"
    padding: "0.75rem 1.375rem"
    height: "3rem"
  button-primary-hover:
    backgroundColor: "{colors.dome-deep}"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.stall}"
    rounded: "{rounded.ctl}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.dome}"
    rounded: "{rounded.ctl}"
    padding: "0.75rem 1.375rem"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.pomegranate}"
    rounded: "{rounded.ctl}"
  button-sm:
    rounded: "{rounded.ctl-sm}"
    padding: "0.375rem 0.875rem"
    height: "2.25rem"
  input:
    backgroundColor: "{colors.stall}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.ctl}"
    padding: "0.625rem 0.875rem"
    height: "3rem"
  tile:
    backgroundColor: "{colors.stall}"
    rounded: "{rounded.tile}"
    padding: "0.75rem 1rem"
    height: "3.5rem"
  stall:
    backgroundColor: "{colors.stall}"
    rounded: "{rounded.stall}"
    padding: "1.25rem"
  next-step:
    backgroundColor: "{colors.saffron}"
    textColor: "{colors.ink}"
    rounded: "{rounded.stall}"
    padding: "1.375rem 1.25rem 1.25rem"
  next-step-urgent:
    backgroundColor: "{colors.pomegranate}"
    textColor: "{colors.stall}"
  chip-low:
    backgroundColor: "{colors.herb-soft}"
    textColor: "{colors.herb-ink}"
    rounded: "{rounded.pill}"
    padding: "0.25rem 0.75rem"
  chip-medium:
    backgroundColor: "{colors.apricot-soft}"
    textColor: "{colors.apricot-ink}"
    rounded: "{rounded.pill}"
  chip-high:
    backgroundColor: "{colors.pomegranate-soft}"
    textColor: "#9b1f36"
    rounded: "{rounded.pill}"
  chip-refer:
    backgroundColor: "{colors.plum-soft}"
    textColor: "{colors.plum}"
    rounded: "{rounded.pill}"
  rail-link-active:
    textColor: "{colors.stall}"
    rounded: "{rounded.ctl}"
    padding: "0.5rem 0.75rem"
    height: "2.75rem"
  tabbar-link-active:
    textColor: "{colors.dome}"
    typography: "{typography.small}"
    height: "4rem"
---

# Design System: chance

## Overview

**Creative North Star: "The Chorsu Dome"**

chance is the covered market under the Chorsu dome: every thing laid out on its own stall, the next step always at the centre. A deep dome teal owns the shell (the patient's curved header, the staff rail); a pale limestone ground sits underneath; white stalls with generous corners hold the goods. The produce of the market (pomegranate, apricot, herb, saffron, plum) does the state work and nothing else, so colour on a page always means something.

Hierarchy comes from scale, not decoration. Figures that matter (a risk percentage, the next appointment date, a clinic's three numbers) are set large in Unbounded; everything else is Golos Text, which carries Cyrillic and Uzbek Latin equally. Every figure is followed by what it means and what to do. Comparisons are honest: one fixed scale for every risk dial, one capacity strip for every doctor's day, one mark vocabulary for every state.

The density splits by audience. Patients get one question per screen, big tap targets (3–3.5rem), and a single saffron "next step" per view. Staff get a teal rail, tables with state marks, and compact segmented controls on the same tokens. The world refuses the pink-ribbon medical app of white cards, grey text and one pink accent.

**Key Characteristics:**
- Dome teal shell, limestone ground, white stalls; produce colours carry state only.
- Unbounded for the wordmark and display numerals; Golos Text for everything else.
- The dome dial: concentric rings comparing her 5-year risk with her age's average on a fixed 0–3% scale.
- One state-mark vocabulary: filled = done, hollow = waiting, struck = cancelled.
- Ring and dome geometry repeats: dial, journey stops, landing step rings, the header's curved edge and faint concentric pattern.

## Colors

A shaded market palette: one deep teal architecture, a limestone floor, white counters, and five produce colours that only ever speak about state.

### Primary
- **Dome Teal** (dome): the shell. Patient dome header, staff rail, primary buttons, links, the selected day, the current journey stop, confirmed capacity cells, display figures in the clinic ledger. **Dome Deep** (dome-deep) is its hover.
- **Glazed Turquoise** (glaze): the reference. The dial's inner "average" ring, the focus ring, the "now" step of the questionnaire progress, the wordmark's dot. **Glaze Soft** (glaze-soft) is the focus halo on inputs, the halo around the current mark, and the selection colour. **Dome Ink** (dome-ink) is secondary text on teal.

### Secondary (state produce)
- **Pomegranate** (pomegranate): high risk, urgent, no-show, BI-RADS needing action, errors. Soft tint behind the high chip and danger hover.
- **Apricot** (apricot): caution and waiting, as fills only (medium dial ring, booked capacity cells, hollow waiting marks). As text it becomes **Apricot Ink** (apricot-ink); apricot on white is never text.
- **Herb** (herb): done and low. Done marks, completed cells, done journey stops; **Herb Ink** for text.
- **Saffron** (saffron): the next step. The next-step card, the booking confirm bar, the rail's primary call to action and its counts. **Saffron Ink** for body text on it.
- **Plum** (plum): "see a doctor" (refer). The refer chip and the icon at the centre of a refer dial.

### Neutral
- **Limestone** (ground): page background, inset notes, figure wells, day badges, disabled input fill.
- **Stall White** (stall): every card, input, tile and table surface.
- **Line / Line Strong** (line, line-strong): dividers and table rules / input, tile and stepper borders, dial track, hollow idle marks.
- **Ink / Ink 2 / Ink 3** (ink, ink-2, ink-3): text, secondary text, tertiary text and placeholders.

### Named Rules
**The Produce Rule.** Pomegranate, apricot, herb, saffron and plum carry state, never decoration. If a produce colour appears, it answers "what state is this in?"

**The Colour-Plus-Words Rule.** A level is never colour alone: chips always carry the level's word, dials carry an aria-label and a legend, marks sit next to a status label.

**The One Saffron Rule.** Saffron marks the single next step on a view (next-step card, confirm bar, rail call to action). Two saffron surfaces compete; demote one.

## Typography

**Display Font:** Unbounded Variable (with Golos Text Variable, sans-serif)
**Body Font:** Golos Text Variable (with Segoe UI, sans-serif)

**Character:** Unbounded is the dome: wide, round and confident, used only for the wordmark and the numbers people act on. Golos Text is the market's plain speech, legible in Cyrillic and Uzbek Latin at every size.

### Hierarchy
- **Display** (Unbounded 700, clamp(2rem, 1.4rem + 3vw, 3.25rem), 1.08, -0.035em): the landing headline only, white on teal.
- **Numeral** (Unbounded 700, 1.375rem–2.75rem, ~1.05, -0.03 to -0.04em): dial centre figure (19% of dial size), next-step date, risk figures, ledger figures, day and time buttons, BI-RADS badges, code and stepper inputs.
- **Headline** (Golos 700, clamp(1.5rem, 1.2rem + 1.4vw, 2rem), 1.2, -0.01em): page h1; the dome greeting runs slightly larger (to 2.125rem).
- **Title** (Golos 700, 1.25rem): card h2 and next-step heading. Questionnaire questions use clamp(1.25rem, 1.1rem + 0.8vw, 1.5rem).
- **Subtitle** (Golos 650, 1.0625rem): h3 inside stalls, visit titles.
- **Body** (Golos 400, 1rem, 1.5): all running text; explanations cap at 40rem.
- **Label** (Golos 600, 0.9375rem): form labels, chips (650), table body, rail links (550).
- **Small** (Golos 400–600, 0.75–0.875rem): hints, table headers, tab bar labels, captions.

Tabular numerals are on for tables and `.num`. Headings use `text-wrap: balance`.

### Named Rules
**The Numbers-In-Unbounded Rule.** Unbounded is reserved for the wordmark and for figures a person acts on. Words never set in Unbounded, apart from the landing headline.

**The Meaning-After-Figure Rule.** Every display figure is followed, in Golos, by what it means and what to do next.

## Layout

The patient shell is a dome header band (teal, max 68rem inner width) whose curved bottom edge is overlapped by the first stall (`margin-top: -3.5rem` on the main column). Below 56.25rem the patient navigation is a fixed four-item bottom tab bar (4rem tall, translucent white with blur, safe-area aware); at 56.25rem and wider the same links move inline into the dome bar as pills and the home grid becomes two columns (1.15fr / 1fr: dial and next step left, results and booking right).

The staff shell is a 16rem sticky teal rail plus a work column (max 84rem, padding clamp(1rem, 3vw, 2.5rem)). Below 56.25rem the rail collapses into a top bar: wordmark, call to action and language/logout on one row, sections as a horizontally scrolling row beneath. Staff two-column layouts (1.6fr / min 19rem) stack to one column at the same breakpoint.

Breakpoints: 56.25rem (shell switch), 30rem (figure pairs and questionnaire nav stack), 22rem (dial card and risk header centre and stack). The spacing rhythm is 0.25 / 0.5 / 0.75 / 1 / 1.25 / 1.5 / 2rem; stalls pad 1.25rem, 1.5rem on wide screens; grids gap 1–1.25rem.

**The One-Question Rule.** The risk questionnaire shows one question per step (max 40rem column), a segmented progress bar above (done = dome, now = glaze, ahead = line), and Back / Next below.

## Elevation & Depth

Mostly tonal: limestone ground, white stalls, teal shell. A single soft teal-tinted lift separates stalls from the ground; nothing else floats except the tab bar's blur. Selection and borders use inset rings rather than outer shadows.

### Shadow Vocabulary
- **Stall Lift** (`box-shadow: 0 1px 2px rgb(15 94 110 / 0.06), 0 10px 28px -16px rgb(15 94 110 / 0.28)`): every stall, next-step card and landing step card. The only resting shadow.
- **Inset Ring** (`box-shadow: inset 0 0 0 1.5px <line-strong | dome>`): ghost buttons, selected tiles and time slots (plus 1px dome), hollow marks and empty capacity cells.
- **Focus Halo** (`box-shadow: 0 0 0 3px glaze-soft`): inputs on focus; keyboard focus elsewhere is a 3px glaze outline with 2px offset.

### Named Rules
**The One Lift Rule.** Only stalls lift, and they all lift the same amount. State is shown by fill and inset ring, never by raising an element.

## Shapes

Generous, market-stall curves on surfaces (20px), friendlier-than-default controls (12px), slightly rounder choice tiles and slots (14px), full pills for chips, language switches and counts. Circles carry meaning: dial rings, journey stops, state marks, landing step rings, the wordmark dot, the dome's curved edge (an ellipse 180% wide) and the faint concentric ring pattern in the header and rail (white at 4–6% opacity). Strips (capacity cells, progress segments, legend swatches) use a small 3px radius. Borders are 1.5px wherever a control is outlined.

## Components

### Buttons
Solid, calm, tactile.
- **Shape:** gently rounded (12px); small variant 10px.
- **Primary:** dome teal, white Golos 650 text, min-height 3rem, padding 0.75rem 1.375rem; icon gap 0.5rem.
- **Hover / Active:** dome-deep on hover; scale(0.98) on press; 160ms ease-out (cubic-bezier(0.16, 1, 0.3, 1)).
- **Ink:** ink fill for neutral heavy actions. **Ghost:** transparent with a 1.5px line-strong inset ring, dome text; ring turns dome on hover. On the teal hero, ghost goes white. **Danger:** transparent, pomegranate text and pale pomegranate ring; pomegranate-soft on hover.
- **Disabled:** line fill, ink-3 text, no press.

### Chips and Marks
- **Level chips:** full pills, soft produce tint with produce-ink text and the level word (low herb, medium apricot, high pomegranate, refer plum, neutral ground).
- **BI-RADS badge:** a 2rem Unbounded pill; herb/apricot tints for benign and waiting, solid pomegranate with white for urgent.
- **State marks:** 0.75rem circles. Done = herb filled; now = dome filled with glaze halo; waiting = apricot hollow ring; urgent = pomegranate filled; idle = line-strong hollow; cancelled = ink-3 ring with a diagonal strike.

### Cards / Containers
- **Stall:** white, 20px radius, Stall Lift, 1.25rem padding (1.5rem wide).
- **Next-step card:** saffron stall with the date in Unbounded, one line in saffron-ink, and a full-width primary button (auto width on desktop). Calm variant is white; urgent variant is pomegranate with white text.
- **Note:** limestone inset, 14px radius, small ink-2 text.

### Inputs / Fields
- **Style:** white, 1.5px line-strong border, 12px radius, min-height 3rem, Golos 1rem.
- **Hover / Focus:** border goes ink-3 on hover; dome border plus 3px glaze-soft halo on focus.
- **Choice tiles:** radio answers as 3.5rem tiles; selected tile gets a dome border, pale teal fill and inner ring.
- **Stepper:** minus / number / plus, 3.5rem square buttons, the number in Unbounded.
- **Error:** pomegranate text, weight 500.

### Navigation
- **Patient tab bar:** four icon-over-label links, ink-3 at rest, dome when active (icon stroke thickens to 2.25). From 56.25rem: inline pills in the dome bar, dome-ink at rest, white stall pill with dome text when active.
- **Staff rail:** teal with faint concentric rings; links dome-ink, 12px radius, white at 8% on hover, 14% and bold when active; saffron count pills; saffron call-to-action button at the top.
- **Language switch:** UZ/RU pill pair; active is white on teal, dome on light.
- **Segmented control:** white track with a 1px line ring; the pressed segment is dome.

### The Dome Dial (signature)
The dome seen from above. Outer ring (stroke 13 of 120) is her own 5-year risk, coloured by level (herb, apricot, pomegranate; line-strong for refer or none). Inner ring (stroke 8) is the average for her age, always glaze. Both draw on one fixed 0–3% scale so any two dials compare honestly; 3% and above fill the ring; a non-zero value shows at least a 2% sliver. The centre shows the figure in Unbounded, or a plum doctor-visit icon for refer and a question icon when empty. Size via `--dial` (9rem, 11rem from 56.25rem). One draw animation on mount, 1100ms ease-out, inner ring 120ms behind. A legend with short bars sits beside it.

### Journey Strip
Four stops on a line: done stops herb-filled, current dome-filled with a glaze halo, future hollow; labels under each.

### Capacity Strip (staff schedule)
A doctor's day as a row of equal 0.75rem cells: empty = hollow ring, booked = apricot, confirmed = dome, completed = herb, no-show = pomegranate, cancelled = hatched. Paired with a "busy of total" count.

### Booking
Horizontal day buttons (4.5rem, Unbounded day number; selected = dome fill) above a grid of time slots (Unbounded time; selected = dome ring and pale teal fill), then a saffron confirm bar.

### Icons
One inline stroke set: 24px grid, 1.75 stroke, round caps and joins, `currentColor`, 1.375rem default.

## Do's and Don'ts

### Do:
- **Do** put the shell in dome teal and every unit of content on a white stall over limestone.
- **Do** use produce colours only for state, and always with words (chip text, status label, legend, aria-label).
- **Do** draw every risk on the dial's fixed 0–3% scale, with the glaze average ring beside it.
- **Do** use the mark vocabulary for any status: filled = done, hollow = waiting, struck = cancelled.
- **Do** set the numbers people act on in Unbounded 700, followed by one Golos sentence of meaning.
- **Do** keep patient tap targets at 3rem minimum (choice tiles and slots 3.5rem) and one question per step.
- **Do** write Uzbek dates with the spelled-out month and weekday names in `format.ts` ("14-dekabr, 2026"); browsers lack Uzbek calendar data and print "2026 M12 14".
- **Do** respect reduced motion: all animation and transition is removed under `prefers-reduced-motion: reduce`.

### Don't:
- **Don't** build the pink-ribbon medical app: white cards on white, grey text and one pink accent.
- **Don't** use apricot as text on white; use apricot-ink.
- **Don't** rescale a dial to its own data or add a second risk scale.
- **Don't** add resting shadows beyond the Stall Lift, or lift elements to show state.
- **Don't** set body words in Unbounded or numbers that matter in anything else.
- **Don't** place more than one saffron next-step surface on a view.
