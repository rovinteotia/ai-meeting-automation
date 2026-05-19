---
name: AI Meeting Automation
colors:
  background: "oklch(1 0 0)"
  foreground: "oklch(0.145 0 0)"
  primary: "oklch(0.205 0 0)"
  primary-foreground: "oklch(0.985 0 0)"
  secondary: "oklch(0.97 0 0)"
  secondary-foreground: "oklch(0.205 0 0)"
  muted: "oklch(0.97 0 0)"
  muted-foreground: "oklch(0.556 0 0)"
  border: "oklch(0.922 0 0)"
  card: "oklch(1 0 0)"
  primary-alpha-10: "oklch(0.205 0 0 / 0.1)"
  primary-alpha-5: "oklch(0.205 0 0 / 0.05)"
  border-alpha-70: "oklch(0.922 0 0 / 0.7)"
  muted-alpha-20: "oklch(0.97 0 0 / 0.2)"
typography:
  display:
    fontFamily: DM Sans
    fontSize: 36px
    fontWeight: "700"
    letterSpacing: "-0.025em"
    lineHeight: "40px"
  headline-lg:
    fontFamily: DM Sans
    fontSize: 30px
    fontWeight: "600"
    lineHeight: "36px"
  headline-md:
    fontFamily: DM Sans
    fontSize: 18px
    fontWeight: "600"
    lineHeight: "28px"
  body-md:
    fontFamily: DM Sans
    fontSize: 14px
    fontWeight: "400"
    lineHeight: "28px"
  body-sm:
    fontFamily: DM Sans
    fontSize: 14px
    fontWeight: "400"
    lineHeight: "20px"
  label-xs:
    fontFamily: DM Sans
    fontSize: 12px
    fontWeight: "400"
    lineHeight: "16px"
rounded:
  sm: 0.25rem
  md: 0.5rem
  lg: 0.625rem
  xl: 1rem
  2xl: 1.5rem
  full: 9999px
spacing:
  xs: 0.25rem
  sm: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  2xl: 2rem
components:
  card-main:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.2xl}"
  card-metadata:
    backgroundColor: "{colors.muted-alpha-20}"
    rounded: "{rounded.xl}"
  badge-standard:
    backgroundColor: "{colors.background}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.label-xs}"
    rounded: "{rounded.full}"
    padding: "4px 12px"
  list-item-standard:
    backgroundColor: "{colors.background}"
    textColor: "{colors.muted-foreground}"
    typography: "{typography.body-md}"
    rounded: "{rounded.xl}"
    padding: "12px 16px"
---

## Brand & Style
The design system for AI Meeting Automation is a clean, hyper-minimalist, monochrome aesthetic. It focuses heavily on structured data presentation and high contrast readability without the distraction of vivid colors. The brand feels professional, rigorous, and technical—much like an advanced internal tool or a premium developer dashboard.

## Colors
The color palette is entirely based on a grayscale OKLCH scale. It relies on subtle contrast shifts rather than hue variations to convey hierarchy.
- **Primary / Foreground:** A very dark slate (near black), used for primary text, main icons, and high-emphasis elements.
- **Background / Card:** Pure white, creating a crisp, stark contrast against the dark text.
- **Muted / Secondary:** Soft light grays used for background blocks, badges, and secondary text to lower cognitive load.
- **Transparency:** Extensive use of alpha channels (e.g., `primary/10`, `border/70`) to create soft boundaries and subtle highlights without introducing new base colors.

## Typography
**DM Sans** is the sole typeface, chosen for its geometric, modern, and highly legible characteristics.
- **Hierarchy:** Strong contrast between large, bold display headings (e.g., 36px, tight tracking) and smaller, readable body text.
- **Line Heights:** Body text utilizes generous line heights (e.g. 28px for 14px text) to make dense blocks of AI-generated summaries and insights easily scannable.
- **Labels:** Small metadata tags and badges often use 12px text, uppercase or standard, with normal font weights to avoid clutter.

## Layout & Spacing
The layout relies on generous padding and distinct grouping to separate dense information.
- **Rhythm:** An 8px base grid is primarily used.
- **Section Gaps:** Large vertical gaps (32px) are used to separate major sections, allowing the interface to breathe.
- **Clusters:** Related badges, tags, and small list items are tightly clustered using flex wraps and small gaps.

## Elevation & Depth
Depth is virtually non-existent; the UI is intentionally flat.
- **Shadows:** Minimal to no drop shadows. When used, they are extremely faint.
- **Borders:** Sections and cards are distinguished by faint borders (`border/70` opacity) rather than elevation.
- **Sub-surfaces:** Nested information, like Knowledge Context or metadata, uses very subtle tinted backgrounds to separate them from the main card canvas.

## Shapes
Shapes are highly pronounced and friendly, contrasting the stark color palette.
- **Cards:** Main content cards use exaggerated rounded corners (24px), giving the UI an approachable, modern feel.
- **Nested Elements:** Inner lists and sections use rounded corners (16px) to nest neatly within the parent containers.
- **Badges & Tags:** Almost exclusively pill-shaped (fully rounded), which softens the rigid data presentation.
- **Icons:** Highlighted icons use rounded containers, sitting squarely between a circle and a standard square.
