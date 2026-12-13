<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { downloadFiles, downloadJson } from '../../lib/download';
import { settings } from '../../lib/library';
import { crawlerForgeLootPack } from '../../lib/loot/crawlerforge';
import type { LootBox, MagicItem } from '../../lib/loot/generate';
import { readLootNotes, readLootPack } from '../../lib/loot/importers';
import {
	importLoot,
	isLootExported,
	loot,
	type LootEntry,
	markLootExported,
	removeAllLoot,
	removeExportedLoot,
	removeLoot,
} from '../../lib/loot/library';
import { boxNotes, displayBoxName, displayItemName, fileBase, itemNote } from '../../lib/loot/markdown';
import { TIER_NAMES } from '../../lib/loot/tables';

defineProps<{ activeId: string | null }>();
const emit = defineEmits<{ open: [entry: LootEntry]; removed: [ids: string[]] }>();

const selected = ref<Set<string>>(new Set());
const query = ref('');

watch(loot, (list) => {
	const ids = new Set(list.map((e) => e.data.id));
	selected.value = new Set([...selected.value].filter((id) => ids.has(id)));
});

const nameOf = (e: LootEntry) => (e.kind === 'item' ? displayItemName(e.data) : displayBoxName(e.data));
const shown = computed(() => {
	const q = query.value.trim().toLowerCase();
	return q ? loot.value.filter((e) => `${nameOf(e)} ${e.data.tier}`.toLowerCase().includes(q)) : loot.value;
});
const chosen = computed(() => loot.value.filter((e) => selected.value.has(e.data.id)));
const allShown = computed(() => shown.value.length > 0 && shown.value.every((e) => selected.value.has(e.data.id)));
const exportedCount = computed(() => loot.value.filter(isLootExported).length);
const plural = (n: number) => `${n} piece${n === 1 ? '' : 's'} of loot`;

function toggle(id: string) {
	const next = new Set(selected.value);
	if (next.has(id)) next.delete(id);
	else next.add(id);
	selected.value = next;
}

function toggleAll() {
	selected.value = allShown.value ? new Set() : new Set(shown.value.map((e) => e.data.id));
}

function remove(e: LootEntry) {
	if (!confirm(`Delete ${nameOf(e)} from your loot? This can't be undone.`)) return;
	removeLoot(e.data.id);
	emit('removed', [e.data.id]);
}

function clearExported() {
	const n = exportedCount.value;
	if (!n || !confirm(`Delete the ${plural(n)} you've already exported? Anything not exported, or changed since, is kept. This can't be undone.`)) return;
	emit('removed', removeExportedLoot());
}

function clearAll() {
	const n = loot.value.length;
	const unexported = n - exportedCount.value;
	const warning = unexported ? ` ${plural(unexported)} haven't been exported and will be lost.` : '';
	if (!n || !confirm(`Delete all ${plural(n)} from this browser?${warning} This can't be undone.`)) return;
	emit('removed', removeAllLoot());
}

const split = (list: LootEntry[]) => ({
	items: list.flatMap((e) => (e.kind === 'item' ? [e.data] : [])),
	boxes: list.flatMap((e) => (e.kind === 'box' ? [e.data] : [])),
});

function exportNotes() {
	const files = chosen.value.flatMap((e): [string, string][] =>
		e.kind === 'item' ? [[`${fileBase(displayItemName(e.data))}.md`, itemNote(e.data)]] : boxNotes(e.data),
	);
	downloadFiles(files, 'loot.zip');
	markLootExported(chosen.value.map((e) => e.data.id));
}

function exportPack() {
	const pack = crawlerForgeLootPack(split(chosen.value), { author: settings.value.author, name: settings.value.lootPackName });
	downloadJson(pack, pack.name);
	markLootExported(chosen.value.map((e) => e.data.id));
}

const fileInput = ref<HTMLInputElement | null>(null);
const importMessage = ref('');

async function importFiles(event: Event) {
	const input = event.target as HTMLInputElement;
	const files = [...(input.files ?? [])];
	input.value = '';
	const items: MagicItem[] = [];
	const boxes: LootBox[] = [];
	const problems: string[] = [];
	const notes: { name: string; text: string }[] = [];
	for (const file of files) {
		try {
			const text = await file.text();
			if (/\.json$/i.test(file.name)) {
				const r = readLootPack(text);
				items.push(...r.items);
				boxes.push(...r.boxes);
			} else if (/\.md$/i.test(file.name)) notes.push({ name: file.name, text });
			else problems.push(`${file.name}: pick a .json pack or .md notes.`);
		} catch (e) {
			problems.push(`${file.name}: ${e instanceof Error ? e.message : "couldn't read it."}`);
		}
	}
	if (notes.length) {
		const r = readLootNotes(notes);
		items.push(...r.items);
		boxes.push(...r.boxes);
		problems.push(...r.problems);
	}
	const { added, updated, skipped } = importLoot([
		...boxes.map((data): LootEntry => ({ kind: 'box', data })),
		...items.map((data): LootEntry => ({ kind: 'item', data })),
	]);
	importMessage.value =
		[added ? `Added ${plural(added)}.` : '', updated ? `Updated ${plural(updated)}.` : '', skipped ? `${plural(skipped)} already up to date.` : '', ...problems]
			.filter(Boolean)
			.join(' ') || 'Nothing to import.';
}
</script>

<template>
	<section class="panel flex flex-col gap-3">
		<div class="flex items-center justify-between">
			<h2 class="panel-title">Loot library</h2>
			<span class="text-xs text-stone-500">{{ loot.length }} saved</span>
		</div>

		<input v-if="loot.length > 5" v-model="query" class="input" placeholder="Search loot" aria-label="Search loot" />

		<p v-if="!loot.length" class="text-sm text-stone-500">
			Nothing saved yet. Roll a box or an item and select <strong class="text-stone-300">Save to library</strong>. Loot stays in this browser only.
		</p>

		<template v-else>
			<label class="flex items-center gap-2 text-xs text-stone-400">
				<input type="checkbox" class="accent-amber-500" :checked="allShown" @change="toggleAll" />
				Select all
			</label>
			<ul class="max-h-[28rem] space-y-1 overflow-y-auto pr-1">
				<li
					v-for="e in shown"
					:key="e.data.id"
					class="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-stone-800"
					:class="{ 'bg-stone-800 ring-1 ring-amber-600/60': e.data.id === activeId }"
				>
					<input type="checkbox" class="accent-amber-500" :checked="selected.has(e.data.id)" :aria-label="`Select ${nameOf(e)}`" @change="toggle(e.data.id)" />
					<button type="button" class="min-w-0 flex-1 cursor-pointer text-left" @click="emit('open', e)">
						<span class="flex items-center gap-1.5">
							<span class="truncate text-sm font-medium text-stone-100">{{ nameOf(e) }}</span>
							<span v-if="isLootExported(e)" class="shrink-0 rounded-full bg-emerald-900/60 px-1.5 text-[10px] font-medium text-emerald-300">Exported</span>
						</span>
						<span class="block truncate text-xs text-stone-500">{{ TIER_NAMES[e.data.tier] }} {{ e.kind === 'box' ? 'box' : 'item' }} · floor {{ e.data.floor }}</span>
					</button>
					<button type="button" class="btn btn-ghost px-2 py-1 text-xs opacity-60 group-hover:opacity-100" :aria-label="`Delete ${nameOf(e)}`" @click="remove(e)">✕</button>
				</li>
			</ul>
		</template>

		<div class="space-y-2 border-t border-stone-800 pt-3">
			<h3 class="text-xs font-medium tracking-wide text-stone-400 uppercase">Export {{ chosen.length || '' }} selected</h3>
			<div class="grid grid-cols-2 gap-2">
				<button type="button" class="btn" :disabled="!chosen.length" @click="exportNotes">Obsidian notes</button>
				<button type="button" class="btn" :disabled="!chosen.length" @click="exportPack">Crawler Forge pack</button>
			</div>
			<p class="text-xs text-stone-500">Each item is a carl-item note and each box a loot note linking its items (several download as a .zip). The pack is a .json file of items and loot boxes.</p>
			<details class="text-sm">
				<summary class="cursor-pointer text-xs text-stone-400">Pack details</summary>
				<div class="mt-2 space-y-2">
					<label class="field">
						<span>Author</span>
						<input v-model="settings.author" class="input" placeholder="Your name, shown with the pack" />
					</label>
					<label class="field">
						<span>Pack name</span>
						<input v-model="settings.lootPackName" class="input" placeholder="Carl Forge loot" />
					</label>
				</div>
			</details>
		</div>

		<div class="space-y-2 border-t border-stone-800 pt-3">
			<h3 class="text-xs font-medium tracking-wide text-stone-400 uppercase">Import</h3>
			<input ref="fileInput" type="file" accept=".json,.md,application/json,text/markdown" multiple class="hidden" @change="importFiles" />
			<button type="button" class="btn w-full" @click="fileInput?.click()">Import pack or notes</button>
			<p class="text-xs text-stone-500">A Crawler Forge pack (.json) or loot notes (.md). Pick a box's note together with its item notes so it finds them.</p>
			<p v-if="importMessage" class="text-xs text-amber-300" role="status">{{ importMessage }}</p>
		</div>

		<div v-if="loot.length" class="space-y-2 border-t border-stone-800 pt-3">
			<h3 class="text-xs font-medium tracking-wide text-stone-400 uppercase">Clean up</h3>
			<div class="grid grid-cols-2 gap-2">
				<button type="button" class="btn" :disabled="!exportedCount" @click="clearExported">Clear exported{{ exportedCount ? ` (${exportedCount})` : '' }}</button>
				<button type="button" class="btn text-red-300 hover:bg-red-950" @click="clearAll">Clear all</button>
			</div>
		</div>
	</section>
</template>
