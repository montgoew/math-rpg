export type CharacterImage = {
  src: string;
  alt: string;
  width: number;
  height: number;
};

export type Hero = {
  id: string;
  name: string;
  image: CharacterImage;
  maxHp: number;
};

export type Monster = {
  id: string;
  name: string;
  image: CharacterImage;
  baseHp: number;
  hpPerRank: number;
  baseAttack: number;
  attackPerThreeRanks: number;
};

export const HEROES = {
  jessica: {
    id: "jessica",
    name: "Jessica",
    image: {
      src: "/heroes/jessica.png",
      alt: "Jessica the math hero",
      width: 1122,
      height: 1402,
    },
    maxHp: 60,
  },
} satisfies Record<string, Hero>;

export const MONSTERS = {
  timesWasp: {
    id: "times-wasp",
    name: "Times Wasp",
    image: {
      src: "/monsters/timeswasp.png",
      alt: "Times Wasp monster",
      width: 1330,
      height: 1182,
    },
    baseHp: 24,
    hpPerRank: 10,
    baseAttack: 3,
    attackPerThreeRanks: 1,
  },
} satisfies Record<string, Monster>;

export const STARTING_HERO = HEROES.jessica;
export const STARTING_MONSTER = MONSTERS.timesWasp;
