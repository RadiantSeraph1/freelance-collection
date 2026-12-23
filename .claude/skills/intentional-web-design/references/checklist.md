# Visual design self-review checklist

Run this before declaring any page done. Be honest — the point is to catch the
generic-template tells you stopped noticing. Fix anything that fails, then re-check.

## A. The "AI template" smell test (fail any → redesign that element)
- [ ] No decorative background gradient, mesh, or blob anywhere.
- [ ] No row of 3 equal rounded cards each led by an emoji + a platitude.
- [ ] No gradient-filled text.
- [ ] No glowing buttons / neon box-shadows used as decoration.
- [ ] No vague hero copy ("Experience excellence", "Elevate your…"). The hero says
      concretely what the business sells and where.
- [ ] No floating "AI-Powered / ✨ Premium" sticker badges.
- [ ] No invented stats, fake reviews, or fake scarcity ("Only 2 left!").
- [ ] The accent colour is derived from the hero photo, used sparingly, and is not the
      default purple/blue.
- [ ] Layout is not a uniform grid of identical cards — there is intentional asymmetry.

## B. Typography
- [ ] 1–2 typefaces only; the display face has a clear point of view.
- [ ] A defined type scale; no ad-hoc random sizes.
- [ ] Headlines: controlled wrapping, no orphan word alone on a line (`text-wrap: balance`).
- [ ] Body line length ~60–75 chars; comfortable leading.
- [ ] Display tracking considered (tight for large display, open for small-caps labels).

## C. Hierarchy & composition
- [ ] Each section has one job and one primary action.
- [ ] Whitespace is generous and *uneven* — it creates hierarchy, not uniform padding.
- [ ] The eye has a clear path: one dominant element per viewport.
- [ ] The whole scroll is designed: sections differ in composition and rhythm; there is
      at least one dark↔light transition.
- [ ] Considered details present: section numbers, dividers, annotations, or spec microcopy.

## D. Colour & contrast
- [ ] Near-neutral base + ink + one accent. No third decorative colour.
- [ ] Text meets WCAG AA contrast (≥4.5:1 body, ≥3:1 large text) in every section,
      including text over images (check with a scrim).

## E. Imagery
- [ ] Hero is one exceptional, real, high-res, correctly-licensed photograph.
- [ ] Images in a single item's gallery are coherent (same subject), not mixed subjects.
- [ ] Responsive sizes served; below-the-fold images lazy-loaded; no broken links.
- [ ] Stock/sample imagery is labelled as such where it could be mistaken for real stock.

## F. Mobile (360–430px)
- [ ] No horizontal overflow anywhere.
- [ ] Headlines don't clip or overlap; hero composition still works.
- [ ] Filters/nav collapse sensibly (drawer/sheet), tap targets ≥44px.
- [ ] One sticky primary action where useful (e.g. enquire/call).

## G. Motion & performance
- [ ] `prefers-reduced-motion` fully respected (no essential motion).
- [ ] Page is complete and legible with JavaScript disabled (content not hidden until JS).
- [ ] Anything already in the viewport reveals immediately; a safety timeout un-hides
      everything so fast scrolling / a full-page capture never shows empty blocks.
- [ ] Each animation has a real job (reveal info or convey motion), not decoration.
- [ ] No scroll hijacking; native scrolling preserved.
- [ ] Fonts preloaded; images optimised; nothing jarring on load.

## G2. Business fit (not just aesthetics)
- [ ] The nav, About, footer and metadata represent the whole business — not only the
      hero campaign / featured item.
- [ ] The featured item is swappable (ideally from admin) without redesigning the site.
- [ ] A customer for the *ordinary* products (not the halo product) sees themselves early.
- [ ] This project's palette/fonts were derived fresh — not copied from a previous site.

## H. Copy & CTAs
- [ ] Every button names a specific action (no "Learn more" / "Click here").
- [ ] Microcopy is specific and useful; no filler.
- [ ] Any claim (specs, numbers, affiliation) is true and verifiable.

## I. Final browser pass (required)
- [ ] Opened in a real browser at desktop **and** mobile widths.
- [ ] Screenshots taken of **every** page at both sizes and visually inspected.
- [ ] Re-asked honestly: "Does this look like a stock AI template?" → No.
