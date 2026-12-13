import { describe, expect, it } from 'vitest';
import { blankBuild, type Build, buildNote, buildText, type Pick, tally, writeUp } from '../src/lib/build/calc';
import { BENEFITS, DETRIMENTS } from '../src/lib/build/menu';

let n = 0;
const pick = (option: string, detail = '', count = 1, cost?: number): Pick => ({ uid: String(n++), option, detail, count, cost });

function build(kind: Build['kind'], benefits: Pick[], detriments: Pick[] = []): Build {
	return { ...blankBuild(kind), name: 'Test', benefits, detriments };
}

describe('the Build Point calculator', () => {
	it('gives Races 25 points and Classes 30', () => {
		expect(tally(build('race', [])).budget).toBe(25);
		expect(tally(build('class', [])).budget).toBe(30);
	});

	it('charges each tier its cost, and stacking options per count', () => {
		const t = tally(build('class', [pick('stat', 'cha', 2), pick('skill', 'Catcher', 3), pick('rage'), pick('poison-immune'), pick('fly')]));
		// 2×1 + 3×2 + 3 + 4 + 6
		expect(t.spent).toBe(21);
		expect(t.left).toBe(9);
		expect(t.stats.cha).toBe(2);
		expect(t.skills).toEqual([{ name: 'Catcher', ranks: 3, spell: false, passive: true }]);
	});

	it('earns 1 point per −2 of Stat or Skill penalties, and caps detriments at 5', () => {
		const some = tally(build('class', [], [pick('stat-penalty', 'dex', 2), pick('vuln-uncommon', 'Necrotic')]));
		expect(some.earned).toBe(2);
		expect(some.budget).toBe(32);
		expect(some.stats.dex).toBe(-2);

		const odd = tally(build('class', [], [pick('stat-penalty', 'dex', 3)]));
		expect(odd.earned).toBe(1);
		expect(odd.warnings.join(' ')).toMatch(/odd −1/);

		const lots = tally(build('race', [], [pick('stat-cap', 'int'), pick('vuln-common', 'Fire'), pick('must-worship')]));
		expect(lots.earnedRaw).toBe(7);
		expect(lots.earned).toBe(5);
		expect(lots.budget).toBe(30);
	});

	it('warns about going over budget, DR past +3 and more than 5 Passive Ranks in a Class', () => {
		const t = tally(build('class', [pick('dr', '', 4), pick('skill', 'Dodge', 4), pick('skill', 'Hot Stuff Aura', 2), pick('fly'), pick('fly')]));
		const w = t.warnings.join('\n');
		expect(t.spent).toBe(8 + 8 + 4 + 12);
		expect(w).toMatch(/over budget/);
		expect(w).toMatch(/DR from benefits tops out at \+3/);
		expect(w).toMatch(/more than 5 Ranks of Passive/);
		expect(w).toMatch(/taken twice/);
		// Races have no Passive cap.
		expect(tally(build('race', [pick('skill', 'Dodge', 6)])).warnings.join('\n')).not.toMatch(/Passive/);
	});

	it('writes it up like the book: shared Stat and Skill lines, DR, then the rest', () => {
		const b = build(
			'class',
			[
				pick('stat', 'cha', 2), pick('stat', 'str'), pick('stat', 'con'),
				pick('skill', 'Catcher', 3), pick('skill', 'Repair', 2), pick('skill', 'Tactics', 2), pick('skill', 'Hot Stuff Aura', 2),
				pick('dr', '', 2),
				pick('custom', 'You roll a bonus 1d4 when you make the Help or Intervene Actions', 1, 2),
			],
			[pick('stat-penalty', 'dex', 2), pick('vuln-uncommon', 'Necrotic')],
		);
		expect(writeUp(b)).toEqual([
			'+2 Charisma',
			'+1 Strength and Constitution',
			'−2 Dexterity',
			'+3 Catcher Skill',
			'+2 Repair and Tactics Skills',
			'+2 Hot Stuff Aura Spell',
			'+2 DR',
			'You roll a bonus 1d4 when you make the Help or Intervene Actions',
			'Vulnerability: Necrotic damage',
			'Silver Earth Box, with a guaranteed Earth Hobby Potion',
		]);
		expect(tally(b).spent).toBe(4 + 6 + 4 + 4 + 4 + 4 + 2);
		expect(buildText(b)).toContain('- +2 DR');
		expect(buildNote(b)).toMatch(/^---\nname: "Test"\nkind: class\norigin: earth\nbuildPoints: 28\/32/);
	});

	it('every menu option has a unique id and a positive cost (penalties aside)', () => {
		for (const list of [BENEFITS, DETRIMENTS]) {
			const ids = list.map((o) => o.id);
			expect(new Set(ids).size).toBe(ids.length);
		}
		expect(BENEFITS.every((o) => [1, 2, 3, 4, 6].includes(o.cost))).toBe(true);
		expect(DETRIMENTS.filter((o) => !o.id.endsWith('-penalty')).every((o) => [1, 2, 3].includes(o.cost))).toBe(true);
	});
});
