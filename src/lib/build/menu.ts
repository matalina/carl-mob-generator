// The Race & Class Point Build System (Core Rulebook pp. 158–162): budgets, the benefit menu
// by tier and the detriments. Labels are short summaries of the book's entries.

export const BUDGET = { race: 25, class: 30 } as const;
/** Detriments can add at most this many Build Points to one Race or Class. */
export const DETRIMENT_CAP = 5;
/** DR bought as a benefit tops out at +3. */
export const DR_CAP = 3;
/** A Class build can't hold more than 5 Ranks of Passive Skills and Spells. */
export const PASSIVE_CAP = 5;

export const TIERS = [
	{ cost: 1, name: 'Minor' },
	{ cost: 2, name: 'Moderate' },
	{ cost: 3, name: 'Major' },
	{ cost: 4, name: 'Extreme' },
	{ cost: 6, name: 'Epic' },
] as const;

/** What a benefit asks for once it's picked. */
export type Detail = 'stat' | 'skill' | 'skillGroup' | 'damageType' | 'naturalAttack' | 'text' | 'none';

/** What it adds to the totals, beyond a line of text. */
export type Effect = 'stat' | 'skill' | 'dr' | 'move' | 'step' | 'size' | 'rank20' | 'groupSkill';

export interface MenuOption {
	id: string;
	cost: number;
	label: string;
	detail: Detail;
	/** Bought more than once for more of it (Stat points, Skill Ranks, DR, Move, Step). */
	stacks?: boolean;
	effect?: Effect;
	/** The text it adds to the write-up; {x} is the detail, {n} the count. */
	text?: string;
}

export const BENEFITS: MenuOption[] = [
	// Minor: 1 Build Point
	{ id: 'stat', cost: 1, label: '+1 to a Stat', detail: 'stat', stacks: true, effect: 'stat' },
	{ id: 'club-desperado', cost: 1, label: 'Membership in Club Desperado or Club Vanquisher', detail: 'text', text: 'Membership in {x}' },
	{ id: 'advance-skill', cost: 1, label: '+1 to Skill Advancement Checks for one Skill, each floor', detail: 'skill', text: '+1 to Skill Advancement Checks for {x} at the end of each floor' },
	{ id: 'rank20-skill', cost: 1, label: 'One Skill can be raised to Rank 20', detail: 'skill', effect: 'rank20', text: '{x} Skill can be raised to Rank 20' },
	{ id: 'stat-mod-twice-noncombat', cost: 1, label: 'Stat Mod twice on a non-combat Skill, in a common circumstance', detail: 'text', text: '{x}' },
	{ id: 'conditional', cost: 1, label: 'A benefit with a condition (Advantage vs. stone creatures…)', detail: 'text', text: '{x}' },
	{ id: 'darkvision', cost: 1, label: 'See in total darkness, or make light', detail: 'text', text: '{x}' },
	{ id: 'mana-regen-env', cost: 1, label: 'Double Mana regeneration in a specific environment', detail: 'text', text: 'Double Mana regeneration from mending and resting {x}' },
	{ id: 'far-sight', cost: 1, label: 'See twice as far as most creatures', detail: 'none', text: 'You can see twice as far as most creatures' },
	{ id: 'crafting-table', cost: 1, label: 'A tier-1 crafting table', detail: 'text', text: 'A tier-1 {x} crafting table in your personal space' },
	{ id: 'saferoom-room', cost: 1, label: 'A free room in saferooms', detail: 'none', text: 'A free room in saferooms' },
	{ id: 'discount', cost: 1, label: 'Store discount, sales bonus or interest (per category)', detail: 'text', stacks: true, text: '{x}' },
	{ id: 'session-perk', cost: 1, label: 'A non-combat benefit once per session, under very specific conditions', detail: 'text', text: '{x}' },

	// Moderate: 2 Build Points
	{ id: 'skill', cost: 2, label: '+1 in a Skill or Spell', detail: 'skill', stacks: true, effect: 'skill' },
	{ id: 'heal-on-kill', cost: 2, label: 'Heal 1 Health Bar slot on damage/kill with a Weapon Skill or Spell (5 per combat)', detail: 'skill', text: 'Heal 1 Health Bar slot when you damage or kill a creature with {x}, up to 5 per combat' },
	{ id: 'stat-mod-twice-attack', cost: 2, label: 'Stat Mod twice on an attack, in a common circumstance', detail: 'text', text: '{x}' },
	{ id: 'advance-advantage', cost: 2, label: 'Advantage on Skill Advancement Checks for one Skill', detail: 'skill', text: 'Advantage on Skill Advancement Checks for {x}' },
	{ id: 'advance-group', cost: 2, label: '+1 to Skill Advancement Checks for a linked group, each floor', detail: 'skillGroup', text: '+1 to Skill Advancement Checks for {x} at the end of each floor' },
	{ id: 'damage-swap', cost: 2, label: 'Change your damage type at the start of combat', detail: 'none', text: 'At the start of combat, you can change your damage to a different type for that combat' },
	{ id: 'dr', cost: 2, label: '+1 DR (up to +3)', detail: 'none', stacks: true, effect: 'dr' },
	{ id: 'guild', cost: 2, label: 'Access to any guild of one type', detail: 'text', text: 'Access to any {x}' },
	{ id: 'mana-regen', cost: 2, label: 'Double Mana regeneration, no limit', detail: 'none', text: 'Double Mana regeneration from mending and resting' },
	{ id: 'all-clubs', cost: 2, label: 'Membership in all professional and social clubs', detail: 'none', text: 'Membership in all professional and social clubs' },
	{ id: 'book-club', cost: 2, label: 'Membership in the Dungeon Book of the Floor Club', detail: 'none', text: 'Membership in the Dungeon Book of the Floor Club' },
	{ id: 'rank20-group', cost: 2, label: 'A linked group of Skills can be raised to Rank 20', detail: 'skillGroup', effect: 'rank20', text: '{x} can be raised to Rank 20' },
	{ id: 'gold-drop', cost: 2, label: 'Mobs drop 1 × Floor gold when killed with a specific attack', detail: 'skill', text: 'Mobs drop 1 × Floor Number gold when you kill them with {x}' },
	{ id: 'popularity', cost: 2, label: 'Gain Popularity with specific actions or attacks', detail: 'text', text: '{x}' },
	{ id: 'patron', cost: 2, label: 'Patron Benefit', detail: 'text', text: 'Patron Benefit: {x}' },
	{ id: 'resist-uncommon', cost: 2, label: 'Resistance to an uncommon damage type', detail: 'damageType', text: 'Resistance to {x} damage' },
	{ id: 'resist-environment', cost: 2, label: 'Resistance to environmental damage (falling, drowning, traps)', detail: 'text', text: 'Resistance to {x}' },
	{ id: 'stat-swap', cost: 2, label: 'Use a different Stat for an ability', detail: 'text', text: '{x}' },
	{ id: 'stat-mod-extra', cost: 2, label: "Another ability's Stat Mod added for specific Skills", detail: 'text', text: '{x}' },
	{ id: 'weapon-crossover', cost: 2, label: "Use one weapon type's Skills with another", detail: 'text', text: '{x}' },
	{ id: 'heal-plus', cost: 2, label: 'Healing Spells you cast heal 1 more Health Bar slot', detail: 'none', text: 'When you use a Healing-type Spell, the target heals 1 additional Health Bar slot' },
	{ id: 'terrain', cost: 2, label: 'Cross certain terrain without Skill Checks', detail: 'text', text: 'You traverse {x} without Skill Checks' },
	{ id: 'burrow', cost: 2, label: 'Burrow', detail: 'none', text: 'You can burrow' },
	{ id: 'water-breathing', cost: 2, label: 'Breathe underwater', detail: 'none', text: 'You can breathe underwater' },
	{ id: 'all-skills-temp', cost: 2, label: '+1 to all Skills for an hour or less', detail: 'text', text: '+1 to all Skills {x}' },
	{ id: 'natural-d6', cost: 2, label: 'Natural attack: 1d6 + Stat Mod, Rank = Floor', detail: 'naturalAttack', text: '{x}: a natural attack at [Rank = Floor Number], 1d6 + Stat Mod. Add another d6 at Rank 5, 10, and 15' },
	{ id: 'reassign-stats', cost: 2, label: 'Reassign Stat point benefits once per floor, during a Long Rest', detail: 'none', text: "Once per floor during a Long Rest, you can reassign this Race or Class's Stat point benefits" },

	// Major: 3 Build Points
	{ id: 'assistance', cost: 3, label: 'Significant assistance, like the Manager benefit', detail: 'text', text: '{x}' },
	{ id: 'pet', cost: 3, label: 'A friendly Pet or Mount', detail: 'text', text: 'A friendly {x}' },
	{ id: 'pet-buff', cost: 3, label: 'A Buff (up to 4 points) to all your Pets or Mounts', detail: 'text', text: '{x}' },
	{ id: 'encounter', cost: 3, label: 'Dramatically alter an encounter once a day', detail: 'text', text: 'Once a day: {x}' },
	{ id: 'defense-daily', cost: 3, label: 'A defensive ability once a day', detail: 'text', text: 'Once a day: {x}' },
	{ id: 'party-buff', cost: 3, label: 'Buff the entire party once a day', detail: 'text', text: 'Once a day, buff the whole party: {x}' },
	{ id: 'fly-limited', cost: 3, label: 'Fly, with some limitations', detail: 'text', text: 'You can fly ({x})' },
	{ id: 'no-breath', cost: 3, label: 'Survive without breathing (Immunity to inhaled toxins)', detail: 'none', text: "You don't need to breathe, and have Immunity to inhaled toxins" },
	{ id: 'rage', cost: 3, label: 'Rage: +1 melee damage per Health Bar slot lost', detail: 'none', text: 'Rage: your melee attacks deal +1 damage for each Health Bar slot you have lost' },
	{ id: 'small', cost: 3, label: 'Size 2 (Small) or less', detail: 'none', effect: 'size' },
	{ id: 'move', cost: 3, label: '+5ft Move', detail: 'none', stacks: true, effect: 'move' },
	{ id: 'step', cost: 3, label: '+5 Step', detail: 'none', stacks: true, effect: 'step' },
	{ id: 'd4-checks', cost: 3, label: 'Add 1d4 to Evade or to Stat Checks for one Stat', detail: 'text', text: 'Add 1d4 to {x}' },
	{ id: 'natural-d8', cost: 3, label: 'Natural attack: 1d8 + Stat Mod, Rank = Floor', detail: 'naturalAttack', text: '{x}: a natural attack at [Rank = Floor Number], 1d8 + Stat Mod. Add another d8 at Rank 5, 10, and 15' },
	{ id: 'advantage-skill', cost: 3, label: 'Advantage with a specific non-combat Skill or Spell', detail: 'skill', text: 'Advantage when using {x}' },
	{ id: 'double-damage', cost: 3, label: 'Situational ×2 damage for one round', detail: 'text', text: '{x}' },
	{ id: 'con-swap', cost: 3, label: 'Use another Stat instead of CON for Health Bar', detail: 'stat', text: 'Use {x} instead of Constitution for your Health Bar' },
	{ id: 'climb', cost: 3, label: 'Climb Movement (climb most surfaces, even ceilings)', detail: 'none', text: 'You have a Climb Movement and can climb most surfaces, even ceilings' },

	// Extreme: 4 Build Points
	{ id: 'unlearnable-skill', cost: 4, label: "+1 in a Skill you couldn't normally learn (Cockroach, Light on Your Feet)", detail: 'skill', stacks: true, effect: 'skill' },
	{ id: 'group-small', cost: 4, label: '+1 to all Skills in a linked group of 3–5', detail: 'skillGroup', stacks: true, effect: 'groupSkill', text: '+{n} to all {x}' },
	{ id: 'advantage-stat', cost: 4, label: 'Advantage on all Stat Checks for one Stat', detail: 'stat', text: 'Advantage on all {x} Stat Checks' },
	{ id: 'rank20-group6', cost: 4, label: 'A linked group of up to 6 Skills can be raised to Rank 20', detail: 'skillGroup', effect: 'rank20', text: '{x} can be raised to Rank 20' },
	{ id: 'poison-immune', cost: 4, label: 'Immunity to Poison', detail: 'none', text: 'Immunity to Poison' },
	{ id: 'resist-common', cost: 4, label: 'Resistance to a common damage type', detail: 'damageType', text: 'Resistance to {x} damage' },
	{ id: 'spell-duration', cost: 4, label: 'Double the duration of Rank 5 and lower Spells', detail: 'none', text: 'Your Rank 5 and lower Spells with a duration last twice as long' },
	{ id: 'advantage-situation', cost: 4, label: 'Advantage on all Skills in a limited non-combat situation', detail: 'text', text: 'Advantage on all Skills {x}' },
	{ id: 'extra-arm', cost: 4, label: 'An additional functional arm', detail: 'none', text: 'An additional functional arm' },
	{ id: 'doppelganger', cost: 4, label: 'Doppelgänger shape-changing', detail: 'none', text: 'Doppelgänger shape-changing' },

	// Epic: 6 Build Points
	{ id: 'group-large', cost: 6, label: '+1 to all Skills in a linked group of 6+', detail: 'skillGroup', stacks: true, effect: 'groupSkill', text: '+{n} to all {x}' },
	{ id: 'rank20-all', cost: 6, label: 'All Skills can be raised to Rank 20', detail: 'none', effect: 'rank20', text: 'All Skills can be raised to Rank 20' },
	{ id: 'immune-common', cost: 6, label: 'Immunity to a common damage type', detail: 'damageType', text: 'Immunity to {x} damage' },
	{ id: 'defense-major', cost: 6, label: 'A significant defensive ability (Advantage on Evade, halve the first nine attacks…)', detail: 'text', text: '{x}' },
	{ id: 'limb-regen', cost: 6, label: 'Limb Regeneration', detail: 'none', text: 'Limb Regeneration' },
	{ id: 'advantage-wide', cost: 6, label: 'Advantage on all Skills in a wide range of circumstances', detail: 'text', text: 'Advantage on all Skills {x}' },
	{ id: 'poison-disease-immune', cost: 6, label: 'Immunity to Poison and all diseases', detail: 'none', text: 'Immunity to Poison and all diseases' },
	{ id: 'stat-shift', cost: 6, label: 'A powerful ability to change your Stats or Skills (like a Changeling)', detail: 'text', text: '{x}' },
	{ id: 'changeling', cost: 6, label: 'Changeling shapeshifting', detail: 'none', text: 'Changeling shapeshifting' },
	{ id: 'advantage-stat-skills', cost: 6, label: 'Advantage on all Skill Checks for one Stat', detail: 'stat', text: 'Advantage on all {x} Skill Checks' },
	{ id: 'fly', cost: 6, label: 'Fly with no limitations', detail: 'none', text: 'You can fly, with no limitations' },
];

/** A benefit you and the GM price yourselves (the book encourages it). */
export const CUSTOM_BENEFIT: MenuOption = { id: 'custom', cost: 0, label: 'Your own benefit (agree the cost with your GM)', detail: 'text', text: '{x}' };

export const DETRIMENTS: MenuOption[] = [
	// Earned by the points, not one at a time.
	{ id: 'stat-penalty', cost: 0, label: '−1 to a Stat (every −2 earns 1 point)', detail: 'stat', stacks: true, effect: 'stat' },
	{ id: 'skill-penalty', cost: 0, label: "−1 to a Skill you have (every −2 earns 1 point; not beyond its Rank)", detail: 'skill', stacks: true, effect: 'skill' },
	{ id: 'stat-skills-penalty', cost: 1, label: '−1 to all Skills under one Stat', detail: 'stat', stacks: true, text: '−{n} to all {x} Skills' },

	// Minor: 1 extra Build Point
	{ id: 'club-locked', cost: 1, label: "Can't choose the Class because of a club membership", detail: 'text', text: '{x}' },
	{ id: 'mana-unfavored', cost: 1, label: "+1 Mana cost for Spells your Class doesn't favor", detail: 'none', text: "+1 Mana cost to cast Spells not favored by your Class" },
	{ id: 'disadvantage-conditional', cost: 1, label: 'Disadvantage with a linked group of Skills, under a condition', detail: 'text', text: 'Disadvantage {x}' },
	{ id: 'must-worship', cost: 1, label: 'Must worship a deity', detail: 'none', text: 'Must worship a deity' },
	{ id: 'cannot-worship', cost: 1, label: 'Cannot worship a deity', detail: 'none', text: 'Cannot worship a deity' },
	{ id: 'advance-penalty', cost: 1, label: '−1 to Skill Advancement Checks for one of its Skills at Rank 5+', detail: 'skill', text: '−1 to Skill Advancement Checks for {x} at Rank 5+' },
	{ id: 'vuln-uncommon', cost: 1, label: 'Vulnerability to an uncommon damage type', detail: 'damageType', text: 'Vulnerability: {x} damage' },
	{ id: 'halve-off-focus', cost: 1, label: "Halve a broad damage type that isn't your focus", detail: 'text', text: 'You halve {x}' },
	{ id: 'double-weakness', cost: 1, label: 'A weakness with two conditions', detail: 'text', text: '{x}' },
	{ id: 'delay', cost: 1, label: 'A bonus delayed to after Level 50 or the Sixth Floor', detail: 'text', text: '{x}' },

	// Moderate: 2 extra Build Points
	{ id: 'broad-weakness', cost: 2, label: 'A weakness with one broad condition (Disadvantage in all social situations…)', detail: 'text', text: '{x}' },
	{ id: 'skill-floor-only', cost: 2, label: 'A Skill only goes up in Rank when you descend', detail: 'skill', text: '{x} only increases in Rank upon descent to the next floor' },
	{ id: 'limited-weapons', cost: 2, label: 'Limited choice of weapons', detail: 'text', text: 'Limited weapon choice: {x}' },
	{ id: 'no-stat-mod', cost: 2, label: 'No Stat Mod on its Weapon Skill', detail: 'skill', text: 'No Stat Mod added to {x}' },
	{ id: 'mana-class', cost: 2, label: '+3 Mana cost to a class of its Spells', detail: 'text', text: '+3 Mana cost to {x}' },
	{ id: 'disadvantage-group', cost: 2, label: 'Disadvantage with a linked group of Skills', detail: 'skillGroup', text: 'Disadvantage when using {x}' },
	{ id: 'prohibited-items', cost: 2, label: 'Barred from a wide category of useful items', detail: 'text', text: "Can't use {x}" },

	// Major: 3 extra Build Points
	{ id: 'stat-cap', cost: 3, label: 'A Stat is capped at 10', detail: 'stat', text: 'Your {x} is capped at 10. Even magic gear and potions cannot exceed this limit' },
	{ id: 'vuln-common', cost: 3, label: 'Vulnerability to a common damage type', detail: 'damageType', text: 'Vulnerability: {x} damage' },
];

export const CUSTOM_DETRIMENT: MenuOption = { id: 'custom', cost: 0, label: 'Your own detriment (agree the points with your GM)', detail: 'text', text: '{x}' };

export const COMMON_DAMAGE = ['Bludgeoning', 'Fire', 'Piercing', 'Slashing'];
export const UNCOMMON_DAMAGE = ['Acid', 'Electric', 'Force', 'Holy', 'Ice', 'Necrotic', 'Poison', 'Psychic', 'Sonic'];

/** Passive Skills and Spells (marked Passive in the Core Rulebook): they count toward a Class's cap of 5 Ranks. */
export const PASSIVE = [
	'Acute Ears', 'Aiming', 'Attack of Opportunity', 'Catcher', 'Character Actor', 'Choke Out', 'Determine Value', 'Dirty Fighting',
	'Dodge', 'Double Tap', 'Escape Plan', 'Find Crawler', 'Find Trap', 'Iron Punch', 'Pathfinder', 'Powerful Strike', 'Regeneration',
	'Skullcracker', 'Smush', 'Toss', 'Zone of Control',
	'Air Buddy', 'Bang Bro', 'Clockwork Triplicate', 'Confusing Fog', 'Heal Critter', 'Heal Others', 'Heal Self', 'Hole', 'Hot Stuff Aura',
	'Intimate Touches', "Nature's Breath", 'Oakhide', 'Ping', 'Protective Shell', 'Puddle Jumper', 'Second Chance', 'Shield', 'Torch',
	'Tripper', 'Twinkle Toes', 'Wall of Fire', 'Water Breathing', 'Wisp Armor',
];

/** Every Skill, for the pickers. */
export const SKILLS = [
	'Acute Ears', 'Aiming', 'Alchemy', 'Ambush', 'Animal Handling', 'Arcane', 'Attack of Opportunity', 'Axe', 'Back Claw', 'Backfire',
	'Balance', 'Basic Science', 'Bite', 'Bomb Surgeon', 'Bow', 'Calligraphy', 'Cartography', 'Cat-Like Reflexes', 'Catcher', 'Cesta Punta',
	'Character Actor', 'Choke Out', 'Chopper Pilot', 'Climbing', 'Club', 'Cockroach', 'Cooking', 'Crossbow', 'Dagger', 'Deception',
	'Detect Lies', 'Detect Trap', 'Determine Value', 'Diplomacy', 'Dirty Fighting', 'Dodge', 'Double Tap', 'Driving', 'Dumpster Diving',
	'Endurance', 'Engineering', 'Escape Artist', 'Escape Plan', 'Explosives Handling', 'Fabricate', 'Find Crawler', 'Find Trap',
	'First Aid', 'Foot Soldier', 'Gear Head', 'Goblin Explosives', 'Good First Impression', 'Handgun', 'Herding Weapons',
	'Hide in Shadows', 'Improvised Explosive Device', 'Improvised Weapons', 'Incendiary Device Handling', 'Infusion', 'Intimidate',
	'Investigation', 'Iron Punch', 'Iron Stomach', 'Javelin', 'Jumping', 'Lance', 'Leadership', 'Light on Your Feet', 'Lockpicking',
	'Longsword', 'Lore', 'Negotiation', 'Noggin Nocker', 'Pathfinder', 'Perception', 'Performance', 'Persuasion', 'Polearm',
	'Powerful Strike', 'Pugilism', 'Quarterstaff', 'Rapier', 'Regeneration', 'Religion', 'Repair', 'Riding', 'Ropework', 'Running',
	'Salvage', 'Scutelliphily', 'Shield Block', 'Shotgun', 'Shuriken', 'Skullcracker', 'Sleight of Hand', 'Slice Attack', 'Slingshot',
	'Smithing', 'Smush', 'Stealth', 'Streetwise', 'Survival', 'Swimming', 'Tactics', 'Tattoo Artistry', 'Taunt', 'Throwing', 'Toss',
	'Tracking', 'Trap Engineer', 'Unarmed Combat', 'Warhammer', "Wrasslin'", 'Zone of Control',
];

export const SPELLS = [
	'Air Buddy', 'Bang Bro', 'Clockwork Triplicate', 'Confusing Fog', 'Dirt Clod', 'Drain Life', 'Earworm', 'Fear', 'Fireball',
	'Fire Fingers', 'Frost Scar', 'Grand Illusion', 'Heal Critter', 'Heal Others', 'Heal Self', 'Hole', 'Holy Aura', 'Hot Stuff Aura',
	'Ice Blast', 'Icicles', 'Intimate Touches', 'Lightning Bolt', 'Magic Missile', 'Mind Tickle', 'Minion Army', "Nature's Breath",
	'Oakhide', 'Ping', 'Protective Shell', 'Puddle Jumper', 'Rootfoot', 'Second Chance', 'Shield', 'Shock Treatment', 'Solsplash',
	'Thunderlash', 'Torch', 'Tripper', 'Turn Undead', 'Twinkle Toes', 'Wall of Fire', 'Water Breathing', 'Web', 'Wisp Armor',
];
