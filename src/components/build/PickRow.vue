<script setup lang="ts">
import { computed } from 'vue';
import { benefitCost, benefitOption, detrimentOption, detrimentPoints, type Pick, STAT_NAMES, STATS } from '../../lib/build/calc';
import { COMMON_DAMAGE, UNCOMMON_DAMAGE } from '../../lib/build/menu';

const pick = defineModel<Pick>({ required: true });
const props = defineProps<{ side: 'benefit' | 'detriment' }>();
defineEmits<{ remove: [] }>();

const option = computed(() => (props.side === 'benefit' ? benefitOption(pick.value.option) : detrimentOption(pick.value.option)));
const custom = computed(() => pick.value.option === 'custom');
const points = computed(() => (props.side === 'benefit' ? String(benefitCost(pick.value)) : `+${detrimentPoints(pick.value)}`));

const damageTypes = computed(() => {
	const id = option.value.id;
	if (id === 'resist-common' || id === 'immune-common' || id === 'vuln-common') return COMMON_DAMAGE;
	if (id === 'resist-uncommon' || id === 'vuln-uncommon') return UNCOMMON_DAMAGE;
	return [...COMMON_DAMAGE, ...UNCOMMON_DAMAGE];
});

const placeholder = computed(() => {
	switch (option.value.detail) {
		case 'skill': return 'Skill or Spell';
		case 'skillGroup': return 'Hand-to-Hand Skills, Charisma Skills…';
		case 'naturalAttack': return 'Name, Stat and damage type: Tail Slap (STR, Bludgeoning)';
		default: return custom.value ? 'What it does' : 'Describe it';
	}
});

const countLabel = computed(() => {
	const id = option.value.id;
	if (id === 'stat-penalty' || id === 'skill-penalty' || id === 'stat-skills-penalty') return 'Penalty';
	if (id === 'stat' || id === 'skill' || id === 'unlearnable-skill' || id === 'group-small' || id === 'group-large') return 'Bonus';
	return 'Times';
});

function setCount(v: string) {
	pick.value.count = Math.min(20, Math.max(1, Math.round(Number(v)) || 1));
}
function setCost(v: string) {
	pick.value.cost = Math.min(20, Math.max(0, Math.round(Number(v)) || 0));
}
</script>

<template>
	<li class="rounded-lg border border-stone-800 bg-stone-950/60 p-2.5">
		<div class="flex items-start gap-2">
			<p class="flex-1 text-sm text-stone-200">{{ custom ? (side === 'benefit' ? 'Your own benefit' : 'Your own detriment') : option.label }}</p>
			<span
				class="shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
				:class="side === 'benefit' ? 'bg-amber-500/15 text-amber-300' : 'bg-emerald-500/15 text-emerald-300'"
				:title="side === 'benefit' ? 'Build Points spent' : 'Build Points earned'"
			>
				{{ points }}
			</span>
			<button type="button" class="cursor-pointer px-1 text-stone-500 hover:text-red-400" :aria-label="`Remove ${option.label}`" @click="$emit('remove')">✕</button>
		</div>

		<div v-if="option.detail !== 'none' || option.stacks || custom" class="mt-2 flex flex-wrap items-end gap-2">
			<select v-if="option.detail === 'stat'" v-model="pick.detail" class="input w-auto min-w-36 flex-1" aria-label="Stat">
				<option value="" disabled>Choose a Stat</option>
				<option v-for="s in STATS" :key="s" :value="s">{{ STAT_NAMES[s] }}</option>
			</select>
			<select v-else-if="option.detail === 'damageType'" v-model="pick.detail" class="input w-auto min-w-36 flex-1" aria-label="Damage type">
				<option value="" disabled>Damage type</option>
				<option v-for="d in damageTypes" :key="d" :value="d">{{ d }}</option>
			</select>
			<input
				v-else-if="option.detail === 'skill'"
				v-model="pick.detail"
				class="input min-w-40 flex-1"
				list="build-skills"
				:placeholder="placeholder"
				aria-label="Skill or Spell"
			/>
			<input
				v-else-if="option.detail === 'skillGroup'"
				v-model="pick.detail"
				class="input min-w-40 flex-1"
				list="build-skill-groups"
				:placeholder="placeholder"
				aria-label="Group of Skills"
			/>
			<textarea
				v-else-if="option.detail !== 'none'"
				v-model="pick.detail"
				rows="1"
				class="input min-w-40 flex-1 resize-none [field-sizing:content]"
				:placeholder="placeholder"
				aria-label="Details"
			/>

			<label v-if="option.stacks" class="field w-20">
				<span>{{ countLabel }}</span>
				<input :value="pick.count" type="number" min="1" max="20" class="input" @change="setCount(($event.target as HTMLInputElement).value)" />
			</label>
			<label v-if="custom" class="field w-20">
				<span>Points</span>
				<input :value="pick.cost ?? 0" type="number" min="0" max="20" class="input" @change="setCost(($event.target as HTMLInputElement).value)" />
			</label>
		</div>
	</li>
</template>
