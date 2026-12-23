---
name: intentional-web-design
description: >-
  Design and build distinctive, non-generic marketing/brochure websites that look
  intentionally art-directed rather than AI-generated. Use when building or
  redesigning a landing page, homepage, or full marketing site for a real business
  (automotive, real estate, hotels, luxury retail, professional services, etc.) and
  the goal is a premium, bespoke feel — not a generic template. Covers research,
  typography, composition, colour, imagery, motion, and a mandatory self-review.
---

# Intentional Web Design

A website looks "AI-generated" when it is assembled from defaults: a gradient hero,
three emoji feature cards, a purple-blue button with a glow, vague inspirational copy,
and even spacing everywhere. This skill is a process for avoiding that — making
deliberate choices grounded in **real references** and **one exceptional photograph**,
so the result reads as art-directed.

Use it for any brochure/marketing site where visual quality matters. It is **not** for
internal tools, dashboards, or data-dense app UI (different rules apply there).

## The one rule behind all the others

**Every element must be a decision you can defend out loud.** If the answer to "why is
this here / this colour / this size?" is "it's the default" or "it looked balanced,"
it is probably generic. Replace it with a choice derived from the brand, the content,
or the photography.

## Workflow — do these in order

### 1. Research before you design (do not skip)
- Identify the industry and 3–5 **real, high-quality** reference sites in it (actual
  premium brands, award galleries like Awwwards/SiteInspire, not other AI demos).
  Note what makes them feel expensive: type choices, spacing, how they use photography,
  how restrained the colour is.
- Write a one-paragraph **art-direction brief**: the feeling (e.g. "precision
  engineering, racing heritage, restraint"), the one hero image, the single accent
  colour, the type pairing, and the single primary action.
- `references/industry-guide.md` has a starting brief per industry.

### 2. Establish the system before coding
Decide and write down, before the first line of CSS:
- **Typography**: 1–2 typefaces max. One distinctive display face with a real point of
  view; one clean text face (or reuse the display). Define a type scale (e.g. a modular
  scale), not ad-hoc sizes. Decide tracking/leading for display vs body.
- **Colour**: a near-neutral base (off-white/paper or near-black/ink), ink for text,
  and **one** accent. Derive the accent from the hero photograph (sample a real colour
  from the subject) so the page and the image belong together.
- **Spacing**: one spacing scale. Use generous, *uneven* whitespace that creates
  hierarchy — not the same gap between everything.
- **Grid**: a real editorial grid with intentional asymmetry (e.g. a wide feature next
  to a narrow column), not a wall of equal cards.

### 3. Build hero → then the whole scroll
Design the **entire** scrolling experience as a sequence of distinct sections, each with
its own composition and one job. Never design only the hero and tile cards below it.

### 4. Apply the 18 principles (below).

### 5. Mandatory self-review (see `references/checklist.md`) — then browser test.
Run the full checklist, then open the result in a real browser at **desktop and mobile
(360–430px)** widths, take screenshots, and **look at them**. Do not call the work done
until you have visually inspected screenshots of every page at both sizes and the
"does this look like a stock AI template?" review passes.

## The 18 principles

These are design heuristics, not rigid laws — but you need a specific reason to break one.

1. **Start with one exceptional, authentic photo.** A single real, high-resolution,
   well-licensed photograph beats any generated gradient/mesh/shape background. The
   image carries the page.
2. **Remove unnecessary gradients.** No decorative background gradients or mesh blobs.
   A gradient is allowed only when functional (e.g. a scrim over a photo for text
   legibility).
3. **Layer the headline with the subject** when it adds real depth and stays legible —
   e.g. oversized type partly behind the car/building, using properly masked layers.
   Only when it improves it; never at the cost of readability.
4. **Derive the accent colour from the photography.** Sample a real colour from the
   hero subject. One accent, used sparingly for emphasis and the primary action.
5. **No gradient text.** Solid ink or the accent. Gradient-filled headlines read as
   a template default.
6. **Remove gratuitous AI badges and decorative labels.** No "AI-Powered", "✨ Premium",
   floating pill badges that say nothing, or sticker-style tags used as decoration.
7. **Say precisely what the business sells.** Replace vague inspirational copy
   ("Experience excellence") with concrete specifics ("Specialist Porsche sales and
   servicing in Accra"). Name the product, place, and action.
8. **Fix orphan words and poor line breaks.** No single word stranded on its own line
   in a heading; control wrapping (e.g. `text-wrap: balance`, non-breaking spaces).
9. **Remove generic emoji-filled feature cards.** No row of three identical rounded
   cards each with an emoji and a platitude. Use real content, real imagery, or a
   genuinely informative layout.
10. **Use meaningful, verified numbers.** Only cite figures that are true and sourced.
    No invented "10,000+ happy customers" or made-up stats. If you don't have a real
    number, don't fake one.
11. **Use glass/blur at most once,** only where it genuinely helps (e.g. a nav bar over
    imagery). Not as a decorative texture across the page.
12. **Show availability/stock only if it is real.** No fake "Only 2 left!" urgency.
    Real status (e.g. "Reserved") is fine; invented scarcity is not.
13. **Rename vague buttons to specific actions.** "Enquire about this GT3 RS", "Book a
    viewing", "See the inventory" — not "Learn more", "Click here", "Get started".
14. **One primary action per section.** Each major section has a single clear CTA.
    Secondary actions are visually quieter (text/ghost), never competing equals.
15. **Remove unnecessary glow effects.** No glowing buttons or neon box-shadows used as
    decoration. Shadows should imply real elevation, subtly.
16. **Use an intentional wordmark,** not a generic geometric logo icon. Set the business
    name in the display face with considered tracking/weight; a restrained monogram or
    mark is fine if it's designed, not a stock glyph.
17. **Add considered small details.** Section numbers (01 / 02), subtle annotations,
    hairline dividers, tasteful microcopy, captions, a tabular/mono treatment for specs.
    These signal craft.
18. **Design the entire scrolling experience,** not merely the hero. Vary section
    composition, rhythm, and background (dark↔light transitions) down the whole page.

## Motion (when adding it)
Subtle, purposeful scroll reveals, gentle parallax, image masking, typographic movement.
**Never hijack scroll.** Always honour `prefers-reduced-motion`. The page must be fully
legible and usable with **JavaScript disabled** — animate from a visible resting state
(enhance), don't hide content until JS runs. Optimise images, lazy-load below the fold.

## Honesty constraints (non-negotiable)
- Don't reproduce another brand's actual site, logo, text, or images.
- Don't misrepresent stock/generated imagery as the client's real inventory, nor imply
  official affiliation with a manufacturer you don't represent.
- Verify any product specifications against the manufacturer's public data.
- Clearly label demonstration/sample content as such.
