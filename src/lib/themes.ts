// Neighborhood themes: a named list of mobs, each with attacks and traits to roll on.
// A theme holds no floor or Level. Pick those when you build a pack, and the forge rolls
// each mob's stats from its role (Core Rulebook pp. 270–273), then picks its attacks and
// traits from the theme's lists.
import { crawlerForgePack, type PackOptions } from './crawlerforge';
import { slugify } from './download';
import { diceForLevel, forgeMob, type ForgedAttack, suggestLevel } from './generate';
import { statMod } from './stats';
import { type AreaField, type AttackKind, BOSS_TIERS, type Rank, ROLES, type Role, type StatKey } from './tables';
import type { SavedMob, Trait } from './types';

export interface ThemeAttack {
	name: string;
	kind: AttackKind;
	/** One of DAMAGE_TYPE_NAMES, any case. */
	damageType: string;
	/** Reach for melee, range for ranged and spells. */
	rangeFt: number;
	area?: { field: AreaField; feet: number } | null;
	debuff?: { name: string; on: 'hit' | 'majorFail' } | null;
	/** Defaults to d6, the book's standard die. */
	die?: string;
	notes?: string;
}

export interface ThemeMob {
	name: string;
	creature: string;
	role: Role;
	/** Size value 1–8. */
	size: number;
	/** How the AI announces it. */
	description?: string;
	attacks: ThemeAttack[];
	traits: Trait[];
}

/** A side in the Neighborhood, such as one family in a feud. */
export interface ThemeFaction {
	name: string;
	description?: string;
	/** Names of the theme's mobs that fight for this side; left out, every mob does. */
	mobs?: string[];
	/** Added to every mob of this side, on top of the traits it rolls. */
	traits: Trait[];
}

export interface Theme {
	id: string;
	name: string;
	description?: string;
	mobs: ThemeMob[];
	/**
	 * Sides, such as feuding families. A mob listed under a side is rolled once for each side
	 * it's in, named "Mob (Side)" with that side's traits; a mob in no side is rolled as is.
	 */
	factions?: ThemeFaction[];
}

export interface ThemeRollOptions {
	floor: number;
	/** Fixed Level; left out, each mob gets a Level suggested for the floor and rank. */
	level?: number | null;
	rank?: Rank;
	/** Attacks to pick; left out: 1 up to Level 4, 2 from Level 5, 3 for a Boss. */
	attackCount?: number;
	/** Traits to pick; left out: 1, or 2 for a Boss. */
	traitCount?: number;
}

const ATTACK_KINDS: AttackKind[] = ['melee', 'ranged', 'spell'];
const AREA_FIELDS: AreaField[] = ['cone', 'radius', 'line'];

/** Problems that would stop a theme from rolling, in plain words. Empty when it's fine. */
export function themeProblems(value: unknown): string[] {
	const out: string[] = [];
	const t = value as Partial<Theme> | null;
	if (!t || typeof t !== 'object') return ['The theme must be a JSON object.'];
	if (!t.name?.trim()) out.push('The theme needs a name.');
	if (!Array.isArray(t.mobs) || !t.mobs.length) return [...out, 'The theme needs at least one mob in "mobs".'];
	t.mobs.forEach((m, i) => {
		const where = `Mob ${i + 1}${m?.name ? ` (${m.name})` : ''}`;
		if (!m?.name?.trim()) out.push(`${where} needs a name.`);
		if (!(m?.role in ROLES)) out.push(`${where} has an unknown role; use one of ${Object.keys(ROLES).join(', ')}.`);
		if (!(Number(m?.size) >= 1 && Number(m?.size) <= 8)) out.push(`${where} needs a size from 1 to 8.`);
		if (!Array.isArray(m?.attacks) || !m.attacks.length) out.push(`${where} needs at least one attack.`);
		else
			m.attacks.forEach((a, j) => {
				if (!ATTACK_KINDS.includes(a?.kind)) out.push(`${where}, attack ${j + 1}: kind must be melee, ranged or spell.`);
				if (a?.area && !AREA_FIELDS.includes(a.area.field)) out.push(`${where}, attack ${j + 1}: area must be cone, radius or line.`);
			});
		if (!Array.isArray(m?.traits)) out.push(`${where} needs a "traits" list (it can be empty).`);
	});
	if (t.factions != null && !Array.isArray(t.factions)) out.push('"factions" must be a list.');
	else
		t.factions?.forEach((f, i) => {
			const where = `Faction ${i + 1}${f?.name ? ` (${f.name})` : ''}`;
			if (!f?.name?.trim()) out.push(`${where} needs a name.`);
			if (!Array.isArray(f?.traits)) out.push(`${where} needs a "traits" list (it can be empty).`);
			for (const name of f?.mobs ?? [])
				if (!t.mobs!.some((m) => m?.name === name)) out.push(`${where} lists "${name}", which isn't one of the theme's mobs.`);
		});
	return out;
}

/** Parses theme JSON, throwing an Error that lists every problem. */
export function parseTheme(json: string): Theme {
	let value: unknown;
	try {
		value = JSON.parse(json);
	} catch {
		throw new Error("That isn't valid JSON.");
	}
	const problems = themeProblems(value);
	if (problems.length) throw new Error(problems.join('\n'));
	const theme = value as Theme;
	return { ...theme, id: theme.id?.trim() || slugify(theme.name) || 'theme' };
}

function sample<T>(list: T[], n: number): T[] {
	const pool = [...list];
	const out: T[] = [];
	while (out.length < n && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!);
	return out;
}

function attackStat(kind: AttackKind, role: Role): StatKey {
	if (kind === 'melee') return 'strength';
	if (kind === 'ranged') return 'dexterity';
	return role === 'showboat' ? 'charisma' : 'intelligence';
}

/** Area and Debuff each cost a die (p. 273), never below 1d. */
export function themeDice(a: ThemeAttack, level: number): number {
	return Math.max(1, diceForLevel(level) - (a.area ? 1 : 0) - (a.debuff?.name.trim() ? 1 : 0));
}

export function forgeThemeAttack(a: ThemeAttack, level: number, role: Role, stats: Record<StatKey, number>): ForgedAttack {
	const stat = attackStat(a.kind, role);
	return {
		name: a.name,
		kind: a.kind,
		stat,
		mod: statMod(stats[stat]),
		diceCount: themeDice(a, level),
		die: a.die || 'd6',
		damageType: a.damageType,
		rangeFt: a.rangeFt,
		area: a.area ?? null,
		splash: false,
		armorPiercing: false,
		debuff: a.debuff?.name.trim() ? a.debuff : null,
		notes: a.notes ?? '',
	};
}

/** The sides a mob fights for: every faction that lists it, or leaves its list out. */
export function mobFactions(theme: Theme, tm: ThemeMob): ThemeFaction[] {
	return (theme.factions ?? []).filter((f) => !f.mobs || f.mobs.includes(tm.name));
}

/**
 * One mob from a theme, rolled for a floor, optionally for one side. The id is stable per
 * theme, mob, side, floor and copy.
 */
export function rollThemeMob(
	theme: Theme,
	tm: ThemeMob,
	opts: ThemeRollOptions,
	copy = 1,
	faction?: ThemeFaction,
): SavedMob {
	const rank = opts.rank ?? 'Mob';
	const boss = !!BOSS_TIERS[rank];
	const floor = Math.min(18, Math.max(1, Math.round(opts.floor)));
	const level = opts.level && opts.level > 0 ? Math.round(opts.level) : suggestLevel(floor, rank);
	const mob = forgeMob({ floor, level, rank, size: tm.size, creature: tm.creature, role: tm.role, armor: null });
	const attackCount = opts.attackCount ?? (boss ? 3 : level <= 4 ? 1 : 2);
	mob.attacks = sample(tm.attacks, attackCount).map((a) => forgeThemeAttack(a, level, tm.role, mob.stats));
	const now = new Date().toISOString();
	const suffix = copy > 1 ? `-${copy}` : '';
	const side = faction ? `-${slugify(faction.name)}` : '';
	const name = faction ? `${tm.name} (${faction.name})` : tm.name;
	return {
		id: `${slugify(theme.id)}-${slugify(tm.name)}${side}-f${floor}${suffix}`,
		name: copy > 1 ? `${name} ${copy}` : name,
		description: tm.description ?? '',
		opts: { floor, level, rank, size: tm.size, creature: tm.creature, role: tm.role, armor: null },
		mob,
		traits: [...sample(tm.traits, opts.traitCount ?? (boss ? 2 : 1)), ...(faction?.traits ?? [])],
		createdAt: now,
		updatedAt: now,
	};
}

// ---- Charts: the theme's roll tables, floor-free, for rolling at the table.

const DICE = [4, 6, 8, 10, 12, 20, 100];

/** The smallest die with at least n faces, and n rows that share it out evenly. */
export function dieRanges(n: number): { die: string; ranges: [number, number][] } {
	const faces = DICE.find((d) => d >= n) ?? 100;
	const rows = Math.min(n, faces);
	const ranges: [number, number][] = [];
	let lo = 1;
	for (let i = 0; i < rows; i++) {
		const hi = Math.round(((i + 1) * faces) / rows);
		ranges.push([lo, hi]);
		lo = hi + 1;
	}
	return { die: `d${faces}`, ranges };
}

const ROLE_NOTE: Record<Role, string> = {
	brute: 'Brute',
	skirmisher: 'Skirmisher',
	caster: 'Caster',
	sneak: 'Sneak',
	showboat: 'Showboat',
	even: 'Even spread',
};

export function attackSummary(a: ThemeAttack): string {
	const dice = (a.area ? 1 : 0) + (a.debuff?.name.trim() ? 1 : 0);
	const parts = [
		`${a.kind[0]!.toUpperCase()}${a.kind.slice(1)}`,
		a.damageType,
		a.area ? `${a.area.feet}ft ${a.area.field}` : `${a.rangeFt}ft`,
		dice ? `full dice −${dice}d` : 'full dice',
	];
	const debuff = a.debuff?.name.trim()
		? a.debuff.on === 'hit'
			? ` Any hit: ${a.debuff.name}.`
			: ` Evade Major Fail: ${a.debuff.name}.`
		: '';
	return `**${a.name}**: ${parts.join(', ')}.${debuff}${a.notes?.trim() ? ` ${a.notes.trim()}` : ''}`;
}

const chartId = (theme: Theme, ...parts: string[]) => [slugify(theme.id), 'chart', ...parts.map(slugify)].join('-');

function chart(id: string, name: string, description: string, rows: string[], tags: string[]) {
	const { die, ranges } = dieRanges(rows.length);
	const roll = rows.length === ranges.length;
	return {
		id,
		name: name.slice(0, 80),
		description,
		tags,
		...(roll ? { die } : { category: 'reference' as const }),
		entries: rows.map((text, i) => (roll ? { range: ranges[i]!, text } : { text })),
	};
}

export function themeCharts(theme: Theme) {
	const tags = ['mob-forge', slugify(theme.name).slice(0, 24) || 'theme'];
	const names = chart(
		chartId(theme, 'mobs'),
		`${theme.name}: mobs`,
		`Roll for a ${theme.name} mob, then roll its attacks and traits. Stats come from the role; pick the Level for the floor.`,
		theme.mobs.map((m) => {
			const sides = mobFactions(theme, m).map((f) => f.name);
			const side = theme.factions?.length ? ` Sides: ${sides.join(', ') || 'none'}.` : '';
			return `**${m.name}**: ${m.creature}, ${ROLE_NOTE[m.role]}, size ${m.size}.${side}`;
		}),
		tags,
	);
	const sides = theme.factions?.length
		? [
				chart(
					chartId(theme, 'sides'),
					`${theme.name}: sides`,
					'Roll for which side a mob fights for, if it fights for more than one. Each side adds its traits to the mob.',
					theme.factions.map((f) => {
						const traits = f.traits.map((t) => `**${t.name}**: ${t.details}`).join(' ');
						return `**${f.name}**${f.description ? `: ${f.description}` : ''}${traits ? ` ${traits}` : ''}`;
					}),
					tags,
				),
			]
		: [];
	const per = theme.mobs.flatMap((m) => [
		chart(
			chartId(theme, m.name, 'attacks'),
			`${m.name}: attacks`,
			'Full dice is the Level\'s damage dice on Table 51; area and Debuff attacks lose 1d each, never below 1d. To hit is 10 + the Stat Mod + F.',
			m.attacks.map(attackSummary),
			tags,
		),
		...(m.traits.length
			? [chart(chartId(theme, m.name, 'traits'), `${m.name}: traits`, '', m.traits.map((t) => `**${t.name}**: ${t.details}`), tags)]
			: []),
	]);
	return [names, ...sides, ...per];
}

// ---- The pack: one Forge pack per Neighborhood, holding its mobs and its charts.

export interface NeighborhoodPackOptions extends ThemeRollOptions, PackOptions {
	/** Copies of each mob to roll, 1 or more. */
	copies?: number;
	/** Leave out the roll charts. */
	skipCharts?: boolean;
}

export function themeMobs(theme: Theme, opts: NeighborhoodPackOptions): SavedMob[] {
	const copies = Math.max(1, Math.round(opts.copies ?? 1));
	return theme.mobs.flatMap((tm) => {
		const sides = mobFactions(theme, tm);
		return (sides.length ? sides : [undefined]).flatMap((side) =>
			Array.from({ length: copies }, (_, i) => rollThemeMob(theme, tm, opts, i + 1, side)),
		);
	});
}

export function neighborhoodPack(theme: Theme, opts: NeighborhoodPackOptions, mobs: SavedMob[] = themeMobs(theme, opts)) {
	const floor = Math.min(18, Math.max(1, Math.round(opts.floor)));
	const name = opts.name?.trim() || `${theme.name} (Floor ${floor})`;
	const tag = slugify(theme.name).slice(0, 24) || 'theme';
	const base = crawlerForgePack(mobs, { ...opts, name });
	const tables = opts.skipCharts ? [] : themeCharts(theme);
	const packId = `${slugify(theme.id)}-pack-f${floor}`;
	return {
		...base,
		id: packId,
		description: `${theme.name}: ${mobs.length} mob${mobs.length === 1 ? '' : 's'} for Floor ${floor}${tables.length ? `, and ${tables.length} charts to roll more` : ''}. From Carl mob forge.`,
		tags: ['mobs', tag],
		mobs: base.mobs.map((m) => ({ ...m, tags: ['mob-forge', tag] })),
		...(tables.length ? { tables } : {}),
		packs: [
			{
				id: `${packId}-group`,
				name: name.slice(0, 80),
				description: theme.description ?? '',
				tags: ['mob-forge', tag],
				members: [
					...base.mobs.map((m) => ({ kind: 'mobs' as const, id: m.id })),
					...tables.map((t) => ({ kind: 'tables' as const, id: t.id })),
				],
			},
		],
	};
}

