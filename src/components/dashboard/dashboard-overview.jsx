import Link from "@/lib/navigation";
import { useRouter } from "@/lib/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { z } from "zod";
import { NenoLogo } from "@/components/dashboard/neno-logo";
import { QuickActionArt } from "@/components/dashboard/quick-action-art";
import {
  ANIMAL_BADGES,
  AnimalSticker,
  EmblemGlyph,
  FUN_BADGES,
  FunBadgeSeal,
  PaletteIcon,
  SET_COLORS,
  SET_ICON_OPTIONS,
  SET_LOOK_PRESETS,
  SetBadgeIcon,
  getSavedSetOrder,
  getSetTheme,
  saveSetAnimals,
  saveSetOrder,
  saveStickerPosition,
} from "@/components/dashboard/set-customization";
import { FilePreviewCard } from "@/components/documents/file-preview-card";
import { AddMaterialsModal } from "@/components/layout/add-materials-modal";
import { AppShell } from "@/components/layout/app-shell";
import { WelcomeOverlay } from "@/components/layout/splash-screen";
import { CustomSelect } from "@/components/shared/custom-select";
import { getTranslations } from "@/lib/i18n/translations";
import { useSyncedActiveSet } from "@/lib/student/activeSet";
import { triggerStudentRefresh } from "@/lib/student/StudentProvider";
import { createVoiceRecognizer } from "@/lib/student/voice";
const courseSchema = z.object({
    title: z
        .string()
        .trim()
        .min(2, "Enter a Study Set title (at least 2 characters).")
        .max(120),
    subject: z.string().trim().max(80),
});
const QUICK_TILES = [
    { href: "/flashcards", label: "Create Flashcards", kind: "flashcards" },
    { href: "/quizzes", label: "Take a Quiz", kind: "quiz" },
    { href: "/lectures", label: "Record Lecture", kind: "lectures" },
    { href: "/study-plan", label: "Plan Study Time", kind: "plan" },
    { href: "/neno", label: "Tutor Me", kind: "neno" },
    { href: "/documents", label: "Documents & Sets", kind: "documents" },
    { href: "/documents#upload", label: "Upload Materials", kind: "upload" },
    { href: "/audio-recaps", label: "Audio Recaps", kind: "audio" },
    { href: "/videos", label: "Explainer Slides", kind: "videos" },
    { href: "/games", label: "Play Chess", kind: "games" },
];
const QUICK_TILES_KEY = "sl_home_quick_tiles_v1";
const SET_DRAWINGS_KEY = "sl_set_drawings_v1";
const DRAW_INKS = ["#141414", "#FFFFFF", "#7B3FD3", "#E86A2C", "#D4A017", "#1F8A4C", "#0D8A8A"];

function loadSetDrawings() {
    if (typeof window === "undefined") return {};
    try {
        const raw = window.localStorage.getItem(SET_DRAWINGS_KEY);
        return raw ? JSON.parse(raw) : {};
    } catch {
        return {};
    }
}
export function DashboardOverview({ data, }) {
    const router = useRouter();
    const t = getTranslations(data.profile?.language);
    const [selectedSetId, setSelectedSetId] = useSyncedActiveSet(data.courses);
    const [portalPrompt, setPortalPrompt] = useState("");
    const [guidedActive, setGuidedActive] = useState(false);
    const [heroSetOpen, setHeroSetOpen] = useState(false);
    const [heroSetSearch, setHeroSetSearch] = useState("");
    const [heroHistoryOpen, setHeroHistoryOpen] = useState(false);
    const [heroHistorySearch, setHeroHistorySearch] = useState("");
    const [listeningHero, setListeningHero] = useState(false);
    const [customizeTilesOpen, setCustomizeTilesOpen] = useState(false);
    const [hiddenTileKinds, setHiddenTileKinds] = useState(() => {
        if (typeof window === "undefined") return [];
        try {
            const raw = window.localStorage.getItem(QUICK_TILES_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch {
            return [];
        }
    });
    const carouselRef = useRef(null);
    const heroBoxRef = useRef(null);
    const heroSetRef = useRef(null);
    const heroHistoryRef = useRef(null);
    const heroVoiceRef = useRef(null);
    const [deleteConfirmSet, setDeleteConfirmSet] = useState(null);
    const [deletingSet, setDeletingSet] = useState(false);
    const [deleteSetError, setDeleteSetError] = useState("");
    const [setOrder, setSetOrder] = useState(() => getSavedSetOrder());
    // Set CRUD + three-dot menu state
    const [openMenuSetId, setOpenMenuSetId] = useState(null);
    const [createModalOpen, setCreateModalOpen] = useState(false);
    const [courseTitle, setCourseTitle] = useState("");
    const [courseSubject, setCourseSubject] = useState("");
    const [creating, setCreating] = useState(false);
    const [createError, setCreateError] = useState("");
    const [renameSet, setRenameSet] = useState(null);
    const [renameValue, setRenameValue] = useState("");
    const [renaming, setRenaming] = useState(false);
    const [customizeSet, setCustomizeSet] = useState(null);
    const [customColor, setCustomColor] = useState("stone");
    const [customIcon, setCustomIcon] = useState("book");
    const [customAnimals, setCustomAnimals] = useState([]);
    const [customFun, setCustomFun] = useState("");
    const [customStickerPos, setCustomStickerPos] = useState({ x: 74, y: 18 });
    const [draggingSticker, setDraggingSticker] = useState(false);
    const [customSaveStatus, setCustomSaveStatus] = useState("idle"); // idle | saving | done
    const [customTab, setCustomTab] = useState("color"); // color | stickers | draw
    const [setDrawings, setSetDrawings] = useState(() => loadSetDrawings());
    const [drawStrokes, setDrawStrokes] = useState([]);
    const [drawTool, setDrawTool] = useState("pen"); // pen | eraser
    const [drawInk, setDrawInk] = useState("#141414");
    const [drawSize, setDrawSize] = useState(4);
    const [isDrawingStroke, setIsDrawingStroke] = useState(false);
    const [openFileMenuId, setOpenFileMenuId] = useState(null);
    const [setFilterLoading, setSetFilterLoading] = useState(false);
    const [welcomeMode, setWelcomeMode] = useState(() => {
        if (typeof window === "undefined")
            return "";
        if (window.sessionStorage.getItem("sl_just_onboarded") === "1") {
            window.sessionStorage.removeItem("sl_just_onboarded");
            window.sessionStorage.setItem("sl_welcome_shown", "1");
            return "new";
        }
        if (window.sessionStorage.getItem("sl_just_logged_in") === "1") {
            window.sessionStorage.removeItem("sl_just_logged_in");
            window.sessionStorage.setItem("sl_welcome_shown", "1");
            return (data.profile.absenceDays ?? 0) >= 2 ? "long_absence" : "daily";
        }
        if (window.sessionStorage.getItem("sl_welcome_shown") === "1")
            return "";
        window.sessionStorage.setItem("sl_welcome_shown", "1");
        if ((data.profile.absenceDays ?? 0) >= 2)
            return "long_absence";
        return "daily";
    });
    const [uploadOpen, setUploadOpen] = useState(false);
    useEffect(() => {
        function dismiss(e) {
            setOpenMenuSetId(null);
            setOpenFileMenuId(null);
            setCustomizeTilesOpen(false);
            if (heroSetRef.current && !heroSetRef.current.contains(e.target)) {
                setHeroSetOpen(false);
            }
            if (heroHistoryRef.current && !heroHistoryRef.current.contains(e.target)) {
                setHeroHistoryOpen(false);
            }
        }
        function handleEsc(e) {
            if (e.key === "Escape") {
                setCustomizeTilesOpen(false);
                setHeroSetOpen(false);
                setHeroHistoryOpen(false);
                setOpenMenuSetId(null);
                setOpenFileMenuId(null);
            }
        }
        document.addEventListener("mousedown", dismiss);
        document.addEventListener("keydown", handleEsc);
        return () => {
            document.removeEventListener("mousedown", dismiss);
            document.removeEventListener("keydown", handleEsc);
            heroVoiceRef.current?.stop();
        };
    }, []);
    function handlePortalAsk(e) {
        e.preventDefault();
        const q = portalPrompt.trim();
        const qs = new URLSearchParams();
        if (selectedSetId)
            qs.set("set", selectedSetId);
        if (guidedActive)
            qs.set("mode", "guided");
        if (q) {
            qs.set("q", q);
            qs.set("auto", "1");
        }
        const target = qs.toString() ? `/neno?${qs.toString()}` : "/neno";
        router.push(target);
    }
    function toggleHeroMic() {
        if (listeningHero) {
            heroVoiceRef.current?.stop();
            setListeningHero(false);
            return;
        }
        const rec = createVoiceRecognizer({
            language: data.profile?.language,
            onTranscript: (spoken) => setPortalPrompt(spoken),
            onEnd: () => setListeningHero(false),
            onError: () => setListeningHero(false),
        });
        if (!rec) return;
        heroVoiceRef.current = rec;
        setListeningHero(true);
        rec.start();
    }
    function toggleQuickTileVisibility(kind) {
        setHiddenTileKinds((prev) => {
            const next = prev.includes(kind)
                ? prev.filter((k) => k !== kind)
                : [...prev, kind];
            if (typeof window !== "undefined") {
                window.localStorage.setItem(QUICK_TILES_KEY, JSON.stringify(next));
            }
            return next;
        });
    }
    async function handleCreateCourse(event) {
        event.preventDefault();
        setCreateError("");
        const parsed = courseSchema.safeParse({
            title: courseTitle,
            subject: courseSubject || "Study Set",
        });
        if (!parsed.success) {
            setCreateError(parsed.error.issues[0]?.message ?? "Check set details.");
            return;
        }
        setCreating(true);
        try {
            const res = await fetch("/api/workspace/sets", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: parsed.data.title,
                    subject: parsed.data.subject || "Study Set",
                }),
            });
            const payload = (await res.json());
            if (!res.ok || !payload.set) {
                setCreateError(payload.error ?? "Could not create Study Set.");
                return;
            }
            setCourseTitle("");
            setCourseSubject("");
            setCreateModalOpen(false);
            setSelectedSetId(payload.set.id);
            setSetFilterLoading(true);
            window.setTimeout(() => setSetFilterLoading(false), 320);
            triggerStudentRefresh();
            router.refresh();
        }
        finally {
            setCreating(false);
        }
    }
    async function handleRenameSet(event) {
        event.preventDefault();
        if (!renameSet || !renameValue.trim())
            return;
        setRenaming(true);
        try {
            const res = await fetch("/api/workspace/sets", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: renameSet.id, title: renameValue.trim() }),
            });
            if (res.ok) {
                setRenameSet(null);
                setRenameValue("");
                router.refresh();
            }
        }
        finally {
            setRenaming(false);
        }
    }
    function openCustomizeModal(course) {
        const theme = getSetTheme(course);
        setCustomizeSet(course);
        setCustomColor(course.color || "stone");
        setCustomIcon(course.iconName || "book");
        setCustomAnimals(theme.animals.map((a) => a.id));
        setCustomFun(course.funBadge || "");
        setCustomStickerPos(theme.stickerPos || { x: 74, y: 18 });
        setCustomTab("color");
        setDrawStrokes(setDrawings[course.id] || []);
        setCustomSaveStatus("idle");
    }

    async function handleSaveCustomize(event) {
        event.preventDefault();
        if (!customizeSet)
            return;
        setCustomSaveStatus("saving");
        saveStickerPosition(customizeSet.id, customStickerPos);
        saveSetAnimals(customizeSet.id, customAnimals);
        const nextDrawings = { ...setDrawings, [customizeSet.id]: drawStrokes };
        setSetDrawings(nextDrawings);
        try {
            window.localStorage.setItem(SET_DRAWINGS_KEY, JSON.stringify(nextDrawings));
        } catch {
            // ignore storage errors
        }
        try {
            const res = await fetch("/api/workspace/sets", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    id: customizeSet.id,
                    color: customColor,
                    iconName: customIcon,
                    animalBadge: customAnimals[0] || "",
                    funBadge: customFun,
                }),
            });
            if (res.ok) {
                setCustomSaveStatus("done");
                triggerStudentRefresh();
                router.refresh();
                window.setTimeout(() => {
                    setCustomizeSet(null);
                    setCustomSaveStatus("idle");
                }, 600);
            }
            else {
                setCustomSaveStatus("idle");
            }
        }
        catch {
            setCustomSaveStatus("idle");
        }
    }
    async function handleDeleteSet(id) {
        setDeletingSet(true);
        setDeleteSetError("");
        try {
            const res = await fetch(`/api/workspace/sets?id=${encodeURIComponent(id)}`, {
                method: "DELETE",
            });
            const payload = await res.json().catch(() => ({}));
            if (res.ok) {
                setDeleteConfirmSet(null);
                if (selectedSetId === id) {
                    setSelectedSetId("");
                }
                triggerStudentRefresh();
                router.refresh();
            } else {
                setDeleteSetError(payload.error || "Could not delete Study Set.");
            }
        } catch {
            setDeleteSetError("Network error while deleting Study Set.");
        } finally {
            setDeletingSet(false);
        }
    }
    function selectSetWithShimmer(nextId) {
        setSelectedSetId(nextId);
        setSetFilterLoading(true);
        window.setTimeout(() => setSetFilterLoading(false), 280);
    }
    const orderedCourses = [...data.courses].sort((a, b) => {
        const ai = setOrder.indexOf(a.id);
        const bi = setOrder.indexOf(b.id);
        if (ai === -1 && bi === -1) return 0;
        if (ai === -1) return 1;
        if (bi === -1) return -1;
        return ai - bi;
    });
    const filteredMaterials = selectedSetId
        ? data.documents.filter((d) => d.courseId === selectedSetId)
        : data.documents;
    const recentMaterials = filteredMaterials.slice(0, 4);
    const activeSetObj = selectedSetId
        ? data.courses.find((c) => c.id === selectedSetId) ?? null
        : null;
    return (<AppShell activeRoute="dashboard" profile={data.profile} courses={data.courses} folders={data.folders} documents={data.documents} videos={data.videos} activities={data.activities} chatSessions={data.chatSessions}>
      <div className="space-y-12 pb-6">
        <WelcomeOverlay mode={welcomeMode} firstName={data.profile.firstName || data.profile.fullName?.split(" ")[0] || "Student"} onDismiss={() => setWelcomeMode("")}/>
        {data.loadError ? (<div role="alert" className="rounded-lg border border-hairline bg-alert p-4 text-[14px] text-ink">
            Could not load some workspace items: {data.loadError}
          </div>) : null}

        {/* Centered Portal Hero + StudyFetch-Style Searchable Set & Composer */}
        <section className="mx-auto max-w-[740px] space-y-6 pt-8 sm:pt-12">
          <div className="flex flex-col items-center gap-3 text-center">
            <NenoLogo size={54}/>
            <h1 className="m-0 font-serif text-[32px] font-medium tracking-[-0.02em] text-ink sm:text-[40px]">
              {t.home.heroTitle}
            </h1>
          </div>

          <div ref={heroBoxRef} onClick={(e) => e.stopPropagation()} className="relative">
            {/* Searchable Study Set Dropdown + Searchable History Strip */}
            <div className="flex items-center justify-between px-1">
              <div ref={heroSetRef} className="relative">
                <button
                  type="button"
                  aria-label="Select Active Study Set"
                  onClick={() => {
                    setHeroSetOpen((v) => !v);
                    setHeroHistoryOpen(false);
                  }}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-t-xl border border-b-0 border-hairline bg-card px-3.5 py-1.5 text-[12px] font-semibold text-ink hover:text-teal"
                >
                  <span className="h-2 w-2 rounded-full bg-teal"/>
                  <span className="max-w-[190px] truncate">
                    {activeSetObj?.title || t.home.allSets}
                  </span>
                  <span className="text-[10px] text-ink-muted">▾</span>
                </button>

                {heroSetOpen ? (
                  <div className="animate-flyout absolute top-full left-0 z-40 mt-1 w-64 rounded-2xl border border-hairline bg-card p-2 shadow-2xl">
                    <input
                      type="search"
                      value={heroSetSearch}
                      onChange={(e) => setHeroSetSearch(e.target.value)}
                      placeholder="Search study sets..."
                      className="mb-1.5 h-8 w-full rounded-lg border border-hairline bg-paper px-2.5 text-xs text-ink focus:border-teal focus:outline-none"
                    />
                    <div className="max-h-48 space-y-0.5 overflow-y-auto">
                      <button
                        type="button"
                        onClick={() => {
                          selectSetWithShimmer("");
                          setHeroSetOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium ${!selectedSetId ? "bg-mist text-teal" : "text-ink hover:bg-mist/60"}`}
                      >
                        <span>{t.home.allSets}</span>
                        {!selectedSetId ? <span>✓</span> : null}
                      </button>
                      {orderedCourses
                        .filter((c) => !heroSetSearch.trim() || c.title.toLowerCase().includes(heroSetSearch.toLowerCase()))
                        .map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              selectSetWithShimmer(c.id);
                              setHeroSetOpen(false);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium ${selectedSetId === c.id ? "bg-mist text-teal" : "text-ink hover:bg-mist/60"}`}
                          >
                            <span className="truncate">{c.title}</span>
                            {selectedSetId === c.id ? <span>✓</span> : null}
                          </button>
                        ))}
                    </div>
                    <div className="mt-1.5 border-t border-hairline pt-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setHeroSetOpen(false);
                          setCreateError("");
                          setCreateModalOpen(true);
                        }}
                        className="block w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-left text-[11.5px] font-semibold text-teal hover:bg-mist"
                      >
                        + Create new study set
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>

              <div ref={heroHistoryRef} className="relative pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setHeroHistoryOpen((v) => !v);
                    setHeroSetOpen(false);
                  }}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-[12px] font-medium text-ink-muted hover:bg-card hover:text-ink"
                >
                  <span>{t.home.history}</span>
                  <span className="text-[10px]">▾</span>
                </button>

                {heroHistoryOpen ? (
                  <div className="animate-flyout absolute right-0 bottom-full z-40 mb-1.5 w-72 rounded-2xl border border-hairline bg-card p-2.5 shadow-2xl">
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <input
                        type="search"
                        value={heroHistorySearch}
                        onChange={(e) => setHeroHistorySearch(e.target.value)}
                        placeholder="Search recent chats..."
                        className="h-8 flex-1 rounded-lg border border-hairline bg-paper px-2.5 text-xs text-ink focus:border-teal focus:outline-none"
                      />
                      <Link href="/neno" className="shrink-0 text-[11px] font-semibold text-teal no-underline hover:underline">
                        Open →
                      </Link>
                    </div>
                    <div className="max-h-48 space-y-0.5 overflow-y-auto">
                      {(data.chatSessions ?? []).filter((s) => !heroHistorySearch.trim() || (s.title || "").toLowerCase().includes(heroHistorySearch.toLowerCase())).length === 0 ? (
                        <p className="py-3 text-center text-xs text-ink-muted">No saved chats yet.</p>
                      ) : (
                        (data.chatSessions ?? [])
                          .filter((s) => !heroHistorySearch.trim() || (s.title || "").toLowerCase().includes(heroHistorySearch.toLowerCase()))
                          .slice(0, 8)
                          .map((sess) => (
                            <Link
                              key={sess.id}
                              href="/neno"
                              className="block truncate rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink no-underline hover:bg-mist"
                            >
                              {sess.title || "Untitled Chat"}
                            </Link>
                          ))
                      )}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            <form onSubmit={handlePortalAsk} className="rounded-2xl rounded-tl-none border border-black/10 bg-white p-3.5 shadow-[0_8px_28px_rgba(20,20,20,0.06)] transition-shadow duration-200 focus-within:border-[#141414]/45 focus-within:shadow-[0_12px_32px_rgba(20,20,20,0.09)]">
              <textarea
                rows={1}
                value={portalPrompt}
                onFocus={() => {
                  setHeroHistoryOpen(false);
                  setHeroSetOpen(false);
                }}
                onChange={(e) => {
                  setPortalPrompt(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 130)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handlePortalAsk(e);
                  }
                }}
                placeholder={t.home.placeholder}
                className="min-h-[36px] max-h-[130px] w-full resize-none overflow-y-auto bg-transparent px-1 py-1 text-[14px] leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={() => setUploadOpen(true)} className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg border border-hairline bg-paper px-2.5 text-[12px] font-medium text-ink transition-colors hover:border-ink/30 hover:bg-mist">
                    + {t.nav.upload}
                  </button>
                  <button
                    type="button"
                    onClick={() => setGuidedActive((v) => !v)}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-all ${guidedActive ? "border-black/15 bg-[#EFD9FB] text-[#141414]" : "border-black/10 bg-[#FAF8F4] text-[#5F5F5F] hover:bg-[#EFD9FB]/55 hover:text-[#141414]"}`}
                  >
                    Guided
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={toggleHeroMic}
                    aria-label={listeningHero ? "Stop voice input" : "Start voice input"}
                    className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border transition-colors ${listeningHero ? "border-teal bg-mist text-teal" : "border-hairline bg-paper text-ink-muted hover:text-ink"}`}
                  >
                    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/>
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                    </svg>
                  </button>
                  <button type="submit" aria-label={t.home.askFinn} className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[#141414] text-[14px] font-semibold text-white transition-transform hover:-translate-y-0.5 hover:opacity-90 active:scale-95">
                    ↑
                  </button>
                </div>
              </div>
            </form>
          </div>
        </section>

        {/* Quick Actions: 2 Clean Centered Rows of 5 Cards + Customize */}
        <section aria-label="Quick study actions" className="relative space-y-3">
          <div className="flex items-center justify-end gap-2">
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setCustomizeTilesOpen((v) => !v)}
                className="inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-hairline bg-card px-2.5 text-[11.5px] font-medium text-ink-muted hover:text-ink"
              >
                <span>Customize</span>
              </button>

              {customizeTilesOpen ? (
                <div className="animate-flyout absolute right-0 top-full z-40 mt-1.5 w-60 rounded-2xl border border-hairline bg-card p-2.5 shadow-2xl">
                  <div className="mb-1.5 flex items-center justify-between border-b border-hairline pb-1.5">
                    <span className="text-[11.5px] font-semibold text-ink">Visible Quick Actions</span>
                    <button
                      type="button"
                      onClick={() => {
                        setHiddenTileKinds([]);
                        if (typeof window !== "undefined") {
                          window.localStorage.removeItem(QUICK_TILES_KEY);
                        }
                      }}
                      className="cursor-pointer text-[11px] font-medium text-teal hover:underline"
                    >
                      Reset
                    </button>
                  </div>
                  <div className="max-h-56 space-y-1 overflow-y-auto">
                    {QUICK_TILES.map((tile) => {
                      const shown = !hiddenTileKinds.includes(tile.kind);
                      const label = t.home.quickActions[tile.kind] || tile.label;
                      return (
                        <label key={tile.kind} className="flex cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-[12px] text-ink hover:bg-mist/60">
                          <span>{label}</span>
                          <input
                            type="checkbox"
                            checked={shown}
                            onChange={() => toggleQuickTileVisibility(tile.kind)}
                            className="accent-teal"
                          />
                        </label>
                      );
                    })}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div ref={carouselRef} className="mx-auto grid max-w-[940px] grid-cols-2 gap-3.5 pt-1 pb-2 sm:grid-cols-3 lg:grid-cols-5">
            {QUICK_TILES.filter((tile) => !hiddenTileKinds.includes(tile.kind)).map((tile) => {
              const label =
                tile.kind === "games"
                  ? "Chess"
                  : (t.home.quickActions[tile.kind] || tile.label);
              return tile.kind === "upload" ? (<button key={tile.kind} type="button" onClick={() => setUploadOpen(true)} className="flex min-h-[112px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border border-hairline bg-card px-3 py-4 text-center transition-[border-color,background-color,box-shadow] duration-200 hover:border-teal/55 hover:bg-mist/35 hover:shadow-md">
                  <QuickActionArt kind={tile.kind}/>
                  <span className="text-[13px] font-semibold text-ink">
                    {label}
                  </span>
                </button>) : (<Link key={tile.kind} href={tile.href} className="flex min-h-[112px] flex-col items-center justify-center gap-2.5 rounded-2xl border border-hairline bg-card px-3 py-4 text-center no-underline transition-[border-color,background-color,box-shadow] duration-200 hover:border-teal/55 hover:bg-mist/35 hover:shadow-md">
                  <QuickActionArt kind={tile.kind}/>
                  <span className="text-[13px] font-semibold text-ink">
                    {label}
                  </span>
                </Link>);
            })}
          </div>
        </section>

        {/* Recent Study Sets (Portrait folder cards + Drag-and-Drop Reorder + Animal Stickers) */}
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              {t.home.recentSets}
            </h2>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => {
            setCreateError("");
            setCreateModalOpen(true);
        }} className="h-8 cursor-pointer rounded-lg border border-hairline bg-[#EFE9DD] px-3 text-[12px] font-medium text-ink transition-colors hover:border-ink/30 hover:bg-mist dark:bg-card">
                + {t.home.newBtn}
              </button>
            </div>
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <button type="button" onClick={() => {
            setCreateError("");
            setCreateModalOpen(true);
        }} className="flex min-h-[210px] min-w-0 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-black/15 bg-card p-5 text-center transition-all duration-200 hover:-translate-y-1 hover:border-[#141414]/45 hover:bg-[#FCF08E]/25">
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-black/10 bg-[#FAF8F4] text-[20px] font-medium text-ink">
                +
              </span>
              <span className="mt-3 text-[14px] font-semibold text-ink">
                Blank set
              </span>
              <span className="mt-1 text-[12px] text-ink-muted">
                {t.home.newSetDesc}
              </span>
            </button>

            {orderedCourses.map((course, idxInCourses) => {
            const docCount = data.documents.filter((d) => d.courseId === course.id).length;
            const isMenuOpen = openMenuSetId === course.id;
            const theme = getSetTheme(course);
            const isActiveSet = selectedSetId === course.id;
            return (<div key={course.id} className={`group relative min-w-0 pr-1.5 pb-1 ${isMenuOpen ? "z-50" : "z-10"}`}>
                  {/* StudyFetch-style peeking white paper stack behind folder */}
                  <div aria-hidden="true" className="pointer-events-none absolute top-2 right-0 bottom-2 left-4 rounded-2xl border border-black/10 bg-white shadow-xs transition-transform duration-200 group-hover:translate-x-0.5"/>
                  <div
                  className={`relative flex min-h-[210px] min-w-0 flex-col justify-between overflow-visible rounded-2xl border p-5 transition-all duration-200 group-hover:-translate-y-1 group-hover:-rotate-[0.6deg] hover:border-black/25 hover:shadow-[0_14px_30px_rgba(20,20,20,0.09)] ${theme.color.cls} ${isActiveSet ? "ring-2 ring-[#141414]/25 border-[#141414]/35" : "border-black/10"}`}
                >
                  {(setDrawings[course.id] || []).length > 0 ? (
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full rounded-3xl">
                      {(setDrawings[course.id] || []).map((st, sIdx) => (
                        <polyline key={sIdx} fill="none" stroke={st.color} strokeWidth={st.size} strokeLinecap="round" strokeLinejoin="round" points={st.points.map((pt) => `${pt.x},${pt.y}`).join(" ")} />
                      ))}
                    </svg>
                  ) : null}
                  {theme.animals.map((an, idx) => (
                    <div
                      key={an.id}
                      aria-hidden="true"
                      style={{
                        left: `${Math.min(86, theme.stickerPos.x - idx * 14)}%`,
                        top: `${Math.min(78, theme.stickerPos.y + (idx % 2) * 14)}%`,
                        transform: `translate(-50%, -50%) rotate(${idx % 2 === 0 ? -6 : 8}deg)`,
                      }}
                      className="pointer-events-none absolute z-10 drop-shadow-[0_3px_6px_rgba(43,35,32,0.18)]"
                    >
                      <AnimalSticker id={an.id} size={idx === 0 ? 42 : 34} />
                    </div>
                  ))}
                  <div className="relative z-20 flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Link href={`/documents?set=${course.id}`} className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-hairline/60 bg-card text-teal no-underline shadow-xs">
                        <SetBadgeIcon name={theme.icon} size={20}/>
                      </Link>
                      {theme.fun ? <FunBadgeSeal fun={theme.fun}/> : null}
                    </div>

                    <div className="relative flex items-center" onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
                      <button type="button" aria-label={`More options for ${course.title}`} onClick={() => setOpenMenuSetId(isMenuOpen ? null : course.id)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-card hover:text-ink">
                        ⋮
                      </button>

                      {isMenuOpen ? (<div className="animate-flyout absolute top-full right-0 z-50 mt-1 w-44 rounded-xl border border-hairline bg-card p-1.5 shadow-2xl">
                          <Link href={`/documents?set=${course.id}`} onClick={() => setOpenMenuSetId(null)} className="block rounded-lg px-3 py-1.5 text-[12.5px] font-medium text-ink no-underline hover:bg-mist">
                            Open Set
                          </Link>
                          <button type="button" onClick={() => {
                        setOpenMenuSetId(null);
                        openCustomizeModal(course);
                    }} className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12.5px] font-medium text-ink hover:bg-mist">
                            Customize folder
                          </button>
                          <button type="button" onClick={() => {
                        setOpenMenuSetId(null);
                        setRenameSet({ id: course.id, title: course.title });
                        setRenameValue(course.title);
                    }} className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12.5px] font-medium text-ink hover:bg-mist">
                            Rename
                          </button>
                          {orderedCourses.length > 1 ? (
                            <button type="button" onClick={() => {
                              setOpenMenuSetId(null);
                              const ids = orderedCourses.map((c) => c.id);
                              const swapWith = idxInCourses > 0 ? idxInCourses - 1 : 1;
                              [ids[idxInCourses], ids[swapWith]] = [ids[swapWith], ids[idxInCourses]];
                              setSetOrder(ids);
                              saveSetOrder(ids);
                            }} className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12.5px] font-medium text-ink hover:bg-mist">
                              {idxInCourses > 0 ? "Move Left ←" : "Move Right →"}
                            </button>
                          ) : null}
                          <button type="button" onClick={() => {
                        setOpenMenuSetId(null);
                        setDeleteConfirmSet(course);
                    }} className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12.5px] font-medium text-red-700 hover:bg-alert">
                            Delete study set
                          </button>
                        </div>) : null}
                    </div>
                  </div>

                  <div className="mt-4 flex items-end justify-between gap-2">
                    <Link href={`/courses/${course.id}`} className="min-w-0 flex-1 no-underline">
                      <p className="m-0 line-clamp-2 font-serif text-[18px] font-medium text-ink">
                        {course.title}
                      </p>
                      <p className="mt-1 mb-0 text-[12.5px] text-ink-muted">
                        {docCount} {docCount === 1 ? "material" : "materials"} ·{" "}
                        {course.subject || "Set"}
                      </p>
                    </Link>

                    <button type="button" title="Customize set theme & badges" aria-label={`Customize ${course.title}`} onClick={(e) => {
                e.stopPropagation();
                openCustomizeModal(course);
            }} className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-hairline/70 bg-card/85 text-ink-muted shadow-xs transition-colors hover:border-teal/50 hover:text-teal">
                      <PaletteIcon size={14}/>
                    </button>
                  </div>
                  <div className="mt-3 border-t border-black/8 pt-2.5">
                    <Link href={`/courses/${course.id}`} className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-ink/80 no-underline hover:text-ink">
                      <span>Open {course.title}</span>
                      <span>→</span>
                    </Link>
                  </div>
                </div>
                </div>);
        })}

            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="flex min-h-[224px] cursor-pointer flex-col items-center justify-center rounded-2xl border border-hairline bg-card/70 p-5 text-center transition-[border-color,background-color] hover:border-ink/30 hover:bg-mist/25"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-paper text-[18px] text-ink">
                ↑
              </span>
              <span className="mt-3 text-[14px] font-semibold text-ink">Import</span>
              <span className="mt-1 text-[12px] text-ink-muted">
                PDF, Docs, Python or C++
              </span>
            </button>
          </div>
        </section>

        {/* Recent Materials Visual Preview Row with "All study sets" dropdown filter */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              {t.home.recentMaterials}
            </h2>
            <div className="flex items-center gap-3">
              <CustomSelect
                ariaLabel="Filter recent materials by study set"
                className="min-w-[155px]"
                buttonClassName="h-8 text-[12px]"
                value={selectedSetId}
                onChange={(val) => selectSetWithShimmer(val)}
                options={[
                  { value: "", label: t.home.allSets },
                  ...orderedCourses.map((c) => ({ value: c.id, label: c.title })),
                ]}
              />
              <Link href={selectedSetId ? `/documents?set=${selectedSetId}` : "/documents"} className="text-[12px] font-medium text-teal no-underline hover:underline">
                {t.home.viewAll} →
              </Link>
            </div>
          </div>

          {setFilterLoading ? (<div aria-label="Loading materials" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[0, 1, 2, 3].map((slot) => (<div key={slot} className="h-[198px] rounded-xl border border-hairline bg-card p-4">
                  <div className="animate-skeleton h-4 w-20 rounded-md"/>
                  <div className="animate-skeleton mt-4 h-20 w-full rounded-lg"/>
                  <div className="animate-skeleton mt-4 h-4 w-3/4 rounded-md"/>
                </div>))}
            </div>) : recentMaterials.length === 0 ? (<div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-dashed border-hairline bg-card p-6 text-center sm:flex-row sm:text-left">
              <div>
                <p className="m-0 font-serif text-[18px] font-medium text-ink">
                  {activeSetObj ? `Sync "${activeSetObj.title}" with your Class` : "Sync with your Class"}
                </p>
                <p className="mt-1 mb-0 text-[13px] text-ink-muted">
                  Upload PDF, DOCX, TXT, PPT, Python, or C++ notes to get started.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={() => setUploadOpen(true)} className="h-9 cursor-pointer rounded-lg bg-teal px-4 text-[13px] font-semibold text-on">
                  + Upload Material
                </button>
              </div>
            </div>) : (<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recentMaterials.map((doc) => (<FilePreviewCard key={doc.id} doc={doc} isMenuOpen={openFileMenuId === doc.id} onToggleMenu={(id) => setOpenFileMenuId((cur) => (cur === id ? null : id))} onRename={() => {
                setOpenFileMenuId(null);
                router.push(`/documents?set=${doc.courseId}`);
            }} onDelete={async (id) => {
                setOpenFileMenuId(null);
                await fetch(`/api/workspace/materials?id=${encodeURIComponent(id)}`, { method: "DELETE" });
                triggerStudentRefresh();
            }}/>))}
            </div>)}
        </section>

        {/* StudyFetch-style Announcements Carousel */}
        <section>
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FCF08E] text-[13px] text-[#141414]">
              📣
            </span>
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              Announcements
            </h2>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                title: "A new home for your Highlights!",
                desc: "Save key passages from your notes and turn them into flashcards and quizzes.",
                href: "/highlights",
                tint: "bg-[#DFF8C8]",
                badge: "Highlights",
              },
              {
                title: "1:1 Tutor Me",
                desc: "Launch personalized voice and walkthrough tutoring grounded in your study sets.",
                href: "/neno",
                tint: "bg-[#EFD9FB]",
                badge: "Tutor Me",
              },
              {
                title: "Record Live Lectures",
                desc: "Capture live lecture transcripts and summarize them into clean notes in seconds.",
                href: "/lectures",
                tint: "bg-[#FCF08E]",
                badge: "Live Lecture",
              },
              {
                title: "The Study Calendar is here!",
                desc: "Track exams, study sessions, and daily goals in one calm schedule.",
                href: "/calendar",
                tint: "bg-[#BFEEF7]",
                badge: "Calendar",
              },
            ].map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="group flex flex-col justify-between rounded-2xl border border-hairline bg-card p-4 no-underline transition-all hover:-translate-y-0.5 hover:border-ink/25 hover:shadow-md"
              >
                <div>
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold text-[#141414] ${item.tint}`}>
                    {item.badge}
                  </span>
                  <h3 className="mt-2.5 mb-1 font-serif text-[16.5px] font-semibold text-ink group-hover:underline">
                    {item.title}
                  </h3>
                  <p className="m-0 text-[12px] leading-relaxed text-ink-muted">
                    {item.desc}
                  </p>
                </div>
                <span className="mt-3 text-[11.5px] font-semibold text-teal">
                  Explore →
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Recent Activities + Highlights & Deadlines */}
        <section className="grid min-w-0 gap-5 lg:grid-cols-2">
          <div className="min-w-0 rounded-2xl border border-hairline bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="m-0 font-serif text-[18px] font-medium text-ink">
                Recent Activities
              </h2>
              <Link href="/study-plan" className="text-[12px] font-medium text-teal no-underline hover:underline">
                View plan →
              </Link>
            </div>
            {(data.activities ?? []).length === 0 ? (
              <div className="flex flex-col items-center justify-center py-5 text-center">
                <div className="flex h-16 w-20 items-center justify-center rounded-full bg-[#DFF8C8]/75">
                  <NenoLogo size={46} mood="happy" />
                </div>
                <p className="mt-3 mb-0.5 font-serif text-[17px] font-semibold text-ink">
                  No activities yet
                </p>
                <p className="m-0 max-w-[300px] text-[12px] leading-relaxed text-ink-muted">
                  The flashcards, quizzes, and other activities you create in your study sets will appear here.
                </p>
                <Link href="/flashcards" className="mt-3 text-[12px] font-semibold text-teal no-underline hover:underline">
                  Choose a quick action →
                </Link>
              </div>
            ) : (
              <ul className="m-0 list-none space-y-2 p-0">
                {(data.activities ?? []).slice(0, 4).map((act) => (
                  <li key={act.id} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-hairline/70 bg-paper/70 px-3 py-2 text-[12.5px]">
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">{act.title}</span>
                    <span className="shrink-0 text-[11px] text-ink-muted">{act.actionType || "study"}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="min-w-0 rounded-2xl border border-hairline bg-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="m-0 font-serif text-[18px] font-medium text-ink">
                Highlights &amp; Deadlines
              </h2>
              <Link href="/calendar" className="text-[12px] font-medium text-teal no-underline hover:underline">
                Calendar →
              </Link>
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <Link href="/study-plan" className="flex flex-col gap-1 rounded-xl border border-dashed border-hairline bg-paper p-3.5 no-underline transition-colors hover:border-teal/50 hover:bg-mist/35">
                <span className="text-[13px] font-semibold text-ink">+ Add syllabus</span>
                <span className="text-[11.5px] text-ink-muted">Generate topic checklist in Study Plan</span>
              </Link>
              <Link href="/calendar" className="flex flex-col gap-1 rounded-xl border border-dashed border-hairline bg-paper p-3.5 no-underline transition-colors hover:border-teal/50 hover:bg-mist/35">
                <span className="text-[13px] font-semibold text-ink">+ Add exam</span>
                <span className="text-[11.5px] text-ink-muted">Set 2h / 1h reminders in Calendar</span>
              </Link>
            </div>
          </div>
        </section>
      </div>

      {/* Create Study Set Modal (Portaled to document.body so always viewport-centered) */}
      {createModalOpen && typeof document !== "undefined" ? createPortal(<div role="dialog" aria-modal="true" aria-label="New Study Set" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setCreateModalOpen(false);
            }} className="fixed inset-0 z-[100] flex items-center justify-center bg-[#211B18]/50 p-4">
          <form onSubmit={handleCreateCourse} className="animate-flyout w-full max-w-[460px] space-y-4 rounded-2xl border border-hairline bg-card p-6 shadow-[0_24px_60px_rgba(43,35,32,0.28)]">
            <div className="flex items-start justify-between gap-2">
              <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
                New Study Set
              </h2>
              <button type="button" aria-label="Close" onClick={() => setCreateModalOpen(false)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-mist hover:text-ink">
                ✕
              </button>
            </div>
            {createError ? (<p role="alert" className="m-0 rounded-lg bg-alert px-3 py-2 text-[13px] text-ink">
                {createError}
              </p>) : null}
            <input type="text" autoFocus required value={courseTitle} onChange={(e) => setCourseTitle(e.target.value)} placeholder="Set title (e.g. Data Structures, Trigonometry)" className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"/>
            <input type="text" value={courseSubject} onChange={(e) => setCourseSubject(e.target.value)} placeholder="Subject tag (optional)" className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"/>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setCreateModalOpen(false)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px] font-medium text-ink hover:bg-mist">
                Cancel
              </button>
              <button type="submit" disabled={creating} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-semibold text-on hover:opacity-95 disabled:opacity-60">
                {creating ? "Creating..." : "Create Set"}
              </button>
            </div>
          </form>
        </div>, document.body) : null}

      {/* Rename Study Set Modal */}
      {renameSet && typeof document !== "undefined" ? createPortal(<div role="dialog" aria-modal="true" aria-label="Rename Study Set" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setRenameSet(null);
            }} className="fixed inset-0 z-[100] flex items-center justify-center bg-[#211B18]/50 p-4">
          <form onSubmit={handleRenameSet} className="animate-flyout w-full max-w-[440px] space-y-4 rounded-2xl border border-hairline bg-card p-6 shadow-[0_24px_60px_rgba(43,35,32,0.28)]">
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              Rename Study Set
            </h2>
            <input type="text" autoFocus required value={renameValue} onChange={(e) => setRenameValue(e.target.value)} className="min-h-[42px] w-full rounded-lg border border-hairline bg-paper px-3.5 text-[14px] text-ink focus:border-teal focus:outline-none"/>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameSet(null)} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px]">
                Cancel
              </button>
              <button type="submit" disabled={renaming} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-semibold text-on">
                {renaming ? "Saving..." : "Save Name"}
              </button>
            </div>
          </form>
        </div>, document.body) : null}
      {/* 20-Theme + Draggable Sticker Customize Study Set Modal */}
      {customizeSet && typeof document !== "undefined" ? createPortal(<div role="dialog" aria-modal="true" aria-label="Customize Study Set" onClick={(e) => {
                if (e.target === e.currentTarget)
                    setCustomizeSet(null);
            }} className="fixed inset-0 z-[100] flex items-center justify-center bg-[#211B18]/50 p-4">
          <form onSubmit={handleSaveCustomize} className="animate-flyout max-h-[90vh] w-full max-w-[740px] overflow-y-auto rounded-2xl border border-hairline bg-card p-6 shadow-2xl">
            <div className="grid gap-6 md:grid-cols-[220px_1fr]">
              <div className="space-y-2">
                <div
                  onPointerDown={(e) => {
                    if (customTab !== "draw") return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = ((e.clientX - rect.left) / rect.width) * 100;
                    const y = ((e.clientY - rect.top) / rect.height) * 100;
                    if (drawTool === "eraser") {
                      setDrawStrokes((prev) =>
                        prev.filter((st) => !st.points.some((pt) => Math.hypot(pt.x - x, pt.y - y) < 8)),
                      );
                      return;
                    }
                    setIsDrawingStroke(true);
                    setDrawStrokes((prev) => [...prev, { color: drawInk, size: drawSize, points: [{ x, y }] }]);
                  }}
                  onPointerMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = ((e.clientX - rect.left) / rect.width) * 100;
                    const y = ((e.clientY - rect.top) / rect.height) * 100;
                    if (customTab === "draw" && isDrawingStroke && drawTool === "pen") {
                      setDrawStrokes((prev) => {
                        if (prev.length === 0) return prev;
                        const last = prev[prev.length - 1];
                        return [...prev.slice(0, -1), { ...last, points: [...last.points, { x, y }] }];
                      });
                      return;
                    }
                    if (!draggingSticker) return;
                    setCustomStickerPos({
                      x: Math.max(12, Math.min(86, x)),
                      y: Math.max(14, Math.min(82, y)),
                    });
                  }}
                  onPointerUp={() => {
                    setDraggingSticker(false);
                    setIsDrawingStroke(false);
                  }}
                  onPointerLeave={() => {
                    setDraggingSticker(false);
                    setIsDrawingStroke(false);
                  }}
                  className={`relative flex min-h-[210px] select-none flex-col justify-between rounded-2xl rounded-tr-[28px] border border-hairline p-5 ${customTab === "draw" ? "cursor-crosshair" : ""} ${(SET_COLORS.find((c) => c.id === customColor) ?? SET_COLORS[0]).cls}`}
                >
                  {drawStrokes.length > 0 ? (
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full rounded-2xl">
                      {drawStrokes.map((st, sIdx) => (
                        <polyline key={sIdx} fill="none" stroke={st.color} strokeWidth={st.size} strokeLinecap="round" strokeLinejoin="round" points={st.points.map((pt) => `${pt.x},${pt.y}`).join(" ")} />
                      ))}
                    </svg>
                  ) : null}
                  {customAnimals.map((id, idx) => (
                    <div
                      key={id}
                      onPointerDown={(e) => {
                        if (idx === 0) {
                          e.stopPropagation();
                          setDraggingSticker(true);
                        }
                      }}
                      title="Drag sticker anywhere on the cover"
                      style={{
                        left: `${Math.min(86, customStickerPos.x - idx * 14)}%`,
                        top: `${Math.min(80, customStickerPos.y + (idx % 2) * 14)}%`,
                        transform: `translate(-50%, -50%) rotate(${idx % 2 === 0 ? -6 : 8}deg)`,
                      }}
                      className={`absolute z-20 drop-shadow-[0_4px_8px_rgba(43,35,32,0.22)] ${idx === 0 ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"}`}
                    >
                      <AnimalSticker id={id} size={idx === 0 ? 44 : 34} />
                    </div>
                  ))}
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-hairline/60 bg-card text-teal shadow-xs">
                      <SetBadgeIcon name={customIcon} size={20}/>
                    </span>
                    {customFun ? (
                      <FunBadgeSeal fun={FUN_BADGES.find((b) => b.id === customFun)} />
                    ) : null}
                  </div>
                  <div>
                    <p className="m-0 font-serif text-[18px] font-medium text-ink">
                      {customizeSet.title}
                    </p>
                    <p className="mt-1 mb-0 text-[12px] text-ink-muted">
                      {customizeSet.subject || "Study Set"}
                    </p>
                  </div>
                </div>
                <p className="m-0 text-center text-[11.5px] text-ink-muted">
                  {customAnimals.length > 0 ? "Drag stickers anywhere on cover" : "Pick multiple animal stickers below"}
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                  <div>
                    <h2 className="m-0 font-serif text-[21px] font-medium text-ink">
                      Customize Study Set
                    </h2>
                    <p className="mt-0.5 mb-0 text-[12px] text-ink-muted">
                      Color presets, stickers, or draw directly on the folder.
                    </p>
                  </div>
                  <div className="inline-flex items-center rounded-full bg-paper p-1">
                    {[
                      { id: "color", label: "Color" },
                      { id: "stickers", label: "Stickers" },
                      { id: "draw", label: "Draw" },
                    ].map((tTab) => (
                      <button
                        key={tTab.id}
                        type="button"
                        onClick={() => setCustomTab(tTab.id)}
                        className={`cursor-pointer rounded-full px-3 py-1 text-[12px] font-semibold transition-colors ${
                          customTab === tTab.id
                            ? "bg-[#141414] text-white"
                            : "text-ink-muted hover:text-ink"
                        }`}
                      >
                        {tTab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {customTab === "color" ? (
                  <>
                <div>
                  <p className="mb-2 text-[12px] font-semibold text-ink">Or start from a look</p>
                  <div className="flex flex-wrap gap-1.5">
                    {SET_LOOK_PRESETS.map((preset) => (<button key={preset.id} type="button" onClick={() => {
                        setCustomColor(preset.color);
                        setCustomIcon(preset.icon);
                        setCustomAnimals(preset.animalBadge ? [preset.animalBadge] : []);
                        setCustomFun(preset.funBadge);
                    }} className="h-7 cursor-pointer rounded-full border border-hairline bg-paper px-3 text-[11.5px] font-medium text-ink transition-colors hover:border-teal hover:bg-mist">
                        {preset.label}
                      </button>))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[12px] font-semibold text-ink">Folder Colors</p>
                  <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                    {SET_COLORS.map((swatch) => (<button key={swatch.id} type="button" title={swatch.label} onClick={() => setCustomColor(swatch.id)} className={`h-8 w-8 cursor-pointer rounded-full border transition-transform ${customColor === swatch.id ? "scale-110 border-teal ring-2 ring-teal/35" : "border-hairline hover:scale-105"}`} style={{ backgroundColor: swatch.swatch }}/>))}
                  </div>
                </div>
                  </>
                ) : customTab === "stickers" ? (
                  <>
                <div>
                  <p className="mb-2 text-[12px] font-semibold text-ink">Education Icons</p>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
                    {SET_ICON_OPTIONS.map((ic) => (<button key={ic.id} type="button" onClick={() => setCustomIcon(ic.id)} className={`flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border text-[11.5px] font-medium transition-colors ${customIcon === ic.id ? "border-teal bg-mist text-teal" : "border-hairline bg-paper text-ink-muted hover:text-ink"}`}>
                        <SetBadgeIcon name={ic.id} size={14}/>
                        <span>{ic.label}</span>
                      </button>))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[12px] font-semibold text-ink">Mascot Stickers (Drag on cover)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {ANIMAL_BADGES.map((b) => {
                      const active = b.id === "" ? customAnimals.length === 0 : customAnimals.includes(b.id);
                      return (<button key={b.id || "none-animal"} type="button" title={b.label} onClick={() => {
                        if (b.id === "") {
                          setCustomAnimals([]);
                        } else {
                          setCustomAnimals((prev) =>
                            prev.includes(b.id)
                              ? prev.filter((x) => x !== b.id)
                              : [...prev, b.id],
                          );
                        }
                      }} className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 text-[12px] font-medium transition-colors ${active ? "border-teal bg-mist text-teal" : "border-hairline bg-paper text-ink-muted hover:text-ink"}`}>
                        {b.id ? <AnimalSticker id={b.id} size={22}/> : null}
                        <span>{b.label}</span>
                      </button>);
                    })}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-[12px] font-semibold text-ink">Fun Badges</p>
                  <div className="flex flex-wrap gap-1.5">
                    {FUN_BADGES.map((b) => (<button key={b.id || "none-fun"} type="button" title={b.label} onClick={() => setCustomFun(b.id)} className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium transition-colors ${customFun === b.id ? "border-teal bg-mist text-teal" : "border-hairline bg-paper text-ink-muted hover:text-ink"}`}>
                        <EmblemGlyph id={b.id} size={13}/>
                        <span>{b.label}</span>
                      </button>))}
                  </div>
                </div>
                  </>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-full bg-paper p-1">
                        {["pen", "eraser"].map((tool) => (
                          <button
                            key={tool}
                            type="button"
                            onClick={() => setDrawTool(tool)}
                            className={`cursor-pointer rounded-full px-3.5 py-1 text-[12px] font-semibold capitalize ${
                              drawTool === tool ? "bg-[#141414] text-white" : "text-ink-muted"
                            }`}
                          >
                            {tool}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setDrawStrokes([])}
                        className="h-8 cursor-pointer rounded-full border border-hairline bg-paper px-3 text-[12px] font-semibold text-ink hover:bg-mist"
                      >
                        Clear
                      </button>
                    </div>
                    <div>
                      <p className="mb-1.5 text-[12px] font-semibold text-ink">Ink Color</p>
                      <div className="flex flex-wrap gap-2">
                        {DRAW_INKS.map((inkHex) => (
                          <button
                            key={inkHex}
                            type="button"
                            onClick={() => {
                              setDrawTool("pen");
                              setDrawInk(inkHex);
                            }}
                            className={`h-7 w-7 cursor-pointer rounded-full border ${
                              drawInk === inkHex ? "scale-110 ring-2 ring-ink" : "border-hairline"
                            }`}
                            style={{ backgroundColor: inkHex }}
                          />
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="mb-1.5 text-[12px] font-semibold text-ink">Brush Size</p>
                      <div className="flex gap-2">
                        {[
                          { label: "Fine", val: 2.2 },
                          { label: "Medium", val: 4 },
                          { label: "Bold", val: 6.5 },
                        ].map((s) => (
                          <button
                            key={s.label}
                            type="button"
                            onClick={() => setDrawSize(s.val)}
                            className={`h-8 cursor-pointer rounded-full border px-3 text-[12px] font-semibold ${
                              drawSize === s.val ? "border-[#141414] bg-[#FCF08E] text-[#141414]" : "border-hairline bg-paper text-ink"
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <p className="m-0 text-[11.5px] text-ink-muted">
                      Draw directly on the folder cover preview on the left!
                    </p>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => {
                    setCustomColor(customizeSet.color || "stone");
                    setCustomIcon(customizeSet.iconName || "book");
                    setCustomAnimals(getSetTheme(customizeSet).animals.map((a) => a.id));
                    setCustomFun(customizeSet.funBadge || "");
                    setCustomizeSet(null);
                  }} className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px] font-medium text-ink">
                    Cancel
                  </button>
                  <button type="submit" disabled={customSaveStatus === "saving"} className="h-9 cursor-pointer rounded-lg bg-teal px-5 text-[13px] font-semibold text-on disabled:opacity-70">
                    {customSaveStatus === "saving" ? "Saving..." : customSaveStatus === "done" ? "Done ✓" : "Save Theme"}
                  </button>
                </div>
              </div>
            </div>
          </form>
        </div>, document.body) : null}


      {/* Delete Study Set Confirmation Modal */}
      {deleteConfirmSet && typeof document !== "undefined" ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Delete Study Set"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingSet) setDeleteConfirmSet(null);
          }}
          className="fixed inset-0 z-[110] flex items-center justify-center bg-[#211B18]/55 p-4 backdrop-blur-[1px]"
        >
          <div className="animate-flyout w-full max-w-[420px] space-y-4 rounded-2xl border border-hairline bg-card p-6 shadow-2xl">
            <h2 className="m-0 font-serif text-[21px] font-medium text-ink">
              Delete &ldquo;{deleteConfirmSet.title}&rdquo;?
            </h2>
            <p className="m-0 text-[13.5px] leading-relaxed text-ink-muted">
              This will permanently remove this Study Set along with its folders and uploaded files.
            </p>
            {deleteSetError ? (
              <p role="alert" className="m-0 rounded-lg bg-alert px-3 py-2 text-[12.5px] font-medium text-red-700">
                {deleteSetError}
              </p>
            ) : null}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingSet}
                onClick={() => setDeleteConfirmSet(null)}
                className="h-9 cursor-pointer rounded-lg border border-hairline bg-paper px-4 text-[13px] font-medium text-ink hover:bg-mist"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingSet}
                onClick={() => void handleDeleteSet(deleteConfirmSet.id)}
                className="h-9 cursor-pointer rounded-lg bg-[#B83B2E] px-5 text-[13px] font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
              >
                {deletingSet ? "Deleting..." : "Delete Study Set"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}

      {/* Bottom-to-Top Add Materials Modal */}
      <AddMaterialsModal open={uploadOpen} onClose={() => setUploadOpen(false)} userId={data.profile.id} courses={data.courses} folders={data.folders} defaultCourseId={selectedSetId}/>
    </AppShell>);
}
