// The loot library: rolled items and boxes kept in this browser's local storage.
import { ref, watch } from 'vue';
import type { LootBox, MagicItem } from './generate';

// Keeps the carl-mob-forge prefix, like the mob library.
const KEY = 'carl-mob-forge:loot';

export type LootEntry = { kind: 'item'; data: MagicItem } | { kind: 'box'; data: LootBox };

function load(): LootEntry[] {
	try {
		const raw = localStorage.getItem(KEY);
		const list = raw ? (JSON.parse(raw) as LootEntry[]) : [];
		return list.filter((e) => e && (e.kind === 'item' || e.kind === 'box') && e.data?.id);
	} catch {
		return [];
	}
}

export const loot = ref<LootEntry[]>(load());

watch(
	loot,
	(v) => {
		try {
			localStorage.setItem(KEY, JSON.stringify(v));
		} catch {
			// Storage full or blocked: the library still works for this visit.
		}
	},
	{ deep: true },
);

window.addEventListener('storage', (e) => {
	if (e.key === KEY) loot.value = load();
});

const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));

export function saveLoot(entry: LootEntry) {
	const copy = clone(entry);
	const i = loot.value.findIndex((e) => e.data.id === copy.data.id);
	if (i !== -1) copy.data.exportedAt = loot.value[i]!.data.exportedAt;
	if (i === -1) loot.value.unshift(copy);
	else loot.value.splice(i, 1, copy);
}

export function removeLoot(id: string) {
	loot.value = loot.value.filter((e) => e.data.id !== id);
}

export const isLootExported = (e: LootEntry) => !!e.data.exportedAt && e.data.exportedAt >= e.data.updatedAt;

export function markLootExported(ids: string[]) {
	const now = new Date().toISOString();
	const set = new Set(ids);
	for (const e of loot.value) if (set.has(e.data.id)) e.data.exportedAt = now;
}

export function removeExportedLoot(): string[] {
	const gone = loot.value.filter(isLootExported).map((e) => e.data.id);
	loot.value = loot.value.filter((e) => !isLootExported(e));
	return gone;
}

export function removeAllLoot(): string[] {
	const gone = loot.value.map((e) => e.data.id);
	loot.value = [];
	return gone;
}

/** Adds entries read from files; one already here is replaced only by a newer copy. */
export function importLoot(incoming: LootEntry[]) {
	const result = { added: 0, updated: 0, skipped: 0 };
	const now = new Date().toISOString();
	for (const entry of incoming) {
		const copy = clone(entry);
		copy.data.exportedAt = now;
		const i = loot.value.findIndex((e) => e.data.id === copy.data.id);
		if (i === -1) {
			loot.value.unshift(copy);
			result.added++;
		} else if (copy.data.updatedAt > loot.value[i]!.data.updatedAt) {
			loot.value.splice(i, 1, copy);
			result.updated++;
		} else result.skipped++;
	}
	return result;
}
