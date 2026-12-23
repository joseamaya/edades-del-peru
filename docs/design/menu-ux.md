# Epic onboarding and campaign flow

Player-facing UX for the title movie, main menu, skirmish setup and the La Senda del Sol
campaign. The visual language is Andean codex/epic: obsidian and gold, textile geometry,
large landscape, restrained motion. Age of Empires and 0 A.D. are used as **UX references
only**; no assets or text are copied.

## The home: landing and main menu

The landing (static HTML in `index.html`) and the main menu (`renderMainMenu` in `src/ui/SeriesMenu.ts`) are **one
screen in two states**. Both use the `.home` classes of `src/styles/home.css`, with the title in the same corner and
the same scenes behind (`src/ui/homeScene.ts`). The look is the site's own: Caral ochre for the one primary action,
red for the stepped fret, cotton white for text on a dark earth shade. No frames or gold gradients.

1. **Landing**: title, one sentence on what the game is, **Jugar gratis**, the links and the five campaigns on a line
   of time. Pointing at or focusing the button starts downloading the game bundle; nothing heavy loads before that.
2. **Entering**: the scene and the title stay, and the text gives way to «Preparando el juego…». A failed download
   says so and offers **Reintentar**. `?menu=1` starts in this state.
3. **Main menu**: fades in on the scene the landing was showing and focuses its primary button.

Entry order of the menu:

- the primary button: **Continuar partida** when a save exists, otherwise **Jugar** the next mission with its place in
  the campaign (with a save, the next mission is the first entry of the list)
- Campañas, Escaramuza (only outside the campaign-only release), Códice, Cómo jugar, Opciones, Créditos, Ver
  introducción and, when there is one, the last replay
- the line of time: each campaign with its years and progress; hovering or focusing one shows its scene, and pressing
  it opens the campaign path on that chapter
- Conoce el juego, GitHub and TikTok

The five scenes change every 9 seconds; they stop while a chapter is hovered or focused, and never cycle under
`prefers-reduced-motion`. Under 700 px the scene takes the top of the screen and the actions the bottom, the list
goes to two columns and the line of time names only the current campaign.

[Before and after, desktop and phone](../media/home-before-after-2026-12-23.webp) ·
[the other four scenes](../media/home-ages-2026-12-23.webp).

The menu boots a world that nobody sees, so it skips the rigged models (`skipModelAssets`); every way out of the
menu reloads the page with the right ones.

The **title gate** (`showTitleIntro`, with **Entrar**, then the `SERIES_INTRO` movie) only appears when the landing is
skipped without `?menu=1` or a match parameter. The movie can be replayed from **Ver introducción**.

## Campaign path

Rendered by `renderCampaignPath`. `Culturas Preincas`, `El Tahuantinsuyo`, `El Virreinato`, `La Independencia`
and `La República` are five chapter cards in a row (art or campaign colour, roman numeral, era, state badge:
Disponible, En curso, Completada, Bloqueada). Selecting an open card shows its summary (`CampaignDef.summary`),
its prologue and its four-entry launch catalogue in order, each with its number («Misión N de 4»), subtitle,
a short blurb from the mission history and a play or replay button. Planned entries show «En desarrollo» and
never gate a released mission.

**Every released mission is open from a fresh profile** (`campaignIsReleased` in
`src/campaign/defs/campaigns.ts`, listed by `seriesMissions`): no mission needs the previous one, so the campaign
path is chronological guidance, not a gate. The opening is temporary: `OPEN_ALL_MISSIONS` in
`src/core/release.ts` turns the per-chapter gate back on. The menu recommends the first unfinished mission;
completed missions keep their tick and replay. Planned entries are skipped because they are not playable, and a
chapter without a released mission stays locked.
[Captured hub with all four Preinca missions open](../media/campaign-hub-2026-12-01.webp).

Progress lives in `peru-campaign` as a versioned JSON object. The old numeric value is migrated to the
released mission order (legacy `2` becomes Caral + Chavín); old draft missions are not deleted from the code,
but they do not carry into release progress.

## Mission flow

Campaign path → mission intro (when the mission has one, e.g. Caral's three narrated beats) → mission
briefing → chapter title card → camera flyover → gameplay. The victory screen is an epilogue page with
"Continuar" to the next mission of the campaign.

The **briefing** (`src/ui/MissionBriefing.ts`) is a full-screen chapter page: the mission's own art as the
backdrop (or a plain one lit with the campaign colour, never another mission's image), the story, context,
"¿Sabías que…?", commanders and sources on the left; a sheet on the right with the facts (period, geography,
sides), the visible objectives as a checklist with an "Opcional" tag, the focused "▶ COMENZAR MISIÓN"
button and "← Volver a campañas".

## Asset provenance

`public/media/menu/caral-dawn.webp` is a graded runtime capture of `m1_caral` (regenerated by
`node scripts/capture_caral_intro.mjs --only=menu`). The campaign and mission thumbnails reuse Caral's intro
captures (`CAMPAIGN_ART`, `MISSION_ART` in `src/ui/menuArt.ts`). They are atmospheric game captures,
**not** historical photographs and **not** Blender renders; see `public/media/menu/PROVENANCE.md` and the
root `PROVENANCE.md`.

## Accessibility

- Skip button and `Esc` for every cinematic; `Enter`/`Space` advances.
- `prefers-reduced-motion` removes the backdrop drift and the menu and briefing entrance animations.
- Keyboard focus starts on **Entrar**; in the briefing it starts on **COMENZAR MISIÓN**, so `Enter`
  starts the mission; menu controls and campaign cards are real buttons.
- The background is a static WebP, so the menu does not add a second 3D render.
