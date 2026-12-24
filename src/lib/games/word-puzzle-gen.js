import rawWords from "./word-bank.json";
export const WORD_GRID_SIZE = 12;
export const WORDS_PER_PUZZLE = 10;
// Clean 1000+ curated uppercase dictionary words (4-8 letters fit cleanly on 12x12)
export const WORD_BANK = rawWords.filter((w) => w.length >= 4 && w.length <= 8 && /^[A-Z]+$/.test(w));
const DIRECTIONS = [
    [0, 1], // right
    [1, 0], // down
    [1, 1], // diag down-right
    [1, -1], // diag down-left
    [0, -1], // left
    [-1, 0], // up
    [-1, 1], // diag up-right
    [-1, -1], // diag up-left
];
function makeRng(seed) {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
export function generateWordPuzzleBoard(seed = 104729) {
    const rng = makeRng(seed);
    const grid = Array.from({ length: WORD_GRID_SIZE }, () => Array(WORD_GRID_SIZE).fill(""));
    const pool = [...WORD_BANK];
    const chosen = [];
    const limit = Math.min(pool.length, 240);
    for (let i = 0; i < limit && chosen.length < WORDS_PER_PUZZLE; i += 1) {
        const j = i + Math.floor(rng() * (pool.length - i));
        [pool[i], pool[j]] = [pool[j], pool[i]];
        const candidate = pool[i];
        if (chosen.some((existing) => existing.includes(candidate) || candidate.includes(existing))) {
            continue;
        }
        let placed = false;
        for (let attempt = 0; attempt < 110 && !placed; attempt += 1) {
            const [dr, dc] = DIRECTIONS[Math.floor(rng() * DIRECTIONS.length)];
            const sr = Math.floor(rng() * WORD_GRID_SIZE);
            const sc = Math.floor(rng() * WORD_GRID_SIZE);
            const er = sr + dr * (candidate.length - 1);
            const ec = sc + dc * (candidate.length - 1);
            if (er < 0 ||
                er >= WORD_GRID_SIZE ||
                ec < 0 ||
                ec >= WORD_GRID_SIZE) {
                continue;
            }
            let fits = true;
            for (let k = 0; k < candidate.length; k += 1) {
                const cell = grid[sr + dr * k][sc + dc * k];
                if (cell !== "" && cell !== candidate[k]) {
                    fits = false;
                    break;
                }
            }
            if (fits) {
                for (let k = 0; k < candidate.length; k += 1) {
                    grid[sr + dr * k][sc + dc * k] = candidate[k];
                }
                chosen.push(candidate);
                placed = true;
            }
        }
    }
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    for (let r = 0; r < WORD_GRID_SIZE; r += 1) {
        for (let c = 0; c < WORD_GRID_SIZE; c += 1) {
            if (!grid[r][c]) {
                grid[r][c] = alphabet[Math.floor(rng() * alphabet.length)];
            }
        }
    }
    return { grid, words: chosen.sort() };
}
