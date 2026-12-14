// Roles and creature types. The book's roles are built in; users can add their own of both.
// A role shapes the numbers (stat spread, attack kinds, DR). A type adds flavor: random tables
// of traits and attacks rolled whenever a mob of that type is forged.
import { type AttackKind, ROLE_ATTACKS, ROLE_WEIGHTS, ROLES, type Role, STAT_KEYS, type StatKey } from './tables';

/** How a role shifts DR from the floor's base. */
export type DrRule = 'lower' | 'normal' | 'higher';

export const DR_RULES: Record<DrRule, string> = {
	lower: 'Lower (floor − 1–2)',
	normal: 'Normal (floor)',
	higher: 'Higher (floor + 1–2, big ones more often)',
};

export interface RoleDef {
	id: string;
	name: string;
	/** How likely each stat is to get the next point. */
	weights: Record<StatKey, number>;
	/** Attack kinds in order; the first is the main attack. Always three. */
	attacks: AttackKind[];
	/** The stat spells hit and deal damage with. */
	spellStat: StatKey;
	dr: DrRule;
	builtIn?: boolean;
}

export interface TypeTrait {
	name: string;
	details: string;
	weight: number;
}

export interface TypeAttack {
	name: string;
	/** 'any' takes whatever kind the role puts in that slot. */
	kind: AttackKind | 'any';
	/** Empty: rolled as usual. */
	damageType: string;
	/** Empty: rolled as usual. Set: the attack always carries this Debuff. */
	debuff: string;
	notes: string;
	weight: number;
}

export interface TypeDef {
	id: string;
	name: string;
	/** How many traits to roll from the table per mob. */
	traitRolls: number;
	traits: TypeTrait[];
	attacks: TypeAttack[];
}

export interface CustomDefs {
	roles: RoleDef[];
	types: TypeDef[];
}

export const NO_CUSTOM: CustomDefs = { roles: [], types: [] };

export const BUILTIN_ROLES: RoleDef[] = (Object.keys(ROLES) as Role[]).map((id) => ({
	id,
	name: ROLES[id],
	weights: { ...ROLE_WEIGHTS[id] },
	attacks: [...ROLE_ATTACKS[id]],
	spellStat: id === 'showboat' ? 'charisma' : 'intelligence',
	dr: id === 'caster' ? 'lower' : id === 'brute' ? 'higher' : 'normal',
	builtIn: true,
}));

const FALLBACK_ROLE = BUILTIN_ROLES.find((r) => r.id === 'even')!;

export function resolveRole(id: string, custom: RoleDef[] = []): RoleDef {
	return BUILTIN_ROLES.find((r) => r.id === id) ?? custom.find((r) => r.id === id) ?? FALLBACK_ROLE;
}

/** The user's type whose name matches the creature field, if any. */
export function findType(creature: string, types: TypeDef[] = []): TypeDef | undefined {
	const name = creature.trim().toLowerCase();
	return name ? types.find((t) => t.name.trim().toLowerCase() === name) : undefined;
}

export function newDefId(prefix: 'role' | 'type'): string {
	const bytes = crypto.getRandomValues(new Uint8Array(6));
	return `${prefix}-` + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function blankRole(from: RoleDef = FALLBACK_ROLE): RoleDef {
	return {
		id: newDefId('role'),
		name: from.builtIn ? `${from.name} (copy)` : '',
		weights: { ...from.weights },
		attacks: [...from.attacks],
		spellStat: from.spellStat,
		dr: from.dr,
	};
}

export const blankType = (): TypeDef => ({ id: newDefId('type'), name: '', traitRolls: 1, traits: [], attacks: [] });
export const blankTypeTrait = (): TypeTrait => ({ name: '', details: '', weight: 1 });
export const blankTypeAttack = (): TypeAttack => ({ name: '', kind: 'any', damageType: '', debuff: '', notes: '', weight: 1 });

/** Repairs anything loaded from storage or an import into a usable definition. */
export function cleanRole(r: Partial<RoleDef>): RoleDef | null {
	if (!r || typeof r.id !== 'string') return null;
	const kinds: AttackKind[] = ['melee', 'ranged', 'spell'];
	const attacks = (Array.isArray(r.attacks) ? r.attacks : []).filter((k) => kinds.includes(k)).slice(0, 3);
	while (attacks.length < 3) attacks.push('melee');
	const weights = Object.fromEntries(
		STAT_KEYS.map((k) => [k, Math.max(0, Number(r.weights?.[k]) || 0)]),
	) as Record<StatKey, number>;
	if (STAT_KEYS.every((k) => weights[k] === 0)) STAT_KEYS.forEach((k) => (weights[k] = 1));
	return {
		id: r.id,
		name: String(r.name ?? ''),
		weights,
		attacks,
		spellStat: STAT_KEYS.includes(r.spellStat as StatKey) ? (r.spellStat as StatKey) : 'intelligence',
		dr: r.dr && r.dr in DR_RULES ? r.dr : 'normal',
	};
}

export function cleanType(t: Partial<TypeDef>): TypeDef | null {
	if (!t || typeof t.id !== 'string') return null;
	const weight = (w: unknown) => Math.max(0, Number(w ?? 1) || 0);
	return {
		id: t.id,
		name: String(t.name ?? ''),
		traitRolls: Math.max(0, Math.round(Number(t.traitRolls) || 0)),
		traits: (Array.isArray(t.traits) ? t.traits : []).map((x) => ({
			name: String(x?.name ?? ''),
			details: String(x?.details ?? ''),
			weight: weight(x?.weight),
		})),
		attacks: (Array.isArray(t.attacks) ? t.attacks : []).map((x) => ({
			name: String(x?.name ?? ''),
			kind: ['melee', 'ranged', 'spell', 'any'].includes(x?.kind) ? x.kind : 'any',
			damageType: String(x?.damageType ?? ''),
			debuff: String(x?.debuff ?? ''),
			notes: String(x?.notes ?? ''),
			weight: weight(x?.weight),
		})),
	};
}
