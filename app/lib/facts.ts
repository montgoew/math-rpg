export type FactId = `${number}x${number}`;

export type Fact = {
  id: FactId;
  left: number;
  right: number;
  answer: number;
};

export type FactStat = {
  attempts: number;
  correct: number;
  recentMisses: number;
  averageResponseTime: number;
  lastPracticed: number | null;
};

export type FactStats = Record<FactId, FactStat>;

export type FactMastery = "Strong fact" | "Needs practice" | "Getting faster";

const MAX_FACTOR = 10;
const STORAGE_VERSION = 1;
export const FACT_STATS_STORAGE_KEY = "math-rpg:fact-stats:v1";

export function createInitialFactStats(): FactStats {
  return Object.fromEntries(
    getAllFacts().map((fact) => [fact.id, createEmptyFactStat()]),
  ) as FactStats;
}

export function getAllFacts(): Fact[] {
  const facts: Fact[] = [];

  for (let left = 0; left <= MAX_FACTOR; left += 1) {
    for (let right = left; right <= MAX_FACTOR; right += 1) {
      facts.push(createFact(left, right));
    }
  }

  return facts;
}

export function createFact(left: number, right: number): Fact {
  const normalized = normalizeFactPair(left, right);

  return {
    id: factId(normalized.left, normalized.right),
    left: normalized.left,
    right: normalized.right,
    answer: normalized.left * normalized.right,
  };
}

export function selectWeightedFact(stats: FactStats, now: number): Fact {
  const weightedFacts = getAllFacts().map((fact) => ({
    fact,
    weight: selectionWeight(stats[fact.id], now),
  }));
  const totalWeight = weightedFacts.reduce(
    (total, weightedFact) => total + weightedFact.weight,
    0,
  );
  let cursor = Math.random() * totalWeight;

  for (const weightedFact of weightedFacts) {
    cursor -= weightedFact.weight;

    if (cursor <= 0) {
      return randomizeFactOrder(weightedFact.fact);
    }
  }

  return randomizeFactOrder(weightedFacts[weightedFacts.length - 1].fact);
}

export function updateFactStats(
  stats: FactStats,
  fact: Fact,
  isCorrect: boolean,
  responseTime: number,
  now: number,
): FactStats {
  const current = stats[fact.id] ?? createEmptyFactStat();
  const attempts = current.attempts + 1;
  const correct = current.correct + (isCorrect ? 1 : 0);
  const averageResponseTime =
    current.attempts === 0
      ? responseTime
      : Math.round(
          (current.averageResponseTime * current.attempts + responseTime) /
            attempts,
        );

  return {
    ...stats,
    [fact.id]: {
      attempts,
      correct,
      recentMisses: isCorrect
        ? Math.max(0, current.recentMisses - 1)
        : Math.min(5, current.recentMisses + 1),
      averageResponseTime,
      lastPracticed: now,
    },
  };
}

export function masteryFeedback(
  stats: FactStats,
  fact: Fact,
): FactMastery {
  const stat = stats[fact.id] ?? createEmptyFactStat();
  const accuracy = stat.attempts === 0 ? 0 : stat.correct / stat.attempts;

  if (stat.attempts >= 5 && accuracy >= 0.85 && stat.recentMisses === 0) {
    return "Strong fact";
  }

  if (stat.attempts >= 3 && accuracy >= 0.6 && stat.averageResponseTime > 3_500) {
    return "Getting faster";
  }

  return "Needs practice";
}

export function getWeakestFacts(stats: FactStats, now: number, limit: number) {
  return getAllFacts()
    .map((fact) => ({
      fact,
      stat: stats[fact.id] ?? createEmptyFactStat(),
      score: weaknessScore(stats[fact.id] ?? createEmptyFactStat(), now),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function loadFactStats(): FactStats {
  if (typeof window === "undefined") {
    return createInitialFactStats();
  }

  const rawStats = window.localStorage.getItem(FACT_STATS_STORAGE_KEY);

  if (!rawStats) {
    return createInitialFactStats();
  }

  try {
    const parsed = JSON.parse(rawStats) as {
      version?: number;
      stats?: Partial<FactStats>;
    };

    if (parsed.version !== STORAGE_VERSION || !parsed.stats) {
      return createInitialFactStats();
    }

    return mergeSavedStats(parsed.stats);
  } catch {
    return createInitialFactStats();
  }
}

export function saveFactStats(stats: FactStats): void {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    FACT_STATS_STORAGE_KEY,
    JSON.stringify({
      version: STORAGE_VERSION,
      stats,
    }),
  );
}

export function formatFact(fact: Fact): string {
  return `${fact.left} x ${fact.right}`;
}

function selectionWeight(stat: FactStat, now: number): number {
  const accuracy = stat.attempts === 0 ? 0 : stat.correct / stat.attempts;
  const slowBonus =
    stat.averageResponseTime > 5_000
      ? 4
      : stat.averageResponseTime > 3_000
        ? 2
        : 0;
  const rareBonus = rarityBonus(stat.lastPracticed, now);
  const mastered =
    stat.attempts >= 5 &&
    accuracy >= 0.85 &&
    stat.recentMisses === 0 &&
    stat.averageResponseTime <= 3_000;
  const baseWeight = mastered ? 0.6 : 1.5;

  return baseWeight + stat.recentMisses * 3 + slowBonus + rareBonus;
}

function weaknessScore(stat: FactStat, now: number): number {
  const accuracy = stat.attempts === 0 ? 0 : stat.correct / stat.attempts;
  const accuracyGap = Math.max(0, 1 - accuracy) * 8;
  const slowScore = Math.min(6, stat.averageResponseTime / 1_000);

  return (
    accuracyGap +
    stat.recentMisses * 4 +
    slowScore +
    rarityBonus(stat.lastPracticed, now)
  );
}

function rarityBonus(lastPracticed: number | null, now: number): number {
  if (lastPracticed === null) {
    return 6;
  }

  const elapsed = now - lastPracticed;

  if (elapsed > 24 * 60 * 60 * 1_000) {
    return 4;
  }

  if (elapsed > 60 * 60 * 1_000) {
    return 2;
  }

  return 0;
}

function mergeSavedStats(savedStats: Partial<FactStats>): FactStats {
  const initialStats = createInitialFactStats();

  for (const fact of getAllFacts()) {
    const savedStat = savedStats[fact.id];

    if (savedStat) {
      initialStats[fact.id] = {
        attempts: numberOrZero(savedStat.attempts),
        correct: numberOrZero(savedStat.correct),
        recentMisses: Math.min(5, numberOrZero(savedStat.recentMisses)),
        averageResponseTime: numberOrZero(savedStat.averageResponseTime),
        lastPracticed:
          typeof savedStat.lastPracticed === "number"
            ? savedStat.lastPracticed
            : null,
      };
    }
  }

  return initialStats;
}

function createEmptyFactStat(): FactStat {
  return {
    attempts: 0,
    correct: 0,
    recentMisses: 0,
    averageResponseTime: 0,
    lastPracticed: null,
  };
}

function normalizeFactPair(left: number, right: number) {
  return left <= right ? { left, right } : { left: right, right: left };
}

function factId(left: number, right: number): FactId {
  return `${left}x${right}`;
}

function randomizeFactOrder(fact: Fact): Fact {
  if (fact.left === fact.right || Math.random() < 0.5) {
    return fact;
  }

  return {
    ...fact,
    left: fact.right,
    right: fact.left,
  };
}

function numberOrZero(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}
