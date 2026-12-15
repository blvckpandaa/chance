---
name: chance
description: Breast cancer screening in Uzbekistan, with the Chance ribbon, dark lettering and rose actions on light backgrounds.
colors:
  ribbon: "#f65275"
  action: "#cc244f"
  action-hover: "#ad143e"
  blush: "#fff0f4"
  blush-line: "#f7bdcc"
  ground: "#f8f8fb"
  surface: "#fff"
  line: "#e4e3eb"
  line-strong: "#918e9f"
  ink: "#11111f"
  ink-2: "#4e4d60"
  ink-3: "#69677b"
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
typography:
  display:
    fontFamily: "Manrope Variable, Golos Text Variable, sans-serif"
    fontSize: "clamp(2.125rem, 4.25vw, 3.625rem)"
    fontWeight: 800
    lineHeight: 1.09
    letterSpacing: "-0.038em"
  numeral:
    fontFamily: "Manrope Variable, Golos Text Variable, sans-serif"
    fontSize: "clamp(1.75rem, 7.75vw, 2.75rem)"
    fontWeight: 780
    lineHeight: 1.1
    letterSpacing: "-0.035em"
  date:
    fontFamily: "Manrope Variable, Golos Text Variable, sans-serif"
    fontSize: "clamp(1.625rem, 1.4rem + 1.8vw, 2.25rem)"
    fontWeight: 760
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  ledger:
    fontFamily: "Manrope Variable, Golos Text Variable, sans-serif"
    fontSize: "clamp(2rem, 1.6rem + 1.6vw, 2.75rem)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Manrope Variable, Golos Text Variable, sans-serif"
    fontSize: "clamp(1.625rem, 1.3rem + 1.4vw, 2.25rem)"
    fontWeight: 800
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Manrope Variable, Golos Text Variable, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 760
    lineHeight: 1.2
    letterSpacing: "-0.025em"
  subtitle:
    fontFamily: "Manrope Variable, Golos Text Variable, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 730
    lineHeight: 1.2
    letterSpacing: "-0.025em"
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
  button:
    fontFamily: "Golos Text Variable, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 650
    lineHeight: 1.2
  field:
    fontFamily: "Golos Text Variable, Segoe UI, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.4
  chip:
    fontFamily: "Golos Text Variable, Segoe UI, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 650
    lineHeight: 1.25
  tab-active:
    fontFamily: "Golos Text Variable, Segoe UI, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 680
    lineHeight: 1.15
rounded:
  mark: "3px"
  ctl-sm: "10px"
  ctl: "12px"
  tile: "14px"
  panel: "16px"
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
    rounded: "{rounded.ctl}"
    padding: "0.75rem 1.375rem"
    height: "3rem"
  button-primary-hover:
    backgroundColor: "{colors.action-hover}"
  button-quiet:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.ctl-sm}"
    padding: "0.375rem 0.875rem"
    height: "2.25rem"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.ctl}"
    padding: "0.75rem 1.375rem"
    height: "3rem"
  button-danger:
    backgroundColor: "transparent"
    textColor: "{colors.critical}"
    typography: "{typography.button}"
    rounded: "{rounded.ctl}"
    padding: "0.75rem 1.375rem"
    height: "3rem"
  button-sm:
    rounded: "{rounded.ctl-sm}"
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
    rounded: "{rounded.tile}"
    padding: "0.75rem 1rem"
    height: "3.5rem"
  tile-selected:
    backgroundColor: "{colors.blush}"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "{spacing.lg}"
  next-step:
    backgroundColor: "{colors.blush}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "1.375rem 1.25rem"
  next-step-calm:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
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
  rail-link-active:
    backgroundColor: "{colors.blush}"
    textColor: "{colors.action-hover}"
    rounded: "{rounded.ctl}"
    padding: "0.5rem 0.75rem"
    height: "3rem"
  tabbar-link-active:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.action}"
    typography: "{typography.tab-active}"
    padding: "0.375rem 0.125rem"
    height: "3.75rem"
---

# Design System: Chance

## Overview

**Creative North Star: "The Crowned Ribbon"**

Chance pairs a pink ribbon with an ink crown and geometric lettering. The white header carries that mark across the public pages, the patient account and the clinical workspace. The illustration of two women embracing brings the ribbon into the welcome and sign-in screens.

A patient can read her risk estimate alongside the average for her age and see what to do next. A blush panel groups the recommendation with its action. When a report calls for follow-up, the action and the report come first.

Staff see the same colours and type at a higher density. A white navigation rail sits beside queues and schedules. Fine rules align patient details, dates, status labels and actions so staff can scan a row quickly.

**Key Characteristics:**
- The original vector ribbon, crown and lettering sit on a light background.
- Ribbon pink highlights large type and progress. Deep rose marks actions and focus.
- Manrope sets headings and key figures. Golos Text carries explanations, labels and tables.
- Two labelled percentages show the five-year comparison at equal size.
- Thin lines connect the steps of a journey. Marks and words identify each status.

## Colors

White and cool grey make up the large surfaces. Dark ink, two pinks and a pale blush carry the Chance identity.

### Primary
- **Ribbon pink** (ribbon) colours the ribbon, emphasis in the public headline, step numbers and current progress.
- **Action rose** (action) identifies primary buttons, links, focus outlines and selected days. **Deep rose** (action-hover) darkens buttons on hover and labels the active staff section.
- **Blush** (blush) groups the next step, booking confirmation and selected choices. **Blush line** (blush-line) outlines these panels and danger buttons.

### Secondary (status)
- **Green** (positive) marks completion and low risk. Low chips use positive-ink on positive-soft.
- **Violet** (pending) marks waiting, booked slots and medium risk. Medium chips use pending-ink on pending-soft.
- **Crimson** (critical) marks high risk, missed appointments, errors and urgent report badges. High chips use crimson on critical-soft.
- **Blue** (consult) marks the consultation state and the icons for a summary without a percentage. Consultation chips sit on consult-soft.

### Neutral
- **White** (surface) fills public pages, headers, the staff rail, panels and fields.
- **Cool grey** (ground) sits behind account pages and fills inset notes, date blocks and disabled fields.
- **Line** (line) separates rows and outlines panels. **Strong line** (line-strong) defines interactive boundaries and empty marks.
- **Ink** (ink) colours the crown, lettering, headings, main text and selected language. Secondary ink (ink-2) carries explanations and the age average. Muted ink (ink-3) carries captions, placeholders and future journey labels.

### Named Rules
**The Two Pinks Rule.** Use ribbon pink for the mark, large emphasis and progress. Use action rose for links, primary buttons and keyboard focus.

**The Status Label Rule.** Pair every status colour with a word, a labelled row or a legend that spells out its meaning.

**The Next Step Rule.** Keep the next action beside its reason. Use blush for a recommendation that requires action and white for a routine booked visit or waiting state.

## Typography

**Display font** Manrope Variable, with Golos Text Variable and sans-serif as fallbacks.

**Body font** Golos Text Variable, with Segoe UI and sans-serif as fallbacks.

The two families support Russian and Uzbek Latin. Headings balance across lines. Labels can wrap, and tabular figures align in tables, dates and risk summaries.

### Hierarchy
- **Display** (Manrope 800, 2.125–3.625rem, line height 1.09) sets the public headline. At 48rem and below it uses 1.75–2.875rem and 1.12.
- **Numeral** (Manrope 780, 1.75–2.75rem, 1.1) sets both five-year percentages. Appointment dates use 760 at 1.625–2.25rem. Clinic statistics use 700 at 2–2.75rem on wide screens.
- **Headline** (Manrope 800, 1.625–2.25rem, 1.2) introduces a page or greets a patient.
- **Title** (Manrope 760, 1.25rem) heads a panel. Next steps use 1.375rem and questionnaire prompts use 1.25–1.5rem.
- **Subtitle** (Manrope 730, 1.0625rem) identifies a visit, study or subsection.
- **Body** (Golos Text 400, 1rem, 1.5) carries running text. Risk explanations use 1.0625rem and a maximum width of 40rem.
- **Label** (Golos Text 600, 0.9375rem) names a field. Risk labels use 550 and chips use 650. Standard button text uses 650 at 1rem.
- **Small** (Golos Text 400, 0.875rem) carries hints and notes. Table headers and mobile tabs use 0.8125rem.

### Named Rules
**The Wordmark Rule.** Use the supplied SVG lettering and crowned ribbon together. Preserve their proportions as the header narrows.

**The Comparison Rule.** Give the patient estimate and the age average equal type size. Label each value directly and explain the comparison below when available.

## Layout

Public pages use a centred column up to 74rem wide. The welcome text and illustration share a 1.16 to 1 grid. Sign-in uses equal columns. The sticky header groups the section links in a menu at 64rem. At 48rem the text or form leads a single column. The assessment button spans up to 23rem.

The three connected tabs show one fictional example. Keep the selected appointment time in the reminder. On wider screens, reserve space for the tallest example so the controls stay in place. On mobile, show the example directly below the tabs, followed by the explanation. The consultation illustration introduces results and follow-up. A list of expandable questions leads to the final action.

Patient pages use a white header and a centred column up to 68rem wide. The questionnaire and risk detail narrow to 42rem. At 60rem and above, the four patient tabs sit in the header and the home and visits grids split 1.1 to 1. Below that width the tabs stay fixed at the bottom. Leave 6.5rem plus the device safe area below the content.

Staff pages pair a sticky 16rem rail with a work area up to 84rem wide. Two work columns stack at 70rem. Below 60rem the rail moves above the work area. At 48rem directory rows become labelled groups. At 40rem multiple navigation links form two columns and schedules group status and actions under the patient name.

Public and patient gutters range from 1rem to 4.5rem. Most grids use a 1.25rem gap. At 30rem patient home gaps shrink to 1rem and the questionnaire puts Next above Back. At 23rem panels use 1rem padding.

**The One Question Rule.** Show one question per step with a count and segmented progress above it. Completed segments use ink, the current segment uses ribbon pink and future segments use the divider colour.

## Elevation & Depth

Panels sit flat on a cool grey page. A thin border separates white panels from their surroundings. Blush draws attention to a decision, and grey insets group notes and report text.

### Shadow Vocabulary
- **Inset borders** outline ghost buttons (1px), free schedule slots (1.5px) and hollow status marks (2px). A selected tile or time gains a 1px rose inset.
- **Focus halo** surrounds a focused field with 3px of blush and a rose border. The default keyboard outline is 3px rose with a 3px offset. Choice tiles and file targets use a 2px offset.

### Named Rules
**The Flat Panel Rule.** Keep panels free of drop shadows. Show selection through the fill, border and control state.

## Shapes

Use 16px corners for panels, 14px for answer tiles, notes and booking choices, 12px for controls and 10px for small buttons. Chips, counts, language options and the public assessment button have fully rounded ends. Fine lines connect circular steps. Short progress segments and schedule cells have 3px corners.

## Components

### Buttons
- **Primary** uses white text on action rose, a 3rem minimum height, 0.75rem by 1.375rem padding and a 0.5rem icon gap. The public assessment button is taller with rounded ends.
- **Hover and press** darken the primary fill and scale a pressed button to 0.98. Transitions take 160ms with the shared ease-out curve.
- **Ghost** uses an ink label on a transparent background. Hover adds blush and a rose outline. **Danger** uses crimson text and a blush border. Hover adds a pale crimson fill.
- **Quiet** removes the border and uses secondary ink for minor schedule actions. Small buttons use 0.875rem text and a 2.25rem minimum height.
- **Disabled primary** uses the divider colour with secondary ink and skips the press effect. Control heights in the tokens are minimums.

### Chips and Marks
- **Level chips** pair the localised level with its status tint. Neutral chips use secondary ink on cool grey.
- **BI-RADS badges** are 2rem tall. Categories 1 and 2 use green, 0 and 3 use violet, and 4–6 use white text on crimson.
- **Status marks** are 0.75rem circles. A green dot means complete, rose with a blush halo means confirmed, hollow violet means waiting, crimson means missed, hollow grey means idle and a diagonal strike means cancelled.

### Cards / Containers
- **Panel** uses a white surface, a 1px divider border and 1.25rem padding, increasing to 1.5rem from 60rem.
- **Next step** groups a heading, date when relevant, explanation and action inside a blush border. The button spans the panel below 60rem. The white variant can show a booked visit with an outlined action.
- **Note** uses small secondary text on a grey inset. Alert and confirmation variants use dark ink on pale crimson or pale green.
- **Demo notice** appears above the authenticated page content only when `VITE_DEMO=1`. Its localised text identifies fictional data in deep rose (0.875rem, weight 600).

### Inputs / Fields
- **Fields** use white, a 1.5px strong border, 12px corners, 1rem text and a 3rem minimum height. The border darkens on hover and changes to rose on focus over 140ms.
- **Choice tiles** make the whole answer a target at least 3.5rem tall. Selection adds blush, a rose border and an inset ring. The radio remains visible.
- **Stepper** places a centred Manrope number between two 3.5rem square buttons.
- **Errors** use crimson text at weight 500. Disabled text fields use a cool grey fill and muted ink.

### Navigation
- **Patient tabs** place an icon above each label on mobile. The active tab uses rose and a thicker icon stroke (2.25). Desktop tabs place the icon beside the label and add a blush background to the active tab.
- **Staff rail** uses a white background and a fine right border. Hover adds cool grey. The active link pairs deep rose with blush and a rose count badge. The upload action uses a primary button.
- **Language switch** presents UZ and RU on a grey track. The selected language uses white on ink.
- **Segmented control** uses a white track with a fine border and a white label on the selected ink segment.

### Risk Summary (signature)
Place the five-year heading and level chip above a two-column definition list. The patient's percentage appears on the left in ink and the average for her age on the right in secondary ink. A fine vertical rule separates them. Keep both columns on phones. State the comparison in words underneath when the average permits it. Show lifetime risk separately on the detail page.

For an empty assessment, show a question icon and an explanation. For a referral, show the consultation icon and the level chip. Both use a 2.5rem blue icon and omit percentages.

### Journey Strip
Four labelled stops sit on a fine line. Completed stops are solid green. The current stop has a ribbon pink centre, a white gap and a pink outline. Future stops are hollow grey circles.

### Capacity Strip (staff schedule)
One equal-width cell represents each appointment slot. Free slots are outlined, booked slots violet, confirmed slots ink, completed slots green and missed slots crimson. Cancelled slots use diagonal hatching. The occupied count excludes cancelled slots from the total. Label each status in the schedule below.

### Booking
A horizontal row of 4.5rem day buttons sits above a flexible time grid. The selected day uses white on rose. The selected time uses a rose border and blush fill. A blush confirmation panel repeats the details above the booking button.

### Icons
Draw inline SVG icons on a 24px grid with 1.75 strokes, round caps and joins, and `currentColor`. The usual size is 1.375rem. The logo pairs `favicon.svg` (1.75em wide) and `chance.svg` (7.25em wide) with a 0.5em gap.

## Do's and Don'ts

### Do:
- **Do** keep the ribbon pink and the crown and lettering in ink on a light background.
- **Do** give status marks a label and risk distributions a legend.
- **Do** keep both five-year figures visible together and explain the comparison in plain language.
- **Do** put the doctor's report beside the next action when follow-up is needed.
- **Do** allow Russian and Uzbek labels to wrap and use the local date helpers in `format.ts`.
- **Do** give primary patient actions at least 3rem of height and answer tiles and time slots at least 3.5rem.
- **Do** remove animations and transitions when the user requests reduced motion.

### Don't:
- **Don't** use yellow in the interface or the logo.
- **Don't** turn headers, navigation rails or page backgrounds dark.
- **Don't** typeset the Chance lettering with a UI font.
- **Don't** use bright ribbon pink for small text links or primary button fills.
- **Don't** turn the risk comparison into a gauge or show a percentage for a referral.
- **Don't** use a raised panel or a solid warning background to emphasise the next step.
