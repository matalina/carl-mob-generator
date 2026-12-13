// Reads back what the forge writes: Crawler Forge packs (.json) and Obsidian notes (.md, one mob each).
import type { ForgedAttack, ForgedMob } from './generate';
import { SIZE_NAMES, statMod, titleCase } from './stats';
import { type AreaField, ATTACK_LABELS, type AttackKind, BOSS_TIERS, type Rank, RANKS, STAT_KEYS, type StatKey } from './tables';
import { newId, type SavedMob, type Trait } from './types';

const STAT_BY_ID: Record<string, StatKey> = { str: 'strength', int: 'intelligence', con: 'constitution', dex: 'dexterity', cha: 'charisma' };
const SHAPE_FIELDS: Record<string, AreaField> = { cone: 'cone', line: 'line', blast: 'radius', burst: 'radius' };
const DIES = ['d4', 'd6', 'd8', 'd10', 'd12', 'd20'];

const num = (v: unknown, fallback: number) => {
	const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
	return Number.isFinite(n) ? n : fallback;
};
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

function hpSlots(level: number, floor: number, rank: Rank) {
	const tier = BOSS_TIERS[rank];
	return tier ? tier.hb + floor : Math.min(level, 10);
}

/** The stat an attack uses: the kind's usual one if its mod fits, else any stat whose mod does. */
function statFor(kind: AttackKind, mod: number, stats: Record<StatKey, number>): StatKey {
	const usual: StatKey[] =
		kind === 'melee' ? ['strength'] : kind === 'ranged' ? ['dexterity'] : ['intelligence', 'charisma'];
	return [...usual, ...STAT_KEYS].find((k) => statMod(stats[k]) === mod) ?? usual[0]!;
}

/** Pulls the forge's own phrases out of an attack's notes or effect text. */
function readEffect(text: string) {
	let rest = ` ${text} `;
	let splash = false;
	let armorPiercing = false;
	let debuff: ForgedAttack['debuff'] = null;
	rest = rest.replace(/\s\+5ft Splash\.\s/i, () => ((splash = true), ' '));
	rest = rest.replace(/\sArmor-Piercing\.\s/i, () => ((armorPiercing = true), ' '));
	rest = rest.replace(/\sAny hit crawler gains the (.+?) Debuff\.\s/i, (_, name: string) => ((debuff = { name, on: 'hit' }), ' '));
	rest = rest.replace(
		/\sOn an Evade Major Fail or worse, the crawler gains the (.+?) Debuff\.\s/i,
		(_, name: string) => ((debuff = { name, on: 'majorFail' }), ' '),
	);
	return { splash, armorPiercing, debuff: debuff as ForgedAttack['debuff'], notes: rest.trim() };
}

function savedMob(name: string, description: string, mob: ForgedMob, traits: Trait[], id = newId(), updatedAt?: string): SavedMob {
	const now = new Date().toISOString();
	const stamp = updatedAt && !Number.isNaN(Date.parse(updatedAt)) ? new Date(updatedAt).toISOString() : now;
	return {
		id,
		name,
		description,
		opts: {
			floor: mob.floor,
			level: mob.level,
			rank: mob.rank,
			size: mob.size,
			creature: mob.creature,
			role: 'even',
			armor: mob.dr !== mob.floor ? mob.dr - mob.floor : null,
		},
		mob,
		traits,
		createdAt: stamp,
		updatedAt: stamp,
	};
}

// ---- Crawler Forge pack -------------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
function packAttack(a: any, stats: Record<StatKey, number>): ForgedAttack {
	const range = String(a.range ?? '').trim().toLowerCase();
	const feet = num(range.match(/\d+/)?.[0], 5);
	const kind: AttackKind = a.spell ? 'spell' : range === '' || range === 'melee' || range.startsWith('reach') ? 'melee' : 'ranged';
	const stat = STAT_BY_ID[a.stat] ?? statFor(kind, 0, stats);
	const field = a.area ? SHAPE_FIELDS[a.area.shape] : undefined;
	const effect = readEffect(String(a.notes ?? ''));
	const onFail = Array.isArray(a.onFail) ? a.onFail.find((d: unknown) => typeof d === 'string') : undefined;
	const onHit = typeof a.onHit?.debuff === 'string' ? a.onHit.debuff : undefined;
	return {
		name: String(a.name ?? '').trim() || ATTACK_LABELS[kind],
		kind,
		stat,
		mod: statMod(stats[stat]),
		diceCount: a.diceCount === 'none' ? 1 : clamp(num(a.diceCount, 1), 1, 30),
		die: DIES.includes(a.die) ? a.die : 'd6',
		damageType: titleCase(String(a.damageType ?? 'bludgeoning')),
		rangeFt: range === 'melee' || range === '' ? 5 : feet,
		area: field ? { field, feet: num(a.area.feet, 5) } : null,
		splash: effect.splash || !!a.area?.splashFeet,
		armorPiercing: effect.armorPiercing,
		debuff: onHit ? { name: onHit, on: 'hit' } : onFail ? { name: onFail, on: 'majorFail' } : effect.debuff,
		notes: effect.notes,
	};
}

function packMob(m: any): SavedMob {
	const floor = clamp(num(m.homeFloor, 1), 1, 18);
	const level = Math.max(1, num(m.level, 1));
	const rank: Rank =
		m.kind === 'boss' ? (RANKS.find((r) => r !== 'Mob' && r.split(' ')[0]!.toLowerCase() === m.bossTier) ?? 'Neighborhood Boss') : 'Mob';
	const stats = Object.fromEntries(
		Object.entries(STAT_BY_ID).map(([id, key]) => [key, Math.max(0, num(m.stats?.[id], 1))]),
	) as Record<StatKey, number>;
	const size = clamp(num(m.size?.value, SIZE_NAMES.indexOf(m.size?.name) + 1 || 4), 1, 8);
	const mob: ForgedMob = {
		level,
		floor,
		rank,
		size,
		creature: String(m.type ?? '').trim() || 'Humanoid',
		hpSlots: hpSlots(level, floor, rank),
		move: num(m.overrides?.move, 20),
		dr: floor + num(m.overrides?.drBonus, 0),
		stats,
		attacks: (Array.isArray(m.attacks) ? m.attacks : []).map((a: any) => packAttack(a, stats)),
	};
	const traits: Trait[] = (Array.isArray(m.abilities) ? m.abilities : [])
		.filter((t: any) => String(t?.name ?? '').trim())
		.map((t: any) => {
			const name = String(t.name).trim();
			const text = String(t.text ?? '').trim();
			return { name, details: text === name ? '' : text };
		});
	return savedMob(String(m.name ?? '').trim(), String(m.description ?? '').trim(), mob, traits, String(m.id || newId()), m.updatedAt);
}

export function readPack(json: string): SavedMob[] {
	const pack = JSON.parse(json);
	if (!pack || !Array.isArray(pack.mobs)) throw new Error('No mobs in this file. Is it a Crawler Forge pack?');
	return pack.mobs.map(packMob);
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- Obsidian note ------------------------------------------------------------------------

/** Undoes markdown.ts's scalar(). */
export function unquote(raw: string): string {
	const text = raw.trim();
	if (text.length >= 2 && text.startsWith('"') && text.endsWith('"'))
		return text.slice(1, -1).replace(/\\(["\\])/g, '$1');
	if (text.length >= 2 && text.startsWith("'") && text.endsWith("'")) return text.slice(1, -1).replace(/''/g, "'");
	return text;
}

/** Splits "key: value" where the key may be quoted and contain ": ". */
export function keyValue(text: string): [string, string] {
	const t = text.trim();
	if (t.startsWith('"')) {
		const end = t.search(/(?<!\\)":/);
		if (end > 0) return [unquote(t.slice(0, end + 1)), t.slice(end + 2).trim()];
	}
	const i = t.indexOf(':');
	return i === -1 ? [unquote(t), ''] : [unquote(t.slice(0, i)), t.slice(i + 1).trim()];
}

interface NoteFront {
	fields: Record<string, string>;
	attacks: { name: string; fields: Record<string, string> }[];
	traits: Trait[];
}

function readFrontmatter(yaml: string): NoteFront {
	const front: NoteFront = { fields: {}, attacks: [], traits: [] };
	let list = '';
	for (const raw of yaml.split(/\r?\n/)) {
		if (!raw.trim()) continue;
		const indent = raw.length - raw.trimStart().length;
		if (indent === 0) {
			const [key, value] = keyValue(raw);
			list = value ? '' : key;
			if (value) front.fields[key] = unquote(value);
			continue;
		}
		const item = raw.trim().match(/^-\s+(.*)$/);
		if (list === 'attacks') {
			if (item) front.attacks.push({ name: keyValue(item[1]!)[0], fields: {} });
			else if (front.attacks.length) {
				const [key, value] = keyValue(raw);
				front.attacks.at(-1)!.fields[key] = unquote(value);
			}
		} else if (list === 'traits' && item) {
			const [name, details] = keyValue(item[1]!);
			if (name) front.traits.push({ name, details: unquote(details) });
		}
	}
	return front;
}

function noteAttack(name: string, f: Record<string, string>, stats: Record<StatKey, number>): ForgedAttack {
	const toHit = num(f['to-hit']?.match(/-?\d+/)?.[0], 10);
	const damage = (f.damage ?? '').match(/(\d+)\s*(d\d+)\s*(?:([+-])\s*(\d+))?\s*(.*)$/i);
	const mod = damage?.[4] ? num(damage[4], 0) * (damage[3] === '-' ? -1 : 1) : toHit - 10;
	const rangeFt = num(f.range?.match(/\d+/)?.[0], 5);
	const areaField = (['cone', 'radius', 'line'] as const).find((k) => f[k]?.trim());
	const area = areaField ? { field: areaField, feet: num(f[areaField]!.match(/\d+/)?.[0], 5) } : null;
	const kind: AttackKind = /spell/i.test(name)
		? 'spell'
		: /ranged/i.test(name)
			? 'ranged'
			: /melee/i.test(name) || (!area && rangeFt <= 15)
				? 'melee'
				: 'ranged';
	const effect = readEffect(f.effect ?? '');
	return {
		name: name || ATTACK_LABELS[kind],
		kind,
		stat: statFor(kind, mod, stats),
		mod,
		diceCount: clamp(num(damage?.[1], 1), 1, 30),
		die: DIES.includes(damage?.[2]?.toLowerCase() ?? '') ? damage![2]!.toLowerCase() : 'd6',
		damageType: titleCase(damage?.[5]?.trim() || 'Bludgeoning'),
		rangeFt,
		area,
		splash: effect.splash,
		armorPiercing: effect.armorPiercing,
		debuff: effect.debuff,
		notes: effect.notes,
	};
}

/** One Obsidian note, as the forge (or the Carl RPG plugin's template) writes it. */
export function readNote(text: string, fileName = ''): SavedMob {
	const match = text.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
	if (!match) throw new Error('No frontmatter found. Is it a mob note?');
	const { fields, attacks, traits } = readFrontmatter(match[1]!);
	const body = match[2]!;
	if (!fields.level && !attacks.length) throw new Error('No mob stats in the frontmatter.');

	const floor = 1;
	const level = Math.max(1, num(fields.level, 1));
	const rank = RANKS.find((r) => r.toLowerCase() === (fields.type ?? '').trim().toLowerCase()) ?? 'Mob';
	const stats = Object.fromEntries(STAT_KEYS.map((k) => [k, Math.max(0, num(fields[k], 1))])) as Record<StatKey, number>;
	const sizeIndex = SIZE_NAMES.findIndex((s) => s.toLowerCase() === (fields.size ?? '').trim().toLowerCase());
	const dr = Math.max(0, num(fields.dr, floor));
	const mob: ForgedMob = {
		level,
		floor: clamp(num(fields.floor, dr || floor), 1, 18),
		rank,
		size: sizeIndex === -1 ? 4 : sizeIndex + 1,
		creature: fields.creature?.trim() || 'Humanoid',
		hpSlots: num(fields['hp-slots'], hpSlots(level, floor, rank)),
		move: num(fields.move?.match(/\d+/)?.[0], 20),
		dr,
		stats,
		attacks: attacks.map((a) => noteAttack(a.name, a.fields, stats)),
	};
	// The note has no floor of its own; the forge sets base DR to the floor, so DR stands in for it.
	if (!fields.floor) mob.floor = clamp(dr || 1, 1, 18);

	const name = body.match(/^#\s+(.+)$/m)?.[1]?.trim() || fileName.replace(/\.md$/i, '').trim();
	const callout = body.match(/^>\s*\[!danger\][^\n]*\n((?:>[^\n]*(?:\n|$))*)/m)?.[1] ?? '';
	const description = callout
		.split('\n')
		.map((l) => l.replace(/^>\s?/, ''))
		.join('\n')
		.trim();
	return savedMob(name, description === "(ai's description)" ? '' : description, mob, traits);
}
