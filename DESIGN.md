---
name: NBC Meeting Rooms Admin
description: The National Bank of Cambodia's room-booking admin, where every record is handled like a numbered riel banknote.
colors:
  rail: "#6C1010"
  rail-raised: "#560C0C"
  rail-line: "#5E0E0E"
  rail-ink: "#F3E3DC"
  rail-muted: "#E6CDC6"
  thread: "#E2B33C"
  paper: "#F9F7F5"
  sheet: "#FFFFFF"
  rule: "#E9E3DD"
  rule-strong: "#D8CFC7"
  ink: "#2A1C13"
  intaglio: "#6B5243"
  ink-off: "#7A6355"
  placeholder: "#75604F"
  ink-disabled: "#8A7466"
  field-disabled: "#F3EFEA"
  off-ring: "#9C877A"
  crimson: "#991B1B"
  crimson-deep: "#7F1D1D"
  crimson-wash: "#F7ECEA"
  danger-line: "#E3C2BE"
  error-field: "#FFFBFA"
  ok: "#2F6B3F"
  warn: "#9A4A06"
  row-hover: "#FBF7F3"
  saved-tint: "#FBF1E6"
  skeleton: "#EFE8E1"
  skeleton-light: "#F7F2EC"
  scrim: "rgba(38, 7, 7, 0.045)"
typography:
  headline:
    fontFamily: "Poppins, Kantumruy Pro, system-ui, sans-serif"
    fontSize: "24px"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Poppins, Kantumruy Pro, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.45
  title-sm:
    fontFamily: "Poppins, Kantumruy Pro, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.45
  body:
    fontFamily: "Poppins, Kantumruy Pro, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  body-dense:
    fontFamily: "Poppins, Kantumruy Pro, system-ui, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Poppins, Kantumruy Pro, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 500
    lineHeight: 1.45
  caption:
    fontFamily: "Poppins, Kantumruy Pro, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.45
  label-caps:
    fontFamily: "Poppins, Kantumruy Pro, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 500
    lineHeight: 1.45
    letterSpacing: "0.08em"
  khmer:
    fontFamily: "Kantumruy Pro, Poppins, sans-serif"
    fontSize: "14px"
    fontWeight: 500
    lineHeight: 1.5
  serial:
    fontFamily: "Poppins, Kantumruy Pro, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "tnum"
  mono:
    fontFamily: "Poppins, Kantumruy Pro, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0.02em"
    fontFeature: "tnum"
rounded:
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "10px"
  full: "9999px"
spacing:
  xxs: "4px"
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  2xl: "32px"
  3xl: "40px"
  4xl: "56px"
components:
  rail:
    backgroundColor: "{colors.rail}"
    textColor: "{colors.rail-ink}"
    width: "248px"
  nav-item:
    textColor: "{colors.rail-ink}"
    typography: "{typography.body-dense}"
    rounded: "{rounded.sm}"
    padding: "7px 10px"
  nav-item-active:
    backgroundColor: "{colors.rail-raised}"
    textColor: "{colors.rail-ink}"
    rounded: "{rounded.sm}"
    padding: "7px 10px"
  topbar:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.intaglio}"
    height: "56px"
    padding: "0 24px"
  button-primary:
    backgroundColor: "{colors.crimson}"
    textColor: "{colors.sheet}"
    typography: "{typography.body-dense}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  button-primary-hover:
    backgroundColor: "{colors.crimson-deep}"
    textColor: "{colors.sheet}"
  button-secondary:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.body-dense}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  button-quiet:
    textColor: "{colors.intaglio}"
    typography: "{typography.body-dense}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  button-quiet-hover:
    backgroundColor: "{colors.crimson-wash}"
    textColor: "{colors.crimson}"
  button-danger:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.crimson}"
    rounded: "{rounded.md}"
    padding: "0 14px"
    height: "36px"
  button-danger-hover:
    backgroundColor: "{colors.crimson-wash}"
    textColor: "{colors.crimson}"
  icon-button:
    textColor: "{colors.intaglio}"
    rounded: "{rounded.sm}"
    size: "32px"
  input:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "36px"
  input-error:
    backgroundColor: "{colors.error-field}"
    textColor: "{colors.ink}"
  input-disabled:
    backgroundColor: "{colors.field-disabled}"
    textColor: "{colors.ink-disabled}"
  segmented:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.intaglio}"
    rounded: "{rounded.md}"
    padding: "3px"
    height: "36px"
  segmented-active:
    backgroundColor: "{colors.crimson-wash}"
    textColor: "{colors.crimson}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
  switch:
    backgroundColor: "{colors.rule-strong}"
    rounded: "{rounded.full}"
    width: "36px"
    height: "20px"
  switch-on:
    backgroundColor: "{colors.crimson}"
  table-header:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.intaglio}"
    typography: "{typography.label-caps}"
    padding: "10px 12px"
  table-cell:
    textColor: "{colors.ink}"
    typography: "{typography.body-dense}"
    padding: "9px 12px"
  table-row-hover:
    backgroundColor: "{colors.row-hover}"
  serial:
    textColor: "{colors.intaglio}"
    typography: "{typography.serial}"
  pager-item:
    textColor: "{colors.ink}"
    typography: "{typography.serial}"
    rounded: "{rounded.sm}"
    size: "32px"
  pager-item-current:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.crimson}"
  side-panel:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    width: "440px"
  panel-foot:
    backgroundColor: "{colors.paper}"
    padding: "12px 20px"
  error-summary:
    backgroundColor: "{colors.crimson-wash}"
    textColor: "{colors.crimson}"
    rounded: "{rounded.md}"
    padding: "10px 12px"
  toast:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "10px 16px 10px 10px"
  inline-confirm:
    backgroundColor: "{colors.error-field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "12px 14px"
---

# Design System: NBC Meeting Rooms Admin

## Overview

**Creative North Star: "The Riel Security Print"**

Every record is handled like a numbered riel banknote: precise, engraved, verified. A deep note-crimson rail holds the navigation; the work happens on cream paper where tables are open sheets ruled with engraved hairlines, not white cards floating on grey. Secondary text is printed in intaglio brown rather than grey, and every id, time, count and page number is set as a banknote serial in mono with a crimson prefix (RM·0012).

The system is dense and quiet because the Admin edits many records every day. Ornament is rationed to exactly two places: a windowed gold security thread on the active navigation item, and one guilloche rosette that appears only as a faint watermark behind an empty list. Everything else earns its place by function. Saving is deliberately unceremonious (owner decision, 26 Oct 2026): a toast with a check icon and a soft tint on the new row that fades out.

The system refuses the default admin kit of floating white cards and coloured pill badges. State is carried by shape, not by colour chips.

**Key Characteristics:**
- Crimson rail, cream paper, white sheet only where something is filled in or floats.
- Single hairline rules (1px) as the only structure; no card boxes around lists.
- Intaglio brown for every secondary line of text.
- One font everywhere: ids, times, counts, pager numbers and character counters are Poppins with numbers of one width (owner, 8 Dec 2026: no code font).
- Khmer name over English name, always both.
- State by shape: circle check, dashed circle, person-with-lock line, calendar-x line.
- Soft shadow only on things that float over the sheet (side panel, toast).

## Colors

A warm, low-saturation paper-and-ink palette under one deep crimson; gold exists only inside the rail.

### Primary
- **Note Crimson** (#991B1B): primary buttons, focus ring and focused field border, serial prefixes, field errors and the error summary, the selected segment, the current pager page, quiet-button hover, the switch when on, text selection, and the empty-state watermark (at 7% opacity).
- **Deep Note Crimson** (#7F1D1D): primary button hover and press.
- **Crimson Wash** (#F7ECEA): tinted ground for the error summary, selected segment, and quiet/icon/danger button hover.
- **Danger Line** (#E3C2BE): border of the danger button and of the inline turn-off confirm.
- **Error Field** (#FFFBFA): ground of a field carrying an API error and of the inline confirm.

### Secondary
- **Security Thread Gold** (#E2B33C): the dashed thread on the active nav item, the active item's icon, and the user initials in the rail foot. Never on the paper.

### Tertiary
- **Ledger Green** (#2F6B3F): the solid "active" state dot and the toast's check icon.
- **Lock Amber** (#9A4A06): the "Private" mark.

### Neutral
- **Note Crimson Rail** (#6C1010): rail background.
- **Rail Raised** (#560C0C): active nav item ground and the initials disc.
- **Rail Line** (#5E0E0E): rail right edge and the hairline above the user foot.
- **Rail Ink** (#F3E3DC) / **Rail Muted** (#E6CDC6): rail labels / nav group labels, counts, inactive icons, the email line.
- **Cream Paper** (#F9F7F5): the canvas, top bar, sticky table header, panel footer.
- **Sheet White** (#FFFFFF): inputs, buttons, side panel, toast, current pager page.
- **Engraved Hairline** (#E9E3DD): row rules, top bar rule, panel section rules.
- **Strong Hairline** (#D8CFC7): the sheet's top rule, header underline, paging foot rule, control borders, switch track off, scrollbar thumb.
- **Ink** (#2A1C13): primary text.
- **Intaglio Brown** (#6B5243): all secondary text: place lines, Khmer names, serials, hints, table headers, the page path.
- **Off Ink** (#7A6355): the "Inactive" state label and the "Not bookable" mark; the text tone for anything turned off.
- **Placeholder** (#75604F): input placeholders.
- **Disabled Ink** (#8A7466) on **Disabled Field** (#F3EFEA): disabled inputs only.
- **Off Ring** (#9C877A): the outlined ring of the "Inactive" mark.
- **Row Hover** (#FBF7F3), **Saved Tint** (#FBF1E6), **Skeleton** (#EFE8E1 to #F7F2EC): row hover, the fading new-row tint, the loading shimmer.
- **Scrim** (crimson at 4.5%): the barely-there veil behind the side panel.

### Named Rules
**The One Thread Rule.** Gold appears only inside the rail: the active item's thread and icon, and the user initials. It never reaches the paper.

**The Brown, Not Grey Rule.** Secondary text is intaglio brown (#6B5243). No neutral greys anywhere; every neutral leans warm.

**The Crimson Means Act-or-Attend Rule.** Crimson marks what the Admin can act on (primary action, focus, current page) or must attend to (errors). It is never a decorative fill.

## Typography

**Display/Body Font:** Poppins (with Kantumruy Pro for Khmer glyphs, then system-ui)
**Khmer Font:** Kantumruy Pro (with Poppins)
**Numbers:** Poppins too, with tabular numerals (`--font-mono` and `.mono` keep their names but are Poppins; owner, 8 Dec 2026: no code font anywhere). Where this file says "mono", it means this number style: Poppins with tabular numerals, never a code font.

**Character:** A plain geometric sans for reading and acting, and for every number too, with Kantumruy Pro matched to it for Khmer.

### Hierarchy
- **Headline** (600, 24px, 1.2, -0.01em): the page title ("Rooms"). Sits on the baseline beside its serial count ("057 rooms", zero-padded).
- **Title** (600, 17px): side panel heading. Empty-state heading uses 600 at 15px.
- **Title Small** (600, 13px): form group headings inside the panel.
- **Body** (400, 14px, 1.45): base text and input values.
- **Body Dense** (400, 13.5px): table cells, nav items, buttons, toast title (500).
- **Label** (500, 12.5px): field labels; the right-hand hint inside the label is 400 intaglio.
- **Caption** (400, 12px): hints, field errors, place sub-lines, toast detail, private/not-bookable marks.
- **Label Caps** (500, 11px, 0.08em, uppercase): table column headers and nav group labels only.
- **Khmer** (Kantumruy Pro 500, 14px, 1.5): the first line of a name plate, in ink; the English line under it is 12.5px intaglio.
- **Serial** (Poppins 400, 12px, tabular): record serials, pager numbers. Hours are 12.5px; counts, seats, character counters and the clock keep the size around them, all with tabular numerals.

### Named Rules
**The Serial Rule.** Ids, times, counts, page numbers and character counters are set in Poppins with tabular numerals (owner, 8 Dec 2026: no code font). A record id is always a serial: resource prefix in crimson, a middle dot, four zero-padded digits (RM·0012). Prefixes: RM room, OF office, BL building, FL floor, RT room type, EQ equipment, CP catering package, IS IT service, DP department, DV division, PS position, US user. A booking has no serial: its reference code (NBC-26-48213) is set as a serial instead.

**The Two Names Rule.** A record with both names shows Khmer (Kantumruy Pro 500, ink) directly over English (12.5px, intaglio) (owner decision, 27 Oct 2026). Never one without the other.

## Layout

The shell is a two-column grid: a 248px rail and a fluid work column. The work column stacks a 56px top bar (page path on the left, Phnom Penh clock on the right), then the page with 24px side padding: headline row, one filter row (20px above, 16px below), and the sheet, which fills the remaining height and scrolls internally while its header stays sticky and the paging foot stays pinned.

Spacing snaps to an 8px module with a 4px half-step (4, 8, 12, 16, 20, 24, 32, 40, 56). Control internals tighten off-module for density (nav item 7px/10px, cell 9px/12px, button 14px side padding); those are component values, not new steps.

The side panel is 440px, anchored to the right edge under the top bar, over a faint scrim; the table stays visible beside it. Panel body: 16px/20px padding, groups 20px apart, fields 12px apart, two- and three-up field rows on a 12px gap.

The real app is a full-height shell (100vh, min 640px). The 960px max-height on the direction page exists only so the "States and parts" section can follow it; it is not a system rule.

**Responsive:**
- **At or below 1100px:** the rail collapses to 64px icons only (brand text, group labels, nav labels, counts and the user's name hide; the sign-out icon stays, under the initials); the Type and Owner columns hide.
- **At or below 760px:** the rail hides; page and top bar padding drop to 16px; the side panel goes full width; the Serial and Hours columns hide; three-up field rows stack.

### Named Rules
**The Open Sheet Rule.** Lists sit directly on the paper, opened by a strong hairline and ruled by engraved hairlines between rows. No card, no box, no rounded container around a table.

## Elevation & Depth

Flat by default; depth comes from hairlines and the paper/sheet tone step. Shadows appear only on surfaces that float above the sheet. The owner kept the soft panel shadow and single hairline rules (26 Oct 2026).

### Shadow Vocabulary
- **Panel** (`box-shadow: -18px 0 40px rgba(42, 28, 19, 0.12), -2px 0 6px rgba(42, 28, 19, 0.06)`): the right side panel, cast leftward over the table.
- **Toast** (`box-shadow: 0 8px 20px rgba(42, 28, 19, 0.13), 0 1px 3px rgba(42, 28, 19, 0.10)`): the floating saved toast. An inline toast (inside a layout) drops the shadow and takes a hairline border.
- **Switch thumb** (`box-shadow: 0 1px 2px rgba(42, 28, 19, 0.25)`): the switch knob only.
- **Focus halo** (`box-shadow: 0 0 0 3px rgba(153, 27, 27, 0.12)`): focused inputs.

### Named Rules
**The Overlay-Only Shadow Rule.** If it does not float over the sheet, it has no shadow. Tables, filters, headers and buttons are flat.

## Shapes

Gently softened, never pill-shaped except where the form is a switch or avatar. Buttons, inputs, the segmented control, the error summary and the inline confirm share an 8px corner; nav items, icon buttons, pager buttons and segment chips use 6px; the toast 10px; skeleton bars and the focus ring 4px; the switch track and initials disc are full rounds. All borders are 1px; the only thicker strokes are the 2px focus outline and the 1.5px inactive ring. Icons are Lucide strokes at 16px, stroke 1.75 (12px in table headers, 13px in marks, 14px in field errors, 20px in the toast).

**Concentric corners (owner, 9 Dec 2026).** A rounded thing inside a rounded box takes the box's radius less the box's border and the gap between them: inner = outer - border - gap, so the two curves run parallel. It matters when the gap is smaller than the box's radius; with a gap as big as the radius any small corner looks right. The same gap on every side near the corner. Today: the room card's photo and Book on a phone (20 - 2 - 8 = 10px) and on a computer (photo 22 - 2 - 8 = 12px, buttons 10px); a soft row's cream footer, 8px in (18 - 1 - 8 = 9px); the reference tag on a soft row's photo (12 - 7 = 5px); the items of the account menu (14 - 1 - 6 = 7px), of the folded rail's group menu, of a dropdown, of the time picker and of the booking panel's ⋯ menu (12 - 1 - 6 = 5px); the queue tabs' switch (10 - 3 = 7px) and the segmented control (12 - 3 = 9px). Never a full pill hugging the edge of a rounded card.

## Components

### Rail and Navigation
Crimson, quiet, one point of gold.
- **Rail:** #991B1B ground, 1px rail-line right edge. Brand block (36px logo, "Meeting Rooms" 600 14px over "Admin" 12px muted) at 20px padding. User foot at the bottom: 32px initials disc (rail-raised, gold initials), name 500 13px, email 12px muted, sign-out icon button; separated by a rail-line hairline.
- **Group labels:** label-caps in rail-muted, 16px above, 4px below.
- **Order (owner decision, 4 Nov 2026, "daily first, setup folds"):** "Daily" first (Bookings, Food list, Rooms), then a "Setup" label over four groups that fold: Places, Catalog, Organisation, People. A group header is a row like a link (its icon, name, a mono count of its links, a 14px chevron); an open group's links sit under it, indented on a 1px rail-line. The group holding the current page opens by itself; the others stay as the Admin left them. The folded (icon-only) rail (owner decision, 4 Nov 2026, option A) shows the three daily links, a 1px rail-line, then one icon per setup group; the icon of the group holding the current page carries the raised ground, gold icon and security thread. Clicking a group icon pops its links out in a white pointer card beside it (owner decision, 4 Nov 2026: sheet ground, rule border, 12px corners, soft shadow, a small turned-square pointer level with the group icon; a head row with the group icon on a crimson-wash tile, the group name 14px 600 and a mono count; each link with its 16px intaglio icon; the current page on crimson wash in crimson, no dot); a pick, the same icon, Escape or a click outside closes it.
- **Nav item:** 13.5px rail-ink, muted 16px icon, optional mono count right-aligned in muted. Hover: white at 5%. 
- **Active item:** rail-raised ground, gold icon, and the **security thread**: a 1px vertical line at the item's left edge, inset 6px top and bottom, drawn as gold dashes (5px gold, 3px gap). Mark with `aria-current="page"`.
- **Collapsed (1100px):** 64px, icons centred at 9px padding.

- **Roles (owner decision, 5 Nov 2026):** the menu follows the user's roles. An Admin sees the menu above. A Protocol sees only Daily: To review (with a crimson count of bookings waiting), Bookings (their province's, read only, no province filter) and Food list; the rail's subtitle reads "Protocol". Someone with both roles sees both, To review first. Every page lists the roles that may open it; a page for other roles sends the user to their home (Rooms for an Admin, To review for a Protocol), and a user with neither role sees "No access".

### Top Bar
56px, paper ground, engraved hairline beneath, 24px side padding. Left: page path in 13px intaglio with a chevron, current page in ink 500. Right: mono clock "Phnom Penh 14:32" in 12px intaglio with a clock icon (API time is UTC; people read Cambodia time). The user lives in the rail foot, not the top bar.

### Buttons
- **Shape:** 36px tall, 8px corner, 14px side padding, 8px icon gap, 13.5px 500.
- **Primary:** crimson ground and border, white text and icon; hover deep crimson. One per view region (page head, panel foot).
- **Secondary:** sheet ground, strong-hairline border, ink text; hover darkens the border to intaglio.
- **Quiet:** transparent, intaglio text; hover crimson wash with crimson text. Used for Cancel, Keep on, More filters.
- **Danger:** sheet ground, danger-line border, crimson text, power icon; hover crimson wash with crimson border. Never used for delete.
- **Disabled:** 45% opacity, not-allowed cursor, no press motion.
- **Busy:** pointer events off, label changes to the verb in progress ("Saving", "Creating") with a 14px spinner (1.5px ring, white on the primary).
- **Press:** 1px downward nudge (120ms).
- **Icon button:** 32px square, 6px corner, intaglio icon; hover crimson wash and crimson icon.

### Inputs / Fields
- **Field:** label (12.5px 500) over control, 6px gap; optional hint right-aligned inside the label row (counter in mono "16/100", or "optional", "shown only on request").
- **Input / select / textarea:** 36px tall (textarea min 72px, 8px/10px padding, vertical resize), sheet ground, strong-hairline border, 8px corner, 10px padding. Select uses a drawn Lucide chevron at 10px from the right. Leading icon variant pads to 34px; unit suffix variant (m²) pads right to 40px.
- **Hover:** border to intaglio. **Focus:** crimson border plus 3px crimson halo at 12%.
- **Error:** crimson border, error-field ground, and below it a 12px crimson message with a 14px alert icon, wired by `aria-describedby`. Messages are the API's own words.
- **Disabled:** disabled-field ground, disabled ink, engraved-hairline border.
- **Numbers, times, codes** in fields use mono. Door codes are a password field.

### Segmented Control
36px, sheet ground, strong-hairline border, 8px corner, 3px inset. Segments are 13px intaglio buttons with `aria-pressed`; the pressed segment takes crimson wash, crimson text, 500 weight, 6px corner.

### Switch
36 x 20px track (strong hairline off, crimson on), 16px white thumb with the thumb shadow, travels 16px. Label sits left with an optional 12px intaglio explanation beneath; `role="switch"`.

**The Active switch.** Every record panel (rooms, places, catalog, organisation, users) starts its foot with a switch named "Active", apart from the buttons at the end, with the state beside it in 13px 500: "Active" in ink, "Inactive" in intaglio (owner decision, 27 Oct 2026: replaces the "Turn off" / "Turn on" buttons, so the panel uses the same words as the list's State column). Flipping it off asks first ("Make Head Office inactive?", button "Make inactive"); flipping it on does not ask. The switch moves only after the API answers; while it waits it is at half strength. A refusal shows in a bubble above it. The toast says "Head Office is now inactive" (or "now active").

### Table
- **Header:** sticky, paper ground, label-caps intaglio, 10px/12px padding, strong-hairline underline. Sortable headers are bare buttons with a 12px arrow.
- **Rows:** 13.5px, 9px/12px padding, engraved hairline between rows, vertical middle. Hover: row-hover tint (120ms).
- **Serial column:** serial typography, intaglio, crimson resource prefix.
- **Name plate:** Khmer (Kantumruy Pro 500, ink) over English 12.5px intaglio.
- **Place:** office 400 over the "Building · Floor" line in 12px intaglio.
- **Numbers** right-aligned in mono; **hours** in mono 12.5px as "08:00–17:00".
- **No owner:** the words "No owner", in the off tone.
- **State cell:** a column of marks, 3px apart. Active: 16px `CircleCheck` line in ledger green plus "Active". Inactive: 16px `CircleDashed` line in off-ring plus "Inactive" in off ink (owner decision, 27 Oct 2026: icons, not a dot and ring). Private: 13px `UserLock` line, a person with a lock (owner decision, 20 Nov 2026: one icon for Private on every page, Admin, Staff and Protocol) plus "Private" in lock amber. Not bookable: 13px calendar-x line plus "Not bookable" in off ink.
- **Inactive row:** all cells except state and actions drop to the off tone.
- **Row actions:** a 48px column holding one ellipsis icon button.

### Paging Foot
Strong hairline above, 12px/16px padding, 13px intaglio. Left: mono range "1–20 of 57" and a "Rows" select (32px tall). Right: pager of 32px mono buttons, 6px corner, transparent until hover (strong hairline). Current page: crimson border and text on sheet. Disabled arrows fade and keep a not-allowed cursor.

### Side Panel
440px, sheet ground, panel shadow, engraved hairline on its left edge, over the scrim; full window height, covering the top bar (owner decision, 27 Oct 2026). Head: the 17px title, then one intaglio line with the second name and the mono serial ("Head Office · OF·0003"; just "RM·new" for a new record), close icon button at the top right; hairline below. Body scrolls; groups are titled (13px 600) and separated by engraved hairlines. Foot: paper ground, hairline above, actions right-aligned (quiet Cancel, primary verb). Escape and the scrim close it. Opening moves focus to the first field that needs attention. A saved record opens only after it has loaded, so the panel slides in once with its content: the clicked row shows a small spinner if loading takes over 150ms, and a failure is said above the list with "Try again" and "Close" (owner decision, 27 Oct 2026).

### Error Summary
At the top of the panel body, `role="alert"`: crimson wash, 8px corner, 10px/12px padding, alert icon, crimson bold count ("2 fields need attention.") followed by ink instruction ("Fix them and save again.").

### Toast
`role="status"`, bottom-right 24px, sheet ground, 10px corner, toast shadow, 12px gap. A 20px ledger-green circle-check icon, then the title (13.5px 500, "Mekong Room saved") over a mono intaglio detail line with the serial and place path ("RM·0058 · Head Office › Building A › 3rd floor"). Dismisses after about 4 seconds.

### Saved Row
The newly saved row enters at the top of the table with the saved tint, which fades to transparent over 2.4s ease-out. This and the toast are the entire save feedback.

### Empty State
Centred under the table head, 40px top and 36px bottom padding, an engraved hairline below. On top, a seal (owner decision, 30 Oct 2026; replaces the rosette watermark): a 72px dashed off-ring circle around a 54px crimson-wash disc holding a 24px crimson icon (1.75 stroke), like the Confirm Dialog's circle. The icon is the page's own menu icon ("No rooms yet" shows the open door), or Inbox on a page without one; when filters hide every record it is SearchX, so "nothing here yet" and "nothing matches" never look the same. The seal is hidden from assistive tech. Heading 15px 600, a 13px intaglio sentence that names the actual filters (max 40ch), then actions: secondary "Clear filters" and primary create.

### Loading Skeleton
Rows that match the table's column grid, 14px vertical padding, engraved hairline between. Bars are 10px tall (22px for the name plate column), 4px corner, a skeleton-to-light shimmer over 1.4s. Hidden from assistive tech.

### Confirm Dialog
Making something inactive or deleting it is confirmed in a SweetAlert-style dialog (owner decision, 27 Oct 2026; replaces the inline confirm): a centred 400px sheet card with 14px corners and a deep shadow over a dark crimson veil (rgba(23, 4, 4, 0.45)); a 72px crimson-wash circle with a 2px danger-line ring holding a 32px crimson icon (Power for turn off, Trash for delete or remove, a warning triangle otherwise); the question in 20px 600 ink, centred; one line of consequence in 14px intaglio; then two 42px buttons, secondary "Cancel" and primary (filled crimson) action. It pops in (opacity 180ms, scale 0.94 → 1 over 260ms ease-out-quint), takes focus on Cancel, keeps Tab inside, closes on Escape or a click outside, and gives focus back to the button that opened it. `role="alertdialog"`, `aria-modal="true"`. One dialog serves the whole app.

### Sign-in Frame
The pages outside the shell (sign-in, new password, no access) are the one place with a scene (owner decisions, 27 Oct 2026). They show one card in the middle of the paper (owner decision, 30 Oct 2026; replaces the two-panel layout): a 420px sheet card with a hairline border, 16px corners and a soft shadow. In it, centred: the NBC logo at 56px on its own (no filled disc behind it), the title at 26px with an intaglio subtitle, then the form (46px inputs and button, the primary button casting a soft crimson shadow), and one centred footer under a hairline: "National Bank of Cambodia" and "Authorised NBC personnel only". Behind the card, the Bakong temple fills the window as a diamond halftone at 16% opacity, 5px cells, fading in along a wavy left edge. At or below 680px the card moves near the top, loses its shadow and takes less padding; the temple stays behind it. "Forgot password?" opens a note (there is no self-service reset). These pages carry no status pills, clocks, version labels or badges.

### Night Theme
A sun/moon button at the right of the top bar switches day and night. The app always starts in day; night is used only after the user picks it, and the choice is kept in that browser (owner decision, 27 Oct 2026). Night is "midnight slate" (owner decision, 27 Oct 2026, replacing warm brown-black): it swaps the colour tokens on `<html data-theme="dark">` to paper #0E1217, sheet #151B22, rules #222A33 / #364250, ink #E6EBF1, intaglio #9BA7B5, off ink #8693A2, placeholder #8A96A5, row hover #19212A. Crimson splits in two: crimson text, focus and error colour is #F2766D (6.8:1 on paper), and a separate fill token, crimson-fill, carries white text (by day #991B1B, at night #B3332B, 6.1:1) on the primary button and the switch. The rail keeps the bank's crimson (#7F231E, raised #691C18), so the brand stands out against the cool grey. The signature sheet stays white in both themes, because a signature is black ink on a transparent ground. The sign-in temple is drawn on the theme's paper with the halftone token: ink by day, crimson #F2766D at night (owner decision, 27 Oct 2026).

### Folding the Sidebar
On screens wider than 1100px, a menu button (three lines, the same icon as the phone Menu button) at the left of the top bar folds the rail to the 64px icons-only rail and opens it again; the choice is kept in that browser. From 761px to 1100px the rail is always folded and the button is hidden; at or below 760px the rail is the drawer opened by the Menu button.

### Room Panel
A room opens in the side panel: Khmer name over English in the head, the serial at the end of the English line, then three tabs (Details, Photos n/20, Equipment n) underlined in crimson when selected. Details is a two-column list (label in intaglio, value in ink). The door code row shows five masked dots (•••••, mono, off-ring color) and a round 36px eye button ("Show door code"); only after the click is the code fetched, then it shows in mono 18px on the same line, with a round copy button (a check after copying) and a crimson round eye-off button to hide it again. One line and one height in every state, nothing wraps (owner decision, 4 Nov 2026). Photos are a two-column grid of 4:3 thumbnails with a small caption ("Cover" in crimson for the first) and icon buttons to move earlier/later and delete; dragging also reorders. Equipment is a two-column checklist; an item that is off shows "(off)" in off ink. The fourth tab, Schedule, lists one week of the room's bookings by day ("Thu 5 Nov 2026"): mono times, the title as a link to the booking, the reference and booker in intaglio, the status at the end; a private session the viewer may not see reads "Reserved (Private Session)" in off ink after a small lock, with no link. After creating a room, a quiet step line on paper ("Step 2 of 3 · Photos" → "Step 3 of 3 · Equipment") leads with "Next: equipment" and "Done".

### Record Panels
Offices, buildings, floors, room types, equipment, departments, divisions and positions open in the same side panel as a room's form, with no tabs: Khmer name over English in the head (a floor shows its label, with "building · office" below), the serial at the end of that line, then grouped fields ("Names", "Where", "Floor", "About"). Moving a building or floor is just choosing another parent; the field's hint says "Change to move the building" (or floor). The foot holds the Active switch at the start, apart from "Cancel" and the primary button at the end. Making a record inactive asks in the Confirm Dialog and names what it costs: "12 rooms in this office stop being bookable. You can make it active again." ("1 room … stops", "No rooms are affected." when there are none, and "Its rooms stop being bookable." when the count cannot be read). A refusal (for example "Turn on its office first.") shows as an error summary just above the switch. Making a room type or an item inactive changes no room's bookability, so it says what it does keep: "12 rooms use this room type and keep it. It cannot be chosen for other rooms." and "12 rooms have this item and keep it. It cannot be added to other rooms." While the form has unsaved changes, the switch refuses with "Save or cancel your changes first." Equipment has one name (no Khmer name), so its head shows the name over the serial. Making a department, division or position inactive changes nobody either, so the warning counts active users: "12 users work in this department and stay in it. Its divisions stay active, but no new division can be added to it.", "12 users work in this division and stay in it. No new user can join it.", "12 users have this position and keep it. No new user can get it." Moving a department says what follows it, with the Office hint "Change to move the department" and a help line under the select: "Its users' province changes with it." (a division's: "Its users' province follows the new department's office.") A department select is grouped by office (one optgroup per office, "(off)" after an office that is off), because the same department name exists in many offices.

### User Panel
A user opens in the side panel like a room: their round 42px photo leads the head (paper ground, hairline ring; their initials in crimson when there is no photo), then the Khmer name over "Ms. Sok Dara · US·0007" (title before the English name), then four tabs (Details, Roles, Password, Signature) underlined in crimson. The panel stays open after a save. Details holds the grouped form (Name, Contact, Work); its foot has "Cancel" (which undoes the changes) and "Save changes". Roles is a checklist of the six roles in a fixed order (Admin, Room owner, Staff, Protocol, IT Lead, IT Staff), each English over its Khmer name with a hairline between; Protocol, IT Lead and IT Staff carry the intaglio note "Needs a division". Ticking one of them for a user with no division shows the crimson line "Protocol, IT Lead and IT Staff need a division. Choose one on the Details tab first." and keeps "Save roles" off. Password has the password field with "Generate" and "Copy", and "Set temporary password", which asks first ("Set a temporary password for Sok Dara?", "They are signed out everywhere and must choose a new password when they next sign in.", "Set password"). Signature is the same field as on My profile. Making a user inactive says "They cannot sign in, their bookings that have not ended are cancelled, and 2 rooms lose their owner. You can make them active again." ("They cannot sign in, and their bookings that have not ended are cancelled." when they own no room). After making them inactive or removing Room owner, a paper notice above the tabs says "These rooms have no owner now:" with each room's serial as a crimson link to its panel; a second notice says "These bookings were cancelled:" with each booking (#12) as a crimson link to its panel on Bookings.

**Locked actions.** An action the signed-in user may never take on their own record stays one line: the Active switch keeps its place at half strength (no lock icon: owner decision, 27 Oct 2026), names the reason on hover, and a click shows "You cannot make yourself inactive." in the same bubble as other refusals instead of changing (owner decision, 27 Oct 2026: a reason squeezed beside the control wrapped into four lines). It stays focusable (`aria-disabled`) and carries the reason for screen readers. The Admin box is disabled with "You cannot remove your own Admin role." under it.

**Roles in the user list** are plain text, never pills (owner decision, 27 Oct 2026): one role per line like the Work column, at most two, and "+2" in mono intaglio after the second, naming the rest on hover. "No roles" in off ink.

### Booking Panel
**Look A "Ticket" (owner pick, 21 Dec 2026) replaces the look below where they differ.** All four booking panels share it: My bookings, To review (Protocol, room owner, the decided lists, Room availability), IT setup / My tasks, and the Admin's Bookings (also Food list and Room availability). The head is one slim row (owner pick, 21 Dec 2026, head look A "Slim"): a 52px room photo with 12px corners, the title (16.5px 600, never cut short, balanced lines) over the reference as a small chip ("NBC" in crimson, the copy icon always shown, a tap copies it, a 44px tap area; `RefChip`), and X, all on one centre line. A tap on the photo opens it big over everything (X, Escape or a tap beside it close it; Escape then does not close the panel; `HeadPhoto`); a room without a photo shows the door tile, which does nothing. The photo zooms 1.04 under a mouse, and the photo, the chip and X press in a little when tapped. The Admin's panel asks for the room's cover itself on pages that have none (Bookings, Food list). Then, top to bottom:
- **Status line.** The ticket's top strip, always one line (owner pick, 21 Dec 2026, "A · One line"): a 44px strip tinted in its tone (green, amber, crimson, intaglio) with a hairline under it, an icon (check, clock, x, ban; never a dot) and one short word group in that tone, in the reader's own terms: "Confirmed", "Waiting for you" (Protocol, the room owner), "Waiting for Protocol", "Waiting for the room owner", "Not approved", "Cancelled" (`utils/bookingTicket.ts`). No sentence after it. Its right end, after a thin line, holds a page's own note in its own tone: the booker's IT words ("Sent to IT", "IT setting up", "Room ready", "IT not ready"; a click opens Food & IT), IT's "Assigned · names". A side too long for the width ends in "…", the IT side first; it never takes a second line.
- **Ticket.** A paper card, 16px corners: a 62×68 date tile (crimson weekday, big day, month), the time in 24px tabular Poppins, then "Thursday · 1 hour · **in 3 days** · +2 more days"; under a dashed line, a map pin, the Khmer room name (the amber Private tag with UserLock), "English · floor, building" and a "Maps" link. A cancelled or rejected booking fades to 70% and the time is struck through.
- **Steps.** `StepProgress`: 28px circles on a line with the name under each (done green check, now dashed amber clock or wrench for IT setup, stop crimson x, to come a numbered ring). History keeps only the timeline.
- **Tabs.** Details, Food & IT n, Files n (when there are files), History; a tab is built the first time it is opened.
- **Details.** Sections without boxes, headings 13px 600 in sentence case: When (only for several sessions or a holiday), Meeting, Room (office with Open in Maps, seats and type, owner), Booker (not for the booker). Empty rows fold into one quiet line at the end: "No purpose written · No one invited".
- **Food & IT ("Order slip").** One slip each, paper, 16px corners: the name with a status word at the right (no box), the items with a dotted leader and a mark (check, dashed clock, x, minus, ring), a torn dashed line with half notches, then a two-column stub ("Bring it at 12:00 · Thu 24 Dec" or "Every session (3 times)" and "Checked by"; "Ready before 09:00" or "Ready at 08:40" and "IT staff"), then the notes as "Who: text" lines. The page's own slip (food for Protocol, IT for IT) is white with a firmer edge. No food numbers.
- **Foot.** One row of 42px buttons, 12px corners (`.panel-foot-row`), no Close (the X closes): the main action is dark ink (`BaseButton variant="ink"`: Approve, Mark ready, Assign staff, Add to calendar, or the Admin's Calendar file), Reject in the danger style, the slip (ប័ណ្ណស្នើ) beside it, and a 42px ⋯ button (`PanelMoreMenu`) for the rest: Show door pass, Calendar file and the slip when the decisions take the row, Copy reference, and Cancel booking in crimson under a line. The door pass shows as one paper row over the buttons, with an "Expired" word and a hide button.
- **On a phone (21 Dec 2026).** The panel takes the screen (see Phone). The tabs stick under the head. The ticket's line breaks only between its groups, each ending with its dot ("Thursday · 1 h 30 min · in 3 days · +1 more day"), never inside one or with a dot at a line start. The room's English line runs under both the name and "Maps", and Maps is a 44px tap target. A step's name breaks only between words ("Room / owner"), at 10.5px under 360px. The slip's stub is a receipt: one row each, the label at the left and the value at the right. In the foot, plain buttons (the slip, Change staff) are a grey fill like ⋯; the slip says only "ប័ណ្ណស្នើ", and under 360px, when it shares the row, it is a 44px square with its icon, so ⋯ stays on the screen (`e2e/booking-panel-phone.spec.ts` checks 390 and 320px).
- **Phone spacing (owner, 21 Dec 2026: "fix the padding").** On a phone each Details section (When, Meeting, Room, Booker) is a card like the ticket and the slips: paper, a hairline, 16px corners, 12px apart. The ticket, the slips and these cards all keep 16px inside, so the text of every tab starts on one line; the quiet folded line lines up with it. The tabs follow the phone rule: words 22px apart with no side padding, the first one on the cards' edge.

A booking opens read only in the side panel: the meeting title in the head, then the status in words and the mono reference code ("Confirmed · NBC-26-48213"), then four tabs (Details, Sessions n, Services, History). There is no form. The foot shows only the actions the API allows now: "Cancel booking" (quiet, crimson text), "Reject" and "Approve" (primary), grouped at the end; "Close" and "Calendar file" are grouped at the start. When both groups do not fit on one row, the decisions take their own row above (owner report, 5 Nov 2026: five buttons in one row pushed out of the 440px panel). Each action asks in a pop-up (owner decisions, 5 Nov 2026: a pop-up instead of a step inside the panel; the "Ledger" style, option B of five, with rounded corners): a 480px sheet card, 14px corners, over the dark veil, with no rule on top (owner decision, 5 Nov 2026). The head is left aligned: a 56px tile with 12px corners holding a 28px icon (calendar-x for cancel and circle-x for reject in crimson on crimson wash; circle-check for approve in ledger green on a green wash), beside the question in 19px 600, "You act for Protocol." or "You act for the room owner." in crimson when the Admin stands in, and one intaglio line on what happens next. Under it, the booking as a small two-column table on hairlines: Meeting, Reference (mono, "NBC" in crimson), When ("Fri 6 Nov 2026 · 14:00–15:30 +2 more"). Then the optional reason or notes box (focused on open) with a mono counter, and a paper foot under a hairline with "Back" and the filled confirm button at the end. A refusal shows under the box on crimson wash, and the confirm button turns off when the action is no longer allowed. Escape and a click outside close only the pop-up, never while it is sending. History (owner decisions, 5 Nov 2026) has two parts. On top, a process bar on a paper box with 10px corners: the route's steps as 28px circles joined by a 2px line (Sent, then Protocol, Room owner on route R2, Confirmed, IT setup when IT help was asked, and Ended once the meeting is over; IT setup is an add-on after Confirmed since 19 Nov 2026, owner pick F: amber while IT works, green when the room is ready, crimson only when IT did not mark it ready before the meeting started; a booking sent to IT before that change still shows IT setup before Confirmed); a done step is filled ledger green with a check, the step that stopped a rejected booking is filled crimson with an x, the current step is a dashed amber ring with a clock, and steps not reached are empty rings. A cancelled booking keeps only the steps it reached and ends with a crimson "Cancelled". Under it, a timeline, oldest first: a 32px circle per step on a 1px line, its icon and colour telling the action (envelope for Sent; circle-check green for Approved and IT ready; calendar-check green for "Confirmed" (owner, 19 Nov 2026: no "door pass ready"); circle-x crimson for Rejected; hourglass crimson for Expired; calendar-x crimson for Cancelled; monitor for Sent to IT; users for Staff assigned; circle-minus for "Protocol not needed"; flag for Meeting ended; a dashed amber clock for "Waiting for …"). Each row: the action in 600 and its colour with the mono Phnom Penh time at the right, then who acted and their role as plain intaglio text with a 13px icon, no pill (owner decision: badges looked cluttered): "Chan Sophea · Protocol". Role icons (owner pick): Booker user, Protocol clipboard-check, Room owner door-open, IT Lead wrench, System refresh arrows, Admin user-cog. The Admin's role is crimson, and a stand-in names the role taken: "Mann Chealy · Admin for Room owner". A note or reason sits under the row on paper with 8px corners. The API does not record which IT Lead acted, so those rows show only the role; a booking the system confirmed because IT was not ready in time has no Confirmed row (no time is recorded), only the done step in the bar. Status words: Waiting for Protocol, Waiting for owner, IT setup, Confirmed, Completed, Rejected, Cancelled. Details holds the room (a link to its panel), route, meeting type, purpose, attendees and the booker as copied when sent. The door pass follows the door code rule and uses the same masked-dots row: for a confirmed booking, the eye fetches it, and the code shows in mono with a small crimson-outlined "Expired" tag beside it when it has passed (the end time is on the Sessions tab). "Calendar file" downloads the .ics. The Bookings list and the Food list are plain sheets like the other lists; the Food list has no paging and moves by day ("Previous day", "Today", "Next day", a date field).

### Saved Messages
The Protocol's approve and reject pop-ups (owner decisions, 3 Dec 2026: look C of three, then "cleaner when delete" and "no need to add in note"). The pop-up widens to 860px: the note stays on the left, and a 320px paper column on the right, behind an engraved hairline, is as tall as the left side and scrolls inside. At or below 760px the column moves under the note box, above the buttons. The column: "Saved messages" (14px 600); a search box (leading search icon, filters name, words and who saved it). It lists only the messages for the pop-up's own decision: approve notes when approving, reject reasons when rejecting (owner, 3 Dec 2026: no Approve / Reject switch). Then the open sheet of rows on hairlines in two groups under sticky label-caps heads with a mono count: **Mine** first, then **Team** (the other active Protocols of the same province/city, read only: owner, 3 Dec 2026, "scope to the Phnom Penh or province, not all"). A row is a bare button: the name in 13.5px 500, the text under it in 12.5px intaglio (two lines at most; left out when it says the same as the name), and on a team row the person who saved it with a 13px user icon. A click puts the text into the note on a new line (once) and gives the caret back to the box; rows carry no "Add" or "In note" marks. Hover lifts the row to sheet white. My own rows have a 32px bin icon button; a click turns the row itself into one quiet line on the error-field tint (the name, "Delete this message?" in crimson, then the text buttons "Keep" and "Delete", focus on Keep), no box inside the row. The foot holds the quiet "Keep this note as a message" button (bookmark-plus icon), named by the note's first line (cut at a word to 60 characters with "…"); it stays off with the reason in its tooltip when the note is empty, already saved, or a reject reason under 5 characters. A new row enters with the saved tint that fades over 2.4s. Loading shows three skeleton rows; a failed load says "Saved messages could not load. You can still write a note." with "Try again". Errors from the API show in crimson 12px with an alert icon above the keep button. The room owner's pop-ups stay narrow, without the column.

### Review Queue
The Protocol's To review page (owner decisions, 5 Nov 2026; spec `docs/superpowers/specs/2026-11-05-protocol-review-design.md`). Under the title, one short line: "Bookings in your province waiting for your decision." The filter row: search, a room picker (only the Protocol's province, always with its own search box), From and To date pickers, and "Clear filters" while any is set; all kept in the address. Every booking waiting for Protocol in their province, on one sheet, grouped by urgency under sticky heads (11px 600 caps with a mono count): **Today** in crimson with a 2px crimson underline and "Decide before they start, or they expire" at the right, then **Tomorrow**, **This week**, **Later**; empty groups are left out. A row: the room's cover photo (168px, 16:10, 8px corners; a paper tile with a door when the room has none), the mono reference ("NBC" crimson), the title in 15px 600, Khmer · English room, the first session's day and mono times (+n more), the booker and the attendees; under them, "what to check" labels on paper with a hairline and 6px corners: the food packages × servings, the IT items, a crimson "Private · reason given" (or "no reason") on a private room, "Food and IT only" when the owner books their own room. At the right: for Today only a crimson pill "Starts in 4 h 40 min" (or "Started"), the row bar, then Reject (danger) and Approve (primary). **The row bar ("gap is you", owner pick):** Sent done, then a dashed amber line into the first step after Protocol, with no Protocol circle: the decision waiting; then Room owner, IT setup, Confirmed as they apply. A click (or Enter) opens the side panel: the room photo at the top of the body (188px, Khmer over "English · office" on a dark gradient), the full process bar on paper with Protocol as the current step, amber notes when it starts today or when only food and IT are checked, then Meeting, Food and IT help; the foot holds Close, Reject and Approve. Both decisions ask in the Ledger pop-up: Approve says what comes next ("It is confirmed, with a door pass. IT gets the setup to do. The food is approved with it.") with optional notes; Reject needs a reason of at least 5 characters (the button stays off, "At least 5 characters." under the box). After a decision the row leaves and a toast names it. Nothing waiting: "Nothing to review" / "New bookings in your province show here.".

### Soft Rows (the queues)
**Look E (owner pick, 18 Nov 2026, from the "signed rows" demos) replaces the look below where they differ.** The row is a white card (18px corners, a soft shadow, 12px apart). Left to right: a **time tile** (76px, 14px corners: calendar icon, start 20px 700, a short dash, end 13px, then "+2 more" or the day; crimson wash for today, field-disabled grey for other days), the photo (144×100, 12px corners) with the reference on it, a hairline, the meeting (title 17px 700; one room line with a pin, Khmer | English | people icon + count | the meeting type with an icon, "External, with Governor" in crimson with a star, so the "With Governor" tag is gone; soft tags 27px with a Lucide icon each: lock, fork and knife, screen), a hairline, and the buttons (Reject outlined crimson, Approve filled with a check; 40px). Under it, inside the card, a **cream footer strip** (paper, 14px corners): the booker's 30px face with a white ring, "Booked by" | **name**, position · department as sent, then the status ("Starts in 2 h 23 min" as a white pill with a thin crimson edge; "Next: Room owner"; on Approved / Rejected the decision and where the booking is now; on IT "Ready · 08:26"), and "Sent today, 08:29" with a paper-plane icon. The API sends the booker's photo link, position and department in every list item (`BookerRef`). Below 1000px of row width the photo is 120px; below 640px the tile and photo sit on top, the room line wraps between its parts, and the footer wraps.

Protocol's and the room owner's To review, IT setup and My tasks share one row (owner pick, 6 Nov 2026: "Clean 3 · Soft rows", after many demos; it replaces the earlier review rows, the IT time line, the IT state-stripe rows and the IT Cards view). Each booking is a white row (hairline border, 14px corners, 10px apart, under the same sticky day groups); the border darkens on hover, only on mouse devices. In order: the **meeting time** first and biggest (start 26px mono 600, the end under it in 12.5px intaglio, "+2 more" for more sessions, and the day when the group head does not already say it); the room's photo (148×92, 10px corners) with the **reference on it** in a small blurred dark tag at the bottom left; the title (15.5px 600), one quiet line (Khmer · English room, then the booker and the people on To review), and **soft tags** (24px pills on field-disabled ground: "Food · Lunch box ×25", "IT · Projector", the IT items with their icons, "Note"; amber for Private and "No staff yet", crimson for "Private · no reason" and too few seats; the staff's faces and names on IT). At the end: one status line ("Starts in 4 h 40 min" in crimson for today; else "Next: Room owner", "Next: Mark ready" in intaglio; "Ready · 12:55" in green; "Missed · not marked ready" in crimson) over the buttons (Reject as quiet crimson text and Approve filled; Assign staff; Change and Mark ready). No set-up time anywhere on the IT pages, only the meeting time (owner decision, 6 Nov 2026; IT still sets up 30 minutes before). No process bar on the row: it stays in the panel. Buttons in a soft row press with scale(0.97) over 160ms on a strong ease-out (Emil Kowalski's rules, owner request); transitions name their properties; with reduced motion they are instant. Below 640px of row width the time and photo sit side by side on top and the rest stacks under them. A booking with more than one session (up to 20, often one per day) shows "+n more" under its time; the review panel lists every session under "When · 5 sessions" (the day, then the mono times at the end, one per line). Food is served at every session (owner decision, 6 Nov 2026): the panels say "At the start of every session (5 times)", and the Food list has one row per session on its day with "Session 2 of 5" under the reference. The Approved and Rejected tabs of To review use the same rows, read only (owner decision, 6 Nov 2026): the decision note is a soft tag (crimson on a rejection; a long one ends in "…"), and the status is my decision with its time ("✓ Approved · 13:38" in green, "✕ Rejected · 13:38" in crimson) over a small pill saying where the booking is now ("Room owner next" amber, "Confirmed" green, "Rejected" crimson, others plain).

### IT Pages
IT setup (IT Lead) and My tasks (IT Staff) list the setups as soft rows (above), grouped by day. IT works like food: staff set up before every session (owner decision, 6 Nov 2026), so a booking with several sessions is one row per session not yet started, with "Session 2 of 5" under its time. Staff are assigned once, from any of its rows. "Ready" means IT finished setting up, and it is marked once, only on the first session's row (owner decision, 6 Nov 2026): since 19 Nov 2026 (owner pick F) this marks only the setup, because the last approval already confirmed the booking, and the later rows are reminders with no check, saying "Set up again for this session". The assigned IT Staff press Mark ready themselves, on My tasks (the row and the panel foot, after the same pop-up); assigning and changing staff stay with the IT Lead, who keeps Mark ready as a backup (owner decision, 3 Dec 2026). A setup made ready names who pressed it: "Ready · 08:00 · by Chan Bopha" on the row ("by you" for myself), "Ready · by Chan Bopha" in the panel, and the History names them with the role IT Staff (hard-hat icon), or IT Lead (wrench) when the lead pressed it. My tasks has the same tab head as IT setup (owner decision, 3 Dec 2026): **To do** (with its count) and **Done**, my setups made ready or missed, newest first, grouped by the day it was done, 20 a page; the search and the From / To days sit under it on both tabs. Ready never stops a meeting: the booking is already confirmed, and a setup with no Ready when the first session starts is missed (the booker sees "IT not ready" in crimson at the right of the ticket's status). Today's ring counts only setups with a Ready check; later sessions today are in the line under the title: "Today 1 of 3 setups ready · 2 to set up again · 3 to assign". A booking made ready stays on In progress while later sessions remain. Staff can be assigned or changed while sessions remain, even on a confirmed booking (owner decision, 6 Nov 2026), so those rows keep Change; a booking with nobody assigned when its first session starts is marked missed and stays on To assign for its remaining sessions. This changes neither the booking's status nor the door pass, and a setup made ready stays Ready. The panel lists every session under "When · 5 sessions" (the day, then the mono meeting times).
- **Assign pop-up ("Avatar list", demo 1 of five):** the Ledger pop-up with a user-plus tile, "Assign IT Staff" and "They see it in My tasks."; in place of the table, a paper box with the room's 56px photo, the title, "Room · Fri 6 Nov · 09:00–10:30" ("· all 5 sessions" for a booking with several) and the needs with icons. Then a search box and the IT Staff as rows: a 36px face, English over Khmer, how many other setups they have that day ("Free that day" in green, "2 other setups that day"), and a checkbox; a checked row is crimson wash. A person who already has another setup at the same time (the set-up to meeting-start times overlap, in another room) gets an amber line under their names, "⚠ Busy at 09:00 · Board Room" (the other meeting's start; with the day, "Busy Tue 11 Nov at 09:00", when this booking has several sessions; one line, "+1" for more, the full text on hover). Every session of both bookings is compared; it is a warning only and they can still be picked (owner decision, 6 Nov 2026: rooms may be next door). On a phone the "other setups" line goes under the names. The note box is hidden behind "+ Add a note for staff" until asked, and open at once when the setup has a note. The foot says "2 picked" at the start, then Back and "Assign 2 staff".

### Room Availability
One page for the Admin, Protocol and Staff (owner, 21 Dec 2026: Staff check which rooms are free now or on a later day). Someone with two of these roles sees it once in the menu. The rooms come from the API: the Admin sees all, everyone else their own province (a room owner also their own rooms). Staff see only rooms they can book (the room, floor, building and place all active); Protocol and the Admin also see rooms that are closed for booking. The API says for each booking if the viewer may open it (`can_open`, the same rule as opening the booking) and if they booked it (`is_mine`). A tap on a booking the viewer may open opens its panel read only; a Staff member's own booking opens in My bookings (`?booking=id`), where they can change it. A tap on any other booking (someone else's, or a private one shown as "Private") only shows the small card with the time and title; the block has no hover lift and a plain pointer. A link to a booking the viewer can no longer open shows the toast "You can't open this booking" and closes the panel. On the bottom bar a Staff member's tab says "Free rooms"; the Protocol's keeps "Rooms". On a computer a Staff-only user gets the Staff pages' frame (32px sides, the 30px title with the day under it), so it lines up with Find a room and My bookings; Protocol and the Admin keep the list pages' frame. On a phone it looks like Find a room and My bookings (owner, 21 Dec 2026): no title; one row of round 44px controls (search, Filters with a crimson count, refresh); the day row (‹, the date as a round pill, ›); then tabs like My bookings (owner pick, 21 Dec 2026): **Free now · Busy · All** with their counts ("Free at 14:00" for a picked time; on Any time **Free · Booked · All**, free all day or with a booking), Free open first and All on Any time, so no "not free" line under the list; at the right of the tabs "Today" in crimson on another day, and an **i** button that opens "What the colours mean" (a sheet: each colour with one short line, and the red Now line), so no key at the end of the page (owner pick A, 21 Dec 2026); no building heads; then one white card per room (16px inside, 16px apart, 16px corners, a hairline): the photo, the Khmer name and floor, the status with its icon, the day bar 44px tall at the full width, and its hours under it (every other one). Free at and the building are round pills in a Filters sheet (Clear, "Show 3 rooms"). The page scrolls, nothing sideways. Each status has an icon on every screen, never a dot: free a circle tick, booked a calendar with an x, waiting an hourglass, closed a ban sign, Any time a calendar with a clock. The bar's hover lift is for a mouse only; a finger gets a small press.

### Roles Page
The six roles in one table with no filters, paging or "New" button: the code in mono, Khmer over English, the count of active users in mono ("–" until it loads) and "Needs a division" in intaglio for Protocol, IT Lead and IT Staff. A role's panel has only the two names, under the note "The code and the rules of a role never change."

### Icon Picker
An equipment item's icon is a Lucide name chosen from a fixed list of 50 meeting-room icons. The picker shows a preview first (a 56px paper square holding the icon at 32px, then its label and the stored name in mono; a dashed empty square for "No icon"; a `CircleHelp` in off ink with "Unknown icon" and the stored text for a name not on the list, which is kept unless changed), then a search box with a "No icon" button, then a grid of 40px icon buttons (hairline border, crimson border and wash when chosen) that scrolls after four rows. The grid is one radio group: one tab stop, arrow keys and Home/End move and choose. No match says "No icons match.". In the list the icon is 20px in its own column after the serial.

### Search Picker
Every dropdown in the dashboard is a search picker, never a browser list (owner decision, 27 Oct 2026): filters, form fields and the rows-per-page box. A list longer than five items gets the search box; a shorter one opens as a plain list (arrow keys, Enter and Space still work). In a form the picker is full width, shows its prompt greyed ("Choose an office"), takes the field's red border and error text, has no ×, and offers the empty choice only for an optional field ("No owner"); a child picker is greyed until its parent is chosen (Building until Office). The list is fixed to the window, so a panel's scroll area never cuts it, and opens upward when there is no room below (the owner field, the rows box). Filter pickers are 184px; Building, Floor and Type on Rooms are 136px so the first filter row fits at 1366px. The main filter of a list page is a search picker too: the office filter on Rooms, Buildings, Floors and Departments, the province filter on Offices, and the department filter on Divisions (with each office as a small uppercase heading over its departments). It is a 184px button in the filter box style (owner decision, 27 Oct 2026), not a browser list: the name fills it ("All offices" or the chosen office, ending in "…" with the full name on hover) and the arrow, or × to clear once one is chosen, sits 10px from the right edge like the other selects. It opens a 300px sheet card: a search box ("Search offices", "Search provinces", "Search departments"; matching the English name, the Khmer name, and the province or office, the match set in bold), then one line per office with a crimson tick and crimson name for the chosen one; "All offices" first, main offices next, a hairline, then the branches. Offices that are off are hidden unless chosen ("(off)"); an unknown chosen id reads "Unknown office". Arrow keys, Home/End, Enter and Escape work; a click outside closes it. On a phone it opens from the bottom over the scrim.

### Time Picker
Times (a room's opening and closing) use the dashboard's own picker, never the browser's time box (owner decision, 30 Oct 2026). The field is an input-styled button with the time in mono, 24-hour "08:00", and a `Clock` icon at the right; open, it takes the crimson border. The pop-up is placed like the Search Picker (fixed to the window, above the field when there is no room below, a bottom sheet on phones) and holds two columns, "Hour" 00–23 and "Min" in 5-minute steps (a minute already set off the steps is kept), each 224px tall with the themed scrollbar. The chosen value has the crimson wash and crimson mono text. Clicking an hour moves to the minutes; clicking a minute sets it and closes. Keyboard: arrows move, Left/Right switch columns, Enter picks, Escape closes (and leaves the side panel open).

Dates use the dashboard's own picker too, never the browser's date box (owner decision, 5 Nov 2026): the Bookings From/To filters, the Food list day and a holiday's date. The field is an input-styled button showing the day in words ("Thu 5 Nov 2026") or a greyed placeholder ("Any day" on a filter, "Choose a day" otherwise), with a `CalendarDays` icon at the right; open, it takes the crimson border. The 292px pop-up is placed like the Time Picker (fixed to the window, above the field when there is no room below, a bottom sheet on phones): the month name in 600 with previous and next month icon buttons, then six weeks, Monday first, in mono. Today has a 1.5px crimson ring and crimson text; the chosen day is filled crimson with white text; days of the next and last month are faded; days outside the allowed range are struck through and cannot be picked (a filter's To cannot be before its From). Under a hairline: "Clear" at the left on a filter, and "Today" at the right, both crimson text. Keyboard: arrows move a day or a week, Page Up/Down a month (31 Jan becomes 28 Feb), Home/End the start or end of the week, Enter picks, Escape closes (and leaves the side panel open).

### Scrollbars
Every scroll area uses the theme scrollbar (not on a touch screen, which shows none): a slim pill in rule-strong with transparent track and no arrow buttons, intaglio on hover (Chrome, Edge and Safari); Firefox gets its thin scrollbar in the same colour.

### Motion
Ease-out-quint (`cubic-bezier(0.23, 1, 0.32, 1)`) for things that travel (toast 260ms, switch thumb 180ms); the drawer curve (`cubic-bezier(0.32, 0.72, 0, 1)`) for the sidebar fold (240ms) and the side panel (opens in 340ms, closes in 240ms, its scrim fading at the same pace; a panel that replaces another one starts where the old one was, and a panel the page removes still slides out); plain `ease` for colour (120 to 200ms). Under `prefers-reduced-motion: reduce`, all animation and transition durations collapse to 1ms.

**A smooth slide (animation-performance review, 9 Dec 2026).** The side panel slides by its own width in px, measured as it starts, never `translateX(100%)`, so the browser can run it off the main thread. Nothing heavy is drawn during the slide. My bookings' panel loads first, then slides in full (owner pick C, 9 Dec 2026): asking for the booking starts when a finger touches the card, and the panel opens once the booking is here, so it slides in complete, as one piece. If the booking takes longer than 300ms, the panel opens anyway with its real title, reference and photo (from the list) and grey shapes where the details go; the booking fades in (160ms, opacity only) when the slide ends (SidePanel says `opened` then, or at once when nothing slides). A tab's content is built the first time the tab is opened, then kept.

**Page change.** A new page fades in over 160ms (ease-out), and nothing moves (owner decision, 28 Oct 2026). The rail and top bar stay still. It plays only when a page appears: opening a panel keeps the same page, so nothing fades then. It uses no fill mode, so after the fade nothing remains that could trap pop-ups under the top bar. It is off when the person asks for reduced motion.

### Phone
The rules every page follows on a phone, taken from the IT pages (owner picks, 7 Dec 2026: look B "Timeline"), so the next pages look the same (first: Find a room). A computer keeps its own look; these change only the phone.
- **Thin sides.** On a phone every page keeps 12px at the left and right (more where the notch needs it), once, from the app's frame; a page adds none of its own (owner, 9 Dec 2026: before, staff pages had 32px). The top bar and the room's book bar use the same 12px. Under the top bar there is 12px too (owner, 21 Dec 2026: "too much space"), and a page's first row (Find a room's and Room availability's round controls, My bookings' tabs) adds no margin of its own.
- **Width.** A phone is 760px wide or less: `usePhone()` / `isPhone()` in code (`composables/usePhone.ts`), `@media (max-width: 760px)` in CSS. Below it the rail is a drawer opened from the top bar.
- **No page title.** The top bar already names the page, so the big title is hidden (kept for screen readers). The top bar shows only the page's name, 15px 500, on every phone width (owner, 9 Dec 2026: no small "Meeting Rooms ›" path, so it matches "‹ Find a room" on a page under it). Nothing else goes above the filter row except tabs.
- **One filter row.** Search, then one or two round buttons, then refresh, on one line: all round and 44px high (`--size-touch`). The search takes the room left (`<ListSearch pill>`); buttons are `class="btn pill"` (14px, normal weight, a scale(0.97) press; `.on` when a filter is set: crimson wash, crimson line and icon); refresh is `<RefreshButton pill>`, a 44px circle. The refresh moves into this row from the head. A button's extra choices open under the row (a 150ms fade from 4px above, no height animation), or in a bottom sheet.
- **Tabs.** Words with a 2px crimson line under the open one, 22px apart, 40px high, the count after the word in the same font; no box, no fill.
- **Group heads.** Normal case, 13px 600 ("Today · 1"): Today in crimson, the "· 1" in off ink at 400. No capitals, no line under them; 20px above, 10px below.
- **Cards.** One white card per item, 16px inside, 16px apart; the main line first, then one quiet line, then small pills that wrap onto a second line (never "…" on a pill). The main action is a filled crimson pill with a short word ("Assign"); its spoken name stays full.
- **Bottom sheet.** `<BottomSheet>` (`components/base/BottomSheet.vue`: title, round ×, content, a foot with "Clear" at the left and the filled "Show 4 rooms" at the right). Pop-ups are sheets docked to the sides and the bottom: only the top corners are round (`--radius-sheet`, 24px), `--shadow-sheet`, a 36×5 grab bar, at most the screen height less 40px, and the foot keeps room for the home bar (`env(safe-area-inset-bottom)`). It slides up in `--duration-sheet-in` (320ms) and down in `--duration-sheet-out` (240ms) on the drawer curve; the layer behind only fades, with no blur. It is a CSS animation from the first frame, and focusing inside it never scrolls (`preventScroll`). Reduced motion: a fade.
- **Touch.** Hover looks only with a mouse (`@media (hover: hover) and (pointer: fine)`); fields are 16px so iOS does not zoom; no tap flash; a long press does not select button words; no scrollbar on a touch screen (`@media (pointer: coarse)`, owner 8 Dec 2026): the themed bar took 12px of a phone's width. Under 360px, Find a room's search shows only its magnifier.
- **Find a room (owner pick A, 8 Dec 2026).** The row is search, the day ("Today", "Tue 9 Dec", "Today 11:00"), Filters (an icon with a crimson count of what is set: people, site, equipment, room type) and refresh; the day opens a When sheet, Filters one sheet with all four. Over the list, "Today · 4 rooms" (or "3 rooms free, 11:00–12:00"). Each room is a white card, one a row (owner pick C, 9 Dec 2026): a wide photo (16:9) on top with "Private" at its top left and the live line in a white pill at its bottom left ("Free all day", green or crimson); then the computer card's own name block (Khmer 16px 600, English 13px, the seats and floor with icons), each on one line; then a full-width 44px crimson Book (or Request) button. Concentric corners (owner, 9 Dec 2026): the photo and Book sit 8px in from the card's edge on every side, so their radius is the card's less its 2px border and the gap (20 - 2 - 8 = 10px) and each curve runs parallel to the card's; never a full pill inside a rounded card. No description; the whole card opens the room (Details and the foot's live line stay for screen readers).
- **A way back.** A page under a menu page (a room, Book a room) shows "‹ Find a room" in the top bar in place of the menu button (owner pick A, 8 Dec 2026). When the last page was that one it goes back, so its filters stay; else it opens it.
- **A room (owner pick A, 8 Dec 2026).** The room first: a wide photo (16:10) that is swiped, with no arrows and small bars under it in place of the small photos (the photo shown is the long ink bar); the status, Khmer, English and the facts; the description; "In the room" as white pills that wrap; "Good to know". A white bar stays at the bottom, above the home bar: the status and "Open 07:00–18:00" at the left, a 48px crimson **Book a time** pill at the right (**Request a time** for a private room). It opens a bottom sheet with the picker: the days as 56px chips in a row that scrolls to the sheet's edges (so "Today" is never cut), how long, the start times as 44px pills, and in the foot "Several days?" at the left and **Continue · 15:30–16:30** at the right (under 360px only "Continue"). The page keeps room at the end, so nothing ends under the bar.
- **Bottom bar (owner pick A, 9 Dec 2026).** Someone with one role (Staff, Protocol, Room owner, IT Lead, IT Staff) gets a bottom bar in place of the menu drawer; the Admin (too many pages) and anyone with two or more roles keep the drawer. The bar has one tab per menu page, an icon over a short word (11.5px; "Food" and "Rooms" for Food list and Room availability, so the Protocol's five tabs fit at 330px; "Free rooms" for a Staff member's Room availability), then **Me** with the person's photo or initials. The open tab is crimson, its icon on a 56×30 crimson-wash pill and its word in 600; the others are intaglio. A page's waiting count is a crimson badge on its tab's icon. Me opens a bottom sheet: the photo, name, email and role, then My profile, Night mode (a switch) and Sign out in crimson. The bar is in the page's flow under the content (64px, a hairline and a soft shadow on top, clear of the home bar), so nothing hides under it. It shows on its tabs' pages and on My profile (Me marked), and hides on a page under a tab (a room, Book a room), which has its own way back and its own bar. Then the top bar has no menu button, and on every phone no night-mode button (it is in Me, or in the drawer's account card).
- **My bookings (owner picks, 21 Dec 2026; made with the taste skill).** One row (owner, 21 Dec 2026): the tabs **Coming up** and **Past** with their counts and, at their right, round buttons: search, **Status** (Coming up only; a crimson "1" when a status is picked; it opens a Status sheet (All coming up, Waiting, Confirmed, each with an icon, a help line, its count and a ring; the foot has Clear and "Show 2 bookings"), and refresh; 40px under 360px so the row fits. A tap on search turns the row into the search box (focused) with **Cancel**, which clears the search and brings the tabs back; the box stays while a search is set. **Coming up** starts with **Next meeting** (the first booking shown): at the right of the head "Starts in 4 h 25 min" in crimson today, or "Happening now" in green; a white card (18px corners) with the room's photo 150px tall, 8px in (10px corners, concentric; a door tile when there is none), the status with its icon (Confirmed in green), the title 20px, the day and time and the room with the floor as lines with icons, then **Open booking** and **Get directions** (only when the office has a map; Google Maps in a new tab), the two buttons stacked under 360px. A tap anywhere on the card opens the booking (Open booking's tap area covers it; Get directions sits above); the card presses in as one piece and lifts only under a mouse. Then **After that · 4 bookings**. Each day has its date on the left as a calendar app does ("TUE" over "22", today in a crimson circle; 34px wide under 360px) and its bookings on the right, 8px apart. A booking is one white card (16px corners, a hairline): the start over the end in a fixed-width column (14px, so the line sits in the same place on every card), a **thin 1px soft grey line, the same for every status**, then the title (16px, two lines at most), the room with the floor (one line) and **the status with its icon on every card** (owner, 21 Dec 2026: a new user must not have to open a booking to know it): "Confirmed" in green, "Waiting for Protocol" or "Waiting for room owner" in amber (only "Waiting" under 360px), "IT setup", "Happening now" (with a green edge). **Past** has no Next meeting: newest first under month heads ("December · 4 bookings"; the year when it is not this year), the same date column and cards; Completed and Cancelled in grey (never faded), Rejected in crimson. Private, the number of days, Food and IT are not on the card; a tap opens every detail, and the card's spoken name says it all. The card presses in on a tap and lifts 2px only under a mouse. No floating Book a room (owner, 9 Dec 2026): Find a room is a tab of the bottom bar. The computer page is unchanged.
- **IT setup and My tasks (owner, 21 Dec 2026; phone only).** One line (owner pick A, as My bookings): the tabs, and at their right one round Filter button (sliders icon, a crimson count of what is set: the search and the days count one each) on the same hairline; under 360px the tabs sit 12px apart in 13.5px and the button is 40px, so the IT Lead's three tabs fit at 320px. The button opens a "Filters" bottom sheet: Search ("Title or reference"), Setup day (From and To side by side), "The list updates by itself." with the round refresh, and a foot with Clear and "Show 3 setups". No search, days or refresh row on the page (the list reloads by itself every 15 s). The cards take My bookings' look: the date at the left in its own column (weekday over the number, today in a crimson circle), so the group heads say only "Today", "Yesterday", "This week"; on the card the start over the end, a thin 1px soft grey line, then the title (16px), the room, one quiet line with a wrench for what to set up ("Projector setup · Microphones · Note", ending in "…" when it is long; no pills, no +N) and "Booked by" with the booker's name. A hairline foot holds the staff as names after a people icon (no small faces), or "No staff yet" in amber after a person-with-a-cross icon, and the text buttons (Assign filled; Change, Mark ready) or the result at the right. The computer rows do not change.
- **Book a room (owner pick B, 9 Dec 2026).** No title; under the top bar the step's name ("Schedule", "Meeting details", "Food & IT", "Review") with "Step 2 of 4" at its right and four thin bars (done green, now crimson). Each step is one white card with the thin sides. Step 1 is the room page's picker (a day, how long, a free start time; two weeks ahead), opened on the time already picked. At the top of step 1 a switch like Internal / External, **One day | Several days**, changes between the picker and the week table (owner, 9 Dec 2026: never a line of text with a link for it). A white bar always stays at the bottom, above the home bar: a round Back, two lines of what is picked so far ("Thu 10 Dec" over "09:00–10:30 · 1 h 30"; the room on steps 2 and 3; "Ready to send" and the title on step 4), and a crimson Next (Send request on step 4); the page keeps room for it. No side card on a phone: its message shows above the bar and "After you send" as a card on step 4. The demo's look for the rest (owner, 9 Dec 2026): "Several days" is the clean week table, two days at a time (owner, 9 Dec 2026; the arrows move two days) (the arrows at the ends and the days in the middle, the weekday over the date with no month or "h free", a picked time whole on two lines with no ×, the page scrolling rather than the table, and no line of help under it (owner, 9 Dec 2026)); Meeting details puts each label above a white 48px field with a hairline (no icon, no floating label), Internal / External across the width, the Governor's switch at the right of its words, and people as − 8 + at the right of their label; Food & IT has no search box on a list of six or fewer and white notes; Review is plain rows with a hairline between them and a crimson "Change" at the right in place of the pencil. Several days there read "When · 2 days · 3 h in all" over one line a day (the day at the left, the time at the right), with no big "2 sessions" and no loose total. Before, Next sat below the screen on step 1 and the Back / Next bar was cut on step 2.
- **My profile (owner, 9 Dec 2026).** No title (the top bar says it; the staff ID is in Details). Details, Contact, Photo and Signature are each a white card (16px inside, 16px apart, 16px corners, a hairline); in Details the label sits over its value; the form has one field a line; Change password, Save changes and the upload buttons are 44px high, Change password and Save the full width (Undo under Save). The photo is 96px beside its hint and button. The page keeps 16px at its end above the bottom bar.
- **Sign-in, new password, no access (owner, 9 Dec 2026).** The card frame follows the phone rules from 760px down like every page: the card in the middle of the screen (owner, 9 Dec 2026), the thin 12px sides, room for the notch and the home bar, the phone cards' 20px corners, flat (no shadow), 20px inside (the gap as big as the corner, so the fields' corners stay right). Forgot password? keeps its look on the label row with a 44px tap area for a finger, and its hover only with a mouse. The subtitle wraps in balanced lines.
- **Side panel (owner, 9 Dec 2026).** On a phone a detail panel (a booking, a room, a user, any record) takes the whole screen with the same rules as the pages: the thin 12px sides (`--panel-pad`, which the booking's status band and tabs use to reach the edges), clear of the notch at the top and the home bar at the bottom, a 44px close button and 44px foot buttons. The foot always fits the width: a booking's slip button says only "ប័ណ្ណស្នើ" there ("(Word)" stays in its spoken name).
- **Pickers.** The date, time and search pickers open as the same docked sheet on a phone (8 Dec 2026): from 760px down, 24px top corners, the grab bar, the same layer behind, the same slide; their computer look is unchanged. Below 640px a search picker's field fills its row.

### Accessibility
- Global focus: 2px crimson outline, 2px offset, 4px corner. Inputs replace it with the crimson border and halo.
- Contrast on paper and sheet: ink 15.4:1, intaglio 6.8:1, crimson 8.3:1, off ink 5.6:1, lock amber 6.3:1, ledger green 6.4:1. In the rail: rail-ink 6.5:1 on the rail, gold 5.0:1 on the active ground, rail-muted 5.1:1.
- State never relies on colour alone: each mark has a distinct shape and a word.
- Field errors are tied to inputs with `aria-describedby`; the summary is an alert; the toast is a status.

## Do's and Don'ts

### Do:
- **Do** set every record id as a serial: crimson prefix, middle dot, four zero-padded mono digits (RM·0012).
- **Do** show Khmer over English for every bilingual record.
- **Do** carry state by shape and word: circle check Active, dashed circle Inactive, person-with-lock line Private (`UserLock`, everywhere), calendar-x Not bookable.
- **Do** keep tables as open sheets on the paper, ruled by 1px hairlines.
- **Do** confirm turning something off or deleting it in the confirm dialog (SweetAlert style), focus starting on Cancel.
- **Do** show the API's own error text under the field it belongs to, plus a count summary at the top of the panel.
- **Do** confirm a save with the toast and a fading row tint, nothing more.
- **Do** keep the user in the rail foot and the clock in the top bar.

### Don't:
- **Don't** animate a seal, stamp or rosette on save; the guilloche rosette is only the empty-state watermark (owner decision, 26 Oct 2026).
- **Don't** use badges, pills or coloured chips for state.
- **Don't** put card boxes, rounded containers or shadows around tables, filters or lists.
- **Don't** add ornament anywhere except the security thread on the active nav item and the empty-state watermark.
- **Don't** use gold outside the rail.
- **Don't** use double rules or heavier frames; rules are single 1px hairlines (owner decision, 26 Oct 2026).
- **Don't** use neutral greys for secondary text; use intaglio brown.
- **Don't** use emoji; icons are Lucide strokes.
