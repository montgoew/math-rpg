import {
  createFact,
  Fact,
  FactMastery,
  FactStats,
  masteryFeedback,
  selectWeightedFact,
  updateFactStats,
} from "@/app/lib/facts";
import {
  STARTING_HERO,
  STARTING_MONSTER,
  type CharacterImage,
} from "@/app/lib/characters";

export type Combatant = {
  id: string;
  name: string;
  image: CharacterImage;
  hp: number;
  maxHp: number;
};

export type Hero = Combatant;

export type Monster = Combatant & {
  rank: number;
  attack: number;
};

export type Question = {
  left: number;
  right: number;
  answer: number;
  fact: Fact;
  startedAt: number;
};

export type HitQuality = "critical" | "normal" | "glancing" | "miss";
export type BattleAction = "attack" | "heal";

export type GameStatus = "playing" | "defeated";

export type BattleMessage = {
  text: string;
  tone: "neutral" | "good" | "bad";
};

export type GameState = {
  hero: Hero;
  monster: Monster;
  monsterRank: number;
  question: Question;
  xp: number;
  level: number;
  healCharges: number;
  maxHealCharges: number;
  healRechargeProgress: number;
  status: GameStatus;
  message: BattleMessage;
  masteryMessage: FactMastery | null;
};

export type AnswerResult = {
  action: BattleAction;
  isCorrect: boolean;
  quality: HitQuality;
  damage: number;
  healing: number;
  monsterDamage: number;
  masteryMessage: FactMastery;
  stats: FactStats;
};

const XP_PER_LEVEL = 30;
const MAX_HEAL_CHARGES = 3;
const HEAL_RECHARGE_GOAL = 3;

export function createInitialGame(stats: FactStats, now: number): GameState {
  return {
    hero: {
      id: STARTING_HERO.id,
      name: STARTING_HERO.name,
      image: STARTING_HERO.image,
      hp: STARTING_HERO.maxHp,
      maxHp: STARTING_HERO.maxHp,
    },
    monster: createMonster(1),
    monsterRank: 1,
    question: createOpeningQuestion(now),
    xp: 0,
    level: 1,
    healCharges: MAX_HEAL_CHARGES,
    maxHealCharges: MAX_HEAL_CHARGES,
    healRechargeProgress: 0,
    status: "playing",
    message: {
      text: "Solve the fact to strike first.",
      tone: "neutral",
    },
    masteryMessage: masteryFeedback(stats, createFact(2, 3)),
  };
}

export function submitAnswer(
  state: GameState,
  stats: FactStats,
  action: BattleAction,
  submittedAnswer: number,
  now: number,
): { game: GameState; stats: FactStats } {
  if (state.status === "defeated") {
    return { game: state, stats };
  }

  if (action === "heal" && state.healCharges <= 0) {
    return {
      game: {
        ...state,
        message: {
          text: "Heal needs a little more charge. Use your sword for now.",
          tone: "neutral",
        },
      },
      stats,
    };
  }

  const result = scoreAnswer(state, stats, action, submittedAnswer, now);
  const monsterHpAfterHit = Math.max(0, state.monster.hp - result.damage);
  const heroHpAfterHeal = Math.min(
    state.hero.maxHp,
    state.hero.hp + result.healing,
  );
  const healChargesAfterAction =
    action === "heal"
      ? Math.max(0, state.healCharges - 1)
      : state.healCharges;
  const healRechargeProgressAfterAction =
    action === "heal" ? 0 : state.healRechargeProgress;

  if (action === "attack" && monsterHpAfterHit === 0) {
    const nextRank = state.monsterRank + 1;
    const nextXp = state.xp + xpForMonster(state.monsterRank);
    const nextLevel = levelFromXp(nextXp);

    return {
      game: {
        ...state,
        hero: {
          ...state.hero,
          hp: heroHpAfterHeal,
        },
        monster: createMonster(nextRank),
        monsterRank: nextRank,
        question: createQuestion(result.stats, now),
        xp: nextXp,
        level: nextLevel,
        healCharges: Math.min(
          state.maxHealCharges,
          healChargesAfterAction + 1,
        ),
        healRechargeProgress: 0,
        message: {
          text: `${state.monster.name} is defeated! A tougher monster appears.`,
          tone: "good",
        },
        masteryMessage: result.masteryMessage,
      },
      stats: result.stats,
    };
  }

  const heroHpAfterAttack = Math.max(
    0,
    heroHpAfterHeal - result.monsterDamage,
  );
  const heroDefeated = heroHpAfterAttack === 0;
  const nextHealRechargeProgress =
    action === "attack" && state.healCharges < state.maxHealCharges
      ? healRechargeProgressAfterAction + 1
      : healRechargeProgressAfterAction;
  const rechargedHeal = nextHealRechargeProgress >= HEAL_RECHARGE_GOAL;
  const nextHealCharges = rechargedHeal
    ? Math.min(state.maxHealCharges, healChargesAfterAction + 1)
    : healChargesAfterAction;

  return {
    game: {
      ...state,
      hero: {
        ...state.hero,
        hp: heroHpAfterAttack,
      },
      monster: {
        ...state.monster,
        hp: monsterHpAfterHit,
      },
      question: heroDefeated ? state.question : createQuestion(result.stats, now),
      healCharges: nextHealCharges,
      healRechargeProgress: rechargedHeal ? 0 : nextHealRechargeProgress,
      status: heroDefeated ? "defeated" : "playing",
      message: buildMessage(state, result, heroDefeated),
      masteryMessage: result.masteryMessage,
    },
    stats: result.stats,
  };
}

export function hpPercent(combatant: Combatant): number {
  if (combatant.maxHp <= 0) {
    return 0;
  }

  return Math.round((combatant.hp / combatant.maxHp) * 100);
}

export function getQuestionText(question: Question): string {
  return `${question.left} x ${question.right}`;
}

function scoreAnswer(
  state: GameState,
  stats: FactStats,
  action: BattleAction,
  submittedAnswer: number,
  now: number,
): AnswerResult {
  const isCorrect = submittedAnswer === state.question.answer;
  const quality = isCorrect
    ? hitQualityForElapsed(now - state.question.startedAt)
    : "miss";
  const responseTime = now - state.question.startedAt;
  const nextStats = updateFactStats(
    stats,
    state.question.fact,
    isCorrect,
    responseTime,
    now,
  );

  const damage = damageForHit(quality, state.level);
  const healing = healingForHit(quality, state.level);

  return {
    action,
    isCorrect,
    quality,
    damage: action === "attack" ? damage : 0,
    healing: action === "heal" ? healing : 0,
    monsterDamage: state.monster.attack,
    masteryMessage: masteryFeedback(nextStats, state.question.fact),
    stats: nextStats,
  };
}

function hitQualityForElapsed(elapsedMs: number): HitQuality {
  if (elapsedMs < 2_000) {
    return "critical";
  }

  if (elapsedMs < 5_000) {
    return "normal";
  }

  return "glancing";
}

function damageForHit(quality: HitQuality, level: number): number {
  const levelBonus = Math.max(0, level - 1) * 2;

  if (quality === "critical") {
    return 18 + levelBonus;
  }

  if (quality === "normal") {
    return 12 + levelBonus;
  }

  if (quality === "glancing") {
    return 7 + levelBonus;
  }

  return 0;
}

function healingForHit(quality: HitQuality, level: number): number {
  const levelBonus = Math.max(0, level - 1) * 2;

  if (quality === "critical") {
    return 28 + levelBonus;
  }

  if (quality === "normal") {
    return 22 + levelBonus;
  }

  if (quality === "glancing") {
    return 14 + levelBonus;
  }

  return 0;
}

function buildMessage(
  state: GameState,
  result: AnswerResult,
  heroDefeated: boolean,
): BattleMessage {
  if (heroDefeated) {
    return {
      text: `${state.monster.name} hits for ${result.monsterDamage}. The hero falls!`,
      tone: "bad",
    };
  }

  if (!result.isCorrect) {
    return {
      text: `Miss! The answer was ${state.question.answer}. ${state.monster.name} hits back for ${result.monsterDamage}.`,
      tone: "bad",
    };
  }

  if (result.action === "heal") {
    return {
      text: `${labelForHit(result.quality)} heals ${result.healing} HP. ${state.monster.name} still hits for ${result.monsterDamage}.`,
      tone: "good",
    };
  }

  return {
    text: `${labelForHit(result.quality)} for ${result.damage}! ${state.monster.name} hits back for ${result.monsterDamage}.`,
    tone: "good",
  };
}

function labelForHit(quality: HitQuality): string {
  if (quality === "critical") {
    return "Critical hit";
  }

  if (quality === "normal") {
    return "Good hit";
  }

  return "Glancing hit";
}

function createMonster(rank: number): Monster {
  const maxHp = STARTING_MONSTER.baseHp + rank * STARTING_MONSTER.hpPerRank;

  return {
    id: STARTING_MONSTER.id,
    name: `${STARTING_MONSTER.name} ${rank}`,
    image: STARTING_MONSTER.image,
    hp: maxHp,
    maxHp,
    rank,
    attack:
      STARTING_MONSTER.baseAttack +
      Math.floor(rank / 3) * STARTING_MONSTER.attackPerThreeRanks,
  };
}

function createQuestion(stats: FactStats, now: number): Question {
  const fact = selectWeightedFact(stats, now);

  return {
    left: fact.left,
    right: fact.right,
    answer: fact.answer,
    fact,
    startedAt: now,
  };
}

function createOpeningQuestion(now: number): Question {
  const fact = createFact(2, 3);

  return {
    left: fact.left,
    right: fact.right,
    answer: fact.answer,
    fact,
    startedAt: now,
  };
}

function xpForMonster(rank: number): number {
  return 12 + rank * 4;
}

function levelFromXp(xp: number): number {
  return Math.floor(xp / XP_PER_LEVEL) + 1;
}
