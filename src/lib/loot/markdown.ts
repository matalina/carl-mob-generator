// Loot as Obsidian notes for the Carl RPG plugin (a carl-item note per item, a loot note per box)
// and as plain text for pasting anywhere.
import { scalar } from '../markdown';
import { type Enchantment, type LootBox, lineText, type MagicItem, slotText } from './generate';
import { ITEM_KIND_NAMES, TIER_NAMES } from './tables';

const line = (key: string, value: string | number | null, indent = '') =>
	value === null || value === '' ? `${indent}${key}:` : `${indent}${key}: ${scalar(value)}`;

/** Flat Stat and DR bonuses the plugin adds up; everything else is an ability line. */
function split(enchantments: Enchantment[]) {
	const bonuses: [string, number][] = [];
	const abilities: string[] = [];
	for (const e of enchantments) {
		if (!e.custom && e.kind === 'stat' && e.stat && e.amount && !e.percent) bonuses.push([e.stat, e.amount]);
		else if (!e.custom && e.kind === 'dr' && e.amount) bonuses.push(['dr', e.amount]);
		else if (e.text.trim()) abilities.push(e.text.trim());
	}
	// Two bonuses to the same thing add up.
	const merged = new Map<string, number>();
	for (const [k, v] of bonuses) merged.set(k, (merged.get(k) ?? 0) + v);
	return { bonuses: [...merged], abilities };
}

export function itemNote(item: MagicItem): string {
	const { bonuses, abilities } = split(item.enchantments);
	return [
		'---',
		'tags:',
		'  - carl/item',
		line('slot', item.slot ? slotText(item.slot).toLowerCase() : null),
		line('rarity', item.tier),
		line('type', ITEM_KIND_NAMES[item.kind]),
		line('floor', item.floor),
		line('description', item.description.replace(/\s*\n\s*/g, ' ').trim() || null),
		'bonuses:',
		...bonuses.map(([k, v]) => line(k, v, '  ')),
		abilities.length ? 'abilities:' : 'abilities: []',
		...abilities.map((a) => `  - ${scalar(a)}`),
		'source:',
		'page:',
		'---',
		`# ${displayItemName(item)}`,
		'',
		'```carl-item',
		'```',
		'',
	].join('\n');
}

export const displayItemName = (item: Pick<MagicItem, 'name' | 'base'>) => item.name.trim() || item.base.trim() || 'Unnamed item';
export const displayBoxName = (box: Pick<LootBox, 'name'>) => box.name.trim() || 'Unnamed box';

/** A box line as the note lists it: items as links to their own notes. */
function noteLine(l: LootBox['contents'][number]): string {
	return l.kind === 'item' ? `[[${fileBase(displayItemName(l.item))}]]` : lineText(l);
}

export function boxNote(box: LootBox): string {
	const name = displayBoxName(box);
	const contents = box.contents.map(noteLine);
	const callout = [
		`> [!loot|${box.tier}] ${name}`,
		...(box.description.trim() ? box.description.trim().split(/\r?\n/).map((l) => (l.trim() ? `> ${l}` : '>')).concat('>') : []),
		...contents.map((c) => `> - ${c}`),
	];
	return [
		'---',
		'tags:',
		'  - carl/loot',
		line('tier', box.tier),
		line('type', String(box.type)),
		line('floor', box.floor),
		'contents:',
		...contents.map((c) => `  - ${scalar(c)}`),
		'---',
		`# ${name}`,
		'',
		...callout,
		'',
	].join('\n');
}

/** A file name Obsidian (and every OS) accepts. */
export const fileBase = (name: string) => name.replace(/[\\/:*?"<>|#^[\]]/g, '').trim() || 'Untitled';

/** Every note a box needs: its own, then one per item in it. */
export function boxNotes(box: LootBox): [fileName: string, text: string][] {
	return [
		[`${fileBase(displayBoxName(box))}.md`, boxNote(box)],
		...box.contents.flatMap((l): [string, string][] => (l.kind === 'item' ? [[`${fileBase(displayItemName(l.item))}.md`, itemNote(l.item)]] : [])),
	];
}

// ---- plain text ---------------------------------------------------------------------------

export function itemText(item: MagicItem): string {
	const head = `${displayItemName(item)}\nGear Slot: ${slotText(item.slot)} · ${TIER_NAMES[item.tier]}`;
	const body = item.enchantments.map((e) => e.text.trim()).filter(Boolean);
	return [head, ...body, item.description.trim()].filter(Boolean).join('\n');
}

export function boxText(box: LootBox): string {
	const lines = box.contents.map((l) => `• ${lineText(l)}`);
	const items = box.contents.flatMap((l) => (l.kind === 'item' && l.item.enchantments.length ? ['', itemText(l.item)] : []));
	return [displayBoxName(box), box.description.trim(), ...lines, ...items].filter((l, i) => l || i > 0).join('\n');
}
