import { type CustomDefs, findType, NO_CUSTOM, resolveRole, type RoleDef, type TypeDef } from './custom';
import { statMod } from './stats';
import {
	AREAS,
	type AreaField,
	ATTACK_LABELS,
	type AttackKind,
	BOSS_TIERS,
	DAMAGE_TYPES,
	DEBUFFS,
	DIE_SIZES,
	LEVEL_ROWS,
	RANGES,
	type Rank,
	STAT_KEYS,
	type StatKey,
	type Weighted,
} from './tables';
import type { Trait } from './types';

export interface ForgeOptions {
	floor: number;
	level: number;
	rank: Rank;
	/** Size value 1–8. */
	size: number;
	creature: string;
	/** A built-in role key or a custom role's id. */
	role: string;
	/** Extra DR from armor or hide; null picks one from the role. */
	armor: number | null;
}

export interface ForgedAttack {
	name: string;
	kind: AttackKind;
	stat: StatKey;
	mod: number;
	diceCount: number;
	die: string;
	damageType: string;
	rangeFt: number;
	area: { field: AreaField; feet: number } | null;
	/** +5ft splash around an area attack. */
	splash: boolean;
	armorPiercing: boolean;
	debuff: { name: string; on: 'hit' | 'majorFail' } | null;
	/** Anything else about the attack, typed by hand. */
	notes?: string;
}

/** Damage types Crawler Forge knows; an attack's damage type is one of these. */
export const DAMAGE_TYPE_NAMES = [
	'Acid', 'Bludgeoning', 'Electric', 'Fire', 'Force', 'Holy', 'Ice',
	'Necrotic', 'Piercing', 'Poison', 'Psychic', 'Slashing', 'Sonic',
];
export const DIE_NAMES = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'];

/** A plain attack to start from when adding one by hand. */
export function blankAttack(mob: ForgedMob): ForgedAttack {
	return {
		name: 'New attack',
		kind: 'melee',
		stat: 'strength',
		mod: statMod(mob.stats.strength),
		diceCount: diceForLevel(mob.level),
		die: 'd6',
		damageType: 'Bludgeoning',
		rangeFt: 5,
		area: null,
		splash: false,
		armorPiercing: false,
		debuff: null,
		notes: '',
	};
}

export interface ForgedMob {
	level: number;
	floor: number;
	rank: Rank;
	size: number;
	creature: string;
	hpSlots: number;
	/** Base move before + size, 20/30/40. */
	move: number;
	dr: number;
	stats: Record<StatKey, number>;
	attacks: ForgedAttack[];
}

const randInt = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));

export function pick<T>(table: Weighted<T>): T {
	const total = table.reduce((sum, [, w]) => sum + w, 0);
	let x = Math.random() * total;
	for (const [value, weight] of table) {
		x -= weight;
		if (x <= 0) return value;
	}
	return table[0]![0];
}

function rowForFloor(floor: number): number {
	const f = Math.min(18, Math.max(1, floor));
	return LEVEL_ROWS.findIndex((row) => f >= row.floors[0] && f <= row.floors[1]);
}

function diceForLevel(level: number): number {
	return (LEVEL_ROWS.find((row) => level >= row.lo && level <= row.hi) ?? LEVEL_ROWS[LEVEL_ROWS.length - 1]!).dice;
}

/** Typical levels for a rank on a floor (Table 51, bosses one or two rows down). */
export function levelRange(floor: number, rank: Rank): [number, number] {
	let i = rowForFloor(floor);
	const tier = BOSS_TIERS[rank];
	if (!tier) return [LEVEL_ROWS[i]!.lo, LEVEL_ROWS[i]!.hi];
	i = Math.min(LEVEL_ROWS.length - 1, i + tier.step);
	const row = LEVEL_ROWS[i]!;
	const span = row.hi - row.lo;
	return [Math.round(row.lo + span * tier.part[0]), Math.round(row.lo + span * tier.part[1])];
}

export function suggestLevel(floor: number, rank: Rank): number {
	const [lo, hi] = levelRange(floor, rank);
	return randInt(lo, hi);
}

function rollStats(level: number, rank: Rank, role: RoleDef): Record<StatKey, number> {
	const tier = BOSS_TIERS[rank];
	const base = tier ? 5 : 1;
	const stats = Object.fromEntries(STAT_KEYS.map((k) => [k, base])) as Record<StatKey, number>;
	const weights: Weighted<StatKey> = STAT_KEYS.map((k) => [k, role.weights[k]]);
	for (let left = (tier ? tier.perLevel : 3) * level; left > 0; left--) stats[pick(weights)]++;
	return stats;
}

function moveFor(size: number): number {
	if (size >= 7) return Math.random() < 0.5 ? 30 : 40;
	if (size === 6) return 30;
	return 20;
}

function rollDr(floor: number, role: RoleDef, size: number, armor: number | null): number {
	if (armor != null) return floor + armor;
	if (role.dr === 'lower') return Math.max(0, floor - randInt(1, 2));
	if (role.dr === 'higher' && (size >= 5 || Math.random() < 0.5)) return floor + randInt(1, 2);
	return floor;
}

/** Draws up to `count` distinct rows from a weighted table; rows weighted 0 never come up. */
function draw<T extends { weight: number }>(rows: T[], count: number): T[] {
	const left = rows.filter((r) => r.weight > 0);
	const out: T[] = [];
	while (out.length < count && left.length) {
		const row = pick(left.map((r): [T, number] => [r, r.weight]));
		out.push(row);
		left.splice(left.indexOf(row), 1);
	}
	return out;
}

/** Traits rolled from a type's table, marked so the next roll replaces them. */
export function rollTraits(type: TypeDef | undefined): Trait[] {
	if (!type) return [];
	return draw(
		type.traits.filter((t) => t.name.trim()),
		type.traitRolls,
	).map((t) => ({ name: t.name.trim(), details: t.details, rolled: true }));
}

const canonicalDamage = (name: string) => DAMAGE_TYPE_NAMES.find((d) => d.toLowerCase() === name.trim().toLowerCase());

function rollAttacks(
	level: number,
	rank: Rank,
	role: RoleDef,
	type: TypeDef | undefined,
	mods: Record<StatKey, number>,
): ForgedAttack[] {
	const boss = rank !== 'Mob';
	const count = boss ? 3 : level <= 4 ? 1 : 2;
	const kinds = role.attacks.slice(0, count);
	const baseDice = diceForLevel(level);
	const seen: Record<string, number> = {};
	// The type's attack table; a row is used at most once per mob.
	const table = (type?.attacks ?? []).filter((a) => a.name.trim() && a.weight > 0);

	return kinds.map((kind, i) => {
		const stat: StatKey = kind === 'melee' ? 'strength' : kind === 'ranged' ? 'dexterity' : role.spellStat;
		seen[kind] = (seen[kind] ?? 0) + 1;
		const repeats = kinds.filter((k) => k === kind).length > 1;
		const [entry] = draw(
			table.filter((a) => a.kind === kind || a.kind === 'any'),
			1,
		);
		if (entry) table.splice(table.indexOf(entry), 1);
		const name = entry ? entry.name.trim() : repeats ? `${ATTACK_LABELS[kind]} ${seen[kind]}` : ATTACK_LABELS[kind];

		// Area attacks and attacks with a Debuff each lose 1d (p. 273).
		let dice = baseDice;
		let area: ForgedAttack['area'] = null;
		let splash = false;
		if (kind !== 'melee' && Math.random() < 0.3) {
			const [field, size] = pick(AREAS);
			area = { field, feet: parseInt(size, 10) };
			dice--;
			splash = Math.random() < 0.3;
		}
		const armorPiercing = kind !== 'spell' && Math.random() < 0.08;
		let debuff: ForgedAttack['debuff'] = null;
		const debuffChance = boss ? (i === 0 ? 0.9 : 0.5) : 0.45;
		// A table row that names a Debuff always carries it.
		const fixedDebuff = entry?.debuff.trim();
		if (fixedDebuff || Math.random() < debuffChance) {
			dice--;
			// Weak attacks apply the Debuff on any hit; strong ones on a Major Evade Fail (p. 273).
			debuff = { name: fixedDebuff || pick(DEBUFFS), on: dice <= 1 || Math.random() < 0.5 ? 'hit' : 'majorFail' };
		}

		return {
			name,
			kind,
			stat,
			mod: mods[stat],
			diceCount: Math.max(1, dice),
			die: pick(DIE_SIZES),
			damageType: (entry && canonicalDamage(entry.damageType)) || pick(DAMAGE_TYPES[kind]),
			rangeFt: pick(RANGES[kind]),
			area,
			splash,
			armorPiercing,
			debuff,
			...(entry?.notes.trim() ? { notes: entry.notes.trim() } : {}),
		};
	});
}

/** `custom` supplies the user's own roles and types; the built-ins always work without it. */
export function forgeMob(opts: ForgeOptions, custom: CustomDefs = NO_CUSTOM): ForgedMob {
	const floor = Math.min(18, Math.max(1, Math.round(opts.floor)));
	const level = Math.max(1, Math.round(opts.level));
	const tier = BOSS_TIERS[opts.rank];
	const role = resolveRole(opts.role, custom.roles);
	const type = findType(opts.creature, custom.types);
	const stats = rollStats(level, opts.rank, role);
	const mods = Object.fromEntries(STAT_KEYS.map((k) => [k, statMod(stats[k])])) as Record<StatKey, number>;

	return {
		level,
		floor,
		rank: opts.rank,
		size: opts.size,
		creature: opts.creature,
		hpSlots: tier ? tier.hb + floor : Math.min(level, 10),
		move: moveFor(opts.size),
		dr: rollDr(floor, role, opts.size, opts.armor),
		stats,
		attacks: rollAttacks(level, opts.rank, role, type, mods),
	};
}

// Text forms, as the rulebook (and the Obsidian plugin) write them.
export const surpriseText = (mob: ForgedMob) => `${10 + statMod(mob.stats.intelligence)}+F`;
export const evadeText = (mob: ForgedMob) => `${10 + statMod(mob.stats.dexterity)}+F`;
export const moveText = (mob: ForgedMob) => `${mob.move}+S`;
export const toHitText = (a: ForgedAttack) => `${10 + a.mod}+F`;
export const damageText = (a: ForgedAttack) => `${a.diceCount}${a.die}+${a.mod} ${a.damageType}`;

export function effectText(a: ForgedAttack): string {
	const notes: string[] = [];
	if (a.splash) notes.push('+5ft Splash.');
	if (a.armorPiercing) notes.push('Armor-Piercing.');
	if (a.debuff?.name.trim()) {
		notes.push(
			a.debuff.on === 'hit'
				? `Any hit crawler gains the ${a.debuff.name} Debuff.`
				: `On an Evade Major Fail or worse, the crawler gains the ${a.debuff.name} Debuff.`,
		);
	}
	if (a.notes?.trim()) notes.push(a.notes.trim());
	return notes.join(' ');
}
