import { readFileSync } from 'node:fs';
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import { dieRanges, neighborhoodPack, parseTheme, rollThemeMob, themeCharts, themeDice, themeProblems } from '../src/lib/themes';

const schema = JSON.parse(readFileSync(new URL('./fixtures/pack.schema.json', import.meta.url), 'utf8'));
const ajv = new Ajv2020({ strict: false, allErrors: true });
addFormats.default(ajv);
const validate = ajv.compile(schema);

const rural = parseTheme(readFileSync(new URL('../examples/rural.theme.json', import.meta.url), 'utf8'));

describe('themes', () => {
	it('accepts the Rural example and explains a broken theme', () => {
		expect(rural.mobs).toHaveLength(8);
		expect(themeProblems({ name: 'X', mobs: [{ name: 'Y', role: 'tank', size: 9, attacks: [], traits: [] }] })).toEqual([
			'Mob 1 (Y) has an unknown role; use one of brute, skirmisher, caster, sneak, showboat, even.',
			'Mob 1 (Y) needs a size from 1 to 8.',
			'Mob 1 (Y) needs at least one attack.',
		]);
		expect(() => parseTheme('{')).toThrow("That isn't valid JSON.");
	});

	it('takes a die per area and per Debuff, never below 1d', () => {
		const [spray] = rural.mobs[0]!.attacks; // cone + Debuff
		expect(themeDice(spray!, 3)).toBe(1);
		expect(themeDice(spray!, 40)).toBe(3);
		expect(themeDice({ ...spray!, area: null, debuff: null }, 40)).toBe(5);
	});

	it('rolls a mob from its role with attacks and traits from its lists', () => {
		const tm = rural.mobs[3]!; // Tractor Golem, brute
		const m = rollThemeMob(rural, tm, { floor: 6, level: 12 }, 2);
		expect(m).toMatchObject({ id: 'rural-tractor-golem-f6-2', name: 'Tractor Golem 2', opts: { floor: 6, level: 12, role: 'brute' } });
		expect(m.mob.attacks).toHaveLength(2);
		for (const a of m.mob.attacks) expect(tm.attacks.map((x) => x.name)).toContain(a.name);
		expect(m.traits).toHaveLength(1);
		const total = Object.values(m.mob.stats).reduce((s, v) => s + v, 0);
		expect(total).toBe(5 + 3 * 12);
		const boss = rollThemeMob(rural, tm, { floor: 6, rank: 'Neighborhood Boss' });
		expect(boss.mob.attacks).toHaveLength(3);
		expect(boss.traits).toHaveLength(2);
	});

	it('shares a die out evenly over the rows', () => {
		expect(dieRanges(8)).toEqual({ die: 'd8', ranges: [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 8]] });
		expect(dieRanges(3)).toEqual({ die: 'd4', ranges: [[1, 1], [2, 3], [4, 4]] });
		const { ranges } = dieRanges(7);
		expect(ranges.at(-1)![1]).toBe(8);
		expect(themeCharts(rural)).toHaveLength(1 + 1 + 8 * 2);
	});
});

describe('neighborhood pack', () => {
	it('validates against the published schema on every floor and rank', () => {
		for (const floor of [1, 3, 9, 18])
			for (const rank of ['Mob', 'Neighborhood Boss'] as const) {
				const pack = neighborhoodPack(rural, { floor, rank, author: 'GM', copies: 2 });
				expect(validate(pack) ? [] : validate.errors?.slice(0, 5)).toEqual([]);
			}
	});

	it('groups the mobs and charts into one Forge pack named for the neighborhood', () => {
		const pack = neighborhoodPack(rural, { floor: 2, author: 'GM' });
		expect(pack.name).toBe('Rural (Floor 2)');
		expect(pack.mobs).toHaveLength(11);
		expect(pack.packs[0]!.members).toHaveLength(11 + 18);
		const ids = [...pack.mobs.map((m) => m.id), ...(pack.tables ?? []).map((t) => t.id), pack.packs[0]!.id];
		expect(new Set(ids).size).toBe(ids.length);
		expect(neighborhoodPack(rural, { floor: 2, author: 'GM', skipCharts: true, name: 'Hollow Creek' })).toMatchObject({ name: 'Hollow Creek' });
	});
});

describe('theme factions', () => {
	it('rolls a mob once per side it fights for, with that side\'s traits', () => {
		const mobs = neighborhoodPack(rural, { floor: 2, author: '' }).mobs;
		const names = mobs.map((m) => m.name);
		expect(names).toContain('Feral Coonhound (Hatchett)');
		expect(names).toContain('Feral Coonhound (McCray)');
		expect(names).toContain('Scarecrow Deacon');
		expect(names).toContain('Moonshine Ooze (Hatchett)');
		expect(names).not.toContain('Moonshine Ooze (McCray)');
		expect(mobs).toHaveLength(11);
		const hound = rollThemeMob(rural, rural.mobs[2]!, { floor: 2 }, 1, rural.factions![1]);
		expect(hound.id).toBe('rural-feral-coonhound-mccray-f2');
		expect(hound.traits.map((t) => t.name)).toEqual(expect.arrayContaining(['Home Cooking', 'Grudge']));
		expect(hound.traits).toHaveLength(3);
	});

	it('charts the sides and flags a side that lists a missing mob', () => {
		const sides = themeCharts(rural).find((c) => c.name === 'Rural: sides');
		expect(sides?.entries).toHaveLength(2);
		expect(themeProblems({ ...rural, factions: [{ name: 'Z', mobs: ['Nobody'], traits: [] }] })).toEqual([
			'Faction 1 (Z) lists "Nobody", which isn\'t one of the theme\'s mobs.',
		]);
	});

	it('still builds a valid pack with factions', () => {
		expect(validate(neighborhoodPack(rural, { floor: 9, author: '', rank: 'Neighborhood Boss' })), JSON.stringify(validate.errors)).toBe(true);
	});
});
