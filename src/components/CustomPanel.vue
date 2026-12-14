<script setup lang="ts">
import { computed, ref } from 'vue';
import {
	blankRole,
	blankType,
	blankTypeAttack,
	blankTypeTrait,
	BUILTIN_ROLES,
	DR_RULES,
	type RoleDef,
	type TypeDef,
} from '../lib/custom';
import { DAMAGE_TYPE_NAMES } from '../lib/generate';
import { customRoles, customTypes, upsert } from '../lib/library';
import { titleCase } from '../lib/stats';
import { ATTACK_LABELS, type AttackKind, DEBUFFS, STAT_KEYS } from '../lib/tables';

const emit = defineEmits<{ useType: [name: string]; useRole: [id: string] }>();

const tab = ref<'types' | 'roles'>('types');
const dialog = ref<HTMLDialogElement>();
const editingType = ref<TypeDef | null>(null);
const editingRole = ref<RoleDef | null>(null);
const error = ref('');

const KINDS: AttackKind[] = ['melee', 'ranged', 'spell'];
const DEBUFF_NAMES = DEBUFFS.map(([name]) => name).sort();

function openType(t?: TypeDef) {
	editingRole.value = null;
	editingType.value = t ? JSON.parse(JSON.stringify(t)) : blankType();
	error.value = '';
	dialog.value?.showModal();
}

function openRole(r?: RoleDef, copyOf?: RoleDef) {
	editingType.value = null;
	editingRole.value = r ? JSON.parse(JSON.stringify(r)) : blankRole(copyOf);
	error.value = '';
	dialog.value?.showModal();
}

function close() {
	dialog.value?.close();
	editingType.value = editingRole.value = null;
}

function saveType() {
	const t = editingType.value!;
	const name = t.name.trim();
	if (!name) return (error.value = 'Give the type a name. Typing that name in the Type field uses its tables.');
	if (customTypes.value.some((x) => x.id !== t.id && x.name.trim().toLowerCase() === name.toLowerCase()))
		return (error.value = `You already have a type called ${name}.`);
	t.name = name;
	t.traits = t.traits.filter((x) => x.name.trim());
	t.attacks = t.attacks.filter((x) => x.name.trim());
	upsert(customTypes.value, t);
	close();
}

function saveRole() {
	const r = editingRole.value!;
	r.name = r.name.trim();
	if (!r.name) return (error.value = 'Give the role a name.');
	if (STAT_KEYS.every((k) => !(r.weights[k] > 0))) return (error.value = 'At least one stat needs a weight above 0.');
	upsert(customRoles.value, r);
	close();
}

function removeType(t: TypeDef) {
	if (!confirm(`Delete the ${t.name || 'unnamed'} type? Mobs already rolled keep their traits and attacks.`)) return;
	customTypes.value = customTypes.value.filter((x) => x.id !== t.id);
}

function removeRole(r: RoleDef) {
	if (!confirm(`Delete the ${r.name || 'unnamed'} role? Mobs that use it roll as Even spread until you pick another.`)) return;
	customRoles.value = customRoles.value.filter((x) => x.id !== r.id);
}

/** Each stat's chance of getting a point, as a percentage. */
const shares = computed(() => {
	const r = editingRole.value;
	if (!r) return {};
	const total = STAT_KEYS.reduce((sum, k) => sum + Math.max(0, r.weights[k] || 0), 0) || 1;
	return Object.fromEntries(STAT_KEYS.map((k) => [k, Math.round((100 * Math.max(0, r.weights[k] || 0)) / total)]));
});

const summary = (t: TypeDef) =>
	`${t.attacks.length} attack${t.attacks.length === 1 ? '' : 's'} · ${t.traits.length} trait${t.traits.length === 1 ? '' : 's'}, rolls ${t.traitRolls}`;
const roleSummary = (r: RoleDef) => r.attacks.map((k) => ATTACK_LABELS[k].split(' ')[0]).join(', ');
</script>

<template>
	<section class="panel flex flex-col gap-3">
		<div class="flex items-center justify-between">
			<h2 class="panel-title">Your types &amp; roles</h2>
		</div>
		<div class="grid grid-cols-2 gap-1 rounded-lg bg-stone-950/60 p-1 text-sm" role="tablist">
			<button
				v-for="t in ['types', 'roles'] as const"
				:key="t"
				type="button"
				role="tab"
				:aria-selected="tab === t"
				class="cursor-pointer rounded-md py-1 capitalize"
				:class="tab === t ? 'bg-stone-800 text-stone-100' : 'text-stone-400 hover:text-stone-200'"
				@click="tab = t"
			>
				{{ t }}
			</button>
		</div>

		<template v-if="tab === 'types'">
			<p class="text-xs text-stone-500">
				A type has random tables of attacks and traits. Type its name in the Type field (or select Use) and every roll draws from them.
			</p>
			<ul v-if="customTypes.length" class="space-y-1">
				<li v-for="t in customTypes" :key="t.id" class="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-stone-800">
					<button type="button" class="min-w-0 flex-1 cursor-pointer text-left" @click="openType(t)">
						<span class="block truncate text-sm font-medium text-stone-100">{{ t.name }}</span>
						<span class="block truncate text-xs text-stone-500">{{ summary(t) }}</span>
					</button>
					<button type="button" class="btn btn-ghost px-2 py-1 text-xs" @click="emit('useType', t.name)">Use</button>
					<button type="button" class="btn btn-ghost px-2 py-1 text-xs opacity-60 group-hover:opacity-100" :aria-label="`Delete ${t.name}`" @click="removeType(t)">✕</button>
				</li>
			</ul>
			<button type="button" class="btn" @click="openType()">+ New type</button>
		</template>

		<template v-else>
			<p class="text-xs text-stone-500">A role decides where stat points go, which kinds of attack a mob gets, and its DR.</p>
			<ul v-if="customRoles.length" class="space-y-1">
				<li v-for="r in customRoles" :key="r.id" class="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-stone-800">
					<button type="button" class="min-w-0 flex-1 cursor-pointer text-left" @click="openRole(r)">
						<span class="block truncate text-sm font-medium text-stone-100">{{ r.name }}</span>
						<span class="block truncate text-xs text-stone-500">{{ roleSummary(r) }}</span>
					</button>
					<button type="button" class="btn btn-ghost px-2 py-1 text-xs" @click="emit('useRole', r.id)">Use</button>
					<button type="button" class="btn btn-ghost px-2 py-1 text-xs opacity-60 group-hover:opacity-100" :aria-label="`Delete ${r.name}`" @click="removeRole(r)">✕</button>
				</li>
			</ul>
			<div class="flex gap-2">
				<button type="button" class="btn flex-1" @click="openRole()">+ New role</button>
				<select class="input w-auto" aria-label="Start from a built-in role" @change="(e) => { const el = e.target as HTMLSelectElement; openRole(undefined, BUILTIN_ROLES.find((r) => r.id === el.value)); el.value = ''; }">
					<option value="">Copy built-in…</option>
					<option v-for="r in BUILTIN_ROLES" :key="r.id" :value="r.id">{{ r.name }}</option>
				</select>
			</div>
		</template>

		<dialog ref="dialog" class="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-xl border border-stone-700 bg-stone-900 p-0 text-stone-200 backdrop:bg-black/70" @close="editingType = editingRole = null">
			<!-- Type editor -->
			<form v-if="editingType" class="max-h-[85vh] space-y-4 overflow-y-auto p-5" @submit.prevent="saveType">
				<h2 class="panel-title">{{ customTypes.some((t) => t.id === editingType!.id) ? 'Edit type' : 'New type' }}</h2>
				<div class="grid grid-cols-[1fr_8rem] gap-3">
					<label class="field">
						<span>Name</span>
						<input v-model="editingType.name" class="input" maxlength="40" placeholder="Rat-kin" autofocus />
					</label>
					<label class="field">
						<span>Traits per mob</span>
						<input v-model.number="editingType.traitRolls" type="number" min="0" max="10" class="input" />
					</label>
				</div>

				<section class="space-y-2">
					<div class="flex items-center justify-between">
						<h3 class="text-xs font-medium tracking-wide text-stone-400 uppercase">Attack table</h3>
						<button type="button" class="btn btn-ghost px-2 py-1 text-xs" @click="editingType.attacks.push(blankTypeAttack())">+ Add attack</button>
					</div>
					<p class="text-xs text-stone-500">
						The role picks each attack's kind; a row of that kind (or Any) is drawn by weight, and no row repeats on one mob. Dice, mod and range still follow
						the rules. Blank damage type rolls as usual; a named Debuff is always applied.
					</p>
					<ul class="space-y-2">
						<li v-for="(a, i) in editingType.attacks" :key="i" class="space-y-1.5 rounded-lg border border-stone-800 p-2">
							<div class="grid grid-cols-[1fr_7rem_4.5rem_auto] gap-2">
								<input v-model="a.name" class="input" placeholder="Attack name, e.g. Gnaw" aria-label="Attack name" />
								<select v-model="a.kind" class="input" aria-label="Kind">
									<option value="any">Any kind</option>
									<option v-for="k in KINDS" :key="k" :value="k">{{ titleCase(k) }}</option>
								</select>
								<input v-model.number="a.weight" type="number" min="0" step="1" class="input" title="Weight: higher comes up more often" aria-label="Weight" />
								<button type="button" class="btn btn-ghost px-2" aria-label="Remove attack" @click="editingType.attacks.splice(i, 1)">✕</button>
							</div>
							<div class="grid grid-cols-2 gap-2">
								<select v-model="a.damageType" class="input" aria-label="Damage type">
									<option value="">Damage: roll</option>
									<option v-for="d in DAMAGE_TYPE_NAMES" :key="d" :value="d">{{ d }}</option>
								</select>
								<input v-model="a.debuff" class="input" list="type-debuffs" placeholder="Debuff: roll as usual" aria-label="Debuff" />
							</div>
							<input v-model="a.notes" class="input" placeholder="Notes (optional)" aria-label="Notes" />
						</li>
					</ul>
					<datalist id="type-debuffs">
						<option v-for="d in DEBUFF_NAMES" :key="d" :value="d" />
					</datalist>
				</section>

				<section class="space-y-2">
					<div class="flex items-center justify-between">
						<h3 class="text-xs font-medium tracking-wide text-stone-400 uppercase">Trait table</h3>
						<button type="button" class="btn btn-ghost px-2 py-1 text-xs" @click="editingType.traits.push(blankTypeTrait())">+ Add trait</button>
					</div>
					<p class="text-xs text-stone-500">Each roll draws {{ editingType.traitRolls }} different trait{{ editingType.traitRolls === 1 ? '' : 's' }} by weight.</p>
					<ul class="space-y-2">
						<li v-for="(t, i) in editingType.traits" :key="i" class="space-y-1.5 rounded-lg border border-stone-800 p-2">
							<div class="grid grid-cols-[1fr_4.5rem_auto] gap-2">
								<input v-model="t.name" class="input" placeholder="Trait name" aria-label="Trait name" />
								<input v-model.number="t.weight" type="number" min="0" step="1" class="input" title="Weight: higher comes up more often" aria-label="Weight" />
								<button type="button" class="btn btn-ghost px-2" aria-label="Remove trait" @click="editingType.traits.splice(i, 1)">✕</button>
							</div>
							<textarea v-model="t.details" rows="2" class="input" placeholder="What it does" aria-label="Trait details" />
						</li>
					</ul>
				</section>

				<p v-if="error" class="text-sm text-red-300" role="alert">{{ error }}</p>
				<div class="flex justify-end gap-2">
					<button type="button" class="btn btn-ghost" @click="close">Cancel</button>
					<button type="submit" class="btn btn-primary">Save type</button>
				</div>
			</form>

			<!-- Role editor -->
			<form v-else-if="editingRole" class="max-h-[85vh] space-y-4 overflow-y-auto p-5" @submit.prevent="saveRole">
				<h2 class="panel-title">{{ customRoles.some((r) => r.id === editingRole!.id) ? 'Edit role' : 'New role' }}</h2>
				<label class="field">
					<span>Name</span>
					<input v-model="editingRole.name" class="input" maxlength="40" placeholder="Tank" autofocus />
				</label>

				<section class="space-y-2">
					<h3 class="text-xs font-medium tracking-wide text-stone-400 uppercase">Stat weights</h3>
					<p class="text-xs text-stone-500">How likely each stat is to get the next point. 0 means it never does.</p>
					<div class="grid grid-cols-5 gap-2">
						<label v-for="k in STAT_KEYS" :key="k" class="field">
							<span>{{ k.slice(0, 3) }}</span>
							<input v-model.number="editingRole.weights[k]" type="number" min="0" step="0.5" class="input" />
							<em class="text-center text-[11px] text-stone-500 not-italic">{{ shares[k] }}%</em>
						</label>
					</div>
				</section>

				<section class="space-y-2">
					<h3 class="text-xs font-medium tracking-wide text-stone-400 uppercase">Attacks</h3>
					<p class="text-xs text-stone-500">Mobs up to level 4 get the first; other mobs the first two; bosses all three.</p>
					<div class="grid grid-cols-3 gap-2">
						<label v-for="i in 3" :key="i" class="field">
							<span>{{ i === 1 ? 'Main' : i === 2 ? 'Second' : 'Third' }}</span>
							<select v-model="editingRole.attacks[i - 1]" class="input">
								<option v-for="k in KINDS" :key="k" :value="k">{{ ATTACK_LABELS[k] }}</option>
							</select>
						</label>
					</div>
				</section>

				<div class="grid grid-cols-2 gap-3">
					<label class="field">
						<span>Spells use</span>
						<select v-model="editingRole.spellStat" class="input">
							<option v-for="k in STAT_KEYS" :key="k" :value="k">{{ titleCase(k) }}</option>
						</select>
					</label>
					<label class="field">
						<span>DR when armor is by role</span>
						<select v-model="editingRole.dr" class="input">
							<option v-for="(label, k) in DR_RULES" :key="k" :value="k">{{ label }}</option>
						</select>
					</label>
				</div>

				<p v-if="error" class="text-sm text-red-300" role="alert">{{ error }}</p>
				<div class="flex justify-end gap-2">
					<button type="button" class="btn btn-ghost" @click="close">Cancel</button>
					<button type="submit" class="btn btn-primary">Save role</button>
				</div>
			</form>
		</dialog>
	</section>
</template>
