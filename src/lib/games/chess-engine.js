export function createInitialChessState() {
    const back = ["R", "N", "B", "Q", "K", "B", "N", "R"];
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let c = 0; c < 8; c += 1) {
        board[0][c] = { color: "b", type: back[c] };
        board[1][c] = { color: "b", type: "P" };
        board[6][c] = { color: "w", type: "P" };
        board[7][c] = { color: "w", type: back[c] };
    }
    return {
        board,
        turn: "w",
        castling: { wK: true, wQ: true, bK: true, bQ: true },
        enPassant: null,
        status: "active",
        winner: null,
        inCheck: null,
        lastMove: "Match started — White to move",
    };
}
function inBounds(r, c) {
    return r >= 0 && r < 8 && c >= 0 && c < 8;
}
function cloneBoard(b) {
    return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}
export function isSquareAttacked(board, tr, tc, byColor) {
    // Pawn attacks
    const pawnDir = byColor === "w" ? 1 : -1;
    for (const dc of [-1, 1]) {
        const pr = tr + pawnDir;
        const pc = tc + dc;
        if (inBounds(pr, pc)) {
            const p = board[pr][pc];
            if (p && p.color === byColor && p.type === "P")
                return true;
        }
    }
    // Knight attacks
    const kMoves = [
        [-2, -1], [-2, 1], [-1, -2], [-1, 2],
        [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of kMoves) {
        const nr = tr + dr;
        const nc = tc + dc;
        if (inBounds(nr, nc)) {
            const p = board[nr][nc];
            if (p && p.color === byColor && p.type === "N")
                return true;
        }
    }
    // King attacks
    for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
            if (dr === 0 && dc === 0)
                continue;
            const nr = tr + dr;
            const nc = tc + dc;
            if (inBounds(nr, nc)) {
                const p = board[nr][nc];
                if (p && p.color === byColor && p.type === "K")
                    return true;
            }
        }
    }
    // Orthogonal rays (R / Q)
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        let nr = tr + dr;
        let nc = tc + dc;
        while (inBounds(nr, nc)) {
            const p = board[nr][nc];
            if (p) {
                if (p.color === byColor && (p.type === "R" || p.type === "Q"))
                    return true;
                break;
            }
            nr += dr;
            nc += dc;
        }
    }
    // Diagonal rays (B / Q)
    for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        let nr = tr + dr;
        let nc = tc + dc;
        while (inBounds(nr, nc)) {
            const p = board[nr][nc];
            if (p) {
                if (p.color === byColor && (p.type === "B" || p.type === "Q"))
                    return true;
                break;
            }
            nr += dr;
            nc += dc;
        }
    }
    return false;
}
export function isKingInCheck(board, color) {
    let kr = -1;
    let kc = -1;
    for (let r = 0; r < 8; r += 1) {
        for (let c = 0; c < 8; c += 1) {
            const p = board[r][c];
            if (p && p.color === color && p.type === "K") {
                kr = r;
                kc = c;
                break;
            }
        }
        if (kr >= 0)
            break;
    }
    if (kr < 0)
        return false;
    return isSquareAttacked(board, kr, kc, color === "w" ? "b" : "w");
}
function getPseudoMoves(state, r, c) {
    const piece = state.board[r][c];
    if (!piece)
        return [];
    const moves = [];
    const enemy = piece.color === "w" ? "b" : "w";
    if (piece.type === "P") {
        const dir = piece.color === "w" ? -1 : 1;
        const startRow = piece.color === "w" ? 6 : 1;
        if (inBounds(r + dir, c) && !state.board[r + dir][c]) {
            moves.push([r + dir, c]);
            if (r === startRow && !state.board[r + 2 * dir][c]) {
                moves.push([r + 2 * dir, c]);
            }
        }
        for (const dc of [-1, 1]) {
            const nr = r + dir;
            const nc = c + dc;
            if (inBounds(nr, nc)) {
                const target = state.board[nr][nc];
                if (target && target.color === enemy) {
                    moves.push([nr, nc]);
                }
                else if (state.enPassant &&
                    state.enPassant[0] === nr &&
                    state.enPassant[1] === nc) {
                    moves.push([nr, nc]);
                }
            }
        }
    }
    else if (piece.type === "N") {
        for (const [dr, dc] of [
            [-2, -1], [-2, 1], [-1, -2], [-1, 2],
            [1, -2], [1, 2], [2, -1], [2, 1],
        ]) {
            const nr = r + dr;
            const nc = c + dc;
            if (inBounds(nr, nc) && state.board[nr][nc]?.color !== piece.color) {
                moves.push([nr, nc]);
            }
        }
    }
    else if (piece.type === "K") {
        for (let dr = -1; dr <= 1; dr += 1) {
            for (let dc = -1; dc <= 1; dc += 1) {
                if (dr === 0 && dc === 0)
                    continue;
                const nr = r + dr;
                const nc = c + dc;
                if (inBounds(nr, nc) && state.board[nr][nc]?.color !== piece.color) {
                    moves.push([nr, nc]);
                }
            }
        }
        // Castling
        const homeRow = piece.color === "w" ? 7 : 0;
        if (r === homeRow && c === 4 && !isKingInCheck(state.board, piece.color)) {
            const canK = piece.color === "w" ? state.castling.wK : state.castling.bK;
            const canQ = piece.color === "w" ? state.castling.wQ : state.castling.bQ;
            if (canK &&
                !state.board[homeRow][5] &&
                !state.board[homeRow][6] &&
                state.board[homeRow][7]?.type === "R" &&
                state.board[homeRow][7]?.color === piece.color &&
                !isSquareAttacked(state.board, homeRow, 5, enemy) &&
                !isSquareAttacked(state.board, homeRow, 6, enemy)) {
                moves.push([homeRow, 6]);
            }
            if (canQ &&
                !state.board[homeRow][3] &&
                !state.board[homeRow][2] &&
                !state.board[homeRow][1] &&
                state.board[homeRow][0]?.type === "R" &&
                state.board[homeRow][0]?.color === piece.color &&
                !isSquareAttacked(state.board, homeRow, 3, enemy) &&
                !isSquareAttacked(state.board, homeRow, 2, enemy)) {
                moves.push([homeRow, 2]);
            }
        }
    }
    else {
        const dirs = piece.type === "R"
            ? [[1, 0], [-1, 0], [0, 1], [0, -1]]
            : piece.type === "B"
                ? [[1, 1], [1, -1], [-1, 1], [-1, -1]]
                : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
        for (const [dr, dc] of dirs) {
            let nr = r + dr;
            let nc = c + dc;
            while (inBounds(nr, nc)) {
                const target = state.board[nr][nc];
                if (!target) {
                    moves.push([nr, nc]);
                }
                else {
                    if (target.color === enemy)
                        moves.push([nr, nc]);
                    break;
                }
                nr += dr;
                nc += dc;
            }
        }
    }
    return moves;
}
export function getLegalMoves(state, r, c) {
    const piece = state.board[r][c];
    if (!piece || piece.color !== state.turn || state.status !== "active") {
        return [];
    }
    return getPseudoMoves(state, r, c).filter(([tr, tc]) => {
        const nextBoard = cloneBoard(state.board);
        // Simulate en passant capture if pawn diagonally moves to empty square
        if (piece.type === "P" &&
            tc !== c &&
            !nextBoard[tr][tc]) {
            nextBoard[r][tc] = null;
        }
        nextBoard[tr][tc] = { ...piece };
        nextBoard[r][c] = null;
        return !isKingInCheck(nextBoard, piece.color);
    });
}
function hasAnyLegalMove(state) {
    for (let r = 0; r < 8; r += 1) {
        for (let c = 0; c < 8; c += 1) {
            if (state.board[r][c]?.color === state.turn) {
                if (getLegalMoves(state, r, c).length > 0)
                    return true;
            }
        }
    }
    return false;
}
const FILES = "abcdefgh";
export function applyChessMove(state, fr, fc, tr, tc, promoteTo = "Q") {
    const piece = state.board[fr][fc];
    if (!piece)
        return state;
    const nextBoard = cloneBoard(state.board);
    const nextCastling = { ...state.castling };
    let nextEnPassant = null;
    const isCapture = Boolean(nextBoard[tr][tc]) ||
        (piece.type === "P" && fc !== tc && !nextBoard[tr][tc]);
    // Handle En Passant capture
    if (piece.type === "P" && fc !== tc && !nextBoard[tr][tc]) {
        nextBoard[fr][tc] = null;
    }
    // Handle Double Pawn push -> set En Passant square
    if (piece.type === "P" && Math.abs(tr - fr) === 2) {
        nextEnPassant = [(fr + tr) / 2, fc];
    }
    // Handle Castling rook move
    if (piece.type === "K" && Math.abs(tc - fc) === 2) {
        if (tc === 6) {
            nextBoard[fr][5] = nextBoard[fr][7];
            nextBoard[fr][7] = null;
        }
        else if (tc === 2) {
            nextBoard[fr][3] = nextBoard[fr][0];
            nextBoard[fr][0] = null;
        }
    }
    // Update castling flags
    if (piece.type === "K") {
        if (piece.color === "w") {
            nextCastling.wK = false;
            nextCastling.wQ = false;
        }
        else {
            nextCastling.bK = false;
            nextCastling.bQ = false;
        }
    }
    if (piece.type === "R") {
        if (fr === 7 && fc === 7)
            nextCastling.wK = false;
        if (fr === 7 && fc === 0)
            nextCastling.wQ = false;
        if (fr === 0 && fc === 7)
            nextCastling.bK = false;
        if (fr === 0 && fc === 0)
            nextCastling.bQ = false;
    }
    if (tr === 7 && tc === 7)
        nextCastling.wK = false;
    if (tr === 7 && tc === 0)
        nextCastling.wQ = false;
    if (tr === 0 && tc === 7)
        nextCastling.bK = false;
    if (tr === 0 && tc === 0)
        nextCastling.bQ = false;
    // Move piece (with promotion on 8th rank)
    const promoted = piece.type === "P" && (tr === 0 || tr === 7) ? promoteTo : piece.type;
    nextBoard[tr][tc] = { color: piece.color, type: promoted };
    nextBoard[fr][fc] = null;
    const nextTurn = state.turn === "w" ? "b" : "w";
    const candidate = {
        board: nextBoard,
        turn: nextTurn,
        castling: nextCastling,
        enPassant: nextEnPassant,
        status: "active",
        winner: null,
        inCheck: isKingInCheck(nextBoard, nextTurn) ? nextTurn : null,
        lastMove: `${piece.color === "w" ? "White" : "Black"} ${piece.type} ${FILES[fc]}${8 - fr}${isCapture ? "x" : "→"}${FILES[tc]}${8 - tr}`,
    };
    if (!hasAnyLegalMove(candidate)) {
        if (candidate.inCheck) {
            candidate.status = "checkmate";
            candidate.winner = piece.color;
            candidate.lastMove += " (Checkmate)";
        }
        else {
            candidate.status = "stalemate";
            candidate.lastMove += " (Stalemate)";
        }
    }
    else if (candidate.inCheck) {
        candidate.lastMove += " (Check)";
    }
    return candidate;
}
const PIECE_VALUES = {
    P: 100,
    N: 320,
    B: 330,
    R: 500,
    Q: 900,
    K: 20000,
};
export function pickBotMove(state) {
    const candidates = [];
    for (let r = 0; r < 8; r += 1) {
        for (let c = 0; c < 8; c += 1) {
            if (state.board[r][c]?.color !== state.turn)
                continue;
            for (const [tr, tc] of getLegalMoves(state, r, c)) {
                const target = state.board[tr][tc];
                let score = Math.random() * 6;
                if (target)
                    score += PIECE_VALUES[target.type];
                const next = applyChessMove(state, r, c, tr, tc);
                if (next.status === "checkmate")
                    score += 10000;
                if (next.inCheck)
                    score += 25;
                if (tr >= 2 && tr <= 5 && tc >= 2 && tc <= 5)
                    score += 8;
                candidates.push({ fr: r, fc: c, tr, tc, score });
            }
        }
    }
    if (candidates.length === 0)
        return null;
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0];
}
