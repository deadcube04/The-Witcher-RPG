---
version: 1
slug: "frontend-src-features-encyclopedia"
primary_target: "frontend/src/features/encyclopedia"
related_targets: []
---

# Encyclopedia surface brief
Mode: Read with Operate controls. Audience: Nexus players consulting Ordem Paranormal without campaign or character context. This is an extension of the existing Nexus visual system. Product truth and complete interaction requirements are supplied by docs/demandas/enciclopedia/US.md and PLAN.md; no additional product claims or content are invented.
## Direction contract
THESIS: Make registered system content easy to scan in clickable cards, then disclose its full text in place.
OWN-WORLD: Inherit Nexus themes, serif entry titles, restrained separators, accent selection and Rpg controls. Both theme preferences remain authoritative.
STORY: Pick a category, search by name, scan essential attributes and expand one card. Keep the list context when reading and closing. The user's December 15 refactor removes all visible provenance, source references and provenance controls.
FIRST VIEWPORT: Compact title and Bestiary link, wrapping categories, labelled name search, then a responsive grid of real entries. No hero or invented content.
FORM: seed: none (pinned). The approved plan fixes "Detalhes na propria lista" and the desktop/mobile composition.
FINISH: "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"
Constraints: Extend incumbent components; no replacement world, no new DESIGN.md. 1440px, 390px and 320px inspection. Source content comes exclusively from the API.

## Refactor review — December 15, 2026
Cards use one column on phones, two at sm and three at xl. Titles and essential attributes lead; summaries stop at two lines. Opening a card spans the grid and reveals the complete description and properties in responsive columns. Loading follows the same grid; error recovery and pagination remain available. Category keyboard navigation and card button semantics remain intact. Existing theme tokens provide surfaces, text, borders and selected state. No new package imports or dependencies.
Mechanical layout scan: no findings. Typecheck, lint and Vite build pass. Rendered verification remains blocked: screenshot launcher lost its browser connection and the browser access host is unavailable. Responsive and keyboard behavior have source review only, pending an interactive visual pass.
