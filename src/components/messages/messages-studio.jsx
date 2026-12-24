import Link from "@/lib/navigation";
import { useEffect, useRef, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { createClient } from "@/lib/supabase/client";

const CHAT_EMOJIS = [
  "😀", "😄", "😂", "🥳", "😎", "🤔", "👏", "🙌",
  "👍", "🔥", "💡", "📚", "📝", "🎯", "🏆", "☕",
  "♟️", "✅", "⚡", "🤝", "🚀", "🧠", "📌", "❤️",
];

const STUDY_STICKERS = [
  { id: "great_job", label: "Great Work!", accent: "#141414", bg: "#E3F5F1", sub: "Keep that streak going" },
  { id: "focus_mode", label: "Focus Mode", accent: "#1B4965", bg: "#E4EFF8", sub: "25m deep session" },
  { id: "need_help", label: "Help Me Check", accent: "#B85D19", bg: "#FDF0E4", sub: "Stuck on a problem" },
  { id: "quiz_ready", label: "Quiz Ready", accent: "#6F3F9E", bg: "#F2EAF9", sub: "Let's test this set" },
  { id: "gg_chess", label: "Chess GG!", accent: "#141414", bg: "#E6F3EB", sub: "Good match" },
  { id: "coffee_break", label: "5m Break", accent: "#7E563B", bg: "#F6ECE4", sub: "Recharge & resume" },
];

function StickerEmblem({ id, color = "#141414" }) {
  if (id === "great_job") {
    return (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2">
        <path d="M12 2l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 16.8l-5.8 3.1 1.1-6.5L2.6 8.8l6.5-.9L12 2z" fill={`${color}22`}/>
      </svg>
    );
  }
  if (id === "focus_mode") {
    return (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2">
        <circle cx="12" cy="12" r="9" fill={`${color}18`}/>
        <circle cx="12" cy="12" r="4"/>
        <circle cx="12" cy="12" r="1.2" fill={color}/>
      </svg>
    );
  }
  if (id === "need_help") {
    return (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2">
        <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.2 1.4 1.3 2.4h5c.1-1 .6-1.8 1.3-2.4A6 6 0 0 0 12 3Z" fill={`${color}18`}/>
      </svg>
    );
  }
  if (id === "quiz_ready") {
    return (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2">
        <rect x="4" y="4" width="16" height="16" rx="4" fill={`${color}18`}/>
        <path d="m9 12 2 2 4-4"/>
      </svg>
    );
  }
  if (id === "gg_chess") {
    return (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2">
        <path d="M6 20h12M8 20c0-4 2-6 4-8l-2-1.5c1-1.5 2.5-2.5 4.5-2.5V10l2 1.5c-1 1.5-2.5 2-3.5 3.5V20" fill={`${color}18`}/>
      </svg>
    );
  }
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2">
      <path d="M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8Z" fill={`${color}18`}/>
      <line x1="6" y1="2" x2="6" y2="4"/>
      <line x1="10" y1="2" x2="10" y2="4"/>
    </svg>
  );
}

function StickerBadge({ stickerId }) {
  const st = STUDY_STICKERS.find((s) => s.id === stickerId);
  if (!st) return null;
  return (
    <div
      style={{ backgroundColor: st.bg, borderColor: `${st.accent}44` }}
      className="mb-1.5 inline-flex items-center gap-3 rounded-2xl rounded-bl-sm border px-3.5 py-2.5 text-ink shadow-xs"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/80 shadow-xs">
        <StickerEmblem id={st.id} color={st.accent} />
      </div>
      <div className="min-w-0">
        <p style={{ color: st.accent }} className="m-0 font-serif text-[15px] font-semibold leading-tight">
          {st.label}
        </p>
        <p className="m-0 text-[11px] text-[#3E4845]">{st.sub}</p>
      </div>
    </div>
  );
}

export function MessagesStudio({ data }) {
  const fileRef = useRef(null);
  const [search, setSearch] = useState("");
  const [peers, setPeers] = useState([]);
  const [selectedPeer, setSelectedPeer] = useState(null);
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [pickerTab, setPickerTab] = useState(""); // "" | "emoji" | "sticker"
  const [replyTarget, setReplyTarget] = useState(null);
  const [uploadingFile, setUploadingFile] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadPeers() {
      try {
        const res = await fetch(
          `/api/messages?q=${encodeURIComponent(search.trim())}${
            selectedPeer ? `&peerId=${encodeURIComponent(selectedPeer.id)}` : ""
          }`,
          { cache: "no-store" },
        );
        if (!res.ok || !active) return;
        const body = await res.json();
        setPeers(body.peers ?? []);
        if (selectedPeer && body.messages) {
          setMessages(body.messages);
        }
      } catch {
        // Ignore transient network issue
      }
    }
    void loadPeers();
    const timer = window.setInterval(() => {
      if (selectedPeer) void loadPeers();
    }, 4500);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [search, selectedPeer]);

  async function selectStudent(peer) {
    setSelectedPeer(peer);
    setReplyTarget(null);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/messages?peerId=${encodeURIComponent(peer.id)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const body = await res.json();
      setMessages(body.messages ?? []);
    } catch {
      setErrorMsg("Could not load conversation.");
    }
  }

  function backToList() {
    setSelectedPeer(null);
    setMessages([]);
    setReplyTarget(null);
    setPickerTab("");
    setErrorMsg("");
  }

  async function postPayload(payload) {
    if (!selectedPeer || sending) return;
    setSending(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientId: selectedPeer.id,
          replyToId: replyTarget?.id || null,
          replyPreview: replyTarget?.body?.slice(0, 120) || null,
          ...payload,
        }),
      });
      const body = await res.json();
      if (!res.ok || !body.message) {
        setErrorMsg(body.error || "Could not send message.");
        return;
      }
      setMessages((prev) => [...prev, body.message]);
      setDraft("");
      setReplyTarget(null);
      setPickerTab("");
    } finally {
      setSending(false);
    }
  }

  async function sendMessage(e) {
    e.preventDefault();
    if (!draft.trim()) return;
    await postPayload({ body: draft.trim() });
  }

  async function sendChessInvite() {
    const roomCode = `CHESS-${Math.floor(1000 + (Date.now() % 9000))}`;
    await postPayload({
      body: `Join my Study Loop Chess match! Room ID: ${roomCode}`,
      roomCode,
    });
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !selectedPeer) return;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const allowed = new Set(["pdf", "docx", "txt", "ppt", "pptx", "py", "cpp", "png", "jpg", "jpeg"]);
    if (!allowed.has(ext) || file.size > 5 * 1024 * 1024) {
      setErrorMsg("Allowed chat attachments up to 5 MB: PDF, DOCX, TXT, PPT, PY, CPP, PNG/JPG.");
      return;
    }
    const supabase = createClient();
    const courseId = data.courses[0]?.id || "chat";
    if (!supabase) return;
    setUploadingFile(true);
    setErrorMsg("");
    try {
      const safeName = file.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(0, 60);
      const storagePath = `${data.profile.id}/${courseId}/chat-${Date.now()}-${safeName}`;
      const { error: upErr } = await supabase.storage
        .from("materials")
        .upload(storagePath, file, { upsert: true });
      if (upErr) {
        setErrorMsg(upErr.message || "Could not upload attachment.");
        return;
      }
      const { data: signed } = await supabase.storage
        .from("materials")
        .createSignedUrl(storagePath, 60 * 60 * 24 * 7);
      await postPayload({
        body: `Shared file: ${file.name}`,
        attachmentName: file.name,
        attachmentUrl: signed?.signedUrl || "",
      });
    } finally {
      setUploadingFile(false);
    }
  }

  return (
    <AppShell
      activeRoute="messages"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="grid min-h-[calc(100vh-140px)] min-w-0 gap-4 md:grid-cols-[290px_1fr]">
        {/* Left Student Search & Peers List */}
        <div className={`${selectedPeer ? "hidden md:flex" : "flex"} min-h-0 min-w-0 flex-col rounded-2xl border border-hairline/75 bg-card/85 p-4 transition-colors`}>
          <p className="m-0 font-serif text-[20px] font-medium text-ink">
            Student Chat
          </p>
          <p className="mt-0.5 mb-3 text-[12px] text-ink-muted">
            Message classmates by /@handle, share files, or invite to Chess
          </p>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search /@handle or name..."
            className="mb-3 h-10 rounded-xl border border-hairline bg-paper/80 px-3 text-[13px] text-ink transition-colors focus:border-teal focus:bg-card focus:outline-none"
          />

          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            {peers.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-hairline/70 bg-paper/55 px-4 py-8 text-center">
                <p className="m-0 text-[13px] font-medium text-ink-muted">
                  {search.trim() ? `No classmates match "${search}" yet.` : "Search by /@handle or first name to connect"}
                </p>
              </div>
            ) : (
              peers.map((peer) => {
                const active = selectedPeer?.id === peer.id;
                return (
                  <button
                    key={peer.id}
                    type="button"
                    onClick={() => void selectStudent(peer)}
                    className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-3 text-left transition-colors md:py-2.5 ${
                      active ? "bg-mist text-ink" : "hover:bg-paper"
                    }`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal font-serif text-[14px] font-semibold text-on">
                      {(peer.first_name?.[0] || peer.full_name?.[0] || "S").toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-semibold text-ink">
                        {peer.full_name}
                      </span>
                      <span className="block truncate font-mono text-[11px] text-teal">
                        /@{peer.username}
                      </span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Rich Chat Thread */}
        <div className={`${selectedPeer ? "flex" : "hidden md:flex"} min-w-0 flex-col overflow-hidden rounded-2xl border border-hairline/75 bg-card/85`}>
          {selectedPeer ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-hairline px-3 py-3 md:px-5 md:py-3.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={backToList}
                    aria-label="Back to chats"
                    className="-ml-1 flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink transition-colors hover:bg-mist md:hidden"
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M15 18l-6-6 6-6"/>
                    </svg>
                  </button>
                  <div className="min-w-0">
                    <p className="m-0 truncate font-serif text-[17px] font-medium text-ink md:text-[18px]">
                      {selectedPeer.full_name}
                    </p>
                    <p className="m-0 truncate font-mono text-[11px] text-teal md:text-[11.5px]">
                      /@{selectedPeer.username}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void sendChessInvite()}
                  disabled={sending}
                  className="h-8 shrink-0 cursor-pointer rounded-lg border border-hairline bg-paper px-2.5 text-[12px] font-semibold whitespace-nowrap text-ink hover:border-teal md:px-3"
                >
                  <span className="hidden sm:inline">Invite to Chess ♟</span>
                  <span className="sm:hidden">Chess ♟</span>
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {messages.length === 0 ? (
                  <p className="py-12 text-center text-[13.5px] text-ink-muted">
                    Say hello or drop a study file to start collaborating with {selectedPeer.full_name}.
                  </p>
                ) : (
                  messages.map((m) => {
                    const isMe = m.sender_id === data.profile.id;
                    return (
                      <div key={m.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`group relative max-w-[78%] rounded-2xl px-4 py-2.5 text-[13.5px] ${
                            isMe ? "bg-teal text-on" : "border border-hairline bg-paper text-ink"
                          }`}
                        >
                          {m.reply_preview ? (
                            <div
                              className={`mb-1.5 rounded-lg border-l-2 px-2.5 py-1 text-[11.5px] ${
                                isMe ? "border-white/60 bg-white/15 text-white/90" : "border-teal bg-card text-ink-muted"
                              }`}
                            >
                              {m.reply_preview}
                            </div>
                          ) : null}

                          {m.sticker_id ? <StickerBadge stickerId={m.sticker_id} /> : null}

                          <p className="m-0 whitespace-pre-wrap">{m.body}</p>

                          {m.attachment_name ? (
                            <div className="mt-2">
                              {m.attachment_url ? (
                                <a
                                  href={m.attachment_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[12px] font-semibold no-underline ${
                                    isMe ? "bg-white/20 text-white" : "bg-card text-teal border border-hairline"
                                  }`}
                                >
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                                  </svg>
                                  <span>{m.attachment_name}</span>
                                </a>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[12px] opacity-85">
                                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                    <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                                  </svg>
                                  <span>{m.attachment_name}</span>
                                </span>
                              )}
                            </div>
                          ) : null}

                          {m.room_code ? (
                            <Link
                              href={`/games?room=${encodeURIComponent(m.room_code)}`}
                              className={`mt-2 inline-block rounded-lg px-3 py-1 text-[12px] font-semibold no-underline ${
                                isMe ? "bg-white/20 text-white" : "bg-teal text-on"
                              }`}
                            >
                              Open Room {m.room_code} →
                            </Link>
                          ) : null}

                          <button
                            type="button"
                            onClick={() => setReplyTarget(m)}
                            className={`mt-1 block cursor-pointer border-0 bg-transparent p-0 text-[10.5px] opacity-70 hover:opacity-100 ${
                              isMe ? "text-white" : "text-ink-muted"
                            }`}
                          >
                            Quote reply
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {errorMsg ? (
                <p className="mx-5 mb-2 rounded-lg bg-alert px-3 py-1.5 text-[12px] text-ink">
                  {errorMsg}
                </p>
              ) : null}

              {/* Reply Preview Quote Strip */}
              {replyTarget ? (
                <div className="mx-4 mb-1 flex items-center justify-between gap-2 rounded-xl border border-teal/35 bg-mist/45 px-3 py-1.5 text-[12px]">
                  <span className="truncate text-ink">
                    Replying to: <strong>{replyTarget.body}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTarget(null)}
                    className="cursor-pointer text-ink-muted hover:text-ink"
                  >
                    ✕
                  </button>
                </div>
              ) : null}

              {/* Emoji & Study Sticker Pickers with explicit Close (×) control */}
              {pickerTab ? (
                <div className="mx-4 mb-2 rounded-2xl border border-hairline bg-paper p-3 shadow-sm">
                  <div className="mb-2 flex items-center justify-between gap-2 border-b border-hairline pb-1.5">
                    <div className="flex min-w-0 gap-1">
                      <button
                        type="button"
                        onClick={() => setPickerTab("emoji")}
                        className={`cursor-pointer rounded-md px-2 py-1 text-[11.5px] font-semibold uppercase tracking-wide ${pickerTab === "emoji" ? "bg-mist text-ink" : "text-ink-muted hover:text-ink"}`}
                      >
                        Emoji
                      </button>
                      <button
                        type="button"
                        onClick={() => setPickerTab("sticker")}
                        className={`cursor-pointer rounded-md px-2 py-1 text-[11.5px] font-semibold uppercase tracking-wide ${pickerTab === "sticker" ? "bg-mist text-ink" : "text-ink-muted hover:text-ink"}`}
                      >
                        Stickers
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label="Close picker"
                      onClick={() => setPickerTab("")}
                      className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-muted hover:bg-card hover:text-ink"
                    >
                      ✕
                    </button>
                  </div>
                  {pickerTab === "emoji" ? (
                    <div className="grid grid-cols-8 gap-1">
                      {CHAT_EMOJIS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => setDraft((prev) => `${prev}${em}`)}
                          className="flex h-8 cursor-pointer items-center justify-center rounded-lg text-[18px] hover:bg-card"
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {STUDY_STICKERS.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() =>
                            void postPayload({ body: s.label, stickerId: s.id })
                          }
                          style={{ backgroundColor: s.bg }}
                          className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-hairline px-3 py-2 text-left transition hover:scale-[1.02] hover:border-teal"
                        >
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/85">
                            <StickerEmblem id={s.id} color={s.accent} />
                          </span>
                          <span className="min-w-0">
                            <span style={{ color: s.accent }} className="block truncate font-serif text-[13.5px] font-semibold">
                              {s.label}
                            </span>
                            <span className="block truncate text-[10.5px] text-[#3E4845]">{s.sub}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              <form onSubmit={sendMessage} className="flex items-center gap-1.5 border-t border-hairline p-2.5 sm:gap-2 sm:p-3.5">
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.ppt,.pptx,.py,.cpp,.png,.jpg,.jpeg"
                  onChange={(e) => void handleFileUpload(e)}
                  className="hidden"
                />

                <button
                  type="button"
                  title="Attach study file"
                  disabled={uploadingFile}
                  onClick={() => fileRef.current?.click()}
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-hairline bg-paper text-ink-muted hover:bg-mist hover:text-ink disabled:opacity-50"
                >
                  {uploadingFile ? "…" : (
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>
                    </svg>
                  )}
                </button>
                <button
                  type="button"
                  title="Emojis"
                  onClick={() => setPickerTab((p) => (p === "emoji" ? "" : "emoji"))}
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-hairline bg-paper text-ink-muted hover:bg-mist hover:text-ink"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <circle cx="12" cy="12" r="10"/>
                    <path d="M8 14s1.5 2 4 2 4-2 4-2"/>
                    <line x1="9" y1="9" x2="9.01" y2="9"/>
                    <line x1="15" y1="9" x2="15.01" y2="9"/>
                  </svg>
                </button>
                <textarea
                  rows={1}
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.style.height = "auto";
                      void sendMessage(e);
                    }
                  }}
                  placeholder={`Message ${selectedPeer.full_name}...`}
                  className="min-h-[40px] max-h-[120px] min-w-0 flex-1 resize-none overflow-y-auto rounded-xl border border-hairline bg-paper/80 px-3.5 py-2 text-[13.5px] leading-relaxed text-ink focus:border-teal focus:bg-card focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Send message"
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl bg-teal text-[13px] font-semibold text-on disabled:opacity-50 sm:w-auto sm:px-5"
                >
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="sm:hidden">
                    <path d="M22 2 11 13"/>
                    <path d="M22 2 15 22l-4-9-9-4 20-7z"/>
                  </svg>
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <img
                src="/illustrations/chat-empty.jpg"
                alt="Student chat notebooks and chess illustration"
                className="mb-4 h-48 w-48 max-w-full rounded-2xl object-contain mix-blend-multiply dark:mix-blend-normal"
              />
              <p className="m-0 font-serif text-[23px] font-medium text-ink">
                Rich Student Chat
              </p>
              <p className="mt-1.5 mb-0 max-w-sm text-[13.5px] leading-relaxed text-ink-muted">
                Select a classmate on the left to chat with emojis, stickers, quoted replies, file sharing, or Chess invites.
              </p>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
