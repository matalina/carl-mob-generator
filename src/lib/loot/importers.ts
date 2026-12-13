// Reads loot back: Crawler Forge packs (items and lootBoxes) and the forge's own Obsidian notes.
import { keyValue, unquote } from '../importers';
import { STAT_KEYS, type StatKey } from '../tables';
import { type BoxLine, type Enchantment, type LootBox, type LootRoll, type MagicItem, newLootId } from './generate';
import { fileBase } from './markdown';
import { type ItemKind, ITEM_KIND_NAMES, type Slot, SLOT_NAMES, type Tier, TIERS, UNIQUE_RESULTS, UNIQUE_TEXT } from './tables';

export interface LootRead {
	items: MagicItem[];
	boxes: LootBox[];
}

const STAT_BY_ID: Record<string, StatKey> = { str: 'strength', int: 'intelligence', con: 'constitution', dex: 'dexterity', cha: 'charisma' };
const STAT_NAME = (k: StatKey) => k[0]!.toUpperCase() + k.slice(1);
const SLOTS = ['head', 'torso', 'arms', 'gloves', 'hand', 'twoHanded', 'legs', 'feet', 'accessory'] as const;

const num = (v: unknown, fallback: number) => {
	const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
	return Number.isFinite(n) ? n : fallback;
};
const asTier = (v: unknown): Tier => (TIERS.includes(String(v ?? '').toLowerCase() as Tier) ? (String(v).toLowerCase() as Tier) : 'silver');
const stamp = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : new Date().toISOString());

/** "Enchanted Boots of the Wire Stalkers" → "Boots". */
export function baseOf(name: string): string {
	return name.replace(/^(Enchanted|The)\s+/i, '').replace(/^(Enchanted|The)\s+/i, '').split(/\s+of\s+/i)[0]!.trim() || name;
}

function kindFrom(slot: Slot, rolls: LootRoll[]): ItemKind {
	const t = rolls.find((r) => r.table === '39' || r.table === '40' || r.table === '41')?.table;
	if (t) return t === '39' ? 'mundane' : t === '40' ? 'clothing' : 'accessory';
	if (slot === 'accessory') return 'accessory';
	return !slot || slot === 'hand' || slot === 'twoHanded' ? 'mundane' : 'clothing';
}

// ---- Crawler Forge pack -------------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
function packEnchantment(e: any, floor: number): Enchantment | null {
	const skillName = typeof e.skill?.name === 'string' ? e.skill.name : '';
	switch (e.type) {
		case 'stat': {
			const stat = STAT_BY_ID[e.stat];
			return stat ? { kind: 'stat', stat, amount: num(e.amount, 1), text: `+${num(e.amount, 1)} ${STAT_NAME(stat)} Stat` } : null;
		}
		case 'statPercent': {
			const stat = STAT_BY_ID[e.stat];
			return stat ? { kind: 'stat', stat, percent: num(e.percent, 5), text: `+${num(e.percent, 5)}% ${STAT_NAME(stat)} Stat` } : null;
		}
		case 'skill': {
			if (!skillName) return null;
			const ranks = num(e.ranks, 1);
			return { kind: 'skill', skill: skillName, ranks, text: `+${ranks} ${skillName} Skill Rank${ranks === 1 ? '' : 's'}` };
		}
		case 'skillByFloor':
			return skillName ? { kind: 'passive', skill: skillName, ranks: floor, text: `${skillName} (passive Skill) at Rank ${floor}` } : null;
		case 'inherentSpell': {
			if (!skillName) return null;
			const ranks = num(e.rank, 1);
			const cooldownHours = num(typeof e.cooldown === 'string' ? e.cooldown.match(/\d+/)?.[0] : undefined, 2 * ranks);
			return { kind: 'spell', skill: skillName, ranks, cooldownHours, text: `Inherent Spell: ${skillName}, Rank ${ranks}. No Mana cost; Cooldown ${cooldownHours} hours.` };
		}
		case 'damageResponse': {
			const damageType = String(e.damageType ?? '');
			const t = damageType.charAt(0).toUpperCase() + damageType.slice(1);
			return e.response === 'resistance' ? { kind: 'resistance', damageType: t, text: `Resistance to ${t} damage` } : { kind: 'buff', text: `${e.response} to ${t} damage`, custom: true };
		}
		case 'dr':
			return { kind: 'dr', amount: num(e.amount, 1), text: `+${num(e.amount, 1)} Damage Resistance` };
		case 'buff':
			if (e.perFloor === 'recovery' || e.perFloor === 'restore')
				return {
					kind: 'perFloor',
					perFloor: e.perFloor,
					text: e.perFloor === 'recovery' ? 'Once per Floor: Recovery (restore full Health)' : 'Once per Floor: Restore (restore full Mana)',
				};
			return { kind: 'buff', text: String(e.notes || e.name || 'Buff') };
		default:
			return null;
	}
}

function packItem(raw: any): MagicItem {
	const floor = Math.max(1, num(raw.generated?.floor, 1));
	const rolls: LootRoll[] = (Array.isArray(raw.generated?.rolls) ? raw.generated.rolls : [])
		.filter((r: any) => ['38', '39', '40', '41', '42', 'x'].includes(r?.table))
		.map((r: any) => ({ table: r.table, face: num(r.face, 1), note: String(r.note ?? '') }));
	const slot: Slot = SLOTS.includes(raw.slot) ? raw.slot : null;
	const enchantments = (Array.isArray(raw.effects) ? raw.effects : []).map((e: any) => packEnchantment(e, floor)).filter(Boolean) as Enchantment[];
	let description = String(raw.description ?? '');
	if (raw.unique && UNIQUE_RESULTS.includes(raw.unique.result)) {
		const absorbedRolls = num(raw.unique.absorbedRolls, 0);
		const power = absorbedRolls ? ` About ${absorbedRolls + 1}× as strong as a single enchantment.` : '';
		const text = `Something Unique: ${UNIQUE_TEXT[raw.unique.result as (typeof UNIQUE_RESULTS)[number]]}.${power}`;
		enchantments.push({ kind: 'unique', unique: { roll: num(raw.unique.roll, 1), result: raw.unique.result, absorbedRolls }, text });
		description = description.replace(`- ${text}`, '');
	}
	const name = String(raw.name ?? '').trim();
	return {
		id: String(raw.id || newLootId('item')),
		name,
		tier: asTier(raw.generated?.tier),
		floor,
		kind: kindFrom(slot, rolls),
		base: baseOf(name),
		slot,
		enchantments,
		description: description.trim(),
		rolls,
		createdAt: stamp(raw.updatedAt),
		updatedAt: stamp(raw.updatedAt),
	};
}

function packLine(c: any, items: Map<string, MagicItem>): BoxLine | null {
	switch (c?.kind) {
		case 'item': {
			const item = items.get(c.itemId);
			return item ? { kind: 'item', item } : { kind: 'text', text: String(c.itemId) };
		}
		case 'gold':
			return { kind: 'gold', amount: num(c.amount, 0), dice: typeof c.amount === 'string' ? c.amount : '' };
		case 'junk':
			return { kind: 'consumable', name: 'Misc. Junk', text: '', quantity: num(c.amount, 1) };
		case 'skill':
			return { kind: 'spellbook', spell: String(c.name), rank: num(c.rank, 1) };
		case 'skillPotion':
			return { kind: 'skillPotion', ranks: num(c.ranks, 1) };
		case 'statPotion':
			return { kind: 'text', text: `Potion of +${num(c.amount, 1)} to a Stat (permanent)` };
		case 'text':
			return readLine(String(c.text ?? ''));
		default:
			return null;
	}
}

export function readLootPack(json: string): LootRead {
	const pack = JSON.parse(json);
	if (!pack || (!Array.isArray(pack.items) && !Array.isArray(pack.lootBoxes))) throw new Error('No items or loot boxes in this file.');
	const all = new Map<string, MagicItem>();
	for (const raw of Array.isArray(pack.items) ? pack.items : []) {
		const item = packItem(raw);
		all.set(item.id, item);
	}
	const inBoxes = new Set<string>();
	const boxes: LootBox[] = (Array.isArray(pack.lootBoxes) ? pack.lootBoxes : []).map((b: any) => {
		const contents = (Array.isArray(b.contents) ? b.contents : []).map((c: any) => packLine(c, all)).filter(Boolean) as BoxLine[];
		for (const c of b.contents ?? []) if (c?.kind === 'item') inBoxes.add(c.itemId);
		return {
			id: String(b.id || newLootId('box')),
			name: String(b.name ?? '').trim(),
			tier: asTier(b.tier),
			type: String(b.type ?? 'Adventurer'),
			floor: Math.max(1, num(b.contents?.length ? all.get(b.contents.find((c: any) => c?.kind === 'item')?.itemId)?.floor : undefined, 1)),
			description: String(b.description ?? ''),
			contents,
			createdAt: stamp(b.updatedAt),
			updatedAt: stamp(b.updatedAt),
		};
	});
	return { items: [...all.values()].filter((i) => !inBoxes.has(i.id)), boxes };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- Obsidian notes -----------------------------------------------------------------------

interface Front {
	fields: Record<string, string>;
	maps: Record<string, Record<string, string>>;
	lists: Record<string, string[]>;
}

function readFront(text: string): { front: Front; body: string } {
	const m = text.replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
	if (!m) throw new Error('No frontmatter found.');
	const front: Front = { fields: {}, maps: {}, lists: {} };
	let open = '';
	for (const raw of m[1]!.split(/\r?\n/)) {
		if (!raw.trim()) continue;
		if (!/^\s/.test(raw)) {
			const [key, value] = keyValue(raw);
			open = value && value !== '[]' ? '' : key;
			if (value && value !== '[]') front.fields[key] = unquote(value);
			continue;
		}
		const item = raw.trim().match(/^-\s+(.*)$/);
		if (item) (front.lists[open] ??= []).push(unquote(item[1]!));
		else {
			const [k, v] = keyValue(raw);
			(front.maps[open] ??= {})[k] = unquote(v);
		}
	}
	return { front, body: m[2]! };
}

/** Turns an ability line the forge wrote back into an enchantment. */
function readAbility(text: string): Enchantment {
	let m: RegExpMatchArray | null;
	if ((m = text.match(/^\+(\d+)% (\w+) Stat$/))) {
		const stat = STAT_KEYS.find((k) => k === m![2]!.toLowerCase());
		if (stat) return { kind: 'stat', stat, percent: num(m[1], 5), text };
	}
	if ((m = text.match(/^\+(\d+) (.+?) Skill Ranks?$/))) return { kind: 'skill', skill: m[2]!, ranks: num(m[1], 1), text };
	if ((m = text.match(/^(.+?) \(passive Skill\) at Rank (\d+)$/))) return { kind: 'passive', skill: m[1]!, ranks: num(m[2], 1), text };
	if ((m = text.match(/^Inherent Spell: (.+?), Rank (\d+)\. No Mana cost; Cooldown (\d+) hours\.$/)))
		return { kind: 'spell', skill: m[1]!, ranks: num(m[2], 1), cooldownHours: num(m[3], 2), text };
	if ((m = text.match(/^Resistance to (\w+) damage$/))) return { kind: 'resistance', damageType: m[1]!, text };
	if ((m = text.match(/^Once per Floor: (Recovery|Restore)/))) return { kind: 'perFloor', perFloor: m[1] === 'Recovery' ? 'recovery' : 'restore', text };
	if ((m = text.match(/^Something Unique: (.+?)\.(?: About (\d+)× as strong)?/))) {
		const result = UNIQUE_RESULTS.find((r) => UNIQUE_TEXT[r] === m![1]);
		if (result) return { kind: 'unique', unique: { roll: UNIQUE_RESULTS.indexOf(result) + 1, result, absorbedRolls: m[2] ? num(m[2], 1) - 1 : 0 }, text };
	}
	return { kind: 'buff', text };
}

export function readItemNote(text: string, fileName = ''): MagicItem {
	const { front, body } = readFront(text);
	const f = front.fields;
	const enchantments: Enchantment[] = [];
	for (const [k, v] of Object.entries(front.maps.bonuses ?? {})) {
		const amount = num(v, 0);
		if (!amount) continue;
		const stat = STAT_KEYS.find((s) => s === k.toLowerCase() || s.slice(0, 3) === k.toLowerCase());
		if (stat) enchantments.push({ kind: 'stat', stat, amount, text: `+${amount} ${STAT_NAME(stat)} Stat` });
		else if (k.toLowerCase() === 'dr') enchantments.push({ kind: 'dr', amount, text: `+${amount} Damage Resistance` });
	}
	for (const a of front.lists.abilities ?? []) enchantments.push(readAbility(a));
	const slotName = (f.slot ?? '').trim().toLowerCase();
	const slot = (Object.entries(SLOT_NAMES).find(([, n]) => n.toLowerCase() === slotName)?.[0] as Slot) ?? null;
	const kind = (Object.entries(ITEM_KIND_NAMES).find(([, n]) => n === f.type)?.[0] as ItemKind) ?? kindFrom(slot, []);
	const name = body.match(/^#\s+(.+)$/m)?.[1]?.trim() || fileName.replace(/\.md$/i, '').trim();
	const now = new Date().toISOString();
	return {
		id: newLootId('item'),
		name,
		tier: asTier(f.rarity),
		floor: Math.max(1, num(f.floor, 1)),
		kind,
		base: baseOf(name),
		slot,
		enchantments,
		description: f.description ?? '',
		rolls: [],
		createdAt: now,
		updatedAt: now,
	};
}

/** Undoes lineText() for everything but items. */
function readLine(text: string): BoxLine {
	let m: RegExpMatchArray | null;
	if ((m = text.match(/^([\d,]+) Gold$/))) return { kind: 'gold', amount: num(m[1]!.replace(/,/g, ''), 0), dice: '' };
	if ((m = text.match(/^Spell Scroll: (.+?), Rank (\d+)/))) return { kind: 'scroll', spell: m[1]!, rank: num(m[2], 1) };
	if ((m = text.match(/^Spellbook: (.+?), Rank (\d+)/))) return { kind: 'spellbook', spell: m[1]!, rank: num(m[2], 1) };
	if ((m = text.match(/^Potion of \+(\d+) Skill Ranks?/))) return { kind: 'skillPotion', ranks: num(m[1], 1) };
	if (/^Potion that maxes out a Skill/.test(text)) return { kind: 'skillPotion', ranks: 15 };
	if ((m = text.match(/^(?:(\d+) × )?([^(]+?)(?: \((.+)\))?$/)) && (m[1] || m[3]))
		return { kind: 'consumable', name: m[2]!.trim(), text: m[3] ? `${m[3]}.` : '', quantity: num(m[1], 1) };
	return { kind: 'text', text };
}

export function readBoxNote(text: string, items: MagicItem[]): { box: LootBox; used: string[] } {
	const { front, body } = readFront(text);
	const f = front.fields;
	const used: string[] = [];
	const contents = (front.lists.contents ?? []).map((c): BoxLine => {
		const link = c.match(/^\[\[(.+?)(?:\|.*)?\]\]$/);
		if (!link) return readLine(c);
		const item = items.find((i) => fileBase(i.name) === link[1] || i.name === link[1]);
		if (item) used.push(item.id);
		return item ? { kind: 'item', item } : { kind: 'text', text: link[1]! };
	});
	const callout = body.match(/^>\s*\[!loot[^\]]*\][^\n]*\n((?:>[^\n]*(?:\n|$))*)/m)?.[1] ?? '';
	const description = callout
		.split('\n')
		.map((l) => l.replace(/^>\s?/, ''))
		.filter((l) => !l.startsWith('- '))
		.join('\n')
		.trim();
	const now = new Date().toISOString();
	return {
		box: {
			id: newLootId('box'),
			name: body.match(/^#\s+(.+)$/m)?.[1]?.trim() || 'Loot box',
			tier: asTier(f.tier),
			type: f.type || 'Adventurer',
			floor: Math.max(1, num(f.floor, 1)),
			description,
			contents,
			createdAt: now,
			updatedAt: now,
		},
		used,
	};
}

/** Several notes at once: items first, so a box can find the items it links to. */
export function readLootNotes(files: { name: string; text: string }[]): LootRead & { problems: string[] } {
	const items: MagicItem[] = [];
	const boxTexts: string[] = [];
	const problems: string[] = [];
	for (const f of files) {
		const tags = f.text.match(/^tags:\s*\n((?:\s+-\s+.*\n)+)/m)?.[1] ?? '';
		if (/carl\/loot/.test(tags)) boxTexts.push(f.text);
		else if (/carl\/item/.test(tags)) {
			try {
				items.push(readItemNote(f.text, f.name));
			} catch (e) {
				problems.push(`${f.name}: ${(e as Error).message}`);
			}
		} else problems.push(`${f.name}: not an item or loot box note.`);
	}
	const used = new Set<string>();
	const boxes = boxTexts.map((t) => {
		const r = readBoxNote(t, items);
		r.used.forEach((id) => used.add(id));
		return r.box;
	});
	return { items: items.filter((i) => !used.has(i.id)), boxes, problems };
}
