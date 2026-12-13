<script setup lang="ts">
import { computed, ref } from 'vue';
import { blankBuild, type Build, buildNote, buildText, displayBuildName, newBuildId, newPickId, tally, writeUp } from '../../lib/build/calc';
import { builds, removeBuild, saveBuild } from '../../lib/build/library';
import { BENEFITS, BUDGET, DETRIMENT_CAP, DETRIMENTS, PASSIVE_CAP, SKILLS, SPELLS, TIERS } from '../../lib/build/menu';
import { copyText, downloadFiles } from '../../lib/download';
import PickRow from './PickRow.vue';

const draft = ref<Build>(blankBuild('class'));
const t = computed(() => tally(draft.value));
const lines = computed(() => writeUp(draft.value, t.value));
const saved = computed(() => builds.value.find((b) => b.id === draft.value.id) ?? null);

const dirty = computed(() => {
	if (!saved.value) return draft.value.benefits.length > 0 || draft.value.detriments.length > 0 || !!draft.value.name.trim();
	const strip = (b: Build) => JSON.stringify({ ...b, updatedAt: undefined, exportedAt: undefined });
	return strip(saved.value) !== strip(draft.value);
});

const status = ref('');
let timer: number | undefined;
function flash(text: string) {
	status.value = text;
	clearTimeout(timer);
	timer = window.setTimeout(() => (status.value = ''), 2500);
}

const benefitGroups = TIERS.map((tier) => ({ ...tier, options: BENEFITS.filter((o) => o.cost === tier.cost) }));
const detrimentGroups = [
	{ name: 'Stat and Skill penalties', options: DETRIMENTS.filter((o) => o.id.endsWith('-penalty')) },
	...[1, 2, 3].map((cost) => ({
		name: `${['Minor', 'Moderate', 'Major'][cost - 1]}: ${cost} extra point${cost === 1 ? '' : 's'}`,
		options: DETRIMENTS.filter((o) => o.cost === cost && !o.id.endsWith('-penalty')),
	})),
];

const SKILL_GROUPS = [
	'Hand-to-Hand Skills', 'Melee Weapon Skills', 'Ranged Weapon Skills', 'Movement Skills', 'Strength Skills', 'Dexterity Skills',
	'Constitution Skills', 'Intelligence Skills', 'Charisma Skills', 'Crafting Skills', 'Social Skills', 'Explosives Skills',
];

function add(side: 'benefits' | 'detriments', option: string) {
	if (!option) return;
	draft.value[side].push({ uid: newPickId(), option, detail: '', count: 1, ...(option === 'custom' ? { cost: 1 } : {}) });
}

function setKind(kind: Build['kind']) {
	draft.value.kind = kind;
}

function save() {
	draft.value.updatedAt = new Date().toISOString();
	saveBuild(draft.value);
	flash(`Saved ${displayBuildName(draft.value)}.`);
}

function saveAsNew() {
	const now = new Date().toISOString();
	draft.value = { ...JSON.parse(JSON.stringify(draft.value)), id: newBuildId(), createdAt: now, updatedAt: now };
	save();
}

function startNew() {
	draft.value = blankBuild(draft.value.kind);
}

function open(b: Build) {
	draft.value = JSON.parse(JSON.stringify(b));
}

function remove(b: Build) {
	if (!confirm(`Delete ${displayBuildName(b)} from this browser?`)) return;
	removeBuild(b.id);
	if (draft.value.id === b.id) startNew();
}

async function copy(kind: 'text' | 'note') {
	const ok = await copyText(kind === 'text' ? buildText(draft.value) : buildNote(draft.value));
	flash(ok ? (kind === 'text' ? 'Copied as text.' : 'Copied the Obsidian note.') : "Couldn't copy to the clipboard.");
}

function downloadNote() {
	const slug = displayBuildName(draft.value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'build';
	downloadFiles([[`${slug}.md`, buildNote(draft.value)]], `${slug}.zip`);
}

const meterWidth = computed(() => `${Math.min(100, (t.value.spent / Math.max(1, t.value.budget)) * 100)}%`);
</script>

<template>
	<main class="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_22rem_17rem]">
		<datalist id="build-skills">
			<option v-for="s in SKILLS" :key="`k-${s}`" :value="s" />
			<option v-for="s in SPELLS" :key="`p-${s}`" :value="s">Spell</option>
		</datalist>
		<datalist id="build-skill-groups">
			<option v-for="g in SKILL_GROUPS" :key="g" :value="g" />
		</datalist>

		<section class="space-y-4">
			<div class="panel space-y-4">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h2 class="panel-title">Build a Race or Class</h2>
					<div class="grid grid-cols-2 gap-1 rounded-lg bg-stone-950 p-1" role="radiogroup" aria-label="What to build">
						<button
							v-for="k in (['race', 'class'] as const)"
							:key="k"
							type="button"
							role="radio"
							:aria-checked="draft.kind === k"
							class="cursor-pointer rounded-md px-3 py-1 text-sm font-medium"
							:class="draft.kind === k ? 'bg-stone-700 text-stone-50' : 'text-stone-400 hover:text-stone-200'"
							@click="setKind(k)"
						>
							{{ k === 'race' ? 'Race' : 'Class' }}
						</button>
					</div>
				</div>
				<p class="text-xs text-stone-500">
					The Race &amp; Class Point Build System (Core Rulebook pp. 158–162): {{ BUDGET.race }} Race Build Points and {{ BUDGET.class }} Class Build Points, in separate pools. Detriments add up to {{ DETRIMENT_CAP }} more. Leftover points are lost.
				</p>

				<div class="grid gap-3 sm:grid-cols-2">
					<label class="field">
						<span>Name</span>
						<input v-model="draft.name" class="input" :placeholder="draft.kind === 'race' ? 'Gravel Gnome' : 'Dungeon Dad'" />
					</label>
					<label v-if="draft.kind === 'class'" class="field">
						<span>Class Type</span>
						<input v-model="draft.types" class="input" placeholder="Bard, Fighter" />
					</label>
					<label class="field" :class="draft.kind === 'race' ? '' : 'sm:col-span-2'">
						<span>Origin</span>
						<select v-model="draft.earth" class="input">
							<option :value="true">Earth: Silver Earth Box with an Earth Hobby Potion</option>
							<option :value="false">{{ draft.kind === 'race' ? 'Alien: no Earth Classes, but planets of fans' : 'Not an Earth Class' }}</option>
						</select>
					</label>
				</div>
				<label class="field">
					<span>Description</span>
					<textarea v-model="draft.description" rows="2" class="input resize-none [field-sizing:content]" placeholder="What it is, in the dungeon's voice." />
				</label>
			</div>

			<div class="panel space-y-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h3 class="panel-title">Benefits</h3>
					<select class="input w-full sm:w-72" value="" aria-label="Add a benefit" @change="add('benefits', ($event.target as HTMLSelectElement).value); ($event.target as HTMLSelectElement).value = ''">
						<option value="" disabled>Add a benefit…</option>
						<optgroup v-for="g in benefitGroups" :key="g.cost" :label="`${g.name}: ${g.cost} point${g.cost === 1 ? '' : 's'}`">
							<option v-for="o in g.options" :key="o.id" :value="o.id">{{ o.label }}</option>
						</optgroup>
						<optgroup label="Other">
							<option value="custom">Your own benefit (cost agreed with the GM)</option>
						</optgroup>
					</select>
				</div>
				<p v-if="!draft.benefits.length" class="text-sm text-stone-500">Pick benefits from the menu to spend Build Points. Things with no mechanical effect (an odd smell, strange skin) are free.</p>
				<ul class="space-y-2">
					<PickRow v-for="(p, i) in draft.benefits" :key="p.uid" v-model="draft.benefits[i]!" side="benefit" @remove="draft.benefits.splice(i, 1)" />
				</ul>
			</div>

			<div class="panel space-y-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h3 class="panel-title">Detriments <span class="font-sans text-xs font-normal tracking-normal text-stone-500 normal-case">optional</span></h3>
					<select class="input w-full sm:w-72" value="" aria-label="Add a detriment" @change="add('detriments', ($event.target as HTMLSelectElement).value); ($event.target as HTMLSelectElement).value = ''">
						<option value="" disabled>Add a detriment…</option>
						<optgroup v-for="g in detrimentGroups" :key="g.name" :label="g.name">
							<option v-for="o in g.options" :key="o.id" :value="o.id">{{ o.label }}</option>
						</optgroup>
						<optgroup label="Other">
							<option value="custom">Your own detriment (points agreed with the GM)</option>
						</optgroup>
					</select>
				</div>
				<p v-if="!draft.detriments.length" class="text-sm text-stone-500">
					Take drawbacks for up to {{ DETRIMENT_CAP }} more Build Points. Stat and Skill penalties earn 1 point per −2; Skill penalties only for Skills you have, and no larger than their Rank.
				</p>
				<ul class="space-y-2">
					<PickRow v-for="(p, i) in draft.detriments" :key="p.uid" v-model="draft.detriments[i]!" side="detriment" @remove="draft.detriments.splice(i, 1)" />
				</ul>
			</div>
		</section>

		<section class="space-y-3 lg:sticky lg:top-4 lg:self-start">
			<div class="panel space-y-2">
				<div class="flex items-baseline justify-between">
					<h3 class="panel-title">Build Points</h3>
					<span class="font-display text-2xl font-semibold tabular-nums" :class="t.left < 0 ? 'text-red-400' : t.left === 0 ? 'text-emerald-400' : 'text-stone-50'">
						{{ t.spent }}<span class="text-base text-stone-500"> / {{ t.budget }}</span>
					</span>
				</div>
				<div class="h-2 overflow-hidden rounded-full bg-stone-800">
					<div class="h-full rounded-full transition-all" :class="t.left < 0 ? 'bg-red-500' : 'bg-amber-500'" :style="{ width: meterWidth }" />
				</div>
				<dl class="grid grid-cols-2 gap-x-3 gap-y-0.5 text-sm">
					<dt class="text-stone-400">{{ draft.kind === 'race' ? 'Race' : 'Class' }} points</dt>
					<dd class="text-right tabular-nums">{{ BUDGET[draft.kind] }}</dd>
					<dt class="text-stone-400">From detriments</dt>
					<dd class="text-right tabular-nums">+{{ t.earned }}<span v-if="t.earnedRaw > t.earned" class="text-stone-500"> of {{ t.earnedRaw }}</span></dd>
					<dt class="text-stone-400">Spent</dt>
					<dd class="text-right tabular-nums">{{ t.spent }}</dd>
					<dt class="text-stone-400">{{ t.left < 0 ? 'Over by' : 'Left' }}</dt>
					<dd class="text-right font-semibold tabular-nums" :class="t.left < 0 ? 'text-red-400' : ''">{{ Math.abs(t.left) }}</dd>
					<template v-if="draft.kind === 'class'">
						<dt class="text-stone-400">Passive Ranks</dt>
						<dd class="text-right tabular-nums" :class="t.passiveRanks > PASSIVE_CAP ? 'text-red-400' : ''">{{ t.passiveRanks }} / {{ PASSIVE_CAP }}</dd>
					</template>
				</dl>
				<ul v-if="t.warnings.length" class="space-y-1 border-t border-stone-800 pt-2 text-sm text-amber-300">
					<li v-for="w in t.warnings" :key="w">{{ w }}</li>
				</ul>
			</div>

			<div class="panel space-y-2">
				<h3 class="font-display text-xl font-semibold text-stone-50">{{ displayBuildName(draft) }}</h3>
				<p v-if="draft.kind === 'class' && draft.types.trim()" class="text-sm"><span class="font-semibold text-stone-300">Class Type:</span> {{ draft.types }}</p>
				<p v-if="draft.kind === 'race'" class="text-sm text-stone-400">{{ draft.earth ? 'Earth Race' : 'Alien Race' }}</p>
				<p v-if="draft.description.trim()" class="text-sm whitespace-pre-line text-stone-300">{{ draft.description }}</p>
				<ul class="list-disc space-y-0.5 pl-5 text-sm marker:text-amber-500">
					<li v-for="(l, i) in lines" :key="i">{{ l }}</li>
				</ul>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<button type="button" class="btn btn-primary" :disabled="!dirty" @click="save">{{ saved ? 'Save changes' : 'Save' }}</button>
				<button v-if="saved" type="button" class="btn" @click="saveAsNew">Save as new</button>
				<button type="button" class="btn" @click="startNew">New</button>
				<button type="button" class="btn btn-ghost" @click="copy('text')">Copy text</button>
				<button type="button" class="btn btn-ghost" @click="copy('note')">Copy note</button>
				<button type="button" class="btn btn-ghost" @click="downloadNote">Download note</button>
			</div>
			<p class="h-5 text-sm text-amber-300" role="status">{{ status || (saved && dirty ? 'Unsaved changes.' : '') }}</p>
		</section>

		<aside class="panel space-y-3 lg:self-start">
			<h3 class="panel-title">Saved builds</h3>
			<p v-if="!builds.length" class="text-sm text-stone-500">Races and Classes you save stay in this browser.</p>
			<ul class="space-y-1">
				<li v-for="b in builds" :key="b.id" class="group flex items-center gap-2 rounded-md px-2 py-1.5" :class="b.id === draft.id ? 'bg-stone-800' : 'hover:bg-stone-800/60'">
					<button type="button" class="min-w-0 flex-1 cursor-pointer text-left" @click="open(b)">
						<span class="block truncate text-sm text-stone-100">{{ displayBuildName(b) }}</span>
						<span class="text-xs text-stone-500">{{ b.kind === 'race' ? 'Race' : 'Class' }} · {{ tally(b).spent }}/{{ tally(b).budget }} points</span>
					</button>
					<button type="button" class="cursor-pointer px-1 text-stone-600 hover:text-red-400" :aria-label="`Delete ${displayBuildName(b)}`" @click="remove(b)">✕</button>
				</li>
			</ul>
		</aside>
	</main>
</template>
