<script setup lang="ts">
import { computed } from 'vue';
import { type Enchantment, type MagicItem, slotText } from '../../lib/loot/generate';
import { ITEM_KIND_NAMES, TIER_NAMES } from '../../lib/loot/tables';

const item = defineModel<MagicItem>({ required: true });
defineProps<{ nested?: boolean }>();

const subtitle = computed(() => `Gear Slot: ${slotText(item.value.slot)} · ${ITEM_KIND_NAMES[item.value.kind]} · ${TIER_NAMES[item.value.tier]}, floor ${item.value.floor}`);

function editText(e: Enchantment, text: string) {
	e.text = text;
	e.custom = true;
}

function add() {
	item.value.enchantments.push({ kind: 'buff', text: '', custom: true });
}
</script>

<template>
	<div class="space-y-3">
		<div>
			<textarea
				v-model="item.name"
				rows="1"
				class="block w-full resize-none rounded-md [field-sizing:content] border border-transparent bg-transparent font-display font-semibold tracking-wide text-stone-50 hover:border-stone-700 focus:border-amber-500 focus:outline-none"
				:class="nested ? 'px-1 text-lg' : 'px-1 text-2xl'"
				:placeholder="item.base || 'Item name'"
				aria-label="Item name"
			/>
			<p class="px-1 text-sm text-stone-400">{{ subtitle }}</p>
		</div>

		<ul class="space-y-1.5">
			<li v-for="(e, i) in item.enchantments" :key="i" class="flex items-start gap-2">
				<span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full" :class="e.kind === 'unique' ? 'bg-fuchsia-400' : 'bg-amber-400'" />
				<textarea
					:value="e.text"
					rows="1"
					class="input min-h-0 resize-y py-1 [field-sizing:content]"
					:class="{ 'text-fuchsia-200': e.kind === 'unique' }"
					:aria-label="`Enchantment ${i + 1}`"
					placeholder="What it does"
					@input="editText(e, ($event.target as HTMLTextAreaElement).value)"
				/>
				<button type="button" class="btn btn-ghost px-2 py-1 text-xs" :aria-label="`Remove enchantment ${i + 1}`" @click="item.enchantments.splice(i, 1)">✕</button>
			</li>
			<li v-if="!item.enchantments.length" class="text-sm text-stone-500">No enchantments: a mundane item.</li>
		</ul>
		<button type="button" class="btn btn-ghost text-xs" @click="add">+ Add a line</button>

		<label class="field">
			<span>Description</span>
			<textarea v-model="item.description" rows="2" class="input" placeholder="Flavor text, or what the GM decides a Buff or Something Unique does." />
		</label>

		<details v-if="item.rolls.length" class="text-xs text-stone-400">
			<summary class="cursor-pointer">How it was rolled</summary>
			<ol class="mt-1 space-y-0.5 pl-4">
				<li v-for="(r, i) in item.rolls" :key="i" class="list-decimal">
					{{ r.table === 'x' ? 'X value' : `Table ${r.table}` }}: <strong class="text-stone-200">{{ r.face }}</strong> · {{ r.note }}
				</li>
			</ol>
		</details>
	</div>
</template>
