<script setup lang="ts">
import { computed } from 'vue';
import { BOSS_BOX_TIERS, BOX_TYPES, ITEM_KIND_NAMES, type ItemKind, type Tier, TIER_NAMES, TIER_ROLLS, TIERS } from '../../lib/loot/tables';
import type { Rank } from '../../lib/tables';

export interface LootFormState {
	mode: 'box' | 'item';
	tier: Tier;
	floor: number;
	type: string;
	kind: ItemKind | '';
	base: string;
}

const state = defineModel<LootFormState>({ required: true });
defineEmits<{ roll: [] }>();

const bosses = Object.entries(BOSS_BOX_TIERS) as [Rank, Tier][];

function bossBox(rank: string) {
	const tier = BOSS_BOX_TIERS[rank as Rank];
	if (!tier) return;
	state.value.tier = tier;
	state.value.type = 'Boss';
}

function setFloor(v: string) {
	state.value.floor = Math.min(18, Math.max(1, Math.round(Number(v)) || 1));
}

const rollsHint = computed(() => {
	const n = TIER_ROLLS[state.value.tier];
	return n ? `${TIER_NAMES[state.value.tier]}: ${n} enchantment roll${n === 1 ? '' : 's'}.` : 'Bronze: the item is mundane, with no enchantment rolls.';
});
</script>

<template>
	<form class="panel space-y-4" @submit.prevent="$emit('roll')">
		<h2 class="panel-title">Loot</h2>

		<div class="grid grid-cols-2 gap-1 rounded-lg bg-stone-950 p-1" role="radiogroup" aria-label="What to roll">
			<button
				v-for="m in (['box', 'item'] as const)"
				:key="m"
				type="button"
				role="radio"
				:aria-checked="state.mode === m"
				class="cursor-pointer rounded-md px-2 py-1.5 text-sm font-medium"
				:class="state.mode === m ? 'bg-stone-700 text-stone-50' : 'text-stone-400 hover:text-stone-200'"
				@click="state.mode = m"
			>
				{{ m === 'box' ? 'Loot box' : 'Magic item' }}
			</button>
		</div>

		<div class="grid grid-cols-2 gap-3">
			<label class="field">
				<span>Tier</span>
				<select v-model="state.tier" class="input">
					<option v-for="t in TIERS" :key="t" :value="t">{{ TIER_NAMES[t] }}</option>
				</select>
			</label>
			<label class="field">
				<span>Floor</span>
				<input :value="state.floor" type="number" min="1" max="18" class="input" @change="setFloor(($event.target as HTMLInputElement).value)" />
			</label>
		</div>
		<p class="text-xs text-stone-500">{{ rollsHint }}</p>

		<template v-if="state.mode === 'box'">
			<label class="field">
				<span>Box type</span>
				<input v-model="state.type" class="input" list="loot-box-types" placeholder="Adventurer" />
				<datalist id="loot-box-types">
					<option v-for="t in BOX_TYPES" :key="t" :value="t" />
				</datalist>
			</label>
			<label class="field">
				<span>Boss Box for</span>
				<select class="input" value="" @change="bossBox(($event.target as HTMLSelectElement).value)">
					<option value="" disabled>Pick a Boss to set the tier</option>
					<option v-for="[rank, tier] in bosses" :key="rank" :value="rank">{{ rank }} · {{ TIER_NAMES[tier] }}</option>
				</select>
			</label>
			<p class="text-xs text-stone-500">A box holds one magic item or scroll, a consumable or two, and gold (none in Celestial). Some box types add a themed extra.</p>
		</template>

		<template v-else>
			<label class="field">
				<span>Item type</span>
				<select v-model="state.kind" class="input">
					<option value="">Roll on Table 38</option>
					<option v-for="(label, k) in ITEM_KIND_NAMES" :key="k" :value="k">{{ label }}</option>
				</select>
			</label>
			<label class="field">
				<span>Thing to enchant</span>
				<input v-model="state.base" class="input" placeholder="Picked for the type: Baton, Hoodie, Ring…" />
			</label>
		</template>

		<button type="submit" class="btn btn-primary w-full">Roll</button>
	</form>
</template>
