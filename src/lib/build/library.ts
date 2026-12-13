// Saved Races and Classes, kept in this browser's local storage like the mob and loot libraries.
import { ref, watch } from 'vue';
import type { Build } from './calc';

const KEY = 'carl-mob-forge:builds';

function load(): Build[] {
	try {
		const raw = localStorage.getItem(KEY);
		const list = raw ? (JSON.parse(raw) as Build[]) : [];
		return list.filter((b) => b && b.id && (b.kind === 'race' || b.kind === 'class'));
	} catch {
		return [];
	}
}

export const builds = ref<Build[]>(load());

watch(
	builds,
	(v) => {
		try {
			localStorage.setItem(KEY, JSON.stringify(v));
		} catch {
			// Storage full or blocked: the library still works for this visit.
		}
	},
	{ deep: true },
);

window.addEventListener('storage', (e) => {
	if (e.key === KEY) builds.value = load();
});

export function saveBuild(b: Build) {
	const copy: Build = JSON.parse(JSON.stringify(b));
	const i = builds.value.findIndex((x) => x.id === copy.id);
	if (i === -1) builds.value.unshift(copy);
	else builds.value.splice(i, 1, copy);
}

export function removeBuild(id: string) {
	builds.value = builds.value.filter((b) => b.id !== id);
}
