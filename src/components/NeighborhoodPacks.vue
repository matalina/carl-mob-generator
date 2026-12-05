<script setup lang="ts">
import { computed, ref } from 'vue';
import rural from '../../examples/rural.theme.json';
import { downloadJson } from '../lib/download';
import { levelRange } from '../lib/generate';
import { settings } from '../lib/library';
import { RANKS, type Rank } from '../lib/tables';
import { neighborhoodPack, parseTheme, type Theme } from '../lib/themes';

const text = ref('');
const floor = ref(1);
const level = ref<number | null>(null);
const rank = ref<Rank>('Mob');
const copies = ref(1);
const charts = ref(true);
const status = ref('');

const parsed = computed<{ theme: Theme | null; error: string }>(() => {
	if (!text.value.trim()) return { theme: null, error: '' };
	try {
		return { theme: parseTheme(text.value), error: '' };
	} catch (e) {
		return { theme: null, error: (e as Error).message };
	}
});

const range = computed(() => levelRange(Math.min(18, Math.max(1, floor.value || 1)), rank.value));

function loadExample() {
	text.value = JSON.stringify(rural, null, 2);
}

async function loadFile(e: Event) {
	const file = (e.target as HTMLInputElement).files?.[0];
	if (file) text.value = await file.text();
}

function build() {
	const theme = parsed.value.theme;
	if (!theme) return;
	const pack = neighborhoodPack(theme, {
		floor: floor.value || 1,
		level: level.value,
		rank: rank.value,
		copies: copies.value,
		skipCharts: !charts.value,
		author: settings.value.author,
	});
	downloadJson(pack, pack.name);
	status.value = `Downloaded ${pack.name}: ${pack.mobs.length} mobs${pack.tables ? ` and ${pack.tables.length} charts` : ''}.`;
}
</script>

<template>
	<section class="panel space-y-4">
		<div class="flex flex-wrap items-center gap-2">
			<h2 class="panel-title mr-auto">Neighborhood packs</h2>
			<button type="button" class="btn btn-ghost" @click="loadExample">Load the Rural example</button>
			<label class="btn cursor-pointer">
				Open a theme file
				<input type="file" accept=".json,application/json" class="sr-only" @change="loadFile" />
			</label>
		</div>
		<p class="text-sm text-stone-400">
			A theme lists a Neighborhood's mobs, each with a role, a size, and attacks and traits to roll on. Pick a floor and the forge rolls every mob for it,
			then downloads one Crawler Forge pack with the mobs and the theme's roll charts, grouped under the Neighborhood's name.
		</p>

		<label class="field">
			<span>Theme JSON</span>
			<textarea v-model="text" rows="8" spellcheck="false" class="input font-mono text-xs" placeholder='{ "name": "Rural", "mobs": [ … ] }' />
		</label>
		<p v-if="parsed.error" class="whitespace-pre-line text-sm text-red-400" role="alert">{{ parsed.error }}</p>
		<p v-else-if="parsed.theme" class="text-sm text-stone-400">{{ parsed.theme.name }}: {{ parsed.theme.mobs.length }} mobs.</p>

		<div class="grid grid-cols-2 gap-3 sm:grid-cols-5">
			<label class="field">
				<span>Floor</span>
				<input v-model.number="floor" type="number" min="1" max="18" class="input" />
			</label>
			<label class="field">
				<span>Rank</span>
				<select v-model="rank" class="input">
					<option v-for="r in RANKS" :key="r" :value="r">{{ r }}</option>
				</select>
			</label>
			<label class="field">
				<span>Level</span>
				<input v-model.number="level" type="number" min="1" class="input" :placeholder="`${range[0]}–${range[1]}`" />
			</label>
			<label class="field">
				<span>Copies each</span>
				<input v-model.number="copies" type="number" min="1" max="10" class="input" />
			</label>
			<label class="field">
				<span>Charts</span>
				<select v-model="charts" class="input">
					<option :value="true">Include</option>
					<option :value="false">Leave out</option>
				</select>
			</label>
		</div>
		<p class="text-xs text-stone-500">Leave Level empty to roll each mob a Level in the floor's range for its rank.</p>

		<div class="flex flex-wrap items-center gap-3">
			<button type="button" class="btn btn-primary" :disabled="!parsed.theme" @click="build">Download neighborhood pack</button>
			<p class="text-sm text-amber-300" role="status">{{ status }}</p>
		</div>
	</section>
</template>
