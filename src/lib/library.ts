// The mob library, kept in this browser's local storage. Nothing leaves the device.
import { ref, watch } from 'vue';
import { cleanRole, cleanType, type CustomDefs, type RoleDef, type TypeDef } from './custom';
import type { SavedMob } from './types';

// Storage keys keep the old carl-mob-forge name so existing libraries stay put.
const MOBS_KEY = 'carl-mob-forge:mobs';
const SETTINGS_KEY = 'carl-mob-forge:settings';
const ROLES_KEY = 'carl-mob-forge:roles';
const TYPES_KEY = 'carl-mob-forge:types';

export interface Settings {
	author: string;
	packName: string;
	lootPackName: string;
}

function load<T>(key: string, fallback: T): T {
	try {
		const raw = localStorage.getItem(key);
		return raw ? (JSON.parse(raw) as T) : fallback;
	} catch {
		return fallback;
	}
}

function persist(key: string, value: unknown) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Storage full or blocked (private mode): the library still works for this visit.
	}
}

export const mobs = ref<SavedMob[]>(load<SavedMob[]>(MOBS_KEY, []).filter((m) => m && m.id && m.mob));
export const settings = ref<Settings>({ author: '', packName: '', lootPackName: '', ...load<Partial<Settings>>(SETTINGS_KEY, {}) });

const loadRoles = () => load<Partial<RoleDef>[]>(ROLES_KEY, []).map(cleanRole).filter((r): r is RoleDef => !!r);
const loadTypes = () => load<Partial<TypeDef>[]>(TYPES_KEY, []).map(cleanType).filter((t): t is TypeDef => !!t);

/** The user's own roles and creature types. */
export const customRoles = ref<RoleDef[]>(loadRoles());
export const customTypes = ref<TypeDef[]>(loadTypes());
export const customDefs = (): CustomDefs => ({ roles: customRoles.value, types: customTypes.value });

watch(mobs, (v) => persist(MOBS_KEY, v), { deep: true });
watch(settings, (v) => persist(SETTINGS_KEY, v), { deep: true });
watch(customRoles, (v) => persist(ROLES_KEY, v), { deep: true });
watch(customTypes, (v) => persist(TYPES_KEY, v), { deep: true });

/** Adds or replaces a definition by id. */
export function upsert<T extends { id: string }>(list: T[], item: T) {
	const copy: T = JSON.parse(JSON.stringify(item));
	const i = list.findIndex((x) => x.id === copy.id);
	if (i === -1) list.push(copy);
	else list.splice(i, 1, copy);
}

export function saveMob(mob: SavedMob) {
	const copy: SavedMob = JSON.parse(JSON.stringify(mob));
	const i = mobs.value.findIndex((m) => m.id === copy.id);
	// The library's own record of the last export wins over the editor's copy.
	if (i !== -1) copy.exportedAt = mobs.value[i]!.exportedAt;
	if (i === -1) mobs.value.unshift(copy);
	else mobs.value.splice(i, 1, copy);
}

export interface ImportResult {
	added: number;
	updated: number;
	/** Already in the library and the same age or newer there. */
	skipped: number;
}

/**
 * Adds mobs read from files. A mob whose id is already in the library replaces it only when
 * the file's copy is newer. Imported mobs count as exported: they already live in a file.
 */
export function importMobs(incoming: SavedMob[]): ImportResult {
	const result: ImportResult = { added: 0, updated: 0, skipped: 0 };
	const now = new Date().toISOString();
	for (const mob of incoming) {
		const copy: SavedMob = { ...JSON.parse(JSON.stringify(mob)), exportedAt: now };
		const i = mobs.value.findIndex((m) => m.id === copy.id);
		if (i === -1) {
			mobs.value.unshift(copy);
			result.added++;
		} else if (copy.updatedAt > mobs.value[i]!.updatedAt) {
			mobs.value.splice(i, 1, copy);
			result.updated++;
		} else result.skipped++;
	}
	return result;
}

export function removeMob(id: string) {
	mobs.value = mobs.value.filter((m) => m.id !== id);
}

/** Exported, and not changed since. */
export const isExported = (m: SavedMob) => !!m.exportedAt && m.exportedAt >= m.updatedAt;

export function markExported(ids: string[]) {
	const now = new Date().toISOString();
	const set = new Set(ids);
	for (const m of mobs.value) if (set.has(m.id)) m.exportedAt = now;
}

/** Removes every mob that has been exported and not changed since; returns their ids. */
export function removeExported(): string[] {
	const gone = mobs.value.filter(isExported).map((m) => m.id);
	mobs.value = mobs.value.filter((m) => !isExported(m));
	return gone;
}

export function removeAll(): string[] {
	const gone = mobs.value.map((m) => m.id);
	mobs.value = [];
	return gone;
}

// Keep other tabs in step.
window.addEventListener('storage', (e) => {
	if (e.key === MOBS_KEY) mobs.value = load<SavedMob[]>(MOBS_KEY, []);
	if (e.key === ROLES_KEY) customRoles.value = loadRoles();
	if (e.key === TYPES_KEY) customTypes.value = loadTypes();
	if (e.key === SETTINGS_KEY) settings.value = { author: '', packName: '', lootPackName: '', ...load<Partial<Settings>>(SETTINGS_KEY, {}) };
});
