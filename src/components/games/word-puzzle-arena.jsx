import { useCallback, useEffect, useState } from "react";
import { generateWordPuzzleBoard, WORD_GRID_SIZE, } from "@/lib/games/word-puzzle-gen";
import { logStudentActivity } from "@/lib/student/activity";
import { createClient } from "@/lib/supabase/client";
function getCellKey(r, c) {
    return `${r},${c}`;
}
function getLineCells(start, end) {
    const dr = end[0] - start[0];
    const dc = end[1] - start[1];
    if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) {
        return [start];
    }
    const steps = Math.max(Math.abs(dr), Math.abs(dc));
    if (steps === 0)
        return [start];
    const sr = Math.sign(dr);
    const sc = Math.sign(dc);
    const cells = [];
    for (let i = 0; i <= steps; i += 1) {
        cells.push([start[0] + sr * i, start[1] + sc * i]);
    }
    return cells;
}
function formatTimer(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
export function WordPuzzleArena() {
    const [puzzle, setPuzzle] = useState(() => generateWordPuzzleBoard());
    const [foundWords, setFoundWords] = useState([]);
    const [foundKeys, setFoundKeys] = useState(() => new Set());
    const [dragStart, setDragStart] = useState(null);
    const [dragEnd, setDragEnd] = useState(null);
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const allSolved = puzzle.words.length > 0 && foundWords.length === puzzle.words.length;
    useEffect(() => {
        if (allSolved)
            return;
        const timer = window.setInterval(() => {
            setElapsedSeconds((s) => s + 1);
        }, 1000);
        return () => window.clearInterval(timer);
    }, [allSolved]);
    const previewCells = dragStart && dragEnd ? getLineCells(dragStart, dragEnd) : [];
    const previewSet = new Set(previewCells.map(([r, c]) => getCellKey(r, c)));
    const commitDrag = useCallback(() => {
        if (!dragStart || !dragEnd) {
            setDragStart(null);
            setDragEnd(null);
            return;
        }
        const line = getLineCells(dragStart, dragEnd);
        const word = line.map(([r, c]) => puzzle.grid[r][c]).join("");
        const reversed = word.split("").reverse().join("");
        const matched = puzzle.words.find((target) => target === word || target === reversed);
        if (matched && !foundWords.includes(matched)) {
            setFoundWords((prev) => [...prev, matched]);
            setFoundKeys((prev) => {
                const next = new Set(prev);
                line.forEach(([r, c]) => next.add(getCellKey(r, c)));
                return next;
            });
        }
        setDragStart(null);
        setDragEnd(null);
    }, [dragStart, dragEnd, puzzle, foundWords]);
    useEffect(() => {
        function handleUp() {
            if (dragStart)
                commitDrag();
        }
        window.addEventListener("pointerup", handleUp);
        return () => window.removeEventListener("pointerup", handleUp);
    }, [dragStart, commitDrag]);
    function startNewPuzzle() {
        setPuzzle(generateWordPuzzleBoard(Date.now()));
        setFoundWords([]);
        setFoundKeys(new Set());
        setDragStart(null);
        setDragEnd(null);
        setElapsedSeconds(0);
        const supabase = createClient();
        if (supabase) {
            void logStudentActivity(supabase, "game_play", "Started Word Guess", `${WORD_GRID_SIZE}x${WORD_GRID_SIZE} board`);
        }
    }
    return (<div className="space-y-6">
      {/* Clean Word Guess Header */}
      <div>
        <h2 className="m-0 font-serif text-[32px] font-medium leading-[1.1] tracking-[-0.02em] text-ink sm:text-[38px]">
          Word Guess
        </h2>
        <p className="mt-1.5 mb-0 text-[14px] text-ink-muted">
          Drag across letters in straight lines in any of eight directions.
        </p>
      </div>

      {/* Main 12x12 Matrix + Editorial Word Sidebar */}
      <div className="grid items-start gap-8 lg:grid-cols-[1fr_280px]">
        {/* Crisp Connected 12x12 Square Grid */}
        <div className="overflow-x-auto pb-1">
          <div className="grid w-full max-w-[540px] select-none touch-none overflow-hidden rounded-lg border border-[#DDD6CB] bg-[#FAF8F4]" style={{
            gridTemplateColumns: `repeat(${WORD_GRID_SIZE}, minmax(0, 1fr))`,
        }} role="grid" aria-label="12 by 12 word puzzle grid">
            {puzzle.grid.map((row, r) => row.map((letter, c) => {
            const key = getCellKey(r, c);
            const isFound = foundKeys.has(key);
            const isPreview = previewSet.has(key);
            return (<button key={key} type="button" onPointerDown={(e) => {
                    e.preventDefault();
                    setDragStart([r, c]);
                    setDragEnd([r, c]);
                }} onPointerEnter={() => {
                    if (dragStart)
                        setDragEnd([r, c]);
                }} className={`flex aspect-square w-full cursor-crosshair items-center justify-center border-r border-b border-[#EAE4DA] p-0 font-sans text-[13px] font-medium leading-none transition-colors sm:text-[14px] ${isPreview
                    ? "bg-[#C85A32] text-white"
                    : isFound
                        ? "bg-[#E3F5F1] font-semibold text-[#141414]"
                        : "bg-transparent text-ink hover:bg-mist/50"}`}>
                    {letter}
                  </button>);
        }))}
          </div>
        </div>

        {/* Right Editorial Found / Time + Word Checklist */}
        <aside className="space-y-5">
          <div className="grid grid-cols-2 gap-4 border-y border-hairline py-4">
            <div>
              <p className="m-0 text-[11px] font-semibold uppercase tracking-widest text-ink-subtle">
                Found
              </p>
              <p className="mt-1 mb-0 font-serif text-[28px] font-medium leading-none text-ink">
                {foundWords.length} / {puzzle.words.length}
              </p>
            </div>
            <div>
              <p className="m-0 text-[11px] font-semibold uppercase tracking-widest text-ink-subtle">
                Time
              </p>
              <p className="mt-1 mb-0 font-serif text-[28px] font-medium leading-none text-ink">
                {formatTimer(elapsedSeconds)}
              </p>
            </div>
          </div>

          <ul className="m-0 list-none divide-y divide-hairline/80 p-0">
            {puzzle.words.map((word) => {
            const found = foundWords.includes(word);
            return (<li key={word} className="flex items-center gap-2.5 py-2 font-mono text-[13px] tracking-wider">
                  <span className={`inline-block h-2 w-2 shrink-0 rounded-full border ${found
                    ? "border-[#141414] bg-[#141414]"
                    : "border-[#C85A32] bg-transparent"}`}/>
                  <span className={found
                    ? "text-ink-subtle line-through"
                    : "font-medium text-ink"}>
                    {word}
                  </span>
                </li>);
        })}
          </ul>

          <div>
            <button type="button" onClick={startNewPuzzle} className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-ink bg-card px-5 py-2.5 text-[12px] font-semibold tracking-widest text-ink uppercase transition-colors hover:bg-mist">
              <span>New Puzzle</span>
              <span aria-hidden="true">↻</span>
            </button>
            <p className="mt-3 mb-0 text-[12px] leading-[1.5] text-ink-subtle">
              Words hide forwards, backwards and diagonally. Overlaps are fair
              game.
            </p>
          </div>
        </aside>
      </div>
    </div>);
}
