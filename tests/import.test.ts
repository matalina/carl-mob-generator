import { describe, expect, it } from 'vitest';
import { crawlerForgePack } from '../src/lib/crawlerforge';
import { forgeMob, type ForgeOptions } from '../src/lib/generate';
import { readNote, readPack } from '../src/lib/importers';
import { mobNote } from '../src/lib/markdown';
import { RANKS, ROLES, type Role } from '../src/lib/tables';
import type { SavedMob } from '../src/lib/types';

function saved(opts: Partial<ForgeOptions>, i: number): SavedMob {
	const full: ForgeOptions = { floor: 3, level: 14, rank: 'Mob', size: 4, creature: 'Humanoid', role: 'brute', armor: null, ...opts };
	const now = new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString();
	return {
		id: `mob-test-${i}`,
		name: `Test mob ${i}`,
		description: 'A test.\nTwo lines.',
		opts: full,
		mob: (() => { const m = forgeMob(full); m.attacks.forEach((a) => (a.notes ??= '')); return m; })(),
		traits: [{ name: 'Bad reflux', details: 'Smells: awful' }, { name: 'Name only', details: '' }],
		createdAt: now,
		updatedAt: now,
	};
}

const mimic: SavedMob = {
	id: 'mob-f1ed611a71c0',
	name: 'Fledgling Mimic',
	description: "Still learning how to take shape. That's probably what the ladies saw.",
	opts: { floor: 1, level: 1, rank: 'Mob', size: 4, creature: 'Mimic', role: 'skirmisher', armor: null },
	mob: {
		level: 1, floor: 1, rank: 'Mob', size: 4, creature: 'Mimic', hpSlots: 1, move: 20, dr: 1,
		stats: { strength: 1, intelligence: 2, constitution: 1, dexterity: 3, charisma: 1 },
		attacks: [{
			name: 'Melee attack', kind: 'melee', stat: 'strength', mod: 1, diceCount: 1, die: 'd8',
			damageType: 'Slashing', rangeFt: 10, area: null, splash: false, armorPiercing: false,
			debuff: { name: 'Paralyzed', on: 'hit' }, notes: '',
		}],
	},
	traits: [{ name: 'Spontaneous Glurp', details: 'Accidentally turns back into itself for 1 round and is vulnerable to gossip.' }],
	createdAt: '2026-12-13T11:19:25.496Z',
	updatedAt: '2026-12-13T11:19:25.496Z',
};

const many = () => {
	const out: SavedMob[] = [];
	let i = 0;
	for (const rank of RANKS)
		for (const role of Object.keys(ROLES) as Role[])
			for (const floor of [1, 6, 18]) out.push(saved({ rank, role, floor, size: 1 + (i % 8), level: 1 + ((i * 37) % 400), armor: i % 4 === 0 ? 2 : null }, i++));
	return out;
};

describe('Crawler Forge pack import', () => {
	it('reads the mimic back exactly', () => {
		const [back] = readPack(JSON.stringify(crawlerForgePack([mimic], { author: '' })));
		expect(back!.mob).toEqual(mimic.mob);
		expect(back).toMatchObject({ id: mimic.id, name: mimic.name, description: mimic.description, traits: mimic.traits, updatedAt: mimic.updatedAt });
	});

	it('round-trips every rank, role, floor and size', () => {
		const mobs = many();
		const back = readPack(JSON.stringify(crawlerForgePack(mobs, { author: '' })));
		back.forEach((b, i) => {
			const m = mobs[i]!;
			// Crawler Forge caps stats at 999, so those come back capped.
			const capped = Object.fromEntries(Object.entries(m.mob.stats).map(([k, v]) => [k, Math.min(999, v)]));
			expect(b.mob).toEqual({ ...m.mob, stats: capped });
			expect(b.traits).toEqual(m.traits);
		});
	});

	it('refuses a file with no mobs', () => {
		expect(() => readPack('{"schemaVersion":106}')).toThrow(/No mobs/);
	});
});

describe('Obsidian note import', () => {
	it('reads the mimic back exactly', () => {
		const back = readNote(mobNote(mimic), 'Fledgling Mimic.md');
		expect(back.mob).toEqual(mimic.mob);
		expect(back).toMatchObject({ name: mimic.name, description: mimic.description, traits: mimic.traits });
	});

	it('round-trips every rank, role and size', () => {
		for (const m of many()) {
			const back = readNote(mobNote(m));
			const { floor: _f, ...rest } = back.mob;
			const { floor: _g, ...want } = m.mob;
			// A note has no floor; it comes back from DR, and attack kinds come back from names and range.
			expect({ ...rest, attacks: rest.attacks.map(({ kind: _k, stat: _s, ...a }) => a) }).toEqual({
				...want,
				attacks: want.attacks.map(({ kind: _k, stat: _s, ...a }) => a),
			});
			expect(back.name).toBe(m.name);
			expect(back.description).toBe(m.description);
			expect(back.traits).toEqual(m.traits);
		}
	});

	it('refuses a note with no frontmatter', () => {
		expect(() => readNote('# Just a heading')).toThrow(/frontmatter/);
	});
});
