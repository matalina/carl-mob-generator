<script setup lang="ts">
import { computed, ref } from 'vue';
import AppUpdate from './components/AppUpdate.vue';
import AttacksEditor from './components/AttacksEditor.vue';
import InstallButton from './components/InstallButton.vue';
import ForgeForm from './components/ForgeForm.vue';
import LibraryPanel from './components/LibraryPanel.vue';
import MobCard from './components/MobCard.vue';
import BuildTab from './components/build/BuildTab.vue';
import LootTab from './components/loot/LootTab.vue';
import { crawlerForgePack } from './lib/crawlerforge';
import { copyText } from './lib/download';
import CustomPanel from './components/CustomPanel.vue';
import { findType } from './lib/custom';
import { forgeMob, type ForgeOptions, rollTraits } from './lib/generate';
import { customDefs, mobs, saveMob, settings } from './lib/library';
import { mobNote } from './lib/markdown';
import { displayName, newId, type SavedMob } from './lib/types';

// Tabs, kept in the address (#loot, #build) so a reload or a link opens the same one.
type Tab = 'mobs' | 'loot' | 'build';
const tabFromHash = (): Tab => (location.hash === '#loot' ? 'loot' : location.hash === '#build' ? 'build' : 'mobs');
const tab = ref<Tab>(tabFromHash());
window.addEventListener('hashchange', () => (tab.value = tabFromHash()));
function setTab(next: Tab) {
	tab.value = next;
	history.replaceState(null, '', next === 'mobs' ? location.pathname + location.search : '#' + next);
}

const version = __APP_VERSION__;
const commit = __APP_COMMIT__;
const built = new Date(__BUILD_DATE__).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

const DEFAULTS: ForgeOptions = { floor: 3, level: 14, rank: 'Mob', size: 4, creature: 'Humanoid', role: 'brute', armor: null };

function blank(opts: ForgeOptions = DEFAULTS): SavedMob {
	const now = new Date().toISOString();
	const custom = customDefs();
	return {
		id: newId(),
		name: '',
		description: '',
		opts: { ...opts },
		mob: forgeMob(opts, custom),
		traits: rollTraits(findType(opts.creature, custom.types)),
		createdAt: now,
		updatedAt: now,
	};
}

const draft = ref<SavedMob>(blank());
const saved = computed(() => mobs.value.find((m) => m.id === draft.value.id) ?? null);
const status = ref('');
let statusTimer: number | undefined;

function flash(text: string) {
	status.value = text;
	clearTimeout(statusTimer);
	statusTimer = window.setTimeout(() => (status.value = ''), 2500);
}

function roll() {
	const custom = customDefs();
	const { opts } = draft.value;
	draft.value.mob = forgeMob(opts, custom);
	// Hand-written traits stay; ones rolled from the type's table are rolled again.
	draft.value.traits = [...draft.value.traits.filter((t) => !t.rolled), ...rollTraits(findType(opts.creature, custom.types))];
}

function save() {
	draft.value.updatedAt = new Date().toISOString();
	saveMob(draft.value);
	flash(`Saved ${displayName(draft.value)}.`);
}

function saveAsNew() {
	const now = new Date().toISOString();
	draft.value = { ...JSON.parse(JSON.stringify(draft.value)), id: newId(), createdAt: now, updatedAt: now };
	save();
}

function startNew() {
	draft.value = blank(draft.value.opts);
}

function open(mob: SavedMob) {
	draft.value = JSON.parse(JSON.stringify(mob));
}

function onRemoved(ids: string[]) {
	if (ids.includes(draft.value.id)) startNew();
}

const dirty = computed(() => {
	if (!saved.value) return true;
	const { updatedAt: _a, exportedAt: _c, ...a } = saved.value;
	const { updatedAt: _b, exportedAt: _d, ...b } = draft.value;
	return JSON.stringify(a) !== JSON.stringify(b);
});

async function copyNote() {
	flash((await copyText(mobNote(draft.value))) ? 'Copied the Obsidian note.' : "Couldn't copy to the clipboard.");
}

async function copyJson() {
	const pack = crawlerForgePack([draft.value], { author: settings.value.author, name: settings.value.packName });
	flash((await copyText(JSON.stringify(pack, null, 2))) ? 'Copied the Crawler Forge pack.' : "Couldn't copy to the clipboard.");
}
</script>

<template>
	<div class="mx-auto max-w-7xl px-4 py-6">
		<header class="mb-6 flex flex-wrap items-end justify-between gap-2">
			<div>
				<h1 class="font-display text-3xl font-semibold tracking-wide text-stone-50">
					Carl <span class="text-amber-400">Forge</span>
					<span class="ml-1 align-middle rounded-full border border-stone-700 px-2 py-0.5 font-sans text-xs font-medium tracking-normal text-stone-400">v{{ version }}</span>
				</h1>
				<p class="text-sm text-stone-400">Roll mobs, bosses and loot, and build Races and Classes, for the Dungeon Crawler Carl RPG.</p>
			</div>
			<InstallButton />
		</header>

		<nav class="mb-5 flex gap-1 border-b border-stone-800" role="tablist" aria-label="Forge">
			<button
				v-for="t in ([['mobs', 'Mobs'], ['loot', 'Loot'], ['build', 'Races & Classes']] as const)"
				:key="t[0]"
				type="button"
				role="tab"
				:aria-selected="tab === t[0]"
				class="-mb-px cursor-pointer border-b-2 px-4 py-2 font-display text-sm font-semibold tracking-widest uppercase"
				:class="tab === t[0] ? 'border-amber-400 text-amber-400' : 'border-transparent text-stone-400 hover:text-stone-200'"
				@click="setTab(t[0])"
			>
				{{ t[1] }}
			</button>
		</nav>

		<!-- Both stay mounted, so switching tabs never loses an unsaved draft. -->
		<LootTab v-show="tab === 'loot'" />
		<BuildTab v-show="tab === 'build'" />

		<main v-show="tab === 'mobs'" class="grid gap-5 lg:grid-cols-[20rem_minmax(0,1fr)_19rem]">
			<ForgeForm v-model="draft" @roll="roll" />

			<div class="space-y-3">
				<div class="flex flex-wrap items-center gap-2">
					<button type="button" class="btn btn-primary" :disabled="!dirty" @click="save">
						{{ saved ? 'Save changes' : 'Save to library' }}
					</button>
					<button v-if="saved" type="button" class="btn" @click="saveAsNew">Save as new</button>
					<button type="button" class="btn" @click="startNew">New mob</button>
					<span class="flex-1" />
					<button type="button" class="btn btn-ghost" @click="copyNote">Copy note</button>
					<button type="button" class="btn btn-ghost" @click="copyJson">Copy JSON</button>
				</div>
				<p class="h-5 text-sm text-amber-300" role="status">
					{{ status || (saved && dirty ? 'Unsaved changes.' : '') }}
				</p>
				<MobCard :entry="draft" />
				<AttacksEditor v-model="draft" />
			</div>

			<div class="space-y-5">
				<LibraryPanel :active-id="saved?.id ?? null" @open="open" @removed="onRemoved" />
				<CustomPanel @use-type="(name) => (draft.opts.creature = name)" @use-role="(id) => (draft.opts.role = id)" />
			</div>
		</main>

		<footer class="mt-10 text-center text-xs text-stone-500">
			Built from the Core Rulebook's "Create Your Own Mobs and Bosses" (Tables 50 and 51) "Loot" (Tables 38–42) and the Race &amp; Class Point Build System. Your mobs, loot and builds are stored in this browser only.
			<p class="mt-1">
				Version {{ version }}<template v-if="commit">
					·
					<a :href="`https://github.com/matalina/carl-mob-generator/commit/${commit}`" class="underline decoration-stone-700 hover:text-stone-300" target="_blank" rel="noopener">{{ commit }}</a></template>
				· built {{ built }}
			</p>
		</footer>
		<AppUpdate />
	</div>
</template>
