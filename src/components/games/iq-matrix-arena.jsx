import { useEffect, useState } from "react";
const SEQUENCE_PUZZLES = [
    {
        prompt: "Find the next number in this pattern",
        sequence: ["2", "6", "12", "20", "30", "?"],
        options: ["38", "40", "42", "44"],
        answer: "42",
        rule: "Differences increase by +2 each step (+4, +6, +8, +10, +12).",
    },
    {
        prompt: "Identify the missing term",
        sequence: ["3", "5", "9", "17", "33", "?"],
        options: ["49", "57", "65", "66"],
        answer: "65",
        rule: "Each step doubles the previous increment (+2, +4, +8, +16, +32).",
    },
    {
        prompt: "Complete the alternating logic series",
        sequence: ["1", "1", "2", "3", "5", "8", "13", "?"],
        options: ["18", "20", "21", "24"],
        answer: "21",
        rule: "Fibonacci rule: every number equals the sum of the two before it.",
    },
    {
        prompt: "Solve the square-shift sequence",
        sequence: ["1", "4", "9", "16", "25", "36", "?"],
        options: ["45", "49", "52", "64"],
        answer: "49",
        rule: "Perfect squares: 1², 2², 3², 4², 5², 6², 7² = 49.",
    },
    {
        prompt: "Find the rule across alternating pairs",
        sequence: ["10", "20", "18", "36", "34", "68", "?"],
        options: ["64", "66", "70", "136"],
        answer: "66",
        rule: "Alternating rule: ×2, then −2, repeating cleanly.",
    },
    {
        prompt: "Spot the prime-gap progression",
        sequence: ["4", "6", "9", "14", "21", "32", "?"],
        options: ["41", "43", "45", "47"],
        answer: "45",
        rule: "Add successive primes (+2, +3, +5, +7, +11, +13).",
    },
    {
        prompt: "Complete the cube-minus-one pattern",
        sequence: ["0", "7", "26", "63", "124", "?"],
        options: ["199", "215", "216", "225"],
        answer: "215",
        rule: "n³ − 1 for n = 1..6: 6³ − 1 = 216 − 1 = 215.",
    },
    {
        prompt: "Decode the multiplier & offset rule",
        sequence: ["2", "5", "11", "23", "47", "?"],
        options: ["91", "93", "95", "97"],
        answer: "95",
        rule: "Double and add 1 each step (47 × 2 + 1 = 95).",
    },
];
function generateTargets(gridSize, count, seed) {
    const total = gridSize * gridSize;
    const picked = new Set();
    let x = (seed * 9301 + 49297) % 233280;
    let guard = 0;
    while (picked.size < count && guard < 200) {
        x = (x * 9301 + 49297) % 233280;
        picked.add(x % total);
        guard += 1;
    }
    return Array.from(picked);
}
export function IQMatrixArena() {
    const [mode, setMode] = useState("memory");
    // Mode 1: Visual Memory Grid State
    const [level, setLevel] = useState(1);
    const [gridPhase, setGridPhase] = useState("ready");
    const [targets, setTargets] = useState([2, 5, 10, 13]);
    const [selected, setSelected] = useState([]);
    const [wrongTile, setWrongTile] = useState(null);
    const [iqScore, setIqScore] = useState(100);
    const [streak, setStreak] = useState(0);
    // Mode 2: Logic Sequence State
    const [seqIdx, setSeqIdx] = useState(0);
    const [seqChoice, setSeqChoice] = useState(null);
    const [logicSolved, setLogicSolved] = useState(0);
    const gridDim = level >= 5 ? 5 : 4;
    const targetCount = Math.min(3 + level, gridDim * gridDim - 3);
    const currentPuzzle = SEQUENCE_PUZZLES[seqIdx % SEQUENCE_PUZZLES.length];
    useEffect(() => {
        if (gridPhase !== "memorize")
            return;
        const timer = window.setTimeout(() => {
            setGridPhase("recall");
        }, 1800);
        return () => window.clearTimeout(timer);
    }, [gridPhase, level]);
    function startMemoryRound(nextLevel = level) {
        const nextDim = nextLevel >= 5 ? 5 : 4;
        const count = Math.min(3 + nextLevel, nextDim * nextDim - 3);
        const seed = Date.now() + nextLevel * 37 + iqScore;
        setTargets(generateTargets(nextDim, count, seed));
        setSelected([]);
        setWrongTile(null);
        setGridPhase("memorize");
    }
    function handleTileTap(idx) {
        if (gridPhase !== "recall")
            return;
        if (selected.includes(idx))
            return;
        if (!targets.includes(idx)) {
            setWrongTile(idx);
            setGridPhase("missed");
            setStreak(0);
            setIqScore((s) => Math.max(85, s - 4));
            return;
        }
        const nextSelected = [...selected, idx];
        setSelected(nextSelected);
        if (nextSelected.length === targets.length) {
            setGridPhase("won");
            setStreak((st) => st + 1);
            setIqScore((s) => s + 6 + level * 2);
            void fetch("/api/gamification/award", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    xp: 25,
                    title: `Cleared IQ Memory Grid Level ${level}`,
                    badge: iqScore >= 115 ? "IQ Sharpshooter" : "IQ Competitor",
                }),
            });
        }
    }
    function handleLogicSelect(option) {
        if (seqChoice !== null)
            return;
        setSeqChoice(option);
        if (option === currentPuzzle.answer) {
            setLogicSolved((n) => n + 1);
            setIqScore((s) => s + 8);
            void fetch("/api/gamification/award", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    xp: 20,
                    title: `Solved IQ Pattern Challenge`,
                    badge: "IQ Competitor",
                }),
            });
        }
        else {
            setIqScore((s) => Math.max(85, s - 3));
        }
    }
    return (<div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h2 className="m-0 font-serif text-[34px] font-semibold tracking-tight text-ink sm:text-[40px]">
            IQ MATRIX TRAINER
          </h2>
          <p className="mt-0.5 mb-0 text-[13px] font-medium text-teal">
            Working Memory &amp; Logical Sequence Sharpener · Score: {iqScore} IQ
            {streak > 0 ? ` · Streak ${streak}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setMode("memory")} className={`cursor-pointer rounded-lg border px-3.5 py-2 text-[13px] font-medium transition-colors ${mode === "memory"
            ? "border-teal bg-mist text-teal"
            : "border-hairline bg-paper text-ink-muted hover:text-ink"}`}>
            Visual Memory Grid
          </button>
          <button type="button" onClick={() => setMode("sequence")} className={`cursor-pointer rounded-lg border px-3.5 py-2 text-[13px] font-medium transition-colors ${mode === "sequence"
            ? "border-teal bg-mist text-teal"
            : "border-hairline bg-paper text-ink-muted hover:text-ink"}`}>
            Logic Sequences ({logicSolved})
          </button>
        </div>
      </div>

      {mode === "memory" ? (<div className="flex flex-col items-center gap-6 py-2">
          <div className="flex flex-wrap items-center justify-center gap-4 text-[13px]">
            <span className="rounded-lg border border-hairline bg-paper px-3 py-1 font-medium text-ink">
              Level {level} ({gridDim}×{gridDim})
            </span>
            <span className="rounded-lg border border-hairline bg-paper px-3 py-1 font-medium text-ink-muted">
              {gridPhase === "ready"
                ? `Tap Start to flash ${targetCount} pattern tiles`
                : gridPhase === "memorize"
                    ? "Memorize the highlighted pattern..."
                    : gridPhase === "recall"
                        ? `Tap ${targets.length - selected.length} remaining tiles`
                        : gridPhase === "won"
                            ? "Perfect recall! Level cleared."
                            : "Missed a tile — try this level again."}
            </span>
          </div>

          <div className="grid gap-2.5 rounded-2xl border border-hairline bg-paper p-4 shadow-sm" style={{
                gridTemplateColumns: `repeat(${gridDim}, minmax(0, 1fr))`,
            }}>
            {Array.from({ length: gridDim * gridDim }, (_, idx) => {
                const isTarget = targets.includes(idx);
                const isFound = selected.includes(idx);
                const isWrong = wrongTile === idx;
                const showLit = gridPhase === "memorize"
                    ? isTarget
                    : gridPhase === "missed" || gridPhase === "won"
                        ? isTarget
                        : isFound;
                return (<button key={idx} type="button" disabled={gridPhase !== "recall"} onClick={() => handleTileTap(idx)} aria-label={`Matrix cell ${idx + 1}`} className={`h-14 w-14 rounded-xl border transition-all sm:h-16 sm:w-16 ${isWrong
                        ? "border-red-500 bg-red-500/85 text-white scale-95"
                        : showLit
                            ? "border-teal bg-teal text-on shadow-sm scale-[1.03]"
                            : "border-hairline bg-card hover:border-teal/50"} ${gridPhase === "recall" ? "cursor-pointer" : "cursor-default"}`}/>);
            })}
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            {gridPhase === "ready" ? (<button type="button" onClick={() => startMemoryRound(level)} className="cursor-pointer rounded-xl bg-teal px-6 py-2.5 text-[14px] font-semibold text-on shadow-sm hover:opacity-95">
                Start Pattern Flash
              </button>) : gridPhase === "won" ? (<button type="button" onClick={() => {
                    const next = Math.min(10, level + 1);
                    setLevel(next);
                    startMemoryRound(next);
                }} className="cursor-pointer rounded-xl bg-teal px-6 py-2.5 text-[14px] font-semibold text-on shadow-sm hover:opacity-95">
                Next Level ({Math.min(10, level + 1)}) →
              </button>) : gridPhase === "missed" ? (<button type="button" onClick={() => startMemoryRound(level)} className="cursor-pointer rounded-xl bg-ink px-6 py-2.5 text-[14px] font-semibold text-paper hover:opacity-95">
                Retry Level {level}
              </button>) : null}

            <button type="button" onClick={() => {
                setLevel(1);
                setStreak(0);
                setGridPhase("ready");
                setSelected([]);
                setWrongTile(null);
            }} className="cursor-pointer rounded-xl border border-hairline bg-card px-4 py-2.5 text-[13px] font-medium text-ink-muted hover:text-ink">
              Reset Game
            </button>
          </div>
        </div>) : (<div className="mx-auto max-w-[640px] space-y-5 rounded-2xl border border-hairline bg-paper p-6">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-ink-muted">
            <span>
              Pattern Challenge {(seqIdx % SEQUENCE_PUZZLES.length) + 1} /{" "}
              {SEQUENCE_PUZZLES.length}
            </span>
            <span className="text-teal">{currentPuzzle.prompt}</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2.5 py-2">
            {currentPuzzle.sequence.map((tok, i) => (<span key={`${seqIdx}-${i}`} className={`flex h-12 min-w-[48px] items-center justify-center rounded-xl border px-3 font-mono text-lg font-bold ${tok === "?"
                    ? "border-teal bg-mist text-teal"
                    : "border-hairline bg-card text-ink"}`}>
                {tok === "?" && seqChoice ? seqChoice : tok}
              </span>))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {currentPuzzle.options.map((opt) => {
                const chosen = seqChoice === opt;
                const isCorrect = opt === currentPuzzle.answer;
                return (<button key={opt} type="button" disabled={seqChoice !== null} onClick={() => handleLogicSelect(opt)} className={`cursor-pointer rounded-xl border py-3 font-mono text-base font-semibold transition ${seqChoice === null
                        ? "border-hairline bg-card text-ink hover:border-teal hover:bg-mist"
                        : isCorrect
                            ? "border-teal bg-teal text-on"
                            : chosen
                                ? "border-red-500 bg-red-500/15 text-red-700"
                                : "border-hairline bg-card text-ink-muted opacity-70"}`}>
                  {opt}
                </button>);
            })}
          </div>

          {seqChoice !== null ? (<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-hairline bg-card p-4">
              <p className="m-0 text-sm text-ink">
                <strong>
                  {seqChoice === currentPuzzle.answer ? "Correct!" : `Answer: ${currentPuzzle.answer}.`}
                </strong>{" "}
                {currentPuzzle.rule}
              </p>
              <button type="button" onClick={() => {
                    setSeqIdx((n) => n + 1);
                    setSeqChoice(null);
                }} className="cursor-pointer rounded-lg bg-teal px-4 py-2 text-xs font-semibold text-on">
                Next Sequence →
              </button>
            </div>) : null}
        </div>)}
    </div>);
}
