# Carl Forge

**Live at [carl.matalina.me](https://carl.matalina.me).**

Roll mobs, bosses, loot boxes and magic items for the Dungeon Crawler Carl RPG in the browser, keep them in a local library, and export them as:

- **Obsidian notes** (`.md`, or a `.zip` for several) in the shape of the [Carl RPG Obsidian plugin](https://github.com/matalina/obsidian-carlrpg)'s mob template, with the `carl-creature` block.
- **Crawler Forge packs** (`.json`) that import into [Crawler Forge](https://crawlerforge.com/guides/file-formats), pack schema version 106.

Both import back into the library with **Import pack or notes**: a pack brings back all its mobs, and each note is one mob (`.md` files only, not the `.zip`; unzip it and pick the notes). A mob already in the library is replaced only when the file's copy is newer. Notes don't record the floor, so an imported note takes its floor from its DR.

The generator is ported from the plugin's mob forge (`src/forge/`), built on the Core Rulebook's "Create Your Own Mobs and Bosses" (pp. 270–273, Tables 50 and 51).

## Loot

The **Loot** tab rolls loot boxes and magic items from the Core Rulebook's "Loot" (pp. 215–220, Tables 38–42) and the Atlas: Tutorial Floors (pp. 20–27). The tab you're on is kept in the address (`#loot`), and both tabs keep their unsaved work while you switch.

- **Magic item:** pick a tier and floor, and optionally the item type and the thing to enchant. It rolls Table 38 for the type (unless you chose one), then once per tier on Table 39, 40 or 41: none for Bronze (a mundane item), one for Silver, up to five for Celestial. X values follow the tier (Silver +2 Stat or +1 Skill Rank, up to Celestial +20% Stat or +6 Ranks). Something Unique stops the rolls and rolls Table 42, noting how many rolls it took in. Names follow the book's "Thing of the Adjective Creator", with "Enchanted" for Gold to Legendary.
- **Loot box:** pick a tier, floor and box type (or a Boss, which sets the Boss Box tier). A box holds one magic item or a scroll or spellbook, one or two of the tier's consumables, sometimes a permanent Skill potion, and almost always the tier's gold (1d10 for Bronze up to 1d10×10,000 for Legendary; none for Celestial). Goblin, Pet, Survivor's, Lucky, Mechanic's, Looter, Assassin's, Savage and Asshole boxes add a themed extra.

Every line can be edited: rewrite an enchantment, add or remove lines, name the box and say why it was awarded. A rewritten enchantment exports as text rather than as the rolled bonus. **How it was rolled** lists every die.

Loot has its own library, with the same Exported marks and clean-up buttons, and three ways out:

- **Crawler Forge pack** (`.json`): `items` with their effects, the roll log in `generated` and Something Unique in `unique`, and `lootBoxes` whose contents point at those items.
- **Obsidian notes**: a `carl-item` note per item (flat Stat and DR bonuses in `bonuses`, everything else in `abilities`), and a `carl/loot` note per box with a `[!loot|tier]` callout linking its items. A box downloads with its item notes, as a `.zip`.
- **Copy text**, for pasting anywhere.

Both files import back. Pick a box's note together with its item notes so the links find their items.

## Races and Classes

The **Races & Classes** tab is a calculator for the Core Rulebook's Race & Class Point Build System (pp. 158–162). Choose Race (25 Build Points) or Class (30), then add benefits and detriments from the menus. Each one asks for what it needs (a Stat, a Skill or Spell, a damage type, or a few words), and the tab keeps the running total:

- Detriments add at most 5 Build Points. Stat and Skill penalties earn 1 point per −2.
- It warns when you go over budget, take DR past +3, put more than 5 Ranks into Passive Skills and Spells in a Class, or take the same non-stacking benefit twice.
- Your own benefits and detriments take whatever cost you agree with your GM.

The write-up follows the book's Dungeon Dad example. Copy it as text or as an Obsidian note (with a table of the Build Points), or save it to the tab's own list in this browser.

## Install and offline

Carl Forge is a progressive web app. After the first visit it works with no connection; your library is already stored on the device.

- **Chrome, Edge, Android:** select **Install app** in the header (or the install icon in the address bar).
- **iPhone and iPad:** Safari → **Share** → **Add to Home Screen**.
- **Mac Safari:** **File** → **Add to Dock**.

When a new version is deployed, the app shows **A new version of Carl Forge is ready** with an **Update** button. It never reloads by itself, so nothing you're editing is lost. Open tabs check for updates every hour.

Icons are generated from `public/favicon.svg` with `npm run icons` (config in `pwa-assets.config.ts`).

## Library and exports

Downloading a mob as a note or in a pack marks it **Exported** (editing it afterwards clears the mark). **Select not exported** picks the mobs that aren't in any download yet. Under **Clean up**, **Clear exported** deletes only exported mobs and **Clear all** empties the library; both ask first, and nothing is ever cleared automatically.

Pack files are named after the pack name, slugified: "Floor 3: Gutter Kings" downloads as `floor-3-gutter-kings.json`.

## Privacy

Everything runs in your browser. Saved mobs, loot and export settings live in `localStorage` on your device; nothing is sent anywhere. Clearing site data deletes the library.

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
    library.ts       # localStorage library and settings
    download.ts      # file downloads and clipboard
    importers.ts     # mob pack and note import
    loot/            # loot tables, generator, exports, import and library
  components/        # ForgeForm, MobCard, LibraryPanel
    loot/            # LootTab, LootForm, LootCard, ItemEditor, LootLibraryPanel
tests/
  export.test.ts
  import.test.ts
  loot.test.ts
  fixtures/pack.schema.json   # from https://crawlerforge.com/schemas/pack.schema.json
```

When Crawler Forge bumps its schema version, download the new `pack.schema.json` into `tests/fixtures/`, update `SCHEMA_VERSION` in `src/lib/crawlerforge.ts`, and run `npm test`.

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

The version changes on every push by itself: the first two numbers come from `package.json`, and the last is the number of commits since the commit that last changed the version in `package.json`. The commit that bumps `package.json` to `0.3.0` shows `0.3.0`, the next push `0.3.1`, and so on. Netlify's build command fetches the full git history so the count is right.

For a bigger jump, edit the first two numbers in `package.json` (`0.4.0`, `1.0.0`); the count starts again at `.0`. The last number in `package.json` is ignored.
