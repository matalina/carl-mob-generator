<script setup lang="ts">
import { computed, ref } from 'vue';
import { lineText } from '../../lib/loot/generate';
import type { LootEntry } from '../../lib/loot/library';
import { TIER_NAMES, type Tier } from '../../lib/loot/tables';
import ItemEditor from './ItemEditor.vue';

const entry = defineModel<LootEntry>({ required: true });

const TIER_STYLES: Record<Tier, string> = {
	bronze: 'from-orange-950/80 text-orange-300',
	silver: 'from-slate-700/60 text-slate-200',
	gold: 'from-yellow-900/70 text-yellow-300',
	platinum: 'from-cyan-950/80 text-cyan-200',
	legendary: 'from-purple-950/80 text-purple-300',
	celestial: 'from-fuchsia-900/60 text-pink-200',
};

const tier = computed(() => entry.value.data.tier);
const open = ref<Set<number>>(new Set([0]));

function toggle(i: number) {
	const next = new Set(open.value);
	if (next.has(i)) next.delete(i);
	else next.add(i);
	open.value = next;
}

const newLine = ref('');
function addLine() {
	if (entry.value.kind !== 'box' || !newLine.value.trim()) return;
	entry.value.data.contents.push({ kind: 'text', text: newLine.value.trim() });
	newLine.value = '';
}
</script>

<template>
	<article class="overflow-hidden rounded-xl border border-stone-700 bg-stone-900 shadow-xl shadow-black/40">
		<header class="flex items-center justify-between gap-2 border-b border-stone-700 bg-gradient-to-r to-stone-900 px-4 py-2" :class="TIER_STYLES[tier]">
			<span class="font-display text-xs font-semibold tracking-widest uppercase">{{ TIER_NAMES[tier] }} {{ entry.kind === 'box' ? 'loot box' : 'item' }}</span>
			<span class="text-xs text-stone-400">floor {{ entry.data.floor }}</span>
		</header>

		<div class="space-y-4 p-4">
			<ItemEditor v-if="entry.kind === 'item'" v-model="entry.data" />

			<template v-else>
				<div>
					<textarea
						v-model="entry.data.name"
						rows="1"
						class="block w-full resize-none rounded-md [field-sizing:content] border border-transparent bg-transparent px-1 font-display text-2xl font-semibold tracking-wide text-stone-50 hover:border-stone-700 focus:border-amber-500 focus:outline-none"
						placeholder="Box name"
						aria-label="Box name"
					/>
					<p class="px-1 text-sm text-stone-400">{{ entry.data.type }} Box · {{ TIER_NAMES[tier] }}</p>
				</div>
				<label class="field">
					<span>Why it was awarded</span>
					<textarea v-model="entry.data.description" rows="2" class="input" placeholder="New achievement! You did a thing. Reward: this box." />
				</label>

				<ul class="space-y-2">
					<li v-for="(line, i) in entry.data.contents" :key="i" class="rounded-lg border border-stone-800 bg-stone-950/40">
						<div class="flex items-center gap-2 px-3 py-2">
							<button
								v-if="line.kind === 'item'"
								type="button"
								class="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
								:aria-expanded="open.has(i)"
								@click="toggle(i)"
							>
								<span class="text-stone-500">{{ open.has(i) ? '▾' : '▸' }}</span>
								<span class="truncate font-medium text-amber-200">{{ line.item.name || line.item.base }}</span>
							</button>
							<span v-else class="flex-1 text-sm" :class="line.kind === 'gold' ? 'text-yellow-300' : 'text-stone-200'">{{ lineText(line) }}</span>
							<button type="button" class="btn btn-ghost px-2 py-1 text-xs" :aria-label="`Remove ${lineText(line)}`" @click="entry.data.contents.splice(i, 1)">✕</button>
						</div>
						<div v-if="line.kind === 'item' && open.has(i)" class="border-t border-stone-800 p-3">
							<ItemEditor v-model="line.item" nested />
						</div>
					</li>
				</ul>
				<form class="flex gap-2" @submit.prevent="addLine">
					<input v-model="newLine" class="input" placeholder="Add anything else: a mystery key, 3 × bananas" aria-label="Add a line" />
					<button type="submit" class="btn" :disabled="!newLine.trim()">Add</button>
				</form>
			</template>
		</div>
	</article>
</template>
