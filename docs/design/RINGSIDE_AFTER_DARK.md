# Ringmaster — Ringside after dark

The visual direction builds on Broadcast Executive: the atmosphere of an arena before the first bell, paired with a readable promotion management interface. Gold belongs to the brand and important decisions. Teal communicates useful signals. Quiet navy panels keep long booking sessions comfortable.

## Palette

| Colour | Hex | Role |
|---|---|---|
| Ink navy | `#080E19` | Canvas and negative space |
| Midnight panel | `#111C2B` | Management surfaces |
| Championship gold | `#E3BD4F` | Identity, primary actions, headline accents |
| Canvas ivory | `#F4F0E6` | Headings and readable foreground |
| Steel blue | `#A7B3C4` | Supporting text |
| Signal teal | `#63C9BB` | Information and progress |
| Warning amber | `#F1C573` | Caution |
| Danger coral | `#FF8282` | Errors and negative outcomes |

The gold matches Rookie Quest’s existing Ringmaster accent. Keep Jambaloop’s brighter party-game treatment separate; use the same website asset structure, not the same art direction.

## Identity

The emblem sets an angular R inside a three-rope ring viewed from the corner. The horizontal lockup includes the Rookie Quest endorsement. Letterforms are SVG paths, so logos render without installed fonts. Gold and ivory variants suit dark artwork; ink suits light surfaces. The small emblem works as a favicon or avatar.

Keep clear space of at least half the emblem width around the lockup. Use the horizontal logo at 180px or wider; use the emblem below that. Do not recolour gold as a status colour or distort the aspect ratio. `ringmaster_logo.svg` remains a compatibility alias for existing screens.

UI typography uses a local Arial/Helvetica sans-serif stack. Editorial headlines use heavy weight, tight spacing and short phrases. Body copy stays sentence case. Controls have visible keyboard focus and a minimum 44px height. Reduced-motion preferences and larger supporting text are available from the menu.

## Asset manifest

| File | Use |
|---|---|
| `assets/branding/ringmaster-lockup-{gold,ivory,ink}.svg` | Transparent horizontal logos, 780 × 155 |
| `assets/branding/ringmaster-mark-{gold,ivory,ink}.svg` | Transparent emblems, 160 × 160 |
| `assets/branding/favicon.svg` | Dark app/favicon tile |
| `assets/marketing/arena-background.webp` | Large cinematic arena background, 1672 × 941 |
| `assets/marketing/ringmaster-backdrop.webp` | Website game-card background, 960 × 540 |
| `assets/marketing/arena-lines.svg` | Quiet, scalable ropes background, 1920 × 1080 |
| `assets/marketing/ringmaster-social-1200x630.png` | Website/social promotional card |
| `assets/marketing/ringmaster-square-1080.png` | Square promotional artwork |
| `ui/brand_assets.html` | Visual catalogue with download links |

Arena art was generated for this project with OpenAI image generation. It depicts a fictional empty arena, with no real promotion or talent. The emblem and layouts are original vector/layout work; outlined lettering uses DejaVu Sans Condensed Bold (font notice in `assets/branding/FONT-LICENSE.txt`). The arena artwork is promotional illustration, not a gameplay screenshot. Marketing remains labelled **In development**.

Regenerate the outlined logos with `python scripts/generate_brand_logos.py` after installing `fonttools` and DejaVu Sans Condensed Bold. Regenerate social layouts with `npm run assets:render` while the static server is running on port 3000; set `CHROMIUM_PATH` if needed.

## Rookie Quest handoff

The existing website uses `src/components/GameVisual.jsx`, with separate Jambaloop background and logo layers. Ringmaster can follow that structure:

1. Copy `ringmaster-backdrop.webp` to `public/brand/games/`.
2. Copy `ringmaster-lockup-gold.svg` to `public/brand/games/ringmaster-logo.svg`.
3. Replace the Ringmaster placeholder in `GameVisual` with these two layers, using a dark overlay for contrast and the logo’s intrinsic 780:155 aspect ratio.
4. Use the 1200 × 630 card for game announcements or social metadata and the square art for square placements.
5. Keep the current development status and source-code CTA until a public build is deliberately launched.

Suggested description: **Build a wrestling promotion, book the rivalries, and live with the fallout. Ringmaster puts you behind the curtain of your own wrestling world.**

This change prepares the assets in Ringmaster. It does not change or publish the Rookie Quest website.
