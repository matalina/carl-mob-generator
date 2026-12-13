<script setup lang="ts">
import { computed, ref } from 'vue';
import { copyText } from '../../lib/download';
import { settings } from '../../lib/library';
import { crawlerForgeLootPack } from '../../lib/loot/crawlerforge';
import { newLootId, rollBox, rollItem } from '../../lib/loot/generate';
import { loot, type LootEntry, saveLoot } from '../../lib/loot/library';
import { boxNotes, boxText, displayBoxName, displayItemName, itemNote, itemText } from '../../lib/loot/markdown';
import LootCard from './LootCard.vue';
import LootForm, { type LootFormState } from './LootForm.vue';
import LootLibraryPanel from './LootLibraryPanel.vue';

const form = ref<LootFormState>({ mode: 'box', tier: 'silver', floor: 1, type: 'Adventurer', kind: '', base: '' });

function rolled(): LootEntry {
	const f = form.value;
	return f.mode === 'box'
		? { kind: 'box', data: rollBox({ tier: f.tier, floor: f.floor, type: f.type.trim() || 'Adventurer' }) }
		: { kind: 'item', data: rollItem({ tier: f.tier, floor: f.floor, kind: f.kind || null, base: f.base }) };
}

const draft = ref<LootEntry>(rolled());
const saved = computed(() => loot.value.find((e) => e.data.id === draft.value.data.id) ?? null);
const name = computed(() => (draft.value.kind === 'item' ? displayItemName(draft.value.data) : displayBoxName(draft.value.data)));

const status = ref('');
let timer: number | undefined;
function flash(text: string) {
	status.value = text;
	clearTimeout(timer);
	timer = window.setTimeout(() => (status.value = ''), 2500);
}

const dirty = computed(() => {
	if (!saved.value) return true;
	const strip = (e: LootEntry) => JSON.stringify({ ...e.data, updatedAt: undefined, exportedAt: undefined });
	return strip(saved.value) !== strip(draft.value);
});

function roll() {
	if (saved.value && dirty.value && !confirm(`Roll again? Your unsaved changes to ${name.value} will be lost.`)) return;
	draft.value = rolled();
}

function save() {
	draft.value.data.updatedAt = new Date().toISOString();
	saveLoot(draft.value);
	flash(`Saved ${name.value}.`);
}

function saveAsNew() {
	const copy: LootEntry = JSON.parse(JSON.stringify(draft.value));
	const now = new Date().toISOString();
	copy.data.id = newLootId(copy.kind);
	copy.data.createdAt = now;
	copy.data.exportedAt = undefined;
	draft.value = copy;
	save();
}

function open(entry: LootEntry) {
	if (saved.value && dirty.value && !confirm(`Open ${entry.kind === 'item' ? displayItemName(entry.data) : displayBoxName(entry.data)}? Your unsaved changes to ${name.value} will be lost.`)) return;
	draft.value = JSON.parse(JSON.stringify(entry));
}

function onRemoved(ids: string[]) {
	if (ids.includes(draft.value.data.id)) draft.value = rolled();
}

async function copy(kind: 'text' | 'note' | 'json') {
	const d = draft.value;
	const text =
		kind === 'text'
			? d.kind === 'item' ? itemText(d.data) : boxText(d.data)
			: kind === 'note'
				? d.kind === 'item' ? itemNote(d.data) : boxNotes(d.data).map(([, t]) => t).join('\n\n')
				: JSON.stringify(
						crawlerForgeLootPack(
							{ items: d.kind === 'item' ? [d.data] : [], boxes: d.kind === 'box' ? [d.data] : [] },
							{ author: settings.value.author, name: settings.value.lootPackName },
						),
						null,
						2,
					);
	const label = { text: 'text', note: 'Obsidian note', json: 'Crawler Forge pack' }[kind];
	flash((await copyText(text)) ? `Copied the ${label}.` : "Couldn't copy to the clipboard.");
}
</script>

<template>
	<main class="grid gap-5 lg:grid-cols-[20rem_minmax(0,1fr)_19rem]">
		<LootForm v-model="form" @roll="roll" />

		<div class="space-y-3">
			<div class="flex flex-wrap items-center gap-2">
				<button type="button" class="btn btn-primary" :disabled="!dirty" @click="save">{{ saved ? 'Save changes' : 'Save to library' }}</button>
				<button v-if="saved" type="button" class="btn" @click="saveAsNew">Save as new</button>
				<span class="flex-1" />
				<button type="button" class="btn btn-ghost" @click="copy('text')">Copy text</button>
				<button type="button" class="btn btn-ghost" @click="copy('note')">Copy note</button>
				<button type="button" class="btn btn-ghost" @click="copy('json')">Copy JSON</button>
			</div>
			<p class="h-5 text-sm text-amber-300" role="status">{{ status || (saved && dirty ? 'Unsaved changes.' : '') }}</p>
			<LootCard v-model="draft" />
		</div>

		<LootLibraryPanel :active-id="saved?.data.id ?? null" @open="open" @removed="onRemoved" />
	</main>
</template>
