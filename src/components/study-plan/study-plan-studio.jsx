import Link, { useRouter } from "@/lib/navigation";
import { useMemo, useState } from "react";
import { AnimalSticker, SetBadgeIcon, getSetTheme } from "@/components/dashboard/set-customization";
import { AppShell } from "@/components/layout/app-shell";
import { CustomSelect } from "@/components/shared/custom-select";
import { useSyncedActiveSet } from "@/lib/student/activeSet";
import { logStudentActivity } from "@/lib/student/activity";
import { triggerStudentRefresh } from "@/lib/student/StudentProvider";
import { createClient } from "@/lib/supabase/client";

const CONFIDENCE_LEVELS = [
  { id: "low", keyNum: "1", label: "Not Very Confident", tone: "bg-[#FCE4D4] text-[#7A3516] border-[#E7B596]" },
  { id: "mid", keyNum: "2", label: "Somewhat Confident", tone: "bg-[#EFD9FB] text-[#141414] border-[#CBB6E8]" },
  { id: "high", keyNum: "3", label: "Very Confident", tone: "bg-[#DFF8C8] text-[#141414] border-[#A7D996]" },
];

const PLAN_COLORS = [
  { id: "yellow", label: "Butter Yellow", dot: "bg-[#FCF08E]", ring: "border-[#E3CE4A]" },
  { id: "lilac", label: "Soft Lilac", dot: "bg-[#EFD9FB]", ring: "border-[#CBB0DB]" },
  { id: "sky", label: "Sky Cyan", dot: "bg-[#BFEEF7]", ring: "border-[#8FD4E3]" },
  { id: "mint", label: "Lime Mint", dot: "bg-[#DFF8C8]", ring: "border-[#A7D996]" },
];

export function StudyPlanStudio({ data }) {
  const router = useRouter();
  const [selectedSetId, setSelectedSetId] = useSyncedActiveSet(data.courses, { allowAll: false });
  const [busyTaskId, setBusyTaskId] = useState(null);
  const [optimisticDone, setOptimisticDone] = useState({});
  const [newTaskText, setNewTaskText] = useState("");
  const [planTopicDraft, setPlanTopicDraft] = useState("");
  const [openTaskMenuId, setOpenTaskMenuId] = useState(null);
  const [addingTask, setAddingTask] = useState(false);
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // StudyFetch-style Plan Tabs & Creation Wizard
  const [customPlans, setCustomPlans] = useState([]);
  const [activePlanId, setActivePlanId] = useState("all");
  const [planMenuOpenId, setPlanMenuOpenId] = useState(null);
  const [wizardStage, setWizardStage] = useState(null); // null | "choose" | "materials"
  const [materialSearch, setMaterialSearch] = useState("");
  const [pickedMaterialIds, setPickedMaterialIds] = useState([]);
  const [creatingWizardPlan, setCreatingWizardPlan] = useState(false);

  // StudyFetch-style Toolbar (Sort, Filter, Edit mode)
  const [sortBy, setSortBy] = useState("recommended");
  const [filterBy, setFilterBy] = useState("all"); // all | pending | done | saved
  const [editMode, setEditMode] = useState(false);
  const [savedForLaterIds, setSavedForLaterIds] = useState({});
  const [skippedIds, setSkippedIds] = useState({});
  const [selectedTopicIds, setSelectedTopicIds] = useState([]);

  // StudyFetch-style Topic Quick-Launch Feature Modal
  const [quickLaunchTopic, setQuickLaunchTopic] = useState(null);
  const [showMoreFeatures, setShowMoreFeatures] = useState(false);

  // Syllabus & Exam modal state
  const [syllabusOpen, setSyllabusOpen] = useState(false);
  const [syllabusDraft, setSyllabusDraft] = useState("");
  const [examOpen, setExamOpen] = useState(false);
  const [examDraft, setExamDraft] = useState("");
  const [savingMeta, setSavingMeta] = useState(false);

  // Interactive Confidence Quiz Runner state
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizPicked, setQuizPicked] = useState({});
  const [quizConfidence, setQuizConfidence] = useState({});
  const [quizDone, setQuizDone] = useState(false);

  const activeSet = useMemo(
    () => data.courses.find((c) => c.id === selectedSetId) ?? data.courses[0] ?? null,
    [data.courses, selectedSetId],
  );

  const setMaterials = useMemo(
    () =>
      data.documents.filter((d) => !activeSet?.id || d.courseId === activeSet.id),
    [data.documents, activeSet?.id],
  );

  const filteredMaterials = useMemo(() => {
    const q = materialSearch.trim().toLowerCase();
    if (!q) return setMaterials;
    return setMaterials.filter((m) => m.title.toLowerCase().includes(q));
  }, [setMaterials, materialSearch]);

  const scopedTasks = useMemo(
    () =>
      (selectedSetId
        ? data.tasks.filter((t) => t.courseId === selectedSetId)
        : data.tasks
      ).map((t) =>
        Object.prototype.hasOwnProperty.call(optimisticDone, t.id)
          ? { ...t, done: optimisticDone[t.id] }
          : t,
      ),
    [data.tasks, selectedSetId, optimisticDone],
  );

  const activePlanObj = customPlans.find((p) => p.id === activePlanId) ?? null;

  const visibleTasks = useMemo(() => {
    let list = scopedTasks.filter((t) => !skippedIds[t.id]);
    if (activePlanObj?.taskIds?.length) {
      const idSet = new Set(activePlanObj.taskIds);
      list = list.filter((t) => idSet.has(t.id));
    }
    if (filterBy === "pending") list = list.filter((t) => !t.done);
    else if (filterBy === "done") list = list.filter((t) => t.done);
    else if (filterBy === "saved") list = list.filter((t) => savedForLaterIds[t.id]);

    if (sortBy === "alpha") {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortBy === "status") {
      list = [...list].sort((a, b) => Number(a.done) - Number(b.done));
    }
    return list;
  }, [scopedTasks, skippedIds, activePlanObj, filterBy, savedForLaterIds, sortBy]);

  const doneCount = scopedTasks.filter((t) => t.done).length;
  const planPercent =
    scopedTasks.length > 0 ? Math.round((doneCount / scopedTasks.length) * 100) : 0;

  const examDaysLeft = useMemo(() => {
    if (!activeSet?.examDate) return null;
    const now = new Date();
    const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const examLocal = new Date(`${activeSet.examDate}T00:00:00`).getTime();
    return Math.round((examLocal - todayLocal) / 86_400_000);
  }, [activeSet?.examDate]);

  async function handleToggleTask(task) {
    const supabase = createClient();
    if (!supabase) return;
    const nextDone = !task.done;
    setOptimisticDone((prev) => ({ ...prev, [task.id]: nextDone }));
    setBusyTaskId(task.id);
    try {
      const { error } = await supabase
        .from("study_tasks")
        .update({ done: nextDone })
        .eq("id", task.id);
      if (error) {
        setOptimisticDone((prev) => ({ ...prev, [task.id]: task.done }));
        setErrorMsg(error.message);
      } else if (nextDone) {
        void logStudentActivity(supabase, "task_complete", `Completed "${task.title}"`);
      }
      triggerStudentRefresh();
      router.refresh();
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleRedoAllCompleted() {
    const completedIds = scopedTasks.filter((t) => t.done).map((t) => t.id);
    if (completedIds.length === 0) return;
    const supabase = createClient();
    if (!supabase) return;
    setGeneratingPlan(true);
    try {
      const { error } = await supabase
        .from("study_tasks")
        .update({ done: false })
        .in("id", completedIds);
      if (error) setErrorMsg(error.message);
      else setStatusMsg(`Unlocked ${completedIds.length} steps for Redo.`);
      router.refresh();
    } finally {
      setGeneratingPlan(false);
    }
  }

  async function handleAddTask(event) {
    event.preventDefault();
    const trimmed = newTaskText.trim();
    if (!trimmed) return;
    setErrorMsg("");
    const supabase = createClient();
    if (!supabase) return;
    setAddingTask(true);
    try {
      let courseId = activeSet?.id ?? null;
      if (!courseId) {
        const { data: created } = await supabase
          .from("courses")
          .insert({ title: "My First Study Set" })
          .select("id")
          .single();
        courseId = created?.id ?? null;
      }
      if (!courseId) return;
      const today = new Date().toISOString().slice(0, 10);
      const { error } = await supabase.from("study_tasks").insert({
        user_id: data.profile.id,
        course_id: courseId,
        title: trimmed,
        due_date: today,
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      setNewTaskText("");
      triggerStudentRefresh();
      router.refresh();
    } finally {
      setAddingTask(false);
    }
  }

  async function handleDeleteTask(id) {
    const supabase = createClient();
    if (!supabase) return;
    setBusyTaskId(id);
    try {
      const { error } = await supabase.from("study_tasks").delete().eq("id", id);
      if (error) setErrorMsg(error.message);
      setSelectedTopicIds((prev) => prev.filter((x) => x !== id));
      router.refresh();
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleBuildPlan(customPrompt) {
    setErrorMsg("");
    setStatusMsg("");
    setGeneratingPlan(true);
    try {
      const supabase = createClient();
      if (!supabase) return;
      let courseId = activeSet?.id ?? null;
      if (!courseId) {
        const { data: created } = await supabase
          .from("courses")
          .insert({ title: planTopicDraft.trim() || "General Study Plan" })
          .select("id")
          .single();
        courseId = created?.id ?? null;
      }
      const focusPrompt =
        customPrompt ||
        (planTopicDraft.trim()
          ? `Create an ordered step-by-step Today's Tasks study roadmap on "${planTopicDraft.trim()}" (check my active study set first, then fill missing foundations from curriculum).`
          : "Create a focused 3-step ordered study roadmap for today based on my active study set.");
      const res = await fetch("/api/neon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: focusPrompt,
          courseId,
          mode: "plan",
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setErrorMsg(payload.error ?? "Could not build study plan.");
        return;
      }
      setPlanTopicDraft("");
      setStatusMsg(`Added ${payload.planTasks?.length ?? 3} guided tasks to your plan.`);
      router.refresh();
    } catch {
      setErrorMsg("Network error while building study plan.");
    } finally {
      setGeneratingPlan(false);
    }
  }

  async function handleCreateWizardPlan(mode, materialIds = []) {
    setCreatingWizardPlan(true);
    setErrorMsg("");
    try {
      const supabase = createClient();
      let courseId = activeSet?.id ?? null;
      if (supabase && !courseId) {
        const { data: created } = await supabase
          .from("courses")
          .insert({ title: "My First Study Set" })
          .select("id")
          .single();
        courseId = created?.id ?? null;
      }
      const createdIds = [];
      if (mode === "materials" && materialIds.length > 0 && supabase && courseId) {
        const today = new Date().toISOString().slice(0, 10);
        const chosen = setMaterials.filter((m) => materialIds.includes(m.id));
        for (const m of chosen) {
          const { data: ins } = await supabase
            .from("study_tasks")
            .insert({
              user_id: data.profile.id,
              course_id: courseId,
              title: `Master ${m.title.replace(/\.[^.]+$/, "")}`,
              due_date: today,
            })
            .select("id")
            .single();
          if (ins?.id) createdIds.push(ins.id);
        }
      } else if (mode === "weak") {
        const weakList = data.weakTopics.slice(0, 3).map((w) => w.topic).join(", ");
        await handleBuildPlan(
          weakList
            ? `Build a focused 3-step recovery plan targeting weak topics: ${weakList}.`
            : "Build a focused 3-step review plan for tricky concepts in this study set.",
        );
      } else if (mode === "exam") {
        await handleBuildPlan(
          activeSet?.examDate
            ? `Build a high-yield exam prep plan before ${activeSet.examDate} for "${activeSet.title}".`
            : `Build a high-yield exam prep plan for "${activeSet?.title || "this course"}".`,
        );
      } else {
        await handleBuildPlan(
          `Build a comprehensive starter study plan covering all topics in "${activeSet?.title || "my notes"}".`,
        );
      }

      const planLabel =
        mode === "materials"
          ? "Material review"
          : mode === "exam"
            ? "Exam prep"
            : mode === "weak"
              ? "Weak spots"
              : "Full plan";
      const planId = `plan-${Date.now()}`;
      setCustomPlans((prev) => [
        ...prev,
        {
          id: planId,
          label: planLabel,
          colorId: mode === "materials" ? "yellow" : mode === "exam" ? "sky" : mode === "weak" ? "mint" : "lilac",
          taskIds: createdIds,
        },
      ]);
      setActivePlanId(planId);
      setWizardStage(null);
      setPickedMaterialIds([]);
      setEditMode(true);
      setStatusMsg(`Created "${planLabel}" study plan.`);
      triggerStudentRefresh();
      router.refresh();
    } finally {
      setCreatingWizardPlan(false);
    }
  }

  async function handleGenerateQuiz() {
    setErrorMsg("");
    setGeneratingQuiz(true);
    try {
      const res = await fetch("/api/neon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Generate a 5-question practice quiz for "${activeSet?.title || "core study concepts"}".`,
          courseId: activeSet?.id ?? null,
          mode: "quiz",
        }),
      });
      const payload = await res.json();
      if (!res.ok || !payload.quizQuestions) {
        setErrorMsg(payload.error ?? "Could not generate quiz.");
        return;
      }
      setQuizQuestions(payload.quizQuestions);
      setQuizIdx(0);
      setQuizPicked({});
      setQuizConfidence({});
      setQuizDone(false);
    } catch {
      setErrorMsg("Network error while creating quiz.");
    } finally {
      setGeneratingQuiz(false);
    }
  }

  async function handleSaveSyllabus(event) {
    event.preventDefault();
    if (!activeSet) return;
    setSavingMeta(true);
    try {
      const res = await fetch("/api/workspace/sets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeSet.id,
          syllabusNotes: syllabusDraft.trim(),
        }),
      });
      if (res.ok) {
        setSyllabusOpen(false);
        setStatusMsg("Saved syllabus notes.");
        router.refresh();
      }
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleSaveExamDate(event) {
    event.preventDefault();
    if (!activeSet) return;
    setSavingMeta(true);
    try {
      const res = await fetch("/api/workspace/sets", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: activeSet.id,
          examDate: examDraft || null,
        }),
      });
      if (res.ok) {
        setExamOpen(false);
        setStatusMsg("Saved exam date.");
        router.refresh();
      }
    } finally {
      setSavingMeta(false);
    }
  }

  function handleRateConfidence(confId) {
    setQuizConfidence((prev) => ({ ...prev, [quizIdx]: confId }));
    if (quizIdx + 1 < quizQuestions.length) {
      window.setTimeout(() => {
        setQuizIdx((i) => i + 1);
      }, 280);
    } else {
      setQuizDone(true);
      const supabase = createClient();
      if (supabase) {
        const correctTotal = quizQuestions.reduce(
          (acc, q, i) => (quizPicked[i] === q.correctIndex ? acc + 1 : acc),
          0,
        );
        void logStudentActivity(
          supabase,
          "quiz_complete",
          `Completed Quiz (${correctTotal}/${quizQuestions.length})`,
          activeSet?.title || "Practice Test",
        );
      }
    }
  }

  function toggleSelectedTopic(id) {
    setSelectedTopicIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  const currentQuestion = quizQuestions[quizIdx] ?? null;
  const currentPick = quizPicked[quizIdx];
  const hasPicked = currentPick !== undefined;
  const activeTheme = getSetTheme(activeSet);

  return (
    <AppShell
      activeRoute="study-plan"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="space-y-5 pb-16">
        {/* StudyFetch-Style Header + Bordered Stats Pill */}
        <section className="flex flex-wrap items-center justify-between gap-5 rounded-3xl border border-hairline bg-card p-5 transition-colors hover:border-ink/20">
          <div className="flex min-w-0 items-center gap-4">
            <div className={`relative flex h-[76px] w-[62px] shrink-0 flex-col justify-between overflow-visible rounded-2xl rounded-tr-[18px] border border-black/10 p-2.5 ${activeTheme.color.cls}`}>
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-white text-[#141414] shadow-xs">
                <SetBadgeIcon name={activeTheme.icon} size={14} />
              </span>
              {activeTheme.animals[0] ? (
                <div className="self-end drop-shadow-xs">
                  <AnimalSticker id={activeTheme.animals[0].id} size={22} />
                </div>
              ) : null}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="m-0 font-serif text-[28px] font-medium tracking-[-0.02em] text-ink">
                  {activeSet?.title || "My Study Plan"}
                </h1>
                {data.courses.length > 0 ? (
                  <CustomSelect
                    ariaLabel="Filter Study Plan by Set"
                    variant="paper"
                    className="min-w-[140px]"
                    buttonClassName="h-8 px-2.5 text-[12px]"
                    value={selectedSetId}
                    onChange={(val) => setSelectedSetId(val)}
                    options={data.courses.map((c) => ({ value: c.id, label: c.title }))}
                  />
                ) : null}
              </div>

              <div className="mt-2 inline-flex flex-wrap items-center gap-3 rounded-full border border-hairline bg-paper px-3.5 py-1.5 text-[12px] font-medium text-ink-muted tabular-nums">
                <span className="text-ink">{scopedTasks.length} Topics</span>
                <span>·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#EFD9FB] ring-1 ring-black/15" />
                  {doneCount} Covered
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#BFEEF7] ring-1 ring-black/15" />
                  {doneCount} Mastered
                </span>
                <span className="inline-block h-1.5 w-20 overflow-hidden rounded-full bg-black/10">
                  <span className="block h-full rounded-full bg-[#141414] transition-all duration-300" style={{ width: `${planPercent}%` }} />
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setWizardStage(wizardStage ? null : "choose")}
              className="h-9 cursor-pointer rounded-full border border-hairline bg-card px-4 text-[12.5px] font-semibold text-ink transition-all hover:-translate-y-0.5 hover:bg-[#FCF08E] hover:text-[#141414]"
            >
              {wizardStage ? "Close Wizard" : "+ New plan"}
            </button>
          </div>
        </section>

        {/* StudyFetch Plan Tabs Row + Customize Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActivePlanId("all");
                setWizardStage(null);
              }}
              className={`cursor-pointer border-b-2 px-3 pb-2 text-[13.5px] font-semibold transition-colors ${
                activePlanId === "all" && !wizardStage
                  ? "border-ink text-ink"
                  : "border-transparent text-ink-muted hover:text-ink"
              }`}
            >
              All topics
            </button>
            {customPlans.map((plan) => {
              const colorObj = PLAN_COLORS.find((c) => c.id === plan.colorId) || PLAN_COLORS[0];
              const isSelected = activePlanId === plan.id && !wizardStage;
              return (
                <div key={plan.id} className="relative flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setActivePlanId(plan.id);
                      setWizardStage(null);
                    }}
                    className={`inline-flex cursor-pointer items-center gap-2 border-b-2 px-3 pb-2 text-[13.5px] font-semibold transition-colors ${
                      isSelected ? "border-ink text-ink" : "border-transparent text-ink-muted hover:text-ink"
                    }`}
                  >
                    <span className={`h-2.5 w-2.5 rounded-full border border-black/15 ${colorObj.dot}`} />
                    <span>{plan.label}</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Plan options"
                    onClick={() => setPlanMenuOpenId(planMenuOpenId === plan.id ? null : plan.id)}
                    className="mb-1.5 cursor-pointer rounded px-1 text-[11px] text-ink-muted hover:bg-mist hover:text-ink"
                  >
                    ▾
                  </button>
                  {planMenuOpenId === plan.id ? (
                    <div className="animate-flyout absolute top-full left-0 z-40 mt-1 w-48 rounded-2xl border border-hairline bg-card p-2 shadow-xl">
                      <p className="m-0 px-2 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-ink-subtle">
                        Plan color
                      </p>
                      <div className="mb-2 flex items-center gap-1.5 px-2">
                        {PLAN_COLORS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            title={c.label}
                            onClick={() => {
                              setCustomPlans((prev) =>
                                prev.map((p) => (p.id === plan.id ? { ...p, colorId: c.id } : p)),
                              );
                              setPlanMenuOpenId(null);
                            }}
                            className={`h-5 w-5 cursor-pointer rounded-full border border-black/15 ${c.dot}`}
                          />
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomPlans((prev) => prev.filter((p) => p.id !== plan.id));
                          if (activePlanId === plan.id) setActivePlanId("all");
                          setPlanMenuOpenId(null);
                        }}
                        className="block w-full cursor-pointer rounded-lg px-2.5 py-1.5 text-left text-[12px] font-medium text-red-700 hover:bg-alert"
                      >
                        Delete plan
                      </button>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>

          <span className="text-[12px] text-ink-muted tabular-nums">
            {doneCount} / {scopedTasks.length} completed
          </span>
        </div>

        {/* Customize Toolbar (matching StudyFetch warm beige bar) */}
        {!wizardStage ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-hairline bg-paper px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              <span className="font-semibold text-ink-muted">Customize · Sort By</span>
              <CustomSelect
                ariaLabel="Sort topics"
                buttonClassName="h-8 rounded-full text-[12px]"
                value={sortBy}
                onChange={setSortBy}
                options={[
                  { value: "recommended", label: "Recommended" },
                  { value: "status", label: "Pending first" },
                  { value: "alpha", label: "Alphabetical" },
                ]}
              />
              <CustomSelect
                ariaLabel="Filter topics"
                buttonClassName="h-8 rounded-full text-[12px]"
                value={filterBy}
                onChange={setFilterBy}
                options={[
                  { value: "all", label: "All topics" },
                  { value: "pending", label: "Pending only" },
                  { value: "done", label: "Completed" },
                  { value: "saved", label: "Saved for later" },
                ]}
              />
            </div>
            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[12px] font-semibold transition-colors ${
                editMode ? "border-ink bg-ink text-paper" : "border-hairline bg-card text-ink hover:bg-mist"
              }`}
            >
              <span>{editMode ? "✓ Done" : "Edit"}</span>
            </button>
          </div>
        ) : null}

        {errorMsg ? (
          <p role="alert" className="m-0 rounded-xl bg-alert px-4 py-3 text-[14px]">
            {errorMsg}
          </p>
        ) : null}
        {statusMsg ? (
          <p role="status" className="m-0 rounded-xl bg-mist px-4 py-3 text-[14px] text-ink">
            {statusMsg}
          </p>
        ) : null}

        {/* Stage 1 & Stage 2: StudyFetch 4-Card New Plan Creation Wizard */}
        {wizardStage === "choose" ? (
          <section className="animate-finn-msg mx-auto max-w-[760px] space-y-4 rounded-3xl border border-hairline bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="m-0 text-[11.5px] font-semibold uppercase tracking-wider text-ink-subtle">
                  New plan
                </p>
                <h2 className="m-0 mt-0.5 font-serif text-[26px] font-medium text-ink">
                  How would you like your plan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWizardStage(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-muted hover:text-ink"
              >
                ×
              </button>
            </div>

            <div className="space-y-3">
              {[
                {
                  id: "everything",
                  title: "Start with everything",
                  sub: `${Math.max(scopedTasks.length, setMaterials.length || 3)} topics from ${activeSet?.title || "your set"}`,
                  bg: "bg-[#EFD9FB]",
                  onClick: () => void handleCreateWizardPlan("everything"),
                },
                {
                  id: "materials",
                  title: "Organize by materials",
                  sub: "Choose specific notes, slides, or files",
                  bg: "bg-[#FCF08E]",
                  onClick: () => setWizardStage("materials"),
                },
                {
                  id: "exam",
                  title: "Study for an exam",
                  sub: activeSet?.examDate ? `Prioritize before ${activeSet.examDate}` : "Choose an exam focus and high-yield topics",
                  bg: "bg-[#BFEEF7]",
                  onClick: () => void handleCreateWizardPlan("exam"),
                },
                {
                  id: "weak",
                  title: "Focus on weak spots",
                  sub: "Review topics below 70% and tricky concepts",
                  bg: "bg-[#DFF8C8]",
                  onClick: () => void handleCreateWizardPlan("weak"),
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={creatingWizardPlan}
                  onClick={opt.onClick}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl border border-hairline bg-paper p-4 text-left transition-all duration-200 hover:-translate-y-0.5 hover:border-ink/30 hover:bg-card hover:shadow-md disabled:opacity-60"
                >
                  <div className="flex items-center gap-3.5">
                    <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-black/10 text-[15px] font-bold text-[#141414] ${opt.bg}`}>
                      →
                    </span>
                    <div>
                      <p className="m-0 text-[15px] font-semibold text-ink">{opt.title}</p>
                      <p className="m-0 mt-0.5 text-[12.5px] text-ink-muted">{opt.sub}</p>
                    </div>
                  </div>
                  <span className="text-[16px] text-ink-muted">→</span>
                </button>
              ))}
            </div>
          </section>
        ) : wizardStage === "materials" ? (
          <section className="animate-finn-msg mx-auto max-w-[760px] space-y-4 rounded-3xl border border-hairline bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setWizardStage("choose")}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-hairline bg-paper px-3 py-1 text-[12.5px] font-medium text-ink hover:bg-mist"
              >
                ← Choose your materials
              </button>
              <button
                type="button"
                onClick={() => setWizardStage(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-muted hover:text-ink"
              >
                ×
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <input
                type="search"
                value={materialSearch}
                onChange={(e) => setMaterialSearch(e.target.value)}
                placeholder="Find a material..."
                className="h-9 min-w-[200px] flex-1 rounded-full border border-hairline bg-paper px-4 text-[13px] text-ink focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  setPickedMaterialIds(
                    pickedMaterialIds.length === setMaterials.length ? [] : setMaterials.map((m) => m.id),
                  )
                }
                className="cursor-pointer text-[12.5px] font-semibold text-ink hover:underline"
              >
                {pickedMaterialIds.length === setMaterials.length ? "Clear all" : "Select all"}
              </button>
            </div>

            {filteredMaterials.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-hairline bg-paper p-8 text-center">
                <p className="m-0 text-[13.5px] text-ink-muted">No materials in this Study Set yet.</p>
                <Link href="/documents" className="mt-3 inline-flex rounded-full bg-ink px-4 py-2 text-[12.5px] font-semibold text-paper no-underline">
                  + Upload Material
                </Link>
              </div>
            ) : (
              <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {filteredMaterials.map((mat) => {
                  const checked = pickedMaterialIds.includes(mat.id);
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() =>
                        setPickedMaterialIds((prev) =>
                          checked ? prev.filter((id) => id !== mat.id) : [...prev, mat.id],
                        )
                      }
                      className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                        checked ? "border-ink bg-paper" : "border-hairline bg-card hover:bg-paper"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                            checked ? "border-ink bg-ink text-paper" : "border-hairline bg-card"
                          }`}
                        >
                          {checked ? "✓" : ""}
                        </span>
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FCF08E] text-[10px] font-bold text-[#141414]">
                          {(mat.fileType || "DOC").toUpperCase().slice(0, 3)}
                        </span>
                        <span className="truncate text-[13.5px] font-medium text-ink">{mat.title}</span>
                      </div>
                      <span className="shrink-0 text-[11.5px] text-ink-muted">
                        {new Date(mat.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between border-t border-hairline pt-3">
              <span className="text-[12.5px] font-medium text-ink-muted tabular-nums">
                {pickedMaterialIds.length} material{pickedMaterialIds.length === 1 ? "" : "s"} selected
              </span>
              <button
                type="button"
                disabled={creatingWizardPlan || pickedMaterialIds.length === 0}
                onClick={() => void handleCreateWizardPlan("materials", pickedMaterialIds)}
                className="h-10 cursor-pointer rounded-full bg-ink px-6 text-[13px] font-semibold text-paper disabled:opacity-40"
              >
                {creatingWizardPlan ? "Creating..." : "Create plan"}
              </button>
            </div>
          </section>
        ) : null}

        {/* Interactive Confidence Quiz Runner */}
        {quizQuestions.length > 0 ? (
          <section
            id="tests"
            className="space-y-5 rounded-3xl border border-hairline bg-card p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-[#BFEEF7] px-3 py-1 text-xs font-semibold text-[#141414]">
                  Knowledge Check
                </span>
                <div className="flex items-center gap-1.5">
                  {quizQuestions.map((_, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => {
                        setQuizDone(false);
                        setQuizIdx(i);
                      }}
                      aria-label={`Question ${i + 1}`}
                      className={`h-2.5 w-2.5 cursor-pointer rounded-full transition-colors ${
                        i === quizIdx
                          ? "bg-ink ring-2 ring-ink/30"
                          : quizPicked[i] !== undefined
                            ? "bg-ink"
                            : "bg-mist"
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 text-xs font-medium text-ink-muted tabular-nums">
                <span>
                  {quizIdx + 1} / {quizQuestions.length}
                </span>
                <button
                  type="button"
                  onClick={() => setQuizQuestions([])}
                  className="cursor-pointer rounded-full border border-hairline bg-paper px-3 py-1 text-xs text-ink hover:bg-mist"
                >
                  Close
                </button>
              </div>
            </div>

            {quizDone ? (
              <div className="space-y-4 py-4 text-center">
                <p className="m-0 text-xs font-medium text-ink-muted">Quiz Complete</p>
                <h2 className="m-0 font-serif text-[28px] font-medium text-ink tabular-nums">
                  {quizQuestions.filter((q, i) => quizPicked[i] === q.correctIndex).length} of {quizQuestions.length} correct
                </h2>
                <div className="mx-auto max-w-[600px] space-y-2.5 text-left">
                  {quizQuestions.map((qq, i) => {
                    const picked = quizPicked[i];
                    const isRight = picked === qq.correctIndex;
                    return (
                      <div key={i} className="rounded-xl border border-hairline bg-paper p-4 text-sm">
                        <p className="m-0 font-medium text-ink">
                          {i + 1}. {qq.prompt}
                        </p>
                        <p className={`mt-1 mb-0 text-xs font-medium ${isRight ? "text-ink" : "text-red-700"}`}>
                          {isRight
                            ? "Correct ✓"
                            : picked === -1
                              ? `Skipped — Answer: ${qq.options[qq.correctIndex]}`
                              : `Picked "${qq.options[picked] ?? ""}" — Correct: "${qq.options[qq.correctIndex]}"`}
                        </p>
                        {qq.explanation ? <p className="mt-1 mb-0 text-xs text-ink-muted">{qq.explanation}</p> : null}
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => void handleGenerateQuiz()}
                  className="cursor-pointer rounded-full bg-ink px-5 py-2 text-xs font-semibold text-paper"
                >
                  Generate New Check
                </button>
              </div>
            ) : currentQuestion ? (
              <div className="mx-auto max-w-[680px] space-y-5 py-2">
                <p className="m-0 text-xs font-medium text-ink-muted">
                  Multiple Choice · Question {quizIdx + 1}
                </p>
                <h2 className="m-0 font-serif text-[22px] font-medium leading-snug text-ink">
                  {currentQuestion.prompt}
                </h2>

                {!hasPicked ? (
                  <div className="space-y-2">
                    {currentQuestion.options.map((opt, optIdx) => (
                      <button
                        key={optIdx}
                        type="button"
                        onClick={() => setQuizPicked((prev) => ({ ...prev, [quizIdx]: optIdx }))}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-hairline bg-paper px-4 py-3 text-left text-[14px] text-ink transition-colors hover:border-ink/40 hover:bg-mist"
                      >
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-hairline bg-card font-mono text-xs font-medium text-ink-muted">
                          {String.fromCharCode(65 + optIdx)}
                        </span>
                        <span>{opt}</span>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setQuizPicked((prev) => ({ ...prev, [quizIdx]: -1 }))}
                      className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-hairline bg-card px-4 py-3 text-left text-[14px] text-ink-muted transition-colors hover:bg-mist"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-hairline bg-paper font-mono text-xs">
                        ?
                      </span>
                      <span>I don&apos;t know</span>
                    </button>
                  </div>
                ) : (
                  <div className="space-y-5">
                    <div className="rounded-xl border border-hairline bg-paper px-5 py-4 text-center">
                      <p className="m-0 text-[15px] font-medium text-ink">
                        {currentPick === -1 ? "Marked as I don't know" : currentQuestion.options[currentPick]}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setQuizPicked((prev) => {
                            const next = { ...prev };
                            delete next[quizIdx];
                            return next;
                          })
                        }
                        className="mt-2 cursor-pointer rounded-full border border-hairline bg-card px-3 py-1 text-xs font-medium text-ink-muted hover:text-ink"
                      >
                        Change Answer
                      </button>
                    </div>

                    <div className="space-y-2.5 text-center">
                      <p className="m-0 text-xs font-medium text-ink-muted">
                        How confident are you with this answer
                      </p>
                      <div className="grid gap-2.5 sm:grid-cols-3">
                        {CONFIDENCE_LEVELS.map((conf) => (
                          <button
                            key={conf.id}
                            type="button"
                            onClick={() => handleRateConfidence(conf.id)}
                            className={`cursor-pointer rounded-xl border px-3 py-3 text-center text-xs font-semibold transition-transform hover:-translate-y-0.5 ${conf.tone} ${
                              quizConfidence[quizIdx] === conf.id ? "ring-2 ring-ink" : ""
                            }`}
                          >
                            <span className="mb-1 inline-block rounded bg-black/10 px-1.5 py-0.5 font-mono text-[10px]">
                              {conf.keyNum}
                            </span>
                            <div>{conf.label}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : null}
          </section>
        ) : null}

        {/* 2-Column StudyFetch Study Plan + Right Rail */}
        <div className="grid items-start gap-6 md:grid-cols-[1fr_270px]">
          <div className="space-y-6">
            <section className="rounded-3xl border border-hairline bg-card p-5 sm:p-6">
              {/* Lavender Start Node + Knowledge Check Banner */}
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#EFD9FB] text-[#141414]">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                      <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
                    </svg>
                  </span>
                  <h2 className="m-0 font-serif text-[20px] font-medium text-ink">
                    {activePlanObj?.label || "Start"}
                  </h2>
                </div>
                {doneCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => void handleRedoAllCompleted()}
                    className="cursor-pointer rounded-full border border-hairline bg-paper px-3.5 py-1 text-[11.5px] font-medium text-ink hover:bg-mist"
                  >
                    Unlock / Redo
                  </button>
                ) : null}
              </div>

              {/* StudyFetch Lavender Knowledge Check Banner */}
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/8 bg-[#EFD9FB]/65 px-4 py-3 text-[#141414]">
                <div>
                  <p className="m-0 text-[13.5px] font-semibold">Knowledge check · 3 min</p>
                  <p className="m-0 text-[12px] text-[#141414]/70">
                    Test what you already know to personalize your path
                  </p>
                </div>
                <button
                  type="button"
                  disabled={generatingQuiz}
                  onClick={() => void handleGenerateQuiz()}
                  className="h-8 cursor-pointer rounded-full bg-white px-4 text-[12px] font-semibold text-[#141414] shadow-xs transition-transform hover:-translate-y-0.5 disabled:opacity-60"
                >
                  {generatingQuiz ? "Starting..." : "Start"}
                </button>
              </div>

              {/* Custom Add & AI Topic Generator */}
              <form onSubmit={handleAddTask} className="mb-2.5 flex gap-2">
                <input
                  type="text"
                  value={newTaskText}
                  onChange={(e) => setNewTaskText(e.target.value)}
                  placeholder="Add a topic or study task..."
                  className="min-h-[38px] flex-1 rounded-full border border-hairline bg-paper px-4 text-[13px] text-ink focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={addingTask || !newTaskText.trim()}
                  className="min-h-[38px] cursor-pointer rounded-full border border-hairline bg-paper px-4 text-[12.5px] font-semibold text-ink hover:bg-mist disabled:opacity-50"
                >
                  {addingTask ? "..." : "+ Add"}
                </button>
              </form>

              <div className="mb-5 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={planTopicDraft}
                  onChange={(e) => setPlanTopicDraft(e.target.value)}
                  placeholder="Topic for AI Roadmap..."
                  className="min-h-[38px] min-w-[200px] flex-1 rounded-full border border-hairline bg-paper px-4 text-[13px] text-ink focus:outline-none"
                />
                <button
                  type="button"
                  disabled={generatingPlan}
                  onClick={() => void handleBuildPlan()}
                  className="min-h-[38px] cursor-pointer rounded-full bg-ink px-4 text-[12.5px] font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {generatingPlan ? "Building..." : "Build AI Tasks"}
                </button>
              </div>

              {/* Vertical Timeline + StudyFetch Topic Rows */}
              {visibleTasks.length === 0 ? (
                <div className="flex flex-col items-center rounded-2xl border border-dashed border-hairline bg-paper/65 px-6 py-8 text-center">
                  <img
                    src="/illustrations/study-plan-empty.jpg"
                    alt="Study plan roadmap illustration"
                    className="mb-3 h-36 w-36 max-w-full rounded-2xl object-contain mix-blend-multiply dark:mix-blend-normal"
                  />
                  <p className="mt-0 mb-3 max-w-md text-[13.5px] leading-relaxed text-ink-muted">
                    No topics in this view yet — click <strong>+ New plan</strong> or enter a topic above to generate your roadmap.
                  </p>
                </div>
              ) : (
                <div className="relative pl-7">
                  <span aria-hidden="true" className="absolute top-3 bottom-4 left-[11px] w-[2px] rounded-full bg-hairline" />
                  <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                    {visibleTasks.map((t, idx) => {
                      const isChecked = selectedTopicIds.includes(t.id);
                      const menuHere = openTaskMenuId === t.id;
                      return (
                        <li key={t.id} className="group relative">
                          {/* Dashed Not-Started / Solid Done Timeline Node */}
                          <button
                            type="button"
                            disabled={busyTaskId === t.id}
                            aria-label={t.done ? `Mark ${t.title} incomplete` : `Complete ${t.title}`}
                            onClick={() => void handleToggleTask(t)}
                            className={`absolute top-3.5 -left-[24px] flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border-2 transition-colors ${
                              t.done
                                ? "border-ink bg-ink text-paper"
                                : "border-dashed border-ink-muted/60 bg-card text-transparent hover:border-ink"
                            }`}
                          >
                            {t.done ? <span className="text-[9px] font-bold">✓</span> : null}
                          </button>

                          <div
                            className={`flex items-center justify-between gap-2 rounded-2xl border px-3.5 py-3 transition-colors ${
                              isChecked
                                ? "border-ink bg-paper"
                                : "border-hairline bg-card hover:border-ink/25 hover:bg-paper"
                            }`}
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-2.5">
                              {/* Hover/Selected Checkbox */}
                              <input
                                type="checkbox"
                                checked={isChecked}
                                onChange={() => toggleSelectedTopic(t.id)}
                                aria-label={`Select ${t.title}`}
                                className={`h-4 w-4 shrink-0 cursor-pointer accent-[#141414] transition-opacity ${
                                  isChecked || editMode ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  setQuickLaunchTopic(t);
                                  setShowMoreFeatures(false);
                                }}
                                className={`min-w-0 flex-1 cursor-pointer text-left text-[14px] font-medium ${
                                  t.done ? "text-ink-subtle line-through" : "text-ink"
                                }`}
                              >
                                <span className="mr-1.5 font-mono text-[11px] text-ink-muted">
                                  {String(idx + 1).padStart(2, "0")}
                                </span>
                                {t.title}
                              </button>
                            </div>

                            <div className="relative flex items-center gap-1.5">
                              {savedForLaterIds[t.id] ? (
                                <span className="rounded-full bg-[#FCF08E] px-2 py-0.5 text-[10.5px] font-semibold text-[#141414]">
                                  Saved
                                </span>
                              ) : null}
                              {editMode ? (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteTask(t.id)}
                                  className="cursor-pointer rounded-full px-2 py-0.5 text-[12px] text-red-700 hover:bg-alert"
                                >
                                  ×
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  aria-label={`Topic options for ${t.title}`}
                                  onClick={() => setOpenTaskMenuId(menuHere ? null : t.id)}
                                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted opacity-75 transition-opacity hover:bg-mist hover:text-ink group-hover:opacity-100"
                                >
                                  ⋮
                                </button>
                              )}

                              {menuHere ? (
                                <div className="animate-flyout absolute top-full right-0 z-40 mt-1 w-48 rounded-2xl border border-hairline bg-card p-1.5 shadow-2xl">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSavedForLaterIds((p) => ({ ...p, [t.id]: !p[t.id] }));
                                      setOpenTaskMenuId(null);
                                    }}
                                    className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12px] font-medium text-ink hover:bg-mist"
                                  >
                                    {savedForLaterIds[t.id] ? "Remove from Saved" : "Save for Later"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSkippedIds((p) => ({ ...p, [t.id]: true }));
                                      setOpenTaskMenuId(null);
                                    }}
                                    className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12px] font-medium text-ink hover:bg-mist"
                                  >
                                    Skip this Topic
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenTaskMenuId(null);
                                      void handleToggleTask(t);
                                    }}
                                    className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12px] font-medium text-ink hover:bg-mist"
                                  >
                                    {t.done ? "Mark Incomplete" : "Mark Covered ✓"}
                                  </button>
                                  <div className="my-1 border-t border-hairline" />
                                  <Link
                                    href="/quizzes"
                                    onClick={() => setOpenTaskMenuId(null)}
                                    className="block rounded-lg px-3 py-1.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
                                  >
                                    Start a Quiz
                                  </Link>
                                  <Link
                                    href="/flashcards"
                                    onClick={() => setOpenTaskMenuId(null)}
                                    className="block rounded-lg px-3 py-1.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
                                  >
                                    Practice Flashcards
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenTaskMenuId(null);
                                      void handleDeleteTask(t.id);
                                    }}
                                    className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12px] font-medium text-red-700 hover:bg-alert"
                                  >
                                    Remove Step
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>
          </div>

          {/* Right Rail: Progress, Syllabus, Exam Dates */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-hairline bg-paper p-5">
              <div className="flex items-baseline justify-between">
                <h3 className="m-0 font-serif text-[18px] font-medium text-ink">Progress</h3>
                <span className="font-mono text-[18px] font-semibold text-ink tabular-nums">
                  {planPercent}%
                </span>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-card">
                <div className="h-full rounded-full bg-[#141414] transition-all" style={{ width: `${planPercent}%` }} />
              </div>
              <div className="mt-3 space-y-1 text-xs text-ink-muted tabular-nums">
                <p className="m-0">{scopedTasks.length} Topics</p>
                <p className="m-0">{doneCount} Covered</p>
                <p className="m-0">{data.weakTopics.length} Weak Topics</p>
              </div>
            </div>

            <div className="rounded-2xl border border-hairline bg-paper p-5">
              <h3 className="m-0 font-serif text-[17px] font-medium text-ink">Syllabus</h3>
              <p className="mt-2 mb-3 line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-ink-muted">
                {activeSet?.syllabusNotes || "Upload or paste your syllabus so Study Loop prioritizes topics by exam weight."}
              </p>
              <button
                type="button"
                disabled={!activeSet}
                onClick={() => {
                  setSyllabusDraft(activeSet?.syllabusNotes || "");
                  setSyllabusOpen(true);
                }}
                className="w-full cursor-pointer rounded-full border border-hairline bg-card py-2 text-xs font-semibold text-ink hover:bg-mist disabled:opacity-50"
              >
                {activeSet?.syllabusNotes ? "Edit syllabus" : "+ Add syllabus"}
              </button>
            </div>

            <div className="rounded-2xl border border-hairline bg-paper p-5">
              <h3 className="m-0 font-serif text-[17px] font-medium text-ink">Exam Dates</h3>
              {activeSet?.examDate ? (
                <p className="mt-2 mb-3 text-xs font-semibold text-ink tabular-nums">
                  {new Date(`${activeSet.examDate}T00:00:00`).toLocaleDateString()} ·{" "}
                  {examDaysLeft === 0
                    ? "Today!"
                    : examDaysLeft !== null && examDaysLeft > 0
                      ? `${examDaysLeft} ${examDaysLeft === 1 ? "day" : "days"} left`
                      : "Passed"}
                </p>
              ) : (
                <p className="mt-2 mb-3 text-xs text-ink-muted">
                  Ensure you study what you need before your exams.
                </p>
              )}
              <button
                type="button"
                disabled={!activeSet}
                onClick={() => {
                  setExamDraft(activeSet?.examDate || "");
                  setExamOpen(true);
                }}
                className="w-full cursor-pointer rounded-full border border-hairline bg-card py-2 text-xs font-semibold text-ink hover:bg-mist disabled:opacity-50"
              >
                {activeSet?.examDate ? "Update exam date" : "+ Add exam"}
              </button>
            </div>
          </aside>
        </div>
      </div>

      {/* Floating StudyFetch Bottom Bulk Action Bar */}
      {selectedTopicIds.length > 0 ? (
        <div className="animate-slide-up fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 flex-wrap items-center gap-2 rounded-full border border-black/12 bg-white px-4 py-2 text-[12.5px] font-semibold text-[#141414] shadow-[0_18px_40px_rgba(20,20,20,0.22)]">
          <span className="rounded-full bg-[#141414] px-2.5 py-0.5 text-[11.5px] text-white tabular-nums">
            {selectedTopicIds.length} Selected
          </span>
          <button
            type="button"
            onClick={() => {
              const patch = {};
              selectedTopicIds.forEach((id) => { patch[id] = true; });
              setSavedForLaterIds((p) => ({ ...p, ...patch }));
              setSelectedTopicIds([]);
            }}
            className="cursor-pointer rounded-full px-3 py-1 hover:bg-[#FAF8F4]"
          >
            Save for later
          </button>
          <button
            type="button"
            onClick={() => {
              const patch = {};
              selectedTopicIds.forEach((id) => { patch[id] = true; });
              setSkippedIds((p) => ({ ...p, ...patch }));
              setSelectedTopicIds([]);
            }}
            className="cursor-pointer rounded-full px-3 py-1 hover:bg-[#FAF8F4]"
          >
            Skip
          </button>
          <Link href="/flashcards" className="rounded-full bg-[#DFF8C8] px-3 py-1 text-[#141414] no-underline">
            Practice Flashcards
          </Link>
          <Link href="/quizzes" className="rounded-full bg-[#BFEEF7] px-3 py-1 text-[#141414] no-underline">
            Quiz Myself
          </Link>
          <button
            type="button"
            onClick={() => setSelectedTopicIds([])}
            className="cursor-pointer rounded-full px-2 py-1 text-[#141414]/60 hover:text-[#141414]"
          >
            ×
          </button>
        </div>
      ) : null}

      {/* StudyFetch 3-Column Topic Quick-Launch Modal */}
      {quickLaunchTopic ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setQuickLaunchTopic(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
        >
          <div className="animate-slide-up w-full max-w-[740px] space-y-5 rounded-3xl border border-hairline bg-card p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-hairline pb-3">
              <div>
                <p className="m-0 text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                  {quickLaunchTopic.done ? "Completed" : "Not started"}
                </p>
                <h2 className="m-0 mt-0.5 font-serif text-[24px] font-medium text-ink">
                  {quickLaunchTopic.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setQuickLaunchTopic(null)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-hairline bg-paper text-ink-muted hover:text-ink"
              >
                ×
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                {
                  title: "Guided Chat",
                  badge: "Recommended",
                  bg: "bg-[#EFD9FB]",
                  href: `/neno?set=${activeSet?.id || ""}&mode=guided&q=${encodeURIComponent(`Teach me "${quickLaunchTopic.title}" step by step`)}`,
                },
                { title: "Read", badge: "Catch up quickly", bg: "bg-[#FCF08E]", href: "/documents" },
                { title: "Flashcards", badge: "Most Popular", bg: "bg-[#DFF8C8]", href: "/flashcards" },
                { title: "QuizFetch", badge: "Check recall", bg: "bg-[#BFEEF7]", href: "/quizzes" },
                { title: "Tutor", badge: "1:1 Q&A", bg: "bg-[#EFD9FB]", href: `/neno?set=${activeSet?.id || ""}` },
                { title: "Audio Recap", badge: "Listen", bg: "bg-[#EFD9FB]", href: "/audio-recaps" },
                ...(showMoreFeatures
                  ? [
                      { title: "Arcade", badge: "Play", bg: "bg-[#DFF8C8]", href: "/games" },
                      { title: "Practice Test", badge: "Timed", bg: "bg-[#BFEEF7]", href: "/quizzes?mode=practice" },
                    ]
                  : []),
              ].map((feat) => (
                <Link
                  key={feat.title}
                  href={feat.href}
                  className="group flex flex-col justify-between rounded-2xl border border-hairline bg-paper p-3.5 text-ink no-underline transition-all hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-md"
                >
                  <div className={`mb-3 flex h-16 items-center justify-between rounded-xl px-3 text-[#141414] ${feat.bg}`}>
                    <span className="font-serif text-[16px] font-medium">{feat.title}</span>
                    <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-semibold">
                      {feat.badge}
                    </span>
                  </div>
                  <span className="text-[12px] font-medium text-ink-muted group-hover:text-ink">
                    Open {feat.title} →
                  </span>
                </Link>
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setShowMoreFeatures((v) => !v)}
                className="cursor-pointer text-[12.5px] font-semibold text-ink-muted hover:text-ink"
              >
                {showMoreFeatures ? "Show Less ▴" : "Show More ▾"}
              </button>
              <button
                type="button"
                onClick={() => setQuickLaunchTopic(null)}
                className="h-9 cursor-pointer rounded-full bg-ink px-5 text-[12.5px] font-semibold text-paper"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Add / Edit Syllabus Modal */}
      {syllabusOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSyllabusOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
        >
          <form
            onSubmit={handleSaveSyllabus}
            className="animate-slide-up w-full max-w-[500px] space-y-4 rounded-2xl border border-hairline bg-card p-6 shadow-2xl"
          >
            <h2 className="m-0 font-serif text-[20px] font-medium text-ink">
              Syllabus · {activeSet?.title}
            </h2>
            <textarea
              rows={6}
              value={syllabusDraft}
              onChange={(e) => setSyllabusDraft(e.target.value)}
              placeholder="Paste syllabus chapters, weightage, or exam units..."
              className="w-full rounded-xl border border-hairline bg-paper p-3 text-[13px] text-ink focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSyllabusOpen(false)} className="h-9 cursor-pointer rounded-full border border-hairline bg-paper px-4 text-xs text-ink">
                Cancel
              </button>
              <button type="submit" disabled={savingMeta} className="h-9 cursor-pointer rounded-full bg-ink px-5 text-xs font-semibold text-paper">
                {savingMeta ? "Saving..." : "Save Syllabus"}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Add / Update Exam Date Modal */}
      {examOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setExamOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-4 sm:items-center"
        >
          <form
            onSubmit={handleSaveExamDate}
            className="animate-slide-up w-full max-w-[400px] space-y-4 rounded-2xl border border-hairline bg-card p-6 shadow-2xl"
          >
            <h2 className="m-0 font-serif text-[20px] font-medium text-ink">
              Exam Date · {activeSet?.title}
            </h2>
            <input
              type="date"
              value={examDraft}
              onChange={(e) => setExamDraft(e.target.value)}
              className="min-h-[42px] w-full rounded-xl border border-hairline bg-paper px-3 text-sm text-ink focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setExamOpen(false)} className="h-9 cursor-pointer rounded-full border border-hairline bg-paper px-4 text-xs text-ink">
                Cancel
              </button>
              <button type="submit" disabled={savingMeta} className="h-9 cursor-pointer rounded-full bg-ink px-5 text-xs font-semibold text-paper">
                {savingMeta ? "Saving..." : "Save Date"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
