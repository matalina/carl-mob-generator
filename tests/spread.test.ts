import { describe, expect, it } from 'vitest';
import { forgeMob, statSpread } from '../src/lib/generate';
import { STAT_KEYS } from '../src/lib/tables';

describe('statSpread', () => {
	it('prints the Mob Kit worked example for a Level 6 Brute', () => {
		const s = statSpread(6, 'Mob', 'brute');
		expect(STAT_KEYS.map((k) => s[k].text)).toEqual([
			'8 (2d4+3)',
			'2 (2d4−3)',
			'8 (2d4+3)',
			'3 (2d4−2)',
			'2 (2d4−3)',
		]);
	});

	it('uses bigger swing dice at higher Levels and the top dice past Level 400', () => {
		expect(statSpread(2, 'Mob', 'even').strength.dice).toMatch(/^1d3/);
		expect(statSpread(10, 'Mob', 'brute').strength.text).toBe('12 (3d6+2)');
		expect(statSpread(500, 'Mob', 'even').strength.dice).toMatch(/^4d20/);
	});

	it('averages close to what the forge rolls', () => {
		for (const [rank, level] of [['Mob', 30], ['City Boss', 40]] as const) {
			const s = statSpread(level, rank, 'caster');
			const runs = 400;
			const sum = Object.fromEntries(STAT_KEYS.map((k) => [k, 0]));
			for (let i = 0; i < runs; i++) {
				const m = forgeMob({ floor: 5, level, rank, size: 4, creature: 'Fey', role: 'caster', armor: null });
				for (const k of STAT_KEYS) sum[k] += m.stats[k];
			}
			for (const k of STAT_KEYS) expect(Math.abs(sum[k] / runs - s[k].average)).toBeLessThan(2);
		}
	});
});
