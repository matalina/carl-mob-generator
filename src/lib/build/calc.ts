// The Build Point calculator: what a custom Race or Class costs, what its detriments earn,
// what it adds up to, and the write-up in the shape of the book's Dungeon Dad example.
import { BENEFITS, BUDGET, CUSTOM_BENEFIT, CUSTOM_DETRIMENT, DETRIMENT_CAP, DETRIMENTS, DR_CAP, type MenuOption, PASSIVE, PASSIVE_CAP, SPELLS } from './menu';

export type BuildKind = 'race' | 'class';
export type Stat = 'str' | 'dex' | 'con' | 'int' | 'cha';
export const STATS: Stat[] = ['str', 'dex', 'con', 'int', 'cha'];
export const STAT_NAMES: Record<Stat, string> = { str: 'Strength', dex: 'Dexterity', con: 'Constitution', int: 'Intelligence', cha: 'Charisma' };

/** One line picked from the menu. */
export interface Pick {
	uid: string;
	/** A menu option id, or 'custom'. */
	option: string;
	/** The Stat, Skill, damage type or text the option asks for. */
	detail: string;
	/** How many times it's bought (Stat points, Skill Ranks, DR…), or the size of a penalty. */
	count: number;
	/** Custom lines only: the Build Points agreed with the GM. */
	cost?: number;
}

export interface Build {
	id: string;
	kind: BuildKind;
	name: string;
	/** Earth Races and Classes get a Silver Earth Box with a guaranteed Earth Hobby Potion. */
	earth: boolean;
	/** Class Types, such as "Bard, Fighter". */
	types: string;
	description: string;
	benefits: Pick[];
	detriments: Pick[];
	createdAt: string;
	updatedAt: string;
	exportedAt?: string;
}

export const newBuildId = () => `build-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
export const newPickId = () => Math.random().toString(36).slice(2, 10);

export function blankBuild(kind: BuildKind = 'class'): Build {
	const now = new Date().toISOString();
	return { id: newBuildId(), kind, name: '', earth: true, types: '', description: '', benefits: [], detriments: [], createdAt: now, updatedAt: now };
}

export const benefitOption = (id: string): MenuOption => (id === 'custom' ? CUSTOM_BENEFIT : (BENEFITS.find((o) => o.id === id) ?? CUSTOM_BENEFIT));
export const detrimentOption = (id: string): MenuOption => (id === 'custom' ? CUSTOM_DETRIMENT : (DETRIMENTS.find((o) => o.id === id) ?? CUSTOM_DETRIMENT));

const qty = (p: Pick) => Math.max(1, Math.round(p.count) || 1);

/** Build Points a benefit line costs. */
export function benefitCost(p: Pick): number {
	if (p.option === 'custom') return Math.max(0, Math.round(p.cost ?? 0));
	const o = benefitOption(p.option);
	return o.cost * (o.stacks ? qty(p) : 1);
}

export interface Tally {
	budget: number;
	/** Points the detriments earn, before the cap. */
	earnedRaw: number;
	/** Points they actually add (at most 5). */
	earned: number;
	spent: number;
	left: number;
	/** Stat or Skill penalty points that don't make a whole Build Point. */
	strayPenalty: { stat: number; skill: number };
	stats: Record<Stat, number>;
	skills: { name: string; ranks: number; spell: boolean; passive: boolean }[];
	dr: number;
	move: number;
	step: number;
	small: boolean;
	passiveRanks: number;
	warnings: string[];
}

export function tally(b: Build): Tally {
	const stats: Record<Stat, number> = { str: 0, dex: 0, con: 0, int: 0, cha: 0 };
	const skills = new Map<string, number>();
	let dr = 0;
	let move = 0;
	let step = 0;
	let small = false;
	const warnings: string[] = [];

	const spent = b.benefits.reduce((n, p) => n + benefitCost(p), 0);

	for (const p of b.benefits) {
		const o = benefitOption(p.option);
		const n = o.stacks ? qty(p) : 1;
		if (o.effect === 'stat' && isStat(p.detail)) stats[p.detail] += n;
		if (o.effect === 'skill' && p.detail.trim()) skills.set(p.detail.trim(), (skills.get(p.detail.trim()) ?? 0) + n);
		if (o.effect === 'dr') dr += n;
		if (o.effect === 'move') move += 5 * n;
		if (o.effect === 'step') step += 5 * n;
		if (o.effect === 'size') small = true;
	}

	let statPenalty = 0;
	let skillPenalty = 0;
	let other = 0;
	for (const p of b.detriments) {
		if (p.option === 'stat-penalty') {
			statPenalty += qty(p);
			if (isStat(p.detail)) stats[p.detail] -= qty(p);
		} else if (p.option === 'skill-penalty') {
			skillPenalty += qty(p);
			if (p.detail.trim()) skills.set(p.detail.trim(), (skills.get(p.detail.trim()) ?? 0) - qty(p));
		} else if (p.option === 'custom') other += Math.max(0, Math.round(p.cost ?? 0));
		else {
			const o = detrimentOption(p.option);
			other += o.cost * (o.stacks ? qty(p) : 1);
		}
	}
	const earnedRaw = Math.floor(statPenalty / 2) + Math.floor(skillPenalty / 2) + other;
	const earned = Math.min(DETRIMENT_CAP, earnedRaw);
	const budget = BUDGET[b.kind] + earned;

	const skillList = [...skills.entries()]
		.filter(([, r]) => r !== 0)
		.map(([name, ranks]) => ({ name, ranks, spell: isSpell(name), passive: isPassive(name) }));
	const passiveRanks = skillList.filter((s) => s.passive && s.ranks > 0).reduce((n, s) => n + s.ranks, 0);

	if (spent > budget) warnings.push(`${spent - budget} Build Point${spent - budget === 1 ? '' : 's'} over budget.`);
	if (earnedRaw > DETRIMENT_CAP) warnings.push(`Detriments add at most ${DETRIMENT_CAP} Build Points; ${earnedRaw - DETRIMENT_CAP} of these earn nothing.`);
	if (statPenalty % 2) warnings.push('Stat penalties earn 1 Build Point per −2: the odd −1 earns nothing.');
	if (skillPenalty % 2) warnings.push('Skill penalties earn 1 Build Point per −2: the odd −1 earns nothing.');
	if (dr > DR_CAP) warnings.push(`DR from benefits tops out at +${DR_CAP}.`);
	if (b.kind === 'class' && passiveRanks > PASSIVE_CAP) warnings.push(`A Class can't have more than ${PASSIVE_CAP} Ranks of Passive Skills and Spells (this has ${passiveRanks}).`);
	for (const p of b.benefits) {
		const o = benefitOption(p.option);
		if (o.detail !== 'none' && o.detail !== 'text' && !p.detail.trim()) warnings.push(`Choose ${detailNoun(o)} for "${o.label}".`);
	}
	for (const p of b.detriments) {
		const o = detrimentOption(p.option);
		if (o.detail !== 'none' && o.detail !== 'text' && !p.detail.trim()) warnings.push(`Choose ${detailNoun(o)} for "${o.label}".`);
	}
	const seen = new Set<string>();
	for (const p of b.benefits) {
		const o = benefitOption(p.option);
		if (o.stacks || o.id === 'custom') continue;
		const key = `${o.id}|${p.detail.trim().toLowerCase()}`;
		if (seen.has(key)) warnings.push(`"${o.label}" is taken twice; a second one does nothing more.`);
		seen.add(key);
	}

	return { budget, earnedRaw, earned, spent, left: budget - spent, strayPenalty: { stat: statPenalty % 2, skill: skillPenalty % 2 }, stats, skills: skillList, dr, move, step, small, passiveRanks, warnings };
}

const isStat = (v: string): v is Stat => (STATS as string[]).includes(v);
const isSpell = (name: string) => SPELLS.some((s) => s.toLowerCase() === name.toLowerCase());
const isPassive = (name: string) => PASSIVE.some((s) => s.toLowerCase() === name.toLowerCase());

export function detailNoun(o: MenuOption): string {
	switch (o.detail) {
		case 'stat': return 'a Stat';
		case 'skill': return 'a Skill or Spell';
		case 'skillGroup': return 'a group of Skills';
		case 'damageType': return 'a damage type';
		case 'naturalAttack': return 'a name';
		default: return 'a description';
	}
}

const signed = (n: number) => (n > 0 ? `+${n}` : `−${-n}`);

/** "A and B", "A, B and C". */
function joinAnd(list: string[]): string {
	return list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;
}

function fill(text: string, detail: string, n: number): string {
	return text.replaceAll('{x}', detail.trim() || '…').replaceAll('{n}', String(n));
}

/** The Race or Class as the book writes one: Stats, Skills, DR, then everything else. */
export function writeUp(b: Build, t: Tally = tally(b)): string[] {
	const lines: string[] = [];

	// Stats with the same bonus share a line: "+1 Strength and Constitution".
	const byAmount = new Map<number, string[]>();
	for (const s of STATS) if (t.stats[s]) byAmount.set(t.stats[s], [...(byAmount.get(t.stats[s]) ?? []), STAT_NAMES[s]]);
	for (const n of [...byAmount.keys()].sort((a, c) => c - a)) lines.push(`${signed(n)} ${joinAnd(byAmount.get(n)!)}`);

	// Skills and Spells too: "+2 Repair and Tactics Skills".
	const groups = new Map<string, string[]>();
	for (const s of t.skills) {
		const key = `${s.ranks}|${s.spell ? 'Spell' : 'Skill'}`;
		groups.set(key, [...(groups.get(key) ?? []), s.name]);
	}
	const keys = [...groups.keys()].sort((a, c) => Number(c.split('|')[0]) - Number(a.split('|')[0]) || a.localeCompare(c));
	for (const key of keys) {
		const [n, noun] = key.split('|') as [string, string];
		const names = groups.get(key)!;
		lines.push(`${signed(Number(n))} ${joinAnd(names)} ${noun}${names.length > 1 ? 's' : ''}`);
	}

	if (t.dr) lines.push(`+${t.dr} DR`);
	if (t.move) lines.push(`+${t.move}ft Move`);
	if (t.step) lines.push(`+${t.step} Step`);
	if (t.small) lines.push('Size 2 (Small)');

	for (const p of b.benefits) {
		const o = benefitOption(p.option);
		if (o.effect && o.effect !== 'rank20' && o.effect !== 'groupSkill') continue;
		lines.push(fill(o.text ?? o.label, p.detail, qty(p)));
	}
	for (const p of b.detriments) {
		const o = detrimentOption(p.option);
		if (o.effect) continue;
		lines.push(fill(o.text ?? o.label, p.detail, qty(p)));
	}
	if (b.earth) lines.push('Silver Earth Box, with a guaranteed Earth Hobby Potion');
	return lines.filter((l) => l.trim());
}

export function displayBuildName(b: Build): string {
	return b.name.trim() || (b.kind === 'race' ? 'Unnamed Race' : 'Unnamed Class');
}

/** Plain text, for the clipboard. */
export function buildText(b: Build): string {
	const out = [displayBuildName(b)];
	if (b.kind === 'class' && b.types.trim()) out.push(`Class Type: ${b.types.trim()}`);
	if (b.kind === 'race') out.push(b.earth ? 'Earth Race' : 'Alien Race');
	if (b.description.trim()) out.push('', b.description.trim());
	out.push('', ...writeUp(b).map((l) => `- ${l}`));
	return out.join('\n');
}

/** An Obsidian note: frontmatter, then the write-up and the Build Point sheet. */
export function buildNote(b: Build): string {
	const t = tally(b);
	const q = (v: string) => JSON.stringify(v);
	const fm = ['---', `name: ${q(displayBuildName(b))}`, `kind: ${b.kind}`, `origin: ${b.earth ? 'earth' : 'alien'}`];
	if (b.kind === 'class' && b.types.trim()) fm.push(`types: ${q(b.types.trim())}`);
	fm.push(`buildPoints: ${t.spent}/${t.budget}`, `tags: [carl/${b.kind}]`, '---', '');
	const out = [...fm, `# ${displayBuildName(b)}`, ''];
	if (b.kind === 'class' && b.types.trim()) out.push(`**Class Type:** ${b.types.trim()}`, '');
	if (b.description.trim()) out.push(b.description.trim(), '');
	out.push(...writeUp(b, t).map((l) => `- ${l}`), '', '## Build Points', '', '| Pick | Points |', '| --- | ---: |');
	for (const p of b.benefits) out.push(`| ${pickLabel(p, 'benefit')} | ${benefitCost(p)} |`);
	for (const p of b.detriments) out.push(`| ${pickLabel(p, 'detriment')} | +${detrimentPoints(p)} |`);
	out.push(`| **Spent** | **${t.spent} of ${t.budget}** |`, '');
	return out.join('\n');
}

/** The points one detriment line is worth on its own (penalties count in pairs across lines). */
export function detrimentPoints(p: Pick): string {
	if (p.option === 'stat-penalty' || p.option === 'skill-penalty') return `${qty(p)}/2`;
	if (p.option === 'custom') return String(Math.max(0, Math.round(p.cost ?? 0)));
	const o = detrimentOption(p.option);
	return String(o.cost * (o.stacks ? qty(p) : 1));
}

export function pickLabel(p: Pick, side: 'benefit' | 'detriment'): string {
	const o = side === 'benefit' ? benefitOption(p.option) : detrimentOption(p.option);
	const detail = o.detail === 'stat' && isStat(p.detail) ? STAT_NAMES[p.detail] : p.detail.trim();
	const n = o.stacks && qty(p) > 1 ? ` ×${qty(p)}` : '';
	return `${o.id === 'custom' ? 'Custom' : o.label}${detail ? `: ${detail}` : ''}${n}`.replaceAll('|', '/');
}
