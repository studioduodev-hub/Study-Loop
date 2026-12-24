import { useEffect, useMemo, useRef, useState } from "react";
import { applyChessMove, createInitialChessState, getLegalMoves, pickBotMove, } from "@/lib/games/chess-engine";
import { logStudentActivity } from "@/lib/student/activity";
import { createClient } from "@/lib/supabase/client";
const PIECE_UNICODE = {
    w: { K: "♔", Q: "♕", R: "♖", B: "♗", N: "♘", P: "♙" },
    b: { K: "♚", Q: "♛", R: "♜", B: "♝", N: "♞", P: "♟" },
};
function normalizeHandle(raw) {
    return raw.trim().replace(/^\/?@+/, "").toLowerCase();
}
export function ChessArena({ userId, userUsername = "marc1", initialRoomCode, }) {
    const [mode, setMode] = useState(initialRoomCode ? "online" : "2p");
    const [history, setHistory] = useState(() => [
        createInitialChessState(),
    ]);
    const [cursor, setCursor] = useState(0);
    const chess = history[cursor] ?? history[0];
    const [selected, setSelected] = useState(null);
    // Online Room Modal & Access Control state
    const [roomModalOpen, setRoomModalOpen] = useState(Boolean(initialRoomCode));
    const [modalTab, setModalTab] = useState(initialRoomCode ? "join" : "create");
    const [customRoomId, setCustomRoomId] = useState("");
    const [roomNameInput, setRoomNameInput] = useState("");
    const [opponentInput, setOpponentInput] = useState("");
    const [joinIdInput, setJoinIdInput] = useState(initialRoomCode?.toUpperCase() || "");
    const [joinHandleInput, setJoinHandleInput] = useState(userUsername);
    const [roomCode, setRoomCode] = useState("");
    const [activeRoomName, setActiveRoomName] = useState("");
    const [activeAllowedOpponent, setActiveAllowedOpponent] = useState("");
    const [myColor, setMyColor] = useState("both");
    const [onlineStatus, setOnlineStatus] = useState("");
    const [onlineError, setOnlineError] = useState("");
    const [copiedId, setCopiedId] = useState(false);
    const [modeMenuOpen, setModeMenuOpen] = useState(false);
    const botTimerRef = useRef(null);
    const activityLoggedRef = useRef(false);
    const legalTargets = useMemo(() => {
        if (!selected)
            return new Set();
        return new Set(getLegalMoves(chess, selected[0], selected[1]).map(([r, c]) => `${r},${c}`));
    }, [chess, selected]);
    function pushNextState(next) {
        setHistory((prev) => [...prev.slice(0, cursor + 1), next]);
        setCursor((prev) => prev + 1);
    }
    // Bot turn reaction
    useEffect(() => {
        if (mode !== "bot" || chess.turn !== "b" || chess.status !== "active") {
            return;
        }
        botTimerRef.current = window.setTimeout(() => {
            const pick = pickBotMove(chess);
            if (pick) {
                const next = applyChessMove(chess, pick.fr, pick.fc, pick.tr, pick.tc);
                setHistory((prev) => [...prev.slice(0, cursor + 1), next]);
                setCursor((prev) => prev + 1);
                setSelected(null);
            }
        }, 340);
        return () => {
            if (botTimerRef.current)
                window.clearTimeout(botTimerRef.current);
        };
    }, [mode, chess, cursor]);
    // Sync active Online Chess Room via Supabase Realtime Broadcast + DB fallback
    useEffect(() => {
        if (mode !== "online" || !roomCode)
            return;
        const supabase = createClient();
        if (!supabase)
            return;
        let active = true;
        const channel = supabase
            .channel(`chess-room-${roomCode}`)
            .on("broadcast", { event: "move" }, (payload) => {
            if (active && payload.payload?.state) {
                const incoming = payload.payload.state;
                setHistory([incoming]);
                setCursor(0);
                setSelected(null);
            }
        })
            .subscribe();
        const interval = window.setInterval(async () => {
            const { data: row } = await supabase
                .from("chess_rooms")
                .select("board_json, black_user_id, white_user_id")
                .eq("room_code", roomCode)
                .maybeSingle();
            if (active && row?.board_json) {
                const incoming = row.board_json;
                if (incoming.lastMove !== chess.lastMove) {
                    setHistory([incoming]);
                    setCursor(0);
                }
                if (row.white_user_id && row.black_user_id) {
                    setOnlineStatus(`${activeRoomName || roomCode} — Both players connected`);
                }
            }
        }, 1500);
        return () => {
            active = false;
            window.clearInterval(interval);
            void supabase.removeChannel(channel);
        };
    }, [mode, roomCode, chess.lastMove, activeRoomName]);
    async function handleCreateOnlineRoom(event) {
        event.preventDefault();
        setOnlineError("");
        const code = customRoomId
            .trim()
            .toUpperCase()
            .replace(/[^A-Z0-9_-]/g, "");
        const name = roomNameInput.trim();
        const invited = normalizeHandle(opponentInput);
        if (code.length < 3) {
            setOnlineError("Enter your custom Room ID (at least 3 letters/numbers).");
            return;
        }
        if (!name) {
            setOnlineError("Enter a Room Name.");
            return;
        }
        if (!invited) {
            setOnlineError("Specify who you want to play with (their /@handle or friend name) so nobody else can enter.");
            return;
        }
        const supabase = createClient();
        if (!supabase)
            return;
        const fresh = createInitialChessState();
        const { error } = await supabase.from("chess_rooms").insert({
            room_code: code,
            room_name: name,
            allowed_opponent: invited,
            white_user_id: userId ?? null,
            board_json: fresh,
            turn: "w",
            status: "waiting",
            last_move: fresh.lastMove,
        });
        if (error) {
            if (error.code === "23505") {
                setOnlineError(`Room ID "${code}" already exists — choose another ID.`);
            }
            else {
                setOnlineError(error.message);
            }
            return;
        }
        setMode("online");
        setRoomCode(code);
        setActiveRoomName(name);
        setActiveAllowedOpponent(invited);
        setMyColor("w");
        setHistory([fresh]);
        setCursor(0);
        setSelected(null);
        setRoomModalOpen(false);
        setOnlineStatus(`Room "${name}" (${code}) created — Locked for /@${invited}`);
    }
    async function handleJoinOnlineRoom(event) {
        event.preventDefault();
        const cleanCode = joinIdInput.trim().toUpperCase();
        const callerHandle = normalizeHandle(joinHandleInput);
        if (!cleanCode)
            return;
        setOnlineError("");
        const supabase = createClient();
        if (!supabase)
            return;
        const { data: room, error } = await supabase
            .from("chess_rooms")
            .select("*")
            .eq("room_code", cleanCode)
            .maybeSingle();
        if (error || !room) {
            setOnlineError(`No Chess room found with ID "${cleanCode}".`);
            return;
        }
        const isHost = userId && room.white_user_id === userId;
        const expectedOpponent = normalizeHandle(room.allowed_opponent || "");
        const isLockedOut = !isHost &&
            expectedOpponent &&
            callerHandle !== expectedOpponent &&
            normalizeHandle(userUsername) !== expectedOpponent &&
            room.black_user_id !== userId;
        if (isLockedOut) {
            setOnlineError(`Private room: Only invited player "${room.allowed_opponent}" can join "${cleanCode}". Random entrants cannot play here.`);
            return;
        }
        let assignedColor = "both";
        if (isHost) {
            assignedColor = "w";
        }
        else {
            assignedColor = "b";
            if (userId && !room.black_user_id) {
                await supabase
                    .from("chess_rooms")
                    .update({ black_user_id: userId, status: "active" })
                    .eq("room_code", cleanCode);
            }
        }
        setMode("online");
        setRoomCode(cleanCode);
        setActiveRoomName(room.room_name || cleanCode);
        setActiveAllowedOpponent(room.allowed_opponent || "");
        setMyColor(assignedColor);
        setHistory([room.board_json]);
        setCursor(0);
        setSelected(null);
        setRoomModalOpen(false);
        setOnlineStatus(`Connected to "${room.room_name || cleanCode}" (${assignedColor === "w" ? "Playing White" : "Playing Black"})`);
    }
    async function pushOnlineState(nextState) {
        if (mode !== "online" || !roomCode)
            return;
        const supabase = createClient();
        if (!supabase)
            return;
        await Promise.all([
            supabase
                .from("chess_rooms")
                .update({
                board_json: nextState,
                turn: nextState.turn,
                status: nextState.status,
                winner: nextState.winner,
                last_move: nextState.lastMove,
                updated_at: new Date().toISOString(),
            })
                .eq("room_code", roomCode),
            supabase.channel(`chess-room-${roomCode}`).send({
                type: "broadcast",
                event: "move",
                payload: { state: nextState },
            }),
        ]);
    }
    function handleSquareClick(r, c) {
        if (chess.status !== "active")
            return;
        if (mode === "bot" && chess.turn === "b")
            return;
        if (mode === "online" && myColor !== "both" && chess.turn !== myColor) {
            return;
        }
        const clickedPiece = chess.board[r][c];
        if (selected) {
            const [sr, sc] = selected;
            if (sr === r && sc === c) {
                setSelected(null);
                return;
            }
            if (legalTargets.has(`${r},${c}`)) {
                const next = applyChessMove(chess, sr, sc, r, c);
                pushNextState(next);
                setSelected(null);
                if (mode === "online" && roomCode) {
                    void pushOnlineState(next);
                }
                if (!activityLoggedRef.current) {
                    activityLoggedRef.current = true;
                    const supabase = createClient();
                    if (supabase) {
                        void logStudentActivity(supabase, "game_play", "Played Chess", mode === "online" ? `Online Room ${roomCode}` : mode);
                    }
                }
                return;
            }
        }
        if (clickedPiece && clickedPiece.color === chess.turn) {
            setSelected([r, c]);
        }
        else {
            setSelected(null);
        }
    }
    function handleUndo() {
        if (mode === "online")
            return;
        const step = mode === "bot" && cursor >= 2 ? 2 : 1;
        if (cursor - step >= 0) {
            setCursor(cursor - step);
            setSelected(null);
        }
    }
    function handleRedo() {
        if (mode === "online")
            return;
        const step = mode === "bot" && cursor + 2 < history.length ? 2 : 1;
        if (cursor + step < history.length) {
            setCursor(cursor + step);
            setSelected(null);
        }
    }
    function resetGame() {
        const fresh = createInitialChessState();
        setHistory([fresh]);
        setCursor(0);
        setSelected(null);
        if (mode === "online" && roomCode) {
            void pushOnlineState(fresh);
        }
    }
    return (<div className="space-y-6">
      {/* Clean Top CHESS Header (NO Reset at top!) */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
        <div>
          <h2 className="m-0 font-serif text-[36px] font-semibold tracking-tight text-ink sm:text-[42px]">
            CHESS
          </h2>
          <p className="mt-0.5 mb-0 text-[13px] font-medium text-teal">
            {chess.status === "checkmate"
            ? `Checkmate — ${chess.winner === "w" ? "White" : "Black"} wins!`
            : chess.status === "stalemate"
                ? "Stalemate — Draw"
                : `${chess.turn === "w" ? "White" : "Black"}’s turn${chess.inCheck ? " · IN CHECK" : ""}`}
          </p>
        </div>

        <div className="relative flex items-center gap-2">
          <span className="rounded-full border border-hairline bg-paper px-3 py-1.5 text-[12.5px] font-semibold text-teal">
            {mode === "online" ? "Online Friends (ID)" : mode === "bot" ? "vs AI Bot" : "Local 2-Player"}
          </span>

          <button
            type="button"
            aria-label="Switch Chess mode"
            onClick={() => setModeMenuOpen((v) => !v)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-hairline bg-card text-[17px] font-bold text-ink hover:bg-mist"
          >
            ⋮
          </button>

          {modeMenuOpen ? (
            <div className="animate-flyout absolute top-full right-0 z-40 mt-1.5 w-48 rounded-xl border border-hairline bg-card p-1.5 shadow-2xl">
              <button
                type="button"
                onClick={() => {
                  setModeMenuOpen(false);
                  setMode("2p");
                  setRoomCode("");
                  setMyColor("both");
                  setSelected(null);
                }}
                className={`block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium ${mode === "2p" ? "bg-mist text-teal" : "text-ink hover:bg-paper"}`}
              >
                Local 2-Player (Same PC)
              </button>
              <button
                type="button"
                onClick={() => {
                  setModeMenuOpen(false);
                  setMode("bot");
                  setRoomCode("");
                  setMyColor("w");
                  resetGame();
                }}
                className={`block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium ${mode === "bot" ? "bg-mist text-teal" : "text-ink hover:bg-paper"}`}
              >
                vs AI Bot
              </button>
              <button
                type="button"
                onClick={() => {
                  setModeMenuOpen(false);
                  setMode("online");
                  setOnlineError("");
                  setRoomModalOpen(true);
                }}
                className={`block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-[13px] font-medium ${mode === "online" ? "bg-mist text-teal" : "text-ink hover:bg-paper"}`}
              >
                Online Friends (Room ID)
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Active Online Match Summary Strip */}
      {mode === "online" && roomCode ? (<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal/35 bg-mist/60 px-4 py-3">
          <div>
            <p className="m-0 text-[13px] font-semibold text-ink">
              {activeRoomName} ·{" "}
              <span className="font-mono text-teal">{roomCode}</span>
              {activeAllowedOpponent
                ? ` · Reserved for /@${activeAllowedOpponent}`
                : ""}
            </p>
            <p className="mt-0.5 mb-0 text-[12px] text-ink-muted">
              {onlineStatus}
            </p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => {
                void navigator.clipboard.writeText(roomCode);
                setCopiedId(true);
                setTimeout(() => setCopiedId(false), 1800);
            }} className="cursor-pointer rounded-lg border border-hairline bg-card px-3 py-1.5 text-[12px] font-medium text-teal">
              {copiedId ? "Copied ID" : "Copy Room ID"}
            </button>
            <button type="button" onClick={() => setRoomModalOpen(true)} className="cursor-pointer rounded-lg border border-hairline bg-card px-3 py-1.5 text-[12px] font-medium text-ink">
              Switch / New Room
            </button>
          </div>
        </div>) : null}

      {/* Big Clear Chess Board */}
      <div className="flex flex-col items-center">
        <div className="grid aspect-square w-full max-w-[540px] grid-cols-8 overflow-hidden rounded-xl border-2 border-[#2B2320] shadow-[0_14px_34px_rgba(43,35,32,0.12)]" role="grid" aria-label="Chess board">
          {chess.board.map((row, r) => row.map((cell, c) => {
            const dark = (r + c) % 2 === 1;
            const isSelected = selected?.[0] === r && selected?.[1] === c;
            const isTarget = legalTargets.has(`${r},${c}`);
            const isCheckedKing = cell?.type === "K" && cell.color === chess.inCheck;
            return (<button key={`${r}-${c}`} type="button" onClick={() => handleSquareClick(r, c)} aria-label={`Row ${8 - r} Column ${String.fromCharCode(97 + c)}`} className={`relative flex aspect-square cursor-pointer items-center justify-center border-0 p-0 text-[clamp(24px,4.5vw,38px)] leading-none select-none transition-colors ${isSelected
                    ? "bg-[#8CD4C4]"
                    : isCheckedKing
                        ? "bg-[#F3B0A7]"
                        : dark
                            ? "bg-[#8FA99F]"
                            : "bg-[#F5F1E8]"}`}>
                  {c === 0 ? (<span className={`pointer-events-none absolute top-0.5 left-1 text-[10px] font-semibold ${dark ? "text-[#F5F1E8]/80" : "text-[#4D5A55]/75"}`}>
                      {8 - r}
                    </span>) : null}
                  {r === 7 ? (<span className={`pointer-events-none absolute right-1 bottom-0.5 text-[10px] font-semibold ${dark ? "text-[#F5F1E8]/80" : "text-[#4D5A55]/75"}`}>
                      {String.fromCharCode(97 + c)}
                    </span>) : null}

                  {cell ? (<span className={cell.color === "w"
                        ? "text-[#FFFFFF] drop-shadow-[0_1px_2px_rgba(43,35,32,0.85)]"
                        : "text-[#211B18]"}>
                      {PIECE_UNICODE[cell.color][cell.type]}
                    </span>) : null}

                  {isTarget ? (<span className={`pointer-events-none absolute ${cell
                        ? "inset-1 rounded-full border-[3px] border-[#141414]"
                        : "h-3.5 w-3.5 rounded-full bg-[#141414]/70"}`}/>) : null}
                </button>);
        }))}
        </div>

        {/* Bottom Controls: Undo Icon, Redo Icon, Last Move, and Reset at the Bottom */}
        <div className="mt-4 flex w-full max-w-[540px] flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Undo move" title="Undo move" disabled={mode === "online" || cursor === 0} onClick={handleUndo} className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-card text-ink hover:bg-mist disabled:opacity-40">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 14L4 9l5-5"/>
                <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5v0a5.5 5.5 0 0 1-5.5 5.5H11"/>
              </svg>
            </button>
            <button type="button" aria-label="Redo move" title="Redo move" disabled={mode === "online" || cursor >= history.length - 1} onClick={handleRedo} className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-card text-ink hover:bg-mist disabled:opacity-40">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 14l5-5-5-5"/>
                <path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5v0A5.5 5.5 0 0 0 9.5 20H13"/>
              </svg>
            </button>
            <span className="ml-1 font-mono text-[12px] text-ink-muted">
              {chess.lastMove}
            </span>
          </div>

          <button type="button" onClick={resetGame} className="h-9 cursor-pointer rounded-lg border border-hairline bg-card px-4 text-[13px] font-medium text-ink hover:bg-mist">
            Reset Board
          </button>
        </div>
      </div>

      {/* Bottom-to-Top Custom Chess Room Modal */}
      {roomModalOpen ? (<div role="dialog" aria-modal="true" aria-label="Online Chess Match Room" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setRoomModalOpen(false);
            }} className="fixed inset-0 z-50 flex items-end justify-center bg-[#211B18]/45 p-4 backdrop-blur-[2px] sm:items-center">
          <div className="animate-slide-up w-full max-w-[480px] rounded-xl border border-hairline bg-card p-6 shadow-[0_24px_60px_rgba(43,35,32,0.28)]">
            <div className="mb-4 flex items-start justify-between gap-2 border-b border-hairline pb-3">
              <div>
                <h3 className="m-0 font-serif text-[22px] font-medium text-ink">
                  Online Chess Room
                </h3>
                <p className="mt-0.5 mb-0 text-[12px] text-ink-muted">
                  Create your own Room ID, name it, and lock it to your invited
                  friend.
                </p>
              </div>
              <button type="button" aria-label="Close chess modal" onClick={() => setRoomModalOpen(false)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-paper text-ink">
                ✕
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2 rounded-lg border border-hairline bg-paper p-1">
              <button type="button" onClick={() => {
                setModalTab("create");
                setOnlineError("");
            }} className={`cursor-pointer rounded-md py-1.5 text-[13px] font-medium ${modalTab === "create"
                ? "bg-card text-teal shadow-xs"
                : "text-ink-muted"}`}>
                Create Custom Room
              </button>
              <button type="button" onClick={() => {
                setModalTab("join");
                setOnlineError("");
            }} className={`cursor-pointer rounded-md py-1.5 text-[13px] font-medium ${modalTab === "join"
                ? "bg-card text-teal shadow-xs"
                : "text-ink-muted"}`}>
                Join Friend’s Room
              </button>
            </div>

            {onlineError ? (<p role="alert" className="mb-3 rounded-lg border border-hairline bg-alert px-3 py-2 text-[12px] font-medium text-ink">
                {onlineError}
              </p>) : null}

            {modalTab === "create" ? (<form onSubmit={handleCreateOnlineRoom} className="space-y-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-ink">
                    Your Custom Room ID
                  </label>
                  <input type="text" required value={customRoomId} onChange={(e) => setCustomRoomId(e.target.value.toUpperCase())} placeholder="e.g. MARK-MATCH-1" className="min-h-[40px] w-full rounded-lg border border-hairline bg-paper px-3 font-mono text-[13px] text-ink focus:border-teal focus:outline-none"/>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-ink">
                    Room Name
                  </label>
                  <input type="text" required value={roomNameInput} onChange={(e) => setRoomNameInput(e.target.value)} placeholder="e.g. Evening Trigonometry Rematch" className="min-h-[40px] w-full rounded-lg border border-hairline bg-paper px-3 text-[13px] text-ink focus:border-teal focus:outline-none"/>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-ink">
                    Friend’s Handle / Invited Name (Lock Room)
                  </label>
                  <input type="text" required value={opponentInput} onChange={(e) => setOpponentInput(e.target.value)} placeholder="e.g. /@zain (blocks accidental strangers)" className="min-h-[40px] w-full rounded-lg border border-hairline bg-paper px-3 text-[13px] text-ink focus:border-teal focus:outline-none"/>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setRoomModalOpen(false)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px]">
                    Cancel
                  </button>
                  <button type="submit" className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-medium text-on">
                    Create Locked Room
                  </button>
                </div>
              </form>) : (<form onSubmit={handleJoinOnlineRoom} className="space-y-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-ink">
                    Room ID
                  </label>
                  <input type="text" required value={joinIdInput} onChange={(e) => setJoinIdInput(e.target.value.toUpperCase())} placeholder="Paste friend's Room ID" className="min-h-[40px] w-full rounded-lg border border-hairline bg-paper px-3 font-mono text-[13px] text-ink focus:border-teal focus:outline-none"/>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-ink">
                    Your Invited Handle / Pass Name
                  </label>
                  <input type="text" required value={joinHandleInput} onChange={(e) => setJoinHandleInput(e.target.value)} placeholder="e.g. /@zain" className="min-h-[40px] w-full rounded-lg border border-hairline bg-paper px-3 text-[13px] text-ink focus:border-teal focus:outline-none"/>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setRoomModalOpen(false)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px]">
                    Cancel
                  </button>
                  <button type="submit" className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-medium text-on">
                    Verify &amp; Join
                  </button>
                </div>
              </form>)}
          </div>
        </div>) : null}
    </div>);
}
