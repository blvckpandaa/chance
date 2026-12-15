---
name: chance
description: Breast screening in Uzbekistan with the crowned Chance ribbon, a pink tulip, plum headings and rose actions on light backgrounds.
colors:
  ribbon: "#f65275"
  action: "#cf1457"
  action-hover: "#a80e47"
  blush: "#fff0f5"
  blush-line: "#ecbcd0"
  plum: "#311433"
  lavender: "#ede8fd"
  lilac: "#f5f2ff"
  paper: "#fffafb"
  ground: "#f6f2f8"
  surface: "#fff"
  line: "#eadfe8"
  line-strong: "#927f97"
  ink: "#30152e"
  ink-2: "#59445c"
  ink-3: "#6a5871"
  positive: "#158269"
  positive-ink: "#10644f"
  positive-soft: "#e5f7f0"
  pending: "#7351bd"
  pending-ink: "#59389c"
  pending-soft: "#f1ecff"
  critical: "#b51a3a"
  critical-soft: "#ffe8ee"
  consult: "#4259a5"
  consult-soft: "#eaf0ff"
  logo-ink: "#11111f"
  staff-active: "#492956"
typography:
  display:
    fontFamily: "Unbounded Variable, Onest Variable, sans-serif"
    fontSize: "clamp(3.125rem, 5.97vw, 5.5rem)"
    fontWeight: 640
    lineHeight: 0.99
    letterSpacing: "-0.029em"
  display-uz:
    fontFamily: "Unbounded Variable, Onest Variable, sans-serif"
    fontSize: "clamp(2.625rem, 5.15vw, 4.75rem)"
    fontWeight: 640
    lineHeight: 0.99
    letterSpacing: "-0.029em"
  numeral:
    fontFamily: "Unbounded Variable, Onest Variable, sans-serif"
    fontSize: "clamp(1.4375rem, 6.75vw, 2.25rem)"
    fontWeight: 600
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  date:
    fontFamily: "Unbounded Variable, Onest Variable, sans-serif"
    fontSize: "clamp(1.625rem, 1.4rem + 1.8vw, 2.25rem)"
    fontWeight: 570
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  visit:
    fontFamily: "Unbounded Variable, Onest Variable, sans-serif"
    fontSize: "clamp(1.3125rem, 2.3vw, 1.75rem)"
    fontWeight: 555
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  ledger:
    fontFamily: "Unbounded Variable, Onest Variable, sans-serif"
    fontSize: "clamp(2rem, 1.6rem + 1.6vw, 2.75rem)"
    fontWeight: 570
    lineHeight: 1
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Unbounded Variable, Onest Variable, sans-serif"
    fontSize: "clamp(1.625rem, 1.25rem + 1vw, 2rem)"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Unbounded Variable, Onest Variable, sans-serif"
    fontSize: "1.175rem"
    fontWeight: 565
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  subtitle:
    fontFamily: "Unbounded Variable, Onest Variable, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 545
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  choice:
    fontFamily: "Onest Variable, Segoe UI, sans-serif"
    fontSize: "clamp(1.0625rem, 1.63vw, 1.3125rem)"
    fontWeight: 665
    lineHeight: 1.35
    letterSpacing: "-0.03em"
  body:
    fontFamily: "Onest Variable, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 450
    lineHeight: 1.45
    letterSpacing: "-0.015em"
  label:
    fontFamily: "Onest Variable, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.45
    letterSpacing: "-0.015em"
  small:
    fontFamily: "Onest Variable, Segoe UI, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 450
    lineHeight: 1.45
    letterSpacing: "-0.015em"
  button:
    fontFamily: "Onest Variable, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 570
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  button-quiet:
    fontFamily: "Onest Variable, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 550
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  field:
    fontFamily: "Onest Variable, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.4
  chip:
    fontFamily: "Onest Variable, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  tab-active:
    fontFamily: "Onest Variable, Segoe UI, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.015em"
rounded:
  mark: "3px"
  inset: "12px"
  ctl: "14px"
  row: "1rem"
  choice: "1.25rem"
  panel: "22px"
  visit: "1.5rem"
  auth: "1.75rem"
  capsule: "2rem"
  pill: "999px"
spacing:
  xs: "0.25rem"
  sm: "0.5rem"
  md: "0.75rem"
  base: "1rem"
  lg: "1.25rem"
  xl: "1.5rem"
  2xl: "2rem"
  gutter: "clamp(1rem, 5vw, 4.5rem)"
components:
  button-primary:
    backgroundColor: "{colors.action}"
    textColor: "{colors.surface}"
    typography: "{typography.button}"
    rounded: "{rounded.capsule}"
    padding: "0.75rem 1.375rem"
    height: "3rem"
  button-staff:
    backgroundColor: "{colors.plum}"
    textColor: "{colors.surface}"
    typography: "{typography.button}"
    rounded: "{rounded.capsule}"
    padding: "0.75rem 1.375rem"
    height: "3rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.capsule}"
    padding: "0.75rem 1.375rem"
    height: "3rem"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.critical}"
    typography: "{typography.button}"
    rounded: "{rounded.capsule}"
    padding: "0.75rem 1.375rem"
    height: "3rem"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    typography: "{typography.button-quiet}"
    rounded: "{rounded.capsule}"
    padding: "0.75rem 1.375rem"
    height: "3rem"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
    textColor: "{colors.surface}"
  button-primary-disabled:
    backgroundColor: "{colors.line}"
    textColor: "{colors.ink-2}"
  button-sm:
    rounded: "{rounded.capsule}"
    padding: "0.375rem 0.875rem"
    height: "2.25rem"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.field}"
    rounded: "{rounded.ctl}"
    padding: "0.625rem 0.875rem"
    height: "3rem"
  tile:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.ctl}"
    padding: "0.75rem 1rem"
    height: "3.5rem"
  tile-selected:
    backgroundColor: "{colors.blush}"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "{spacing.lg}"
  start-choice:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.choice}"
    padding: "1rem clamp(1rem, 1.78vw, 1.4375rem)"
    height: "5.875rem"
  next-step:
    backgroundColor: "{colors.blush}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "1.375rem 1.25rem"
  next-step-home:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.visit}"
  booked-visit:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.visit}"
    padding: "1.1875rem 1.3125rem 1.3125rem"
  risk-value:
    textColor: "{colors.ink}"
    typography: "{typography.numeral}"
  risk-average:
    textColor: "{colors.ink-2}"
    typography: "{typography.numeral}"
  chip-low:
    backgroundColor: "{colors.positive-soft}"
    textColor: "{colors.positive-ink}"
    typography: "{typography.chip}"
    rounded: "{rounded.pill}"
    padding: "0.25rem 0.75rem"
  chip-medium:
    backgroundColor: "{colors.pending-soft}"
    textColor: "{colors.pending-ink}"
    typography: "{typography.chip}"
    rounded: "{rounded.pill}"
    padding: "0.25rem 0.75rem"
  chip-high:
    backgroundColor: "{colors.critical-soft}"
    textColor: "{colors.critical}"
    typography: "{typography.chip}"
    rounded: "{rounded.pill}"
    padding: "0.25rem 0.75rem"
  chip-refer:
    backgroundColor: "{colors.consult-soft}"
    textColor: "{colors.consult}"
    typography: "{typography.chip}"
    rounded: "{rounded.pill}"
    padding: "0.25rem 0.75rem"
  staff-link-active:
    backgroundColor: "{colors.lavender}"
    textColor: "{colors.staff-active}"
    rounded: "{rounded.capsule}"
    padding: "0.625rem 1rem"
    height: "2.75rem"
  tabbar-link-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.action}"
    typography: "{typography.tab-active}"
    padding: "0.375rem 0.125rem"
    height: "4.125rem"
  tabbar-link-active-wide:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.capsule}"
    padding: "0.5rem 0.75rem"
    height: "2.875rem"
  slot-selected:
    backgroundColor: "{colors.blush}"
    textColor: "{colors.ink}"
    rounded: "{rounded.row}"
    padding: "0.625rem 0.9375rem"
    height: "4.9375rem"
---

# Design System: Chance

## Overview

**Creative North Star: "The Pink Tulip"**

A woman in a pink embroidered dress leans towards a tulip. The grain of the portrait, the curve of the flower and the open lavender background give Chance a recognisable welcome. The same flower appears beside the patient's name when she returns.

The largest words ask a question or name the next step. White panels keep the answer close to its action. A patient can read the date of a visit, check the clinic and open the booking in one place. Fine lines connect the steps still to come.

Clinical work uses the same plum headings and rounded controls at a higher density. A white header leaves the full width below for a list of visits, a study or a clinic's figures. Staff can scan the times down one column while keeping the selected visit in view.

**Key Characteristics:**
- The crowned pink ribbon and original Chance lettering sit on a light background.
- The welcome and sign-in screens share a portrait. The patient greeting uses a crop of its tulip.
- Unbounded sets questions, headings and key figures. Onest sets instructions, labels and tables.
- A rose action, a bold date or a selected row draws attention to the next decision.
- Rounded white panels overlap the lavender patient header or sit directly on the pale lilac staff page.

## Colors

### Primary
- **Ribbon pink** colours the logo ribbon, the current stage of the care journey and the current question in the assessment.
- **Action rose** marks links, patient actions, selected days and keyboard focus. **Deep rose** darkens the action on hover.
- **Plum** fills the public sign-in link and most staff actions. The main action for a selected appointment remains rose.
- **Blush** fills selected answers, selected times and the doctor's selected row. **Blush line** outlines recommendations, booking confirmations and destructive controls.

### Secondary (status)
- **Green** pairs a completed state or low risk with dark green text on mint.
- **Violet** marks waiting and medium risk. Its dark and light variants form the medium risk label.
- **Crimson** identifies errors, high risk and urgent report categories. Use a pale crimson background for a risk label and solid crimson for an urgent BI-RADS badge.
- **Blue** identifies a consultation recommendation. The icon and the text label share this colour on a pale blue or white surface.

### Neutral
- **Lavender** joins the public header to the illustration and the patient header to the greeting. It also highlights the current staff section and selected clinic.
- **Lilac** fills the staff workspace. **Paper** gives patient pages and the public example a faint pink tint. **White** fills panels, fields and the staff header.
- **Ground** fills inset notes, inactive controls and grey icon discs. Use the **divider** between rows and the **strong line** around editable fields.
- **Ink** is the dark plum of headings, text and pressed filters. **Secondary ink** carries explanations and the comparison figure. **Muted ink** carries supporting details. The crown and vector lettering retain their original **logo ink**.

### Named Rules
**The Two Pinks Rule.** Keep the brighter pink for the ribbon and progress. Use the deeper action rose for readable links, patient buttons and focus outlines.

**The Status Label Rule.** Pair each status colour with words, a labelled row or a legend that explains its meaning.

## Typography

Unbounded Variable gives short headings and numbers their wide, rounded forms. It falls back to Onest Variable, then sans-serif. Onest Variable carries longer text in Russian and Uzbek Latin, with Segoe UI and sans-serif as fallbacks.

### Hierarchy
- **Display** sets the welcome question (640). A smaller size range keeps the longer Uzbek wording beside the portrait. On phones the question uses a tighter line height (1.06) and a maximum size of 2.75rem in Russian or 2.0625rem in Uzbek.
- **Headline** introduces a page (600). A greeting uses a lighter weight (570) and leaves space for the flower. Public section headings use a slightly heavier weight (610).
- **Title and subtitle** identify a panel and its subsections (565 and 545). Give the one question on a questionnaire page more room (1.25–1.5rem).
- **Numerals** align in tables, dates, times and risk comparisons. A booked visit uses the date as its heading (555). Larger screening dates and clinic figures use a slightly stronger weight (570).
- **Body** uses Onest with a relaxed line height (1.45). Risk explanations span up to 40rem. Hints and secondary details use the small size.
- **Labels** name fields (600). Buttons use a medium weight (570), while short task titles and risk labels stand out in a heavier weight (665 and 650).

### Named Rules
**The Wordmark Rule.** Use the supplied vector ribbon and lettering together in headers. Preserve their proportions as the header narrows.

**The Comparison Rule.** Give the patient estimate and age average equal type size. Label each value directly and explain the comparison below when available.

## Layout

### Welcome and sign-in
On a wide screen the portrait sits against the lower left edge. The question and three stacked links occupy the right half. The public header stays above them as the page scrolls. Its section links collapse into a menu at 64rem. At 48rem and below, the portrait and question share a row (46% and 54%). The introduction and links span both columns beneath them.

The remaining public sections and sign-in area centre within 74rem. The three-step example keeps enough height for its tallest state on desktop. On phones the interactive example comes before its explanation. The sign-in form and portrait share two equal columns on desktop. On phones the form comes first.

### Patient account
The centred patient area spans up to 70rem. Lavender extends behind the first 3.125rem of content. From 60rem, the home and visits pages use two equal columns. On the home page the next step and vertical plan sit on the left, with reports, risk and the journey on the right. In one column the plan comes first. Keep the questionnaire and risk detail within 42rem.

On smaller screens leave space under the content for the fixed tabs (6.5rem plus the device safe area). Public and patient gutters scale from 1rem to 4.5rem. Most panel grids use a 1.25rem gap. At 30rem the home grid closes to 1rem and the questionnaire places Next above Back. At 23rem standard panels reduce their padding to 1rem.

### Staff workspace
The staff bar and main content share a maximum width of 90rem. The usual two columns stack at 70rem. Staff navigation wraps below the logo at 67rem. At 48rem patient directory rows become labelled groups. At 40rem multiple staff links form a two-column grid.

The daily schedule has its own breakpoint. The list takes the wider column (1.4fr) beside a sticky details panel (1fr). At 55rem and below the details move under the list. Up to six entries expand to fit wrapped names. Longer lists scroll within the height of six standard rows. At 40rem and below the rows become more compact and the day picker spans the width below the title and add button.

## Elevation & Depth

The first patient panel overlaps the change from lavender to paper. The tulip stem disappears behind its edge. A fine outline separates white panels from paper, while white staff panels stand out against lilac by colour alone.

### Shadow Vocabulary
- **Task link** lifts slightly on hover or keyboard focus (2px) with a diffuse plum shadow. The arrow moves forward on hover.
- **Public example** has a soft rose shadow beneath the interactive area. **Menus** cast a deeper shadow over the page.
- **Inset outlines** define outlined actions, selected answers and selected times. The default keyboard outline uses action rose (3px with a 3px offset). A focused text field has a rose border and a blush halo (3px).

### Named Rules
**The Selection Rule.** Keep patient and staff panels flat. Show selection with a change of fill, border or control state.

## Shapes

Use gently rounded corners for controls and answer tiles (14px), softer corners for daily schedule rows (1rem) and larger curves for white panels (22px). The first patient card (1.5rem) and sign-in form (1.75rem) have more room at the corners. Buttons and navigation selections have rounded ends. Fine lines connect circular steps, while arrows, account initials and task icons sit in discs.

## Components

### Buttons
- **Primary** places white text on rose. The dark variant uses plum for sign-in and routine staff actions. The main appointment action spans the details panel. Button and field heights in the tokens are minimums.
- **Hover and press** deepen both solid fills to dark rose and scale a pressed button to 0.98. The transition lasts 160ms. A disabled primary uses the divider fill and secondary ink.
- **Ghost** pairs ink with a fine inset outline. Hover adds blush and a rose outline. **Danger** pairs crimson with a blush outline and a pale crimson hover fill.
- **Quiet** uses secondary ink on a transparent surface for a lower-priority action such as cancelling a visit from the schedule. Compact controls use smaller text (0.875rem).

### Task links
Each white link pairs a tinted icon disc with a bold title, a short explanation and a round arrow. The heart, calendar and file distinguish assessment, booking and results. The first arrow starts rose. The others turn rose on hover or focus. The links enter in order when motion is enabled. Keep the chosen task visible through sign-in.

### Chips and marks
- **Level chips** pair each localised risk level with its tint. BI-RADS categories 1 and 2 use green, 0 and 3 use violet, and 4–6 use white on crimson.
- **Status marks** sit beside the status text. For visits, green means complete, a rose centre with a blush ring means confirmed, hollow violet means waiting, crimson means missed, hollow grey means free and a diagonal strike means cancelled.

### Cards / Containers
- **Panel** uses a white surface with a thin border on patient pages. Standard padding increases to 1.5rem from 60rem. Staff panels keep the same shape with a transparent border.
- **Next step** puts a reason and action together. On patient home the panel is white. An open follow-up takes priority, and the associated report leads the information column. Recommendations elsewhere and the booking confirmation use blush.
- **Booked visit** starts with a check or clock beside the status. A large date and time, clinic details and a full-width rose action follow.
- **Notes** sit on a tinted inset. The demo notice identifies fictional data near the heading or beneath the plan when an appointment leads the page.

### Inputs / Fields
White fields use a strong border (1.5px) that darkens on hover and changes to rose on focus over 140ms. Disabled inputs have a grey fill and muted text. Errors use crimson text.

Show one assessment question with a count and segmented progress. Completed segments use ink, the current segment uses ribbon pink and future segments use the divider. The whole answer tile is a target. A checked radio gains a blush tile with a rose outline. The number stepper places a centred Unbounded numeral between two square buttons.

### Navigation
- **Patient tabs** place icons above four labels on phones. The active tab uses rose and a thicker stroke (2.25). From 60rem the tabs sit inside the lavender header with icons beside labels and a white background behind the active tab.
- **Staff navigation** puts links across a white header. Lavender identifies the current section. Blush badges show queue counts. A circular upload link, language selector and account menu sit at the right when available.
- **Language and account menus** open beneath their triggers. The selected language uses white on ink. Schedule filters also show the pressed state with white on ink.

### Care plan and journey
The vertical plan links the assessment, visit and report. Add a follow-up row when one is open. A fine line joins the icon discs. Current steps use pink, completed or linked steps use pale violet and an unavailable report uses grey. Only links have a trailing chevron.

The separate journey shows four labelled stages on a horizontal line. Completed stops are solid green. The current stop has a ribbon pink centre, white gap and pink outline. Future stops are hollow.

### Risk summary
Place the five-year heading and level chip above two labelled columns. The patient's percentage appears in ink and the age average in secondary ink, separated by a fine vertical line. Keep the pair together on phones. Show lifetime risk separately in the detail view. A referral or an empty assessment replaces the percentages with a blue icon and an explanation or level label.

### Daily schedule
Place counted filters for all visits, pending confirmations and free times above the day list. Align each time with initials or a clock, a name or free-slot label, the status and a chevron. Highlight the selected row in blush. The details panel repeats the date and time above the relevant actions. Give the patient record a separate link below when available.

### Clinic and platform administration
Align large figures in one column with their labels and supporting counts beside them. Thin rules separate rows. A segmented risk bar has a labelled legend with counts. Clinic staff see the doctor list and form alongside statistics. Platform administrators select a clinic from a narrower list, with lavender behind the selected clinic.

### Booking
A scrollable row of days sits above a flexible time grid. The selected day uses white on rose. The selected time uses a rose border and blush fill. Repeat the booking details above the confirmation button.

### Icons and artwork
Use inline SVG icons on a 24px grid with round caps and joins, a 1.75 stroke and `currentColor`. Standard icons measure 1.375rem. The header pairs `favicon.svg` and `chance.svg`. Use the two responsive tulip assets for the full portrait and the smaller source for the cropped flower. The consultation illustration accompanies the explanation of the doctor's report.

## Do's and Don'ts

### Do
- **Do** keep the crowned ribbon and original lettering on a light background.
- **Do** keep the next action close to the date, status or report that explains it.
- **Do** label risk values and give each status mark or distribution a text equivalent.
- **Do** let Russian and Uzbek labels wrap and use localised dates and times.
- **Do** give standard patient actions at least 3rem of height and assessment answers and time slots at least 3.5rem.
- **Do** remove animations and transitions when the user requests reduced motion.

### Don't
- **Don't** use yellow in the interface or the logo.
- **Don't** turn page backgrounds or navigation bars dark.
- **Don't** typeset the Chance lettering with a UI font.
- **Don't** use bright ribbon pink for small text links or primary button fills.
- **Don't** show a risk percentage for a referral or present the estimate as a diagnosis.
- **Don't** replace the selected appointment's status text with a colour alone.
