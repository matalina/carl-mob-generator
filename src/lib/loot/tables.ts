// Loot tables. Box tiers, sample contents, gold and the randomized magic item tables are from
// the Core Rulebook's "Loot" (pp. 215–220, Tables 38–42) and the Atlas: Tutorial Floors (pp. 20–27).
// Word lists for names and buff ideas are the forge's own, for the GM to edit.
import type { Rank } from '../tables';

export const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'legendary', 'celestial'] as const;
export type Tier = (typeof TIERS)[number];

export const TIER_NAMES: Record<Tier, string> = {
	bronze: 'Bronze',
	silver: 'Silver',
	gold: 'Gold',
	platinum: 'Platinum',
	legendary: 'Legendary',
	celestial: 'Celestial',
};

/** Enchantment rolls an item gets, by the tier of its box (Bronze: none, the item is mundane). */
export const TIER_ROLLS: Record<Tier, number> = { bronze: 0, silver: 1, gold: 2, platinum: 3, legendary: 4, celestial: 5 };

/** X Values: Skill Ranks [lo, hi], and a flat Stat bonus [lo, hi] or a percentage. */
export const X_VALUES: Record<Exclude<Tier, 'bronze'>, { skill: [number, number]; stat: [number, number] | null; percent: number | null }> = {
	silver: { skill: [1, 1], stat: [2, 2], percent: null },
	gold: { skill: [1, 3], stat: [3, 5], percent: null },
	platinum: { skill: [2, 4], stat: null, percent: 5 },
	legendary: { skill: [5, 5], stat: null, percent: 10 },
	celestial: { skill: [6, 6], stat: null, percent: 20 },
};

/** Gold in a box: count × die × multiplier ("almost always"); Celestial boxes have none. */
export const TIER_GOLD: Record<Tier, { count: number; die: number; times: number } | null> = {
	bronze: { count: 1, die: 10, times: 1 },
	silver: { count: 1, die: 10, times: 100 },
	gold: { count: 1, die: 6, times: 1000 },
	platinum: { count: 2, die: 6, times: 1000 },
	legendary: { count: 1, die: 10, times: 10000 },
	celestial: null,
};

/** A Boss Box's tier, by the Boss killed. */
export const BOSS_BOX_TIERS: Partial<Record<Rank, Tier>> = {
	'Neighborhood Boss': 'bronze',
	'Borough Boss': 'silver',
	'City Boss': 'gold',
	'Province Boss': 'platinum',
	'Country Boss': 'legendary',
	'Floor Boss': 'celestial',
};

export const BOX_TYPES = [
	'Adventurer',
	"Assassin's",
	'Asshole',
	'Boss',
	'Goblin',
	'Looter',
	'Lucky Bastard',
	'Lucky Bitch',
	"Mechanic's",
	'Pet',
	'Quest',
	'Savage',
	"Survivor's",
] as const;

// ---- Magic items: Tables 38–42 -----------------------------------------------------------

export type ItemKind = 'mundane' | 'clothing' | 'accessory';

export const ITEM_KIND_NAMES: Record<ItemKind, string> = {
	mundane: 'Enchanted mundane item or weapon',
	clothing: 'Enchanted clothing',
	accessory: 'Enchanted accessory',
};

/** Table 38: Item Type, on a d6. */
export const itemKindFor = (d6: number): ItemKind => (d6 <= 2 ? 'mundane' : d6 <= 4 ? 'clothing' : 'accessory');

export type EnchantKind = 'stat' | 'skill' | 'buff' | 'passive' | 'spell' | 'resistance' | 'dr' | 'perFloor' | 'unique';

/** Tables 39, 40 and 41, faces 1–6. */
export const ENCHANT_TABLES: Record<ItemKind, { table: '39' | '40' | '41'; faces: EnchantKind[] }> = {
	mundane: { table: '39', faces: ['stat', 'skill', 'buff', 'passive', 'spell', 'unique'] },
	clothing: { table: '40', faces: ['stat', 'skill', 'buff', 'resistance', 'dr', 'unique'] },
	accessory: { table: '41', faces: ['stat', 'skill', 'buff', 'perFloor', 'spell', 'unique'] },
};

export const UNIQUE_RESULTS = ['gmChoice', 'god', 'intelligent', 'minions', 'mimic', 'playerChoice'] as const;
export type UniqueResult = (typeof UNIQUE_RESULTS)[number];

/** Table 42: Something Unique. */
export const UNIQUE_TEXT: Record<UniqueResult, string> = {
	gmChoice: "GM's choice",
	god: 'Interacts with a god',
	intelligent: 'The thing is intelligent',
	minions: 'Summons minions to fight for you',
	mimic: 'Mimics something from the encounter where the loot box was earned',
	playerChoice: "Player's choice (with GM approval)",
};

/** "Resistance to an uncommon damage type" (the Atlas names these five). */
export const RESISTANCE_TYPES = ['Acid', 'Electric', 'Fire', 'Ice', 'Poison'];

/** Gear slots, as Crawler Forge names them. */
export type Slot = 'head' | 'torso' | 'arms' | 'gloves' | 'hand' | 'twoHanded' | 'legs' | 'feet' | 'accessory' | null;

export const SLOT_NAMES: Record<Exclude<Slot, null>, string> = {
	head: 'Head',
	torso: 'Torso',
	arms: 'Arms',
	gloves: 'Hands',
	hand: 'Hand/Holding',
	twoHanded: 'Two-Handed',
	legs: 'Legs',
	feet: 'Feet',
	accessory: 'Accessory',
};

/** Things to enchant, by kind, with the slot each takes. */
export const BASE_ITEMS: Record<ItemKind, [name: string, slot: Slot][]> = {
	mundane: [
		['Baton', 'hand'], ['Frying Pan', 'hand'], ['Spatula', 'hand'], ['Crowbar', 'hand'], ['Selfie Stick', 'hand'],
		['Umbrella', 'hand'], ['Tennis Racket', 'hand'], ['Garden Gnome', 'hand'], ['Pool Noodle', 'hand'], ['Tire Iron', 'hand'],
		['Leaf Blower', 'twoHanded'], ['Rake', 'twoHanded'], ['Shovel', 'twoHanded'], ['Mop', 'twoHanded'], ['Buckler', 'hand'],
		['Flashlight', 'hand'], ['Stapler', 'hand'], ['Whisk', 'hand'], ['Pizza Cutter', 'hand'], ['Hockey Stick', 'twoHanded'],
	],
	clothing: [
		['Hat', 'head'], ['Skullcap', 'head'], ['Beret', 'head'], ['Bike Helmet', 'head'], ['Hoodie', 'torso'], ['Apron', 'torso'],
		['Vest', 'torso'], ['Bathrobe', 'torso'], ['Elbow Pads', 'arms'], ['Bracers', 'arms'], ['Handwraps', 'gloves'],
		['Oven Mitts', 'gloves'], ['Gardening Gloves', 'gloves'], ['Leggings', 'legs'], ['Cargo Shorts', 'legs'], ['Sweatpants', 'legs'],
		['Boots', 'feet'], ['Crocs', 'feet'], ['Slippers', 'feet'], ['Roller Skates', 'feet'],
	],
	accessory: [
		['Ring', 'accessory'], ['Belt', 'accessory'], ['Cloak', 'accessory'], ['Mantle', 'accessory'], ['Tattoo', 'accessory'],
		['Patch', 'accessory'], ['Nametag', 'accessory'], ['Codpiece', 'accessory'], ['Amulet', 'accessory'], ['Anklet', 'accessory'],
		['Bracelet', 'accessory'], ['Goggles', 'accessory'], ['Earring', 'accessory'], ['Fanny Pack', 'accessory'], ['Friendship Bracelet', 'accessory'],
	],
};

/** A mundane (Bronze) item: a piece of gear with no enchantment. */
export const MUNDANE_GEAR: [name: string, slot: Slot, text: string][] = [
	['Padded Vest', 'torso', '+1 Damage Resistance'],
	['Leather Helmet', 'head', '+1 Damage Resistance'],
	['Rope (50 feet)', null, ''],
	['Canoe and Paddle', 'twoHanded', 'The paddle works as a Staff.'],
	['Bicycle', null, ''],
	['Hang Glider', null, ''],
	['Torches ×10', null, 'Bright light for 20 feet and dim light for another 20 feet. Burns out in about an hour.'],
];

// "The type of thing of the adjective creator/mob/deity/boss."
export const NAME_ADJECTIVES = [
	'Overcompensating', 'Psychotic', 'Crimson', 'Slippery', 'Sassy', 'Weeping', 'Unbothered', 'Sweaty', 'Disgruntled', 'Feral',
	'Moist', 'Polite', 'Bloated', 'Haunted', 'Petty', 'Glittering', 'Unwashed', 'Furious', 'Sleepless', 'Thrifty',
	'Elbow-Walking', 'All-Business', 'Self-Mutilating', 'Overdressed', 'Lukewarm', 'Vengeful', 'Mildly Cursed', 'Ash-Covered',
];
export const NAME_CREATORS = [
	'Kobold', 'Bugaboo', 'Spiderlord', 'Rift Leech', 'Ash Cult', 'Wire Stalker', 'Blood Farmer', 'Turkey', 'Goblin Shaman',
	'Rat King', 'Hobgoblin', 'Llama', 'Gnoll', 'Brindle Grub', 'Sky Fowl', 'Crawler', 'Concierge', 'Sommelier', 'Mime',
	'Crocodilian', 'Lich Accountant', 'Opossum', 'Mall Cop', 'Troglodyte', 'Pooka', 'Gravedigger', 'Lunch Lady',
];

/** Starting points for "A Buff (not Skill or Stat bonuses)": edit freely. */
export const BUFF_IDEAS = [
	'+1 to Evade',
	'+5 to Move',
	'+1 Health Bar slot',
	'+10 maximum Mana',
	'Advantage on Perception checks in the dark',
	'Advantage on checks to resist the Terrified Debuff',
	'Immune to the Woozy Debuff',
	'Immune to the Queasy Debuff',
	'Ignores difficult terrain',
	'+1 Damage Resistance against melee attacks',
	'Gain 1 AI Favor the first time each floor you roll a Critical Fail',
	'Once per scene, reroll one failed Evade',
	'Your first attack each combat has Advantage',
	'You can breathe underwater',
];

/** Skills an item might grant Ranks in (Core Rulebook Skills chapter). */
export const SKILL_NAMES = [
	'Acute Ears', 'Aiming', 'Alchemy', 'Ambush', 'Animal Handling', 'Arcane', 'Backfire', 'Balance', 'Calligraphy', 'Cartography',
	'Cat-Like Reflexes', 'Climbing', 'Cooking', 'Deception', 'Detect Lies', 'Detect Trap', 'Determine Value', 'Diplomacy', 'Dodge',
	'Driving', 'Dumpster Diving', 'Endurance', 'Engineering', 'Escape Artist', 'Explosives Handling', 'Find Trap', 'First Aid',
	'Hide in Shadows', 'Intimidate', 'Investigation', 'Iron Stomach', 'Jumping', 'Leadership', 'Lockpicking', 'Lore', 'Negotiation',
	'Pathfinder', 'Perception', 'Performance', 'Persuasion', 'Regeneration', 'Repair', 'Riding', 'Ropework', 'Running', 'Salvage',
	'Shield Block', 'Sleight of Hand', 'Stealth', 'Swimming', 'Club', 'Dagger', 'Axe', 'Pugilism', 'Bow', 'Slingshot', 'Javelin',
	'Quarterstaff', 'Unarmed Combat', 'Dirty Fighting',
];

/** Passive Skills (the Core Rulebook marks these Passive), for Table 39's "A Passive Skill at Rank equal to the Floor". */
export const PASSIVE_SKILLS = [
	'Acute Ears', 'Aiming', 'Attack of Opportunity', 'Catcher', 'Character Actor', 'Choke Out', 'Determine Value', 'Dirty Fighting',
	'Dodge', 'Double Tap', 'Escape Plan', 'Find Crawler', 'Find Trap', 'Iron Punch', 'Pathfinder', 'Powerful Strike', 'Regeneration',
	'Skullcracker', 'Smush', 'Toss', 'Zone of Control',
];

/** Spells, for inherent Spells, scrolls and spellbooks. Heal is left out: every crawler starts with it, at
 * Rank 1 maximum (Core Rulebook p. 206). */
export const SPELL_NAMES = [
	'Air Buddy', 'Bang Bro', 'Clockwork Triplicate', 'Confusing Fog', 'Dirt Clod', 'Drain Life', 'Earworm', 'Fear', 'Fireball',
	'Fire Fingers', 'Frost Scar', 'Grand Illusion', 'Heal Critter', 'Heal Others', 'Heal Self', 'Hole', 'Holy Aura',
	'Ice Blast', 'Icicles', 'Lightning Bolt', 'Magic Missile', 'Mind Tickle', 'Minion Army', 'Oakhide', 'Ping', 'Protective Shell',
	'Puddle Jumper', 'Rootfoot', 'Second Chance', 'Shield', 'Shock Treatment', 'Solsplash', 'Thunderlash', 'Torch', 'Tripper',
	'Turn Undead', 'Twinkle Toes', 'Wall of Fire', 'Water Breathing', 'Web', 'Wisp Armor',
];

// ---- Box contents -------------------------------------------------------------------------

export interface Consumable {
	name: string;
	text: string;
	/** Fixed count, or dice like 1d6. */
	quantity: number | string;
}

/** Consumables from each tier's sample loot. */
export const TIER_CONSUMABLES: Record<Tier, Consumable[]> = {
	bronze: [
		{ name: 'Healing Potion', text: 'Heals 5 Health Bar slots.', quantity: 1 },
		{ name: 'Mana Potion', text: 'Full restore.', quantity: 1 },
		{ name: 'Bandages', text: 'Spend an Action to remove the Blood Trail Debuff.', quantity: '1d6' },
		{ name: 'Stick of Basic Dynamite', text: '1d6 Bludgeoning damage, 0ft Blast radius +5ft Splash.', quantity: 1 },
		{ name: 'Torches', text: 'Bright light for 20 feet and dim light for another 20 feet. Burns out in about an hour.', quantity: 10 },
	],
	silver: [
		{ name: 'Good Healing Potion', text: 'Heals 6 Health Bar slots.', quantity: 1 },
		{ name: 'Heal Pet Potion', text: 'Heals 5 Health Bar slots.', quantity: 1 },
		{ name: 'Poison Antidote', text: 'Ends the Poisoned Debuff.', quantity: 2 },
		{ name: 'Crawler Biscuits', text: '', quantity: 100 },
		{ name: 'Magic Paper', text: 'For Scroll-writing.', quantity: 1 },
		{ name: 'Stick of Good Goblin Dynamite', text: '2d6 Bludgeoning damage, 5ft Blast radius +5ft Splash.', quantity: 1 },
	],
	gold: [
		{ name: 'Gold Standard Healing Potion', text: 'Heals 7 Health Bar slots and mends one Minor Injury.', quantity: 1 },
		{ name: 'Magic Paper', text: 'For Scroll-writing.', quantity: 3 },
		{ name: 'Scroll of Upgrade', text: "Upgrades a crawler's signature weapon.", quantity: 1 },
		{ name: 'Crafting Table', text: 'A Crafting, Sapper, Engineer, Alchemy, or Metal Working Table for a personal space.', quantity: 1 },
	],
	platinum: [
		{ name: 'Supreme Healing Potion', text: 'Heals 8 Health Bar slots and mends one Minor or Major Injury; or deals 8d8 Holy damage to an undead Mob.', quantity: 1 },
		{ name: 'Good Mana Refill Potion', text: 'Restores 15 Mana per round for 10 rounds.', quantity: 1 },
		{ name: 'Scratcher Ticket', text: 'Scratch it as an Action and see what happens.', quantity: 1 },
		{ name: 'Crafting Table Upgrade Coupon', text: '', quantity: 1 },
		{ name: 'Personal Space Coupon', text: 'Trade it with a Bopca to add a room to your personal space.', quantity: 1 },
		{ name: 'Scroll of Upgrade', text: "Upgrades a crawler's signature weapon.", quantity: 1 },
	],
	legendary: [
		{ name: 'Heal Severe Injury Potion', text: 'Heals 9 Health Bar slots and mends all Injuries.', quantity: 1 },
		{ name: 'Crafting Table Upgrade Coupon', text: '', quantity: 2 },
		{ name: 'Personal Space Coupon', text: 'Trade it with a Bopca to add a room to your personal space.', quantity: 1 },
	],
	celestial: [
		{ name: 'Heal Severe Injury Potion', text: 'Heals 9 Health Bar slots and mends all Injuries.', quantity: 2 },
		{ name: 'Divine Trinket', text: 'Does something weird in the presence of a deity. The GM decides what.', quantity: 1 },
	],
};

/** Skill Ranks a permanent Skill potion adds (Celestial potions max the Skill out, at 15). */
export const SKILL_POTION_RANKS: Record<Tier, number | null> = { bronze: null, silver: 1, gold: 2, platinum: 3, legendary: 5, celestial: 15 };

/** A themed extra for some box types, drawn from what the Atlas says they hold. */
export const BOX_TYPE_EXTRAS: Partial<Record<(typeof BOX_TYPES)[number], Consumable[]>> = {
	Goblin: [
		{ name: 'Stick of Basic Dynamite', text: '1d6 Bludgeoning damage, 0ft Blast radius +5ft Splash.', quantity: '1d4' },
		{ name: 'Stick of Good Goblin Dynamite', text: '2d6 Bludgeoning damage, 5ft Blast radius +5ft Splash.', quantity: 1 },
	],
	Pet: [
		{ name: 'Pet Biscuits', text: '', quantity: 10 },
		{ name: 'Scroll of Heal Critter', text: 'One shot, no Mana casting.', quantity: 1 },
	],
	"Survivor's": [{ name: 'Healing Potion', text: 'Heals 5 Health Bar slots.', quantity: '1d3' }],
	'Lucky Bastard': [
		{ name: 'Gambling Chips', text: '', quantity: '2d6' },
		{ name: 'Scratcher Ticket', text: 'Scratch it as an Action and see what happens.', quantity: 1 },
	],
	'Lucky Bitch': [{ name: 'Scratcher Ticket', text: 'Scratch it as an Action and see what happens.', quantity: 1 }],
	"Mechanic's": [
		{ name: 'Crafting Parts', text: 'A bag of bolts, wire and mystery gears.', quantity: 1 },
		{ name: 'Toolkit', text: 'Advantage on Repair checks with it.', quantity: 1 },
	],
	Looter: [{ name: 'Misc. Junk', text: 'Sells to any Bopca.', quantity: '2d6' }],
	"Assassin's": [{ name: 'Vial of Poison', text: 'Coat a blade: its next hit gives the Poisoned Debuff.', quantity: 1 }],
	Savage: [{ name: 'Tracking Flare', text: 'Marks a crawler on your minimap for one hour.', quantity: 1 }],
	Asshole: [{ name: 'Whoopee Cushion of Despair', text: 'It does exactly what you think. Loudly.', quantity: 1 }],
};
