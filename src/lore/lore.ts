import type { ArenaId, BossId, EnemyKind } from '../config/balance';

/** Everything the game says about its world. Nothing here affects play. */

export const HERO = {
  name: 'Kuro',
  role: 'The bell-ringer\'s dog, Low Vesper',
  bio: [
    'Cream, fluffy and never once at fault. Whatever Kuro picks up, he yawns straight back out, bullets included. He maintains that every bad bounce was on purpose.',
    'He was left to guard the Evening Bell for a single afternoon. He napped, he yawned, and he would rather not discuss the rest.',
  ],
} as const;

export const STORY: readonly string[] = [
  'In the town of Low Vesper, the dead were never any trouble. Each dusk the Evening Bell rang once, and everyone under the grass took the hint and stayed there.',
  'Then Kuro noticed that the bell\'s clapper looked a great deal like a bone. He buried it somewhere safe, and forgot where.',
  'That night the bell swung without a sound. The dead sat up, waited politely, and climbed out to ask what was going on.',
  'Now he is shut in the Echo Yard with all of them. Its walls are cast from old bell metal, so whatever you send out comes straight back. It is a terrible place to yawn bullets. It is also the last place he remembers digging.',
];

export const ENEMY_LORE: Record<EnemyKind, { readonly name: string; readonly bio: string }> = {
  basic: { name: 'Lodger', bio: 'Paid for eternal rest and would like a word with the manager. Slow, patient and always walking straight at you.' },
  fast: { name: 'Latecomer', bio: 'Missed the last cart home in life and has been running for it ever since. Fragile, but quick.' },
  tank: { name: 'Pallbearer', bio: 'Carried half the town up the hill and never set anything down gently. Takes a great deal of convincing.' },
  ranged: { name: 'Heckler', bio: 'Sat at the back of every town meeting. Death has given them something to throw. Watch for the white glow before the shot.' },
};

export const ARENA_LORE: Record<ArenaId, { readonly name: string; readonly travel: string; readonly bio: string }> = {
  yard: {
    name: 'The Echo Yard', travel: 'Back where it started. Somebody has tidied up.',
    bio: 'Low Vesper\'s cemetery, walled with old bell metal. The great bell hangs in the middle, silent and slightly embarrassed.',
  },
  ship: {
    name: 'The Unpaid Debt', travel: 'Somebody sold the clapper to a ship. The ship has already sailed.',
    bio: 'A pirate ship crewed by men who drowned owing each other money. The deck is all brass and hard oak, and nothing you fire at it stays fired.',
  },
  snow: {
    name: 'The Last Noel', travel: 'The trail goes south. All the way south. They have a tree.',
    bio: 'An Antarctic outpost where it has been Christmas Eve for sixty years. The penguins put the lights up and nobody has dared to take them down.',
  },
};

export interface BossLore {
  readonly name: string;
  readonly title: string;
  readonly bio: string;
  /** Shown as it arrives. */
  readonly intro: string;
}

export const BOSS_LORE: Record<BossId, BossLore> = {
  warden: {
    name: 'The Warden', title: 'Keeper of the cemetery gate',
    bio: 'Forty years at the gate and not one escape, until Kuro. Charges in straight lines because he has never had to turn a corner. If he hits a wall, he needs a moment.',
    intro: 'Nobody leaves. Nobody. Sit down.',
  },
  lamplighter: {
    name: 'The Last Lamplighter', title: 'Still on her rounds',
    bio: 'She kept every street in Low Vesper lit, and she sees no reason to stop now. Her lamps burst when they are full, so do not stand under one.',
    intro: 'Mind the glass, dear.',
  },
  spadeworth: {
    name: 'Old Spadeworth', title: 'Gravedigger, retired, twice',
    bio: 'Dug every grave in town and knows all the short cuts between them. When he goes under, keep walking. He is dizzy for a moment after he comes up.',
    intro: 'I measured you up already.',
  },
  crowned: {
    name: 'The Crowned Warden', title: 'Self-promoted',
    bio: 'The Warden found a crown in lost property and has been unbearable ever since. Everything he did before, he now does faster and twice.',
    intro: 'Kneel. It is in the new rules.',
  },
  choirmaster: {
    name: 'The Drowned Choirmaster', title: 'Conductor of the flooded crypt',
    bio: 'The crypt flooded during rehearsal and he would not let anyone stop. His verses close in from all sides, but there is always one rest in the music. Stand in it.',
    intro: 'From the top. With feeling.',
  },
  magistrate: {
    name: 'The Hollow Magistrate', title: 'Presiding over nothing',
    bio: 'There is nobody inside the robes, which has not slowed the paperwork. He has already found Kuro guilty. His rulings fall across the whole yard, walls or no walls.',
    intro: 'Guilty. Now, the charges.',
  },
};

export type Cue =
  | 'start' | ArenaId | 'ownHit' | 'lowHealth' | 'waveClear' | 'miniDown' | 'majorDown' | 'dodge' | 'legendary' | 'chest' | 'revive' | 'timeStop';

/** Kuro's one-liners. */
export const LINES: Record<Cue, readonly string[]> = {
  start: ['Right. Nobody panic. Especially me.', 'It is in here somewhere. Probably.', 'Evening, all. Sit. Stay.'],
  yard: ['Home again. Mostly dead, but home.', 'I never thought I would miss this place.'],
  ship: ['So many planks. So much to sniff.', 'Permission to come aboard? No? Too late.'],
  snow: ['Why does everyone get a present except me?', 'Ice bounces. Of course it does.'],
  ownHit: ['I meant to do that.', 'That one was a warning. To me.', 'Whose side are you on?', 'Ow. Good yawn, though.', 'We talked about this, bullet.'],
  lowHealth: ['I have had worse. I have not, actually.', 'Still upright. Mostly.', 'This is fine. Is this fine?'],
  waveClear: ['Lovely. Stay down this time.', 'And that is why we knock.', 'Quick breather. Very quick.', 'Has anyone seen a clapper? Bone-shaped?'],
  miniDown: ['Lost property is that way.', 'Who is a good boy? Correct.', 'Rest now. I mean it.'],
  majorDown: ['The bell is going to hear about this.', 'And he had such lovely manners.', 'Somebody owes me a biscuit.'],
  dodge: ['Missed me.', 'I can hear you coming.'],
  legendary: ['Oh, that is coming home with me.', 'I am never dropping this. Never.'],
  chest: ['Ooh. Lost property.', 'Mine now. I licked it.'],
  revive: ['Not until I get my walk.'],
  timeStop: ['Everybody stay. Good.'],
};

export const LAST_WORDS: readonly string[] = [
  'Kuro would like it noted that the wall started it.',
  'Kuro is only napping. The irony is not lost on him.',
  'The bell stays quiet. For now.',
  'Somewhere in the yard, a clapper is laughing.',
];
