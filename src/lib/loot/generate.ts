// Rolls magic items (Core Rulebook Tables 38–42) and whole loot boxes.
import { STAT_KEYS, type StatKey } from '../tables';
import { titleCase } from '../stats';
import {
	BASE_ITEMS,
	BOX_TYPE_EXTRAS,
	type BOX_TYPES,
	BUFF_IDEAS,
	type Consumable,
	ENCHANT_TABLES,
	type EnchantKind,
	type ItemKind,
	itemKindFor,
	MUNDANE_GEAR,
	NAME_ADJECTIVES,
	NAME_CREATORS,
	PASSIVE_SKILLS,
	RESISTANCE_TYPES,
	SKILL_NAMES,
	SKILL_POTION_RANKS,
	type Slot,
	SPELL_NAMES,
	type Tier,
	TIER_CONSUMABLES,
	TIER_GOLD,
	TIER_NAMES,
	TIER_ROLLS,
	UNIQUE_RESULTS,
	UNIQUE_TEXT,
	type UniqueResult,
	X_VALUES,
} from './tables';

export type BoxType = (typeof BOX_TYPES)[number] | (string & {});

/** One roll and what it meant, kept so the GM can see how an item came out. */
export interface LootRoll {
	table: '38' | '39' | '40' | '41' | '42' | 'x';
	face: number;
	note: string;
}

export interface Enchantment {
	kind: EnchantKind;
	/** How it reads on the card; the GM can rewrite it. */
	text: string;
	/** Rewritten by hand: exported as text, not as the rolled bonus. */
	custom?: boolean;
	stat?: StatKey;
	amount?: number;
	percent?: number;
	skill?: string;
	ranks?: number;
	damageType?: string;
	cooldownHours?: number;
	perFloor?: 'recovery' | 'restore';
	unique?: { roll: number; result: UniqueResult; absorbedRolls: number };
}

export interface MagicItem {
	id: string;
	name: string;
	tier: Tier;
	floor: number;
	kind: ItemKind;
	/** The thing that was enchanted: Baton, Hoodie, Ring. */
	base: string;
	slot: Slot;
	enchantments: Enchantment[];
	/** Flavor or extra notes, written by hand. */
	description: string;
	rolls: LootRoll[];
	createdAt: string;
	updatedAt: string;
	exportedAt?: string;
}

export type BoxLine =
	| { kind: 'item'; item: MagicItem }
	| { kind: 'consumable'; name: string; text: string; quantity: number }
	| { kind: 'scroll' | 'spellbook'; spell: string; rank: number }
	| { kind: 'skillPotion'; ranks: number }
	| { kind: 'gold'; amount: number; dice: string }
	| { kind: 'text'; text: string };

export interface LootBox {
	id: string;
	name: string;
	tier: Tier;
	type: BoxType;
	floor: number;
	/** Why it was awarded, or anything else to note. */
	description: string;
	contents: BoxLine[];
	createdAt: string;
	updatedAt: string;
	exportedAt?: string;
}

export interface ItemOptions {
	tier: Tier;
	floor: number;
	/** Leave out to roll on Table 38. */
	kind?: ItemKind | null;
	/** The thing to enchant; left out, one is picked for the kind. */
	base?: string;
}

export interface BoxOptions {
	tier: Tier;
	floor: number;
	type: BoxType;
}

// ---- dice ---------------------------------------------------------------------------------

export type Rng = () => number;
let rng: Rng = Math.random;
/** For tests: a seeded random source. */
export function setRng(next: Rng | null) {
	rng = next ?? Math.random;
}

export const d = (sides: number) => 1 + Math.floor(rng() * sides);
const between = (lo: number, hi: number) => lo + Math.floor(rng() * (hi - lo + 1));
const pickOne = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;

/** Rolls dice text like 1d6, 2d6 or 3. */
export function rollDice(text: number | string): number {
	if (typeof text === 'number') return text;
	const m = text.trim().match(/^(\d*)d(\d+)$/i);
	if (!m) return Math.max(1, parseInt(text, 10) || 1);
	let total = 0;
	for (let i = 0; i < (parseInt(m[1]!, 10) || 1); i++) total += d(parseInt(m[2]!, 10));
	return total;
}

export function newLootId(prefix: 'item' | 'box'): string {
	const bytes = crypto.getRandomValues(new Uint8Array(6));
	return `${prefix}-` + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// ---- magic items --------------------------------------------------------------------------

const STAT_NAMES: Record<StatKey, string> = {
	strength: 'Strength',
	intelligence: 'Intelligence',
	constitution: 'Constitution',
	dexterity: 'Dexterity',
	charisma: 'Charisma',
};

/** Picks a value not used yet when there's one left (book: "apply to different Stats or Skills"). */
function fresh<T>(list: readonly T[], used: Set<T>): T {
	const left = list.filter((v) => !used.has(v));
	const v = pickOne(left.length ? left : list);
	used.add(v);
	return v;
}

function enchant(face: EnchantKind, tier: Exclude<Tier, 'bronze'>, floor: number, used: Set<unknown>, rolls: LootRoll[]): Enchantment {
	const x = X_VALUES[tier];
	switch (face) {
		case 'stat': {
			const stat = fresh(STAT_KEYS, used as Set<StatKey>);
			if (x.percent) {
				rolls.push({ table: 'x', face: x.percent, note: `+${x.percent}% Stat` });
				return { kind: 'stat', stat, percent: x.percent, text: `+${x.percent}% ${STAT_NAMES[stat]} Stat` };
			}
			const amount = between(...x.stat!);
			rolls.push({ table: 'x', face: amount, note: `+${amount} Stat` });
			return { kind: 'stat', stat, amount, text: `+${amount} ${STAT_NAMES[stat]} Stat` };
		}
		case 'skill': {
			const skill = fresh(SKILL_NAMES, used as Set<string>);
			const ranks = between(...x.skill);
			rolls.push({ table: 'x', face: ranks, note: `+${ranks} Skill Ranks` });
			return { kind: 'skill', skill, ranks, text: `+${ranks} ${skill} Skill Rank${ranks === 1 ? '' : 's'}` };
		}
		case 'passive': {
			const skill = fresh(PASSIVE_SKILLS, used as Set<string>);
			return { kind: 'passive', skill, ranks: floor, text: `${skill} (passive Skill) at Rank ${floor}` };
		}
		case 'spell': {
			const skill = fresh(SPELL_NAMES, used as Set<string>);
			const ranks = between(...x.skill);
			rolls.push({ table: 'x', face: ranks, note: `Spell Rank ${ranks}` });
			const cooldownHours = 2 * ranks;
			return { kind: 'spell', skill, ranks, cooldownHours, text: `Inherent Spell: ${skill}, Rank ${ranks}. No Mana cost; Cooldown ${cooldownHours} hours.` };
		}
		case 'buff':
			return { kind: 'buff', text: fresh(BUFF_IDEAS, used as Set<string>) };
		case 'resistance': {
			const damageType = fresh(RESISTANCE_TYPES, used as Set<string>);
			return { kind: 'resistance', damageType, text: `Resistance to ${damageType} damage` };
		}
		case 'dr':
			return { kind: 'dr', amount: 1, text: '+1 Damage Resistance' };
		case 'perFloor': {
			const perFloor = rng() < 0.5 ? 'recovery' : 'restore';
			return {
				kind: 'perFloor',
				perFloor,
				text: perFloor === 'recovery' ? 'Once per Floor: Recovery (restore full Health)' : 'Once per Floor: Restore (restore full Mana)',
			};
		}
		case 'unique':
			throw new Error('Something Unique is rolled on Table 42.');
	}
}

export function itemName(item: Pick<MagicItem, 'tier' | 'base'>): string {
	if (item.tier === 'bronze') return item.base;
	const name = `${item.base} of the ${pickOne(NAME_ADJECTIVES)} ${pickOne(NAME_CREATORS)}`;
	if (item.tier === 'celestial') return `The ${name}`;
	return item.tier === 'silver' ? name : `Enchanted ${name}`;
}

/** A mundane Bronze item: gear with no enchantments. */
function mundaneItem(floor: number): MagicItem {
	const [name, slot, text] = pickOne(MUNDANE_GEAR);
	const now = new Date().toISOString();
	return {
		id: newLootId('item'),
		name,
		tier: 'bronze',
		floor,
		kind: slot === 'accessory' ? 'accessory' : slot && slot !== 'hand' && slot !== 'twoHanded' ? 'clothing' : 'mundane',
		base: name,
		slot,
		enchantments: text.startsWith('+1 Damage') ? [{ kind: 'dr', amount: 1, text }] : [],
		description: text.startsWith('+1 Damage') ? '' : text,
		rolls: [],
		createdAt: now,
		updatedAt: now,
	};
}

export function rollItem(opts: ItemOptions): MagicItem {
	const floor = Math.min(18, Math.max(1, Math.round(opts.floor) || 1));
	if (opts.tier === 'bronze' && !opts.kind && !opts.base?.trim()) return mundaneItem(floor);

	const rolls: LootRoll[] = [];
	let kind = opts.kind ?? null;
	if (!kind) {
		const face = d(6);
		kind = itemKindFor(face);
		rolls.push({ table: '38', face, note: titleCase(kind) });
	}
	const typed = opts.base?.trim();
	const [base, slot] = typed
		? [typed, BASE_ITEMS[kind].find(([n]) => n.toLowerCase() === typed.toLowerCase())?.[1] ?? (kind === 'accessory' ? 'accessory' : kind === 'mundane' ? 'hand' : null)]
		: pickOne(BASE_ITEMS[kind]);

	const enchantments: Enchantment[] = [];
	const total = TIER_ROLLS[opts.tier];
	const table = ENCHANT_TABLES[kind];
	const used = new Set<unknown>();
	for (let i = 0; i < total; i++) {
		const face = d(6);
		const what = table.faces[face - 1]!;
		rolls.push({ table: table.table, face, note: what === 'unique' ? 'Something Unique' : what });
		if (what === 'unique') {
			// Stop rolling: the unique thing is stronger for each roll it took in.
			const u = d(6);
			const result = UNIQUE_RESULTS[u - 1]!;
			const absorbedRolls = total - i - 1;
			rolls.push({ table: '42', face: u, note: UNIQUE_TEXT[result] });
			const power = absorbedRolls ? ` About ${absorbedRolls + 1}× as strong as a single enchantment.` : '';
			enchantments.push({ kind: 'unique', unique: { roll: u, result, absorbedRolls }, text: `Something Unique: ${UNIQUE_TEXT[result]}.${power}` });
			break;
		}
		// Damage Resistance stacks: a second +1 makes it +2.
		const dr = what === 'dr' ? enchantments.find((e) => e.kind === 'dr') : undefined;
		if (dr) {
			dr.amount = (dr.amount ?? 1) + 1;
			dr.text = `+${dr.amount} Damage Resistance`;
			continue;
		}
		enchantments.push(enchant(what, opts.tier as Exclude<Tier, 'bronze'>, floor, used, rolls));
	}

	const now = new Date().toISOString();
	const item: MagicItem = {
		id: newLootId('item'),
		name: '',
		tier: opts.tier,
		floor,
		kind,
		base,
		slot,
		enchantments,
		description: '',
		rolls,
		createdAt: now,
		updatedAt: now,
	};
	item.name = itemName(item);
	return item;
}

// ---- loot boxes ---------------------------------------------------------------------------

export const goldDice = (tier: Tier) => {
	const g = TIER_GOLD[tier];
	return g ? `${g.count}d${g.die}${g.times > 1 ? `×${g.times.toLocaleString('en-US')}` : ''}` : '';
};

function consumableLine(c: Consumable): BoxLine {
	return { kind: 'consumable', name: c.name, text: c.text, quantity: rollDice(c.quantity) };
}

export const boxName = (tier: Tier, type: string) => `${TIER_NAMES[tier]} ${type.trim() || 'Adventurer'} Box`;

/** One magic item or scroll, a consumable or two, plus gold (Core Rulebook p. 216). */
export function rollBox(opts: BoxOptions): LootBox {
	const floor = Math.min(18, Math.max(1, Math.round(opts.floor) || 1));
	const { tier } = opts;
	const contents: BoxLine[] = [];

	// The main prize: usually an item, sometimes a scroll or spellbook.
	const main = d(6);
	if (main <= 4 || tier === 'celestial') contents.push({ kind: 'item', item: rollItem({ tier, floor }) });
	else {
		const rank = tier === 'bronze' ? 1 : between(...X_VALUES[tier].skill);
		contents.push({ kind: main === 5 ? 'scroll' : 'spellbook', spell: pickOne(SPELL_NAMES), rank });
	}

	// A consumable or two from the tier's list, different ones.
	const pool = [...TIER_CONSUMABLES[tier]];
	for (let i = 0, n = d(2); i < n && pool.length; i++) contents.push(consumableLine(pool.splice(Math.floor(rng() * pool.length), 1)[0]!));

	const extras = BOX_TYPE_EXTRAS[opts.type as keyof typeof BOX_TYPE_EXTRAS];
	if (extras) contents.push(consumableLine(pickOne(extras)));

	// Higher tiers often carry a permanent Skill potion.
	const potion = SKILL_POTION_RANKS[tier];
	if (potion && rng() < 0.5) contents.push({ kind: 'skillPotion', ranks: potion });

	// "And almost always" gold.
	const g = TIER_GOLD[tier];
	if (g && rng() < 0.9) {
		let n = 0;
		for (let i = 0; i < g.count; i++) n += d(g.die);
		contents.push({ kind: 'gold', amount: n * g.times, dice: goldDice(tier) });
	}

	const now = new Date().toISOString();
	return {
		id: newLootId('box'),
		name: boxName(tier, opts.type),
		tier,
		type: opts.type,
		floor,
		description: '',
		contents,
		createdAt: now,
		updatedAt: now,
	};
}

// ---- text ---------------------------------------------------------------------------------

export const slotText = (slot: Slot) =>
	slot ? { head: 'Head', torso: 'Torso', arms: 'Arms', gloves: 'Hands', hand: 'Hand/Holding', twoHanded: 'Two-Handed', legs: 'Legs', feet: 'Feet', accessory: 'Accessory' }[slot] : 'Carried';

export function lineText(line: BoxLine): string {
	switch (line.kind) {
		case 'item':
			return line.item.name;
		case 'consumable':
			// Always "N × Name" without a description, so it reads back as a consumable.
			return `${line.quantity > 1 || !line.text ? `${line.quantity} × ` : ''}${line.name}${line.text ? ` (${line.text.replace(/\.$/, '')})` : ''}`;
		case 'scroll':
			return `Spell Scroll: ${line.spell}, Rank ${line.rank} (one shot, no Mana casting)`;
		case 'spellbook':
			return `Spellbook: ${line.spell}, Rank ${line.rank} (learn the Spell)`;
		case 'skillPotion':
			return line.ranks >= 15 ? 'Potion that maxes out a Skill (permanent)' : `Potion of +${line.ranks} Skill Rank${line.ranks === 1 ? '' : 's'} (permanent)`;
		case 'gold':
			return `${line.amount.toLocaleString('en-US')} Gold`;
		case 'text':
			return line.text;
	}
}
