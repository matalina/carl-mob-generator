import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import { crawlerForgeLootPack } from '../src/lib/loot/crawlerforge';
import { type LootBox, type MagicItem, rollBox, rollItem } from '../src/lib/loot/generate';
import { readLootNotes, readLootPack } from '../src/lib/loot/importers';
import { boxNotes, itemNote, itemText, boxText } from '../src/lib/loot/markdown';
import { BOX_TYPES, type ItemKind, TIER_ROLLS, TIERS } from '../src/lib/loot/tables';

const schema = JSON.parse(readFileSync(new URL('./fixtures/pack.schema.json', import.meta.url), 'utf8'));
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats.default(ajv);
const validate = ajv.compile(schema);

const KINDS: (ItemKind | null)[] = [null, 'mundane', 'clothing', 'accessory'];

function manyItems(): MagicItem[] {
	const out: MagicItem[] = [];
	for (let i = 0; i < 40; i++) for (const tier of TIERS) for (const kind of KINDS) out.push(rollItem({ tier, floor: 1 + (i % 18), kind }));
	return out;
}
function manyBoxes(): LootBox[] {
	const out: LootBox[] = [];
	for (let i = 0; i < 10; i++) for (const tier of TIERS) for (const type of BOX_TYPES) out.push(rollBox({ tier, floor: 1 + (i % 6), type }));
	return out;
}

describe('magic items', () => {
	it('follow the tier rolls and stop at Something Unique', () => {
		for (const item of manyItems()) {
			const enchantRolls = item.rolls.filter((r) => ['39', '40', '41'].includes(r.table));
			const unique = item.enchantments.find((e) => e.kind === 'unique');
			if (item.tier === 'bronze' && !item.rolls.length) continue; // mundane gear
			if (unique) {
				expect(item.enchantments.at(-1)).toBe(unique);
				expect(unique.unique!.absorbedRolls).toBe(TIER_ROLLS[item.tier] - enchantRolls.length);
			} else expect(enchantRolls).toHaveLength(TIER_ROLLS[item.tier]);
			expect(item.name).toBeTruthy();
			if (['gold', 'platinum', 'legendary'].includes(item.tier)) expect(item.name).toMatch(/^Enchanted /);
		}
	});

	it('use X values by tier', () => {
		for (const item of manyItems())
			for (const e of item.enchantments) {
				if (e.kind === 'stat' && item.tier === 'silver') expect(e.amount).toBe(2);
				if (e.kind === 'stat' && item.tier === 'gold') expect(e.amount).toBeGreaterThanOrEqual(3);
				if (e.kind === 'stat' && item.tier === 'legendary') expect(e.percent).toBe(10);
				if (e.kind === 'skill' && item.tier === 'celestial') expect(e.ranks).toBe(6);
				if (e.kind === 'passive') expect(e.ranks).toBe(item.floor);
			}
	});
});

describe('loot boxes', () => {
	it('hold a main prize, consumables and usually gold; Celestial has none', () => {
		for (const box of manyBoxes()) {
			expect(['item', 'scroll', 'spellbook']).toContain(box.contents[0]!.kind);
			expect(box.contents.some((l) => l.kind === 'consumable')).toBe(true);
			if (box.tier === 'celestial') expect(box.contents.some((l) => l.kind === 'gold')).toBe(false);
			for (const l of box.contents) if (l.kind === 'gold' && box.tier === 'bronze') expect(l.amount).toBeLessThanOrEqual(10);
		}
	});
});

describe('Crawler Forge loot pack', () => {
	it('validates against the published schema', () => {
		const pack = crawlerForgeLootPack({ items: manyItems(), boxes: manyBoxes() }, { author: '' });
		const ok = validate(pack);
		expect(ok ? [] : validate.errors?.slice(0, 5)).toEqual([]);
	});

	it('stays valid with hand edits', () => {
		const item = rollItem({ tier: 'gold', floor: 3, kind: 'clothing' });
		item.enchantments.push({ kind: 'stat', text: 'x'.repeat(500), custom: true });
		item.name = '';
		const pack = crawlerForgeLootPack({ items: [item], boxes: [] }, { author: 'GM' });
		expect(validate(pack) ? [] : validate.errors?.slice(0, 5)).toEqual([]);
	});

	it('round-trips items and boxes', () => {
		const items = manyItems();
		const boxes = manyBoxes();
		const back = readLootPack(JSON.stringify(crawlerForgeLootPack({ items, boxes }, { author: '' })));
		expect(back.items).toHaveLength(items.length);
		expect(back.boxes).toHaveLength(boxes.length);
		back.items.forEach((b, i) => {
			const a = items[i]!;
			expect({ id: b.id, name: b.name, tier: b.tier, slot: b.slot, kind: b.kind, floor: b.floor }).toEqual({
				id: a.id, name: a.name, tier: a.tier, slot: a.slot, kind: a.kind, floor: a.floor,
			});
			expect(b.enchantments.map((e) => e.text)).toEqual(a.enchantments.map((e) => e.text));
		});
		back.boxes.forEach((b, i) => {
			const a = boxes[i]!;
			expect(b.contents.map((l) => l.kind)).toEqual(a.contents.map((l) => (l.kind === 'consumable' ? 'consumable' : l.kind)));
		});
	});
});

describe('Obsidian loot notes', () => {
	it('round-trip items through carl-item notes', () => {
		for (const item of manyItems().slice(0, 200)) {
			const { items } = readLootNotes([{ name: 'x.md', text: itemNote(item) }]);
			const back = items[0]!;
			expect(back.name).toBe(item.name);
			expect(back.tier).toBe(item.tier);
			expect(back.slot).toBe(item.slot);
			expect(back.enchantments.map((e) => e.text).sort()).toEqual(item.enchantments.map((e) => e.text).sort());
		}
	});

	it('round-trip boxes with their item notes, and skip other notes', () => {
		for (const box of manyBoxes().slice(0, 60)) {
			const files = boxNotes(box).map(([name, text]) => ({ name, text }));
			files.push({ name: 'mob.md', text: '---\ntags:\n  - carl/creature\n---\n# Rat\n' });
			const back = readLootNotes(files);
			expect(back.problems).toEqual(['mob.md: not an item or loot box note.']);
			expect(back.items).toHaveLength(0);
			const b = back.boxes[0]!;
			expect(b.name).toBe(box.name);
			expect(b.tier).toBe(box.tier);
			expect(b.contents.map((l) => (l.kind === 'item' ? l.item.name : l.kind))).toEqual(
				box.contents.map((l) => (l.kind === 'item' ? l.item.name : l.kind)),
			);
		}
	});
});

describe('plain text', () => {
	it('lists the box and its items', () => {
		const box = rollBox({ tier: 'gold', floor: 3, type: 'Goblin' });
		const text = boxText(box);
		expect(text.startsWith('Gold Goblin Box')).toBe(true);
		const first = box.contents[0]!;
		if (first.kind === 'item') expect(text).toContain(itemText(first.item).split('\n')[0]!);
	});
});

describe('spells', () => {
	it('never offer Heal, which every crawler has at Rank 1 maximum', () => {
		const spells = [
			...manyItems().flatMap((i) => i.enchantments.flatMap((e) => (e.kind === 'spell' ? [e.skill] : []))),
			...manyBoxes().flatMap((b) => b.contents.flatMap((l) => (l.kind === 'scroll' || l.kind === 'spellbook' ? [l.spell] : []))),
		];
		expect(spells.length).toBeGreaterThan(0);
		expect(spells).not.toContain('Heal');
	});
});
