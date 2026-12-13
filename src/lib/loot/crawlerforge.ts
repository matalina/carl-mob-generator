// Loot in Crawler Forge pack files (schema version 106): items and lootBoxes.
import { SCHEMA_VERSION, type PackOptions } from '../crawlerforge';
import type { StatKey } from '../tables';
import { type BoxLine, type Enchantment, type LootBox, lineText, type MagicItem } from './generate';

const STAT_IDS: Record<StatKey, 'str' | 'int' | 'con' | 'dex' | 'cha'> = {
	strength: 'str',
	intelligence: 'int',
	constitution: 'con',
	dexterity: 'dex',
	charisma: 'cha',
};

const named = (name: string) => ({ kind: 'named' as const, name });

/** The Crawler Forge effect for an enchantment, or null when it only reads as text. */
function effect(e: Enchantment): Record<string, unknown> | null {
	if (e.custom) return { type: 'buff', name: e.text.slice(0, 60), ...(e.text.length > 60 ? { notes: e.text.slice(0, 400) } : {}) };
	switch (e.kind) {
		case 'stat':
			if (!e.stat) return null;
			return e.percent
				? { type: 'statPercent', stat: STAT_IDS[e.stat], percent: e.percent }
				: { type: 'stat', stat: STAT_IDS[e.stat], amount: e.amount ?? 1 };
		case 'skill':
			return e.skill ? { type: 'skill', skill: named(e.skill), ranks: e.ranks ?? 1 } : null;
		case 'passive':
			// Rank equal to the Floor, which Crawler Forge keeps in step as the Floor changes.
			return e.skill ? { type: 'skillByFloor', skill: named(e.skill) } : null;
		case 'spell':
			return e.skill
				? { type: 'inherentSpell', skill: named(e.skill), rank: Math.min(20, Math.max(1, e.ranks ?? 1)), cooldown: `${e.cooldownHours ?? 2} hours` }
				: null;
		case 'resistance':
			return e.damageType ? { type: 'damageResponse', damageType: e.damageType.toLowerCase(), response: 'resistance' } : null;
		case 'dr':
			return { type: 'dr', amount: e.amount ?? 1 };
		case 'perFloor':
			return { type: 'buff', name: e.perFloor === 'restore' ? 'Restore' : 'Recovery', perFloor: e.perFloor ?? 'recovery' };
		case 'buff':
			return { type: 'buff', name: e.text.slice(0, 60) || 'Buff', ...(e.text.length > 60 ? { notes: e.text.slice(0, 400) } : {}) };
		case 'unique':
			return null;
	}
}

export function crawlerForgeItem(item: MagicItem, boxType = 'Loose item') {
	const unique = item.enchantments.find((e) => e.kind === 'unique' && e.unique);
	const uniqueLines = item.enchantments.filter((e) => e.kind === 'unique').map((e) => `- ${e.text}`);
	const description = [item.description.trim(), uniqueLines.join('\n')].filter(Boolean).join('\n\n');
	return {
		id: item.id,
		name: item.name.trim() || item.base || 'Item',
		updatedAt: new Date(item.updatedAt).toISOString(),
		description,
		slot: item.slot,
		effects: item.enchantments.map(effect).filter(Boolean),
		tags: ['loot-forge'],
		generated: {
			tier: item.tier,
			type: (boxType.trim() || 'Loose item').slice(0, 40),
			floor: item.floor,
			rolls: item.rolls.map((r) => ({ table: r.table, face: r.face, note: r.note.slice(0, 120) })),
		},
		...(unique?.unique ? { unique: { roll: unique.unique.roll, result: unique.unique.result, absorbedRolls: unique.unique.absorbedRolls } } : {}),
	};
}

function content(line: BoxLine) {
	switch (line.kind) {
		case 'item':
			return { kind: 'item', itemId: line.item.id, quantity: 1 };
		case 'gold':
			return { kind: 'gold', amount: line.amount };
		case 'spellbook':
			return { kind: 'skill', name: line.spell, rank: line.rank };
		case 'skillPotion':
			return { kind: 'skillPotion', ranks: line.ranks, skill: { choice: true } };
		default:
			return { kind: 'text', text: lineText(line) };
	}
}

export function crawlerForgeBox(box: LootBox) {
	return {
		id: box.id,
		name: box.name.trim() || 'Loot box',
		updatedAt: new Date(box.updatedAt).toISOString(),
		tier: box.tier,
		type: (String(box.type).trim() || 'Adventurer').slice(0, 40),
		description: box.description.trim(),
		rolled: true,
		contents: box.contents.map(content),
	};
}

export function crawlerForgeLootPack(entries: { items: MagicItem[]; boxes: LootBox[] }, opts: PackOptions) {
	const items = entries.items.map((i) => crawlerForgeItem(i));
	for (const box of entries.boxes)
		for (const line of box.contents) if (line.kind === 'item') items.push(crawlerForgeItem(line.item, String(box.type)));
	const n = entries.items.length + entries.boxes.length;
	return {
		schemaVersion: SCHEMA_VERSION,
		id: 'carl-mob-forge-loot',
		name: opts.name?.trim() || 'Carl Forge loot',
		version: 1,
		description: `${n} piece${n === 1 ? '' : 's'} of loot from Carl Forge.`,
		author: { displayName: opts.author.trim() || 'Carl Forge' },
		provenance: 'homebrew',
		license: opts.license ?? 'private',
		tags: ['loot'],
		items,
		lootBoxes: entries.boxes.map(crawlerForgeBox),
	};
}
