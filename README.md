# Mob forge

Roll mobs and bosses for the Dungeon Crawler Carl RPG in the browser, keep them in a local library, and export them as:

- **Obsidian notes** (`.md`, or a `.zip` for several) in the shape of the [Carl RPG Obsidian plugin](https://github.com/matalina/obsidian-carlrpg)'s mob template, with the `carl-creature` block.
- **Crawler Forge packs** (`.json`) that import into [Crawler Forge](https://crawlerforge.com/guides/file-formats), pack schema version 106.

The generator is ported from the plugin's mob forge (`src/forge/`), built on the Core Rulebook's "Create Your Own Mobs and Bosses" (pp. 270–273, Tables 50 and 51).

## Install and offline

Mob forge is a progressive web app. After the first visit it works with no connection; your library is already stored on the device.

- **Chrome, Edge, Android:** select **Install app** in the header (or the install icon in the address bar).
- **iPhone and iPad:** Safari → **Share** → **Add to Home Screen**.
- **Mac Safari:** **File** → **Add to Dock**.

When a new version is deployed, the app shows **A new version of Mob forge is ready** with an **Update** button. It never reloads by itself, so nothing you're editing is lost. Open tabs check for updates every hour.

Icons are generated from `public/favicon.svg` with `npm run icons` (config in `pwa-assets.config.ts`).

## Library and exports

Downloading a mob as a note or in a pack marks it **Exported** (editing it afterwards clears the mark). **Select not exported** picks the mobs that aren't in any download yet. Under **Clean up**, **Clear exported** deletes only exported mobs and **Clear all** empties the library; both ask first, and nothing is ever cleared automatically.

Pack files are named after the pack name, slugified: "Floor 3: Gutter Kings" downloads as `floor-3-gutter-kings.json`.

## Privacy

Everything runs in your browser. Saved mobs and export settings live in `localStorage` on your device; nothing is sent anywhere. Clearing site data deletes the library.

## Develop

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # exports checked against Crawler Forge's published schema
npm run build    # type-check and build to dist/
```

Stack: Vue 3, Vite, TypeScript, Tailwind CSS v4, [fflate](https://github.com/101arrowz/fflate) for zipping notes.

## Layout

```
src/
  lib/
    tables.ts        # rulebook tables and weighted attack tables
    generate.ts      # the mob generator
    stats.ts         # stat mods and sizes
    markdown.ts      # Obsidian note export
    crawlerforge.ts  # Crawler Forge pack export
    themes.ts        # neighborhood themes, rolled into packs
    library.ts       # localStorage library and settings
    download.ts      # file downloads and clipboard
  components/        # ForgeForm, MobCard, LibraryPanel, NeighborhoodPacks
examples/
  rural.theme.json   # a sample theme
tests/
  export.test.ts
  themes.test.ts
  fixtures/pack.schema.json   # from https://crawlerforge.com/schemas/pack.schema.json
```

When Crawler Forge bumps its schema version, download the new `pack.schema.json` into `tests/fixtures/`, update `SCHEMA_VERSION` in `src/lib/crawlerforge.ts`, and run `npm test`.

## Neighborhood packs

The **Neighborhood packs** panel turns a theme into one Crawler Forge pack per Neighborhood. A theme names a Neighborhood's mobs, and each mob carries a role, a size and lists of attacks and traits to roll on; it holds no floor or Level. Pick a floor (and a Level, or let the forge roll one in the floor's range for the rank), and the pack gets:

- every mob in the theme, rolled for that floor: stats from its role, attacks and traits picked from its lists (1 attack up to Level 4, 2 from Level 5, 3 and 2 traits for a Boss);
- the theme's roll charts, floor-free: a chart of its mobs, and one of attacks and one of traits per mob;
- a Forge pack (`packs`) named for the Neighborhood that groups them all.

Mob ids are stable per theme, mob and floor (`rural-tractor-golem-f6`), so a re-rolled pack imports over the last one.

A theme file looks like this (see [`examples/rural.theme.json`](examples/rural.theme.json)):

```json
{
  "id": "rural",
  "name": "Rural",
  "description": "Badly rendered small town.",
  "mobs": [
    {
      "name": "Tractor Golem",
      "creature": "Construct",
      "role": "brute",
      "size": 5,
      "attacks": [
        { "name": "Plow Through", "kind": "melee", "damageType": "Bludgeoning", "rangeFt": 30,
          "area": { "field": "line", "feet": 30 }, "debuff": { "name": "Take Down", "on": "majorFail" } }
      ],
      "traits": [{ "name": "Cold Start", "details": "Takes no Action on its first round." }]
    }
  ]
}
```

`role` is one of `brute`, `skirmisher`, `caster`, `sneak`, `showboat`, `even`; `kind` is `melee`, `ranged` or `spell`; `area.field` is `cone`, `radius` or `line`; a Debuff lands on any `hit` or on an Evade `majorFail`. Damage dice come from the Level (Table 51): an area or a Debuff each costs a die, never below 1d. `die` defaults to `d6`.

### Factions

A theme can split its mobs into sides, such as the Rural example's feuding Hatchett and McCray families:

```json
"factions": [
  { "name": "Hatchett", "description": "The moonshine family.",
    "mobs": ["Moonshine Ooze", "Feral Coonhound"],
    "traits": [{ "name": "Grudge", "details": "+1 to hit against anyone in the other family's colors." }] }
]
```

A mob listed under a side is rolled once for each side it's in, named `Feral Coonhound (Hatchett)` with that side's traits added to the ones it rolls; its id gets the side too (`rural-feral-coonhound-hatchett-f2`). A mob in no side is rolled as is, and a side with no `mobs` list takes every mob. The charts gain a sides chart, and the mobs chart notes each mob's sides.

## Crawler Forge mapping

| Forge | Crawler Forge |
| --- | --- |
| Rank | `kind` (`mob`/`boss`) and `bossTier` |
| Floor | `homeFloor` |
| Type | `type` |
| Move 30/40 | `overrides.move` |
| DR above or below the floor | `overrides.drBonus` |
| Radius area | `area.shape: "blast"` |
| Debuff on any hit | `onHit` |
| Debuff on Evade Major Fail | `onFail` |
| Traits | `abilities` |
| AI description | `description` (and the note's `[!danger]` callout) |
| Attack notes | attack `notes` |

Surprise, Evade, Health slots and to-hit are left for Crawler Forge to work out; they follow the same rules the forge uses. Each mob keeps its id, so importing it again is recognized as the same piece.

## Deploy

`netlify.toml` builds with `npm run build` and publishes `dist/`. Connect the repo in Netlify and it deploys on every push to `main`.

## Versioning

The app shows its version next to the title, and the version, commit and build date in the footer.

The version changes on every push by itself: the first two numbers come from `package.json` and the last is the number of commits on `main`. With `0.2.0` in `package.json` and 15 commits, the app shows `0.2.15`; the next push shows `0.2.16`. Netlify's build command fetches the full git history so the count is right.

For a bigger jump, edit the first two numbers in `package.json` (`0.3.0`, `1.0.0`); the last number in `package.json` is ignored.
