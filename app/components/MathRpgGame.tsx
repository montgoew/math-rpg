"use client";

import Image from "next/image";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  formatFact,
  getWeakestFacts,
  loadFactStats,
  saveFactStats,
} from "@/app/lib/facts";
import {
  createInitialGame,
  getQuestionText,
  hpPercent,
  submitAnswer,
} from "@/app/lib/game";
import type { CharacterImage } from "@/app/lib/characters";
import type { FactStats } from "@/app/lib/facts";
import type { BattleAction, GameState } from "@/app/lib/game";

export function MathRpgGame() {
  const [stats, setStats] = useState<FactStats>(() => loadFactStats());
  const [game, setGame] = useState<GameState>(() =>
    createInitialGame(stats, Date.now()),
  );
  const [answer, setAnswer] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    saveFactStats(stats);
  }, [stats]);

  useEffect(() => {
    if (game.status === "playing") {
      inputRef.current?.focus();
    }
  }, [game.question, game.status]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (game.status === "defeated") {
      return;
    }

    const action = actionFromSubmitter(
      (event.nativeEvent as SubmitEvent).submitter,
    );
    const submittedAnswer = Number(answer);

    if (!Number.isInteger(submittedAnswer)) {
      return;
    }

    const result = submitAnswer(game, stats, action, submittedAnswer, Date.now());

    setGame(result.game);
    setStats(result.stats);
    setAnswer("");
  }

  function handleRestart() {
    setGame(createInitialGame(stats, Date.now()));
    setAnswer("");
  }

  const weakestFacts = getWeakestFacts(stats, game.question.startedAt, 5);
  const messageClass =
    game.message.tone === "good"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : game.message.tone === "bad"
        ? "border-rose-200 bg-rose-50 text-rose-900"
        : "border-amber-200 bg-amber-50 text-amber-950";

  return (
    <main className="min-h-dvh bg-[#f7f3e8] px-4 py-6 text-slate-950 sm:px-6 lg:px-8">
      <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <header className="flex flex-col gap-3 border-b-4 border-slate-900 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.18em] text-emerald-700">
              Math RPG
            </p>
            <h1 className="text-3xl font-black sm:text-5xl">
              Multiplication Quest
            </h1>
          </div>
          <div className="flex gap-3 text-sm font-bold">
            <StatPill label="Level" value={game.level} />
            <StatPill label="XP" value={game.xp} />
            <StatPill
              label="Heals"
              value={`${game.healCharges}/${game.maxHealCharges}`}
            />
          </div>
        </header>

        <div className="grid gap-5 lg:grid-cols-2">
          <CombatantPanel
            title="Hero"
            name={game.hero.name}
            image={game.hero.image}
            hp={game.hero.hp}
            maxHp={game.hero.maxHp}
            percent={hpPercent(game.hero)}
            barColor="bg-emerald-500"
          />

          <CombatantPanel
            title="Monster"
            name={game.monster.name}
            image={game.monster.image}
            hp={game.monster.hp}
            maxHp={game.monster.maxHp}
            percent={hpPercent(game.monster)}
            barColor="bg-rose-500"
          />
        </div>

        <div className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
          <section className="mx-auto flex min-h-[340px] w-full max-w-2xl flex-col justify-between rounded-lg border-4 border-slate-900 bg-white p-5 shadow-[8px_8px_0_#111827]">
            <div className="space-y-4">
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-slate-500">
                  Current Fact
                </p>
                <p
                  className="mt-2 text-center text-6xl font-black"
                  aria-label={`Question: ${getQuestionText(game.question)}`}
                >
                  {getQuestionText(game.question)}
                </p>
              </div>

              <p
                className={`rounded-md border-2 px-4 py-3 text-center text-base font-bold ${messageClass}`}
                role="status"
                aria-live="polite"
              >
                {game.message.text}
              </p>
              {game.masteryMessage ? (
                <p className="rounded-md border-2 border-slate-200 bg-slate-50 px-4 py-2 text-center text-sm font-black text-slate-700">
                  {game.masteryMessage}
                </p>
              ) : null}
            </div>

            {game.status === "defeated" ? (
              <button
                type="button"
                onClick={handleRestart}
                className="mt-6 rounded-md border-2 border-slate-900 bg-emerald-500 px-5 py-3 text-lg font-black text-slate-950 shadow-[4px_4px_0_#111827] hover:bg-emerald-400 focus:outline-none focus:ring-4 focus:ring-emerald-300"
              >
                Restart Quest
              </button>
            ) : (
              <form onSubmit={handleSubmit} className="mt-6 space-y-3">
                <label
                  htmlFor="answer"
                  className="block text-sm font-bold uppercase tracking-[0.16em] text-slate-600"
                >
                  Your Answer
                </label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    ref={inputRef}
                    id="answer"
                    name="answer"
                    type="number"
                    min="0"
                    inputMode="numeric"
                    required
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    className="min-h-14 flex-1 rounded-md border-2 border-slate-900 bg-white px-4 text-2xl font-black outline-none focus:ring-4 focus:ring-amber-300"
                  />
                  <button
                    type="submit"
                    name="action"
                    value="attack"
                    className="min-h-14 rounded-md border-2 border-slate-900 bg-amber-300 px-6 text-lg font-black text-slate-950 shadow-[4px_4px_0_#111827] hover:bg-amber-200 focus:outline-none focus:ring-4 focus:ring-amber-300"
                  >
                    Strike
                  </button>
                  <button
                    type="submit"
                    name="action"
                    value="heal"
                    disabled={game.healCharges === 0}
                    className="min-h-14 rounded-md border-2 border-slate-900 bg-emerald-400 px-6 text-lg font-black text-slate-950 shadow-[4px_4px_0_#111827] hover:bg-emerald-300 focus:outline-none focus:ring-4 focus:ring-emerald-300 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                  >
                    Heal
                  </button>
                </div>
                {game.healCharges === 0 ? (
                  <p className="text-sm font-bold text-slate-600">
                    Heal recharges after{" "}
                    {Math.max(0, 3 - game.healRechargeProgress)} sword strikes.
                  </p>
                ) : null}
              </form>
            )}
          </section>

          <FactsPanel facts={weakestFacts} />
        </div>
      </section>
    </main>
  );
}

type StatPillProps = {
  label: string;
  value: number | string;
};

function StatPill({ label, value }: StatPillProps) {
  return (
    <div className="rounded-md border-2 border-slate-900 bg-white px-4 py-2 shadow-[3px_3px_0_#111827]">
      <span className="text-slate-500">{label}: </span>
      <span>{value}</span>
    </div>
  );
}

type FactsPanelProps = {
  facts: ReturnType<typeof getWeakestFacts>;
};

function FactsPanel({ facts }: FactsPanelProps) {
  return (
    <section className="rounded-lg border-4 border-slate-900 bg-white p-5 shadow-[8px_8px_0_#111827]">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-slate-500">
        Facts to Practice
      </p>
      <ol className="mt-4 space-y-3">
        {facts.map(({ fact, stat }) => (
          <li
            key={fact.id}
            className="rounded-md border-2 border-slate-200 bg-[#f7f3e8] px-3 py-2"
          >
            <div className="flex items-center justify-between gap-3 font-black">
              <span>{formatFact(fact)}</span>
              <span>{stat.correct}/{stat.attempts}</span>
            </div>
            <p className="mt-1 text-sm font-bold text-slate-600">
              Misses {stat.recentMisses} · Avg{" "}
              {stat.averageResponseTime > 0
                ? `${(stat.averageResponseTime / 1_000).toFixed(1)}s`
                : "new"}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

type CombatantPanelProps = {
  title: string;
  name: string;
  image: CharacterImage;
  hp: number;
  maxHp: number;
  percent: number;
  barColor: string;
};

function CombatantPanel({
  title,
  name,
  image,
  hp,
  maxHp,
  percent,
  barColor,
}: CombatantPanelProps) {
  return (
    <section className="rounded-lg border-4 border-slate-900 bg-white p-5 shadow-[8px_8px_0_#111827]">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-slate-500">
        {title}
      </p>
      <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row">
        <CharacterPortrait image={image} name={name} />
        <h2 className="text-center text-2xl font-black sm:text-left">{name}</h2>
      </div>
      <div className="mt-5" aria-label={`${name} hit points`}>
        <div className="mb-2 flex items-center justify-between text-sm font-bold">
          <span>HP</span>
          <span>
            {hp} / {maxHp}
          </span>
        </div>
        <div className="h-5 overflow-hidden rounded-full border-2 border-slate-900 bg-slate-200">
          <div
            className={`h-full ${barColor}`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    </section>
  );
}

type CharacterPortraitProps = {
  image: CharacterImage;
  name: string;
};

function CharacterPortrait({ image, name }: CharacterPortraitProps) {
  const [imageFailed, setImageFailed] = useState(false);

  if (imageFailed) {
    return (
      <div className="flex h-36 w-36 items-center justify-center rounded-md border-2 border-slate-900 bg-[#f7f3e8] p-3 text-center text-xl font-black">
        {name}
      </div>
    );
  }

  return (
    <div className="flex h-40 w-full max-w-48 items-end justify-center sm:h-44 sm:w-44">
      <Image
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        priority
        sizes="(max-width: 640px) 11rem, 12rem"
        className="max-h-full w-auto object-contain"
        onError={() => setImageFailed(true)}
      />
    </div>
  );
}

function actionFromSubmitter(
  submitter: SubmitEvent["submitter"],
): BattleAction {
  if (submitter instanceof HTMLButtonElement && submitter.value === "heal") {
    return "heal";
  }

  return "attack";
}
