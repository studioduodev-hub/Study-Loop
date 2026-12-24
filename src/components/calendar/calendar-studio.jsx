import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { CustomSelect } from "@/components/shared/custom-select";
import { getHolidaysForYear } from "@/lib/calendar/holidays";
import { triggerStudentRefresh } from "@/lib/student/StudentProvider";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const YEARS = [2025, 2026, 2027, 2028, 2029, 2030];

const CATEGORY_STYLE = {
  exam: "border-red-400/50 bg-[#FDECEA] text-[#9A251B] dark:bg-[#3B1F1D] dark:text-[#F8ACA4]",
  birthday: "border-amber-400/50 bg-[#FEF3DC] text-[#8E5709] dark:bg-[#3A2D18] dark:text-[#F5CC82]",
  study: "border-teal/45 bg-mist text-teal",
  deadline: "border-indigo-400/45 bg-[#EAEAF9] text-[#35378C] dark:bg-[#232544] dark:text-[#B9BCFF]",
};

function clampYearMonth(y, m) {
  if (y < 2025) return { year: 2025, month: 0 };
  if (y > 2030) return { year: 2030, month: 11 };
  return { year: y, month: m };
}

function isoDate(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function CalendarStudio({ data }) {
  const today = new Date();
  const initialYear = Math.min(2030, Math.max(2025, today.getFullYear()));
  const initialMonth = today.getFullYear() === initialYear ? today.getMonth() : 0;

  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [viewMode, setViewMode] = useState("month"); // month | week | day
  const [selectedDate, setSelectedDate] = useState(() =>
    isoDate(initialYear, initialMonth, Math.min(28, today.getDate())),
  );

  // Add/Edit Event Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [evTitle, setEvTitle] = useState("");
  const [evCategory, setEvCategory] = useState("exam");
  const [evDate, setEvDate] = useState(selectedDate);
  const [evTime, setEvTime] = useState("09:00");
  const [evCourseId, setEvCourseId] = useState(data.courses[0]?.id || "");
  const [evNotes, setEvNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [errMsg, setErrMsg] = useState("");

  const events = data.calendarEvents ?? [];
  const holidays = useMemo(
    () =>
      getHolidaysForYear(
        year,
        data.profile.countryRegion || "Pakistan",
        data.profile.calendarTradition || "Muslim",
      ),
    [year, data.profile.countryRegion, data.profile.calendarTradition],
  );

  const calendarCells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ day: d, iso: isoDate(year, month, d) });
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [year, month]);

  const weekDates = useMemo(() => {
    const base = new Date(`${selectedDate}T00:00:00`);
    const dayOfWeek = base.getDay();
    const start = new Date(base);
    start.setDate(base.getDate() - dayOfWeek);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const y = d.getFullYear();
      const iso = isoDate(y, d.getMonth(), d.getDate());
      return {
        iso,
        label: `${WEEKDAYS[i]} ${d.getDate()}`,
        inRange: y >= 2025 && y <= 2030,
      };
    });
  }, [selectedDate]);

  function stepMonth(delta) {
    let m = month + delta;
    let y = year;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    const clamped = clampYearMonth(y, m);
    setYear(clamped.year);
    setMonth(clamped.month);
    setSelectedDate(isoDate(clamped.year, clamped.month, 1));
  }

  function openAddModal(dateIso) {
    setEvDate(dateIso || selectedDate);
    setEvTitle("");
    setEvCategory("exam");
    setEvTime("09:00");
    setEvNotes("");
    setErrMsg("");
    setModalOpen(true);
  }

  async function handleSaveEvent(e) {
    e.preventDefault();
    if (!evTitle.trim()) return;
    setSaving(true);
    setErrMsg("");
    try {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: evTitle.trim(),
          category: evCategory,
          eventDate: evDate,
          startTime: evCategory === "exam" || evCategory === "study" ? evTime : "",
          courseId: evCourseId || null,
          notes: evNotes.trim(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrMsg(json.error || "Could not save event.");
        return;
      }
      setModalOpen(false);
      triggerStudentRefresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteEvent(id) {
    await fetch(`/api/calendar?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    triggerStudentRefresh();
  }

  const selectedDayEvents = events.filter((ev) => ev.eventDate === selectedDate);
  const selectedDayHolidays = holidays.filter((h) => h.date === selectedDate);

  return (
    <AppShell
      activeRoute="calendar"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="space-y-6 pb-8">
        {/* Top Google-Style Calendar Toolbar */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-card p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="m-0 text-[12px] font-semibold tracking-wider text-teal uppercase">
                2025–2030 Planner · {data.profile.countryRegion} ({data.profile.calendarTradition})
              </p>
              <h1 className="m-0 mt-0.5 font-serif text-[22px] font-medium text-ink sm:text-[26px]">
                {MONTHS[month]} {year}
              </h1>
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-hairline bg-paper p-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => stepMonth(-1)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink hover:bg-card"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => {
                  const ty = Math.min(2030, Math.max(2025, new Date().getFullYear()));
                  const tm = new Date().getMonth();
                  setYear(ty);
                  setMonth(tm);
                  setSelectedDate(isoDate(ty, tm, new Date().getDate()));
                }}
                className="h-8 cursor-pointer rounded-lg px-3 text-[12.5px] font-semibold text-ink hover:bg-card"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => stepMonth(1)}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink hover:bg-card"
              >
                ›
              </button>
            </div>

            <CustomSelect
              ariaLabel="Jump to year"
              variant="paper"
              className="min-w-[92px]"
              value={String(year)}
              onChange={(val) => {
                const nextY = Number(val);
                setYear(nextY);
                setSelectedDate(isoDate(nextY, month, 1));
              }}
              options={YEARS.map((y) => ({ value: String(y), label: String(y) }))}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border border-hairline bg-paper p-1 text-[12.5px]">
              {["month", "week", "day"].map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`cursor-pointer rounded-lg px-3 py-1 font-medium capitalize ${
                    viewMode === mode ? "bg-teal text-on" : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => openAddModal(selectedDate)}
              className="h-9 cursor-pointer rounded-xl bg-teal px-4 text-[13px] font-semibold text-on hover:opacity-95"
            >
              + Add Event
            </button>
          </div>
        </section>

        <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
          {/* Primary Calendar Surface */}
          <section className="overflow-hidden rounded-2xl border border-hairline bg-card">
            {viewMode === "month" ? (
              <div>
                <div className="grid grid-cols-7 border-b border-hairline bg-paper/70">
                  {WEEKDAYS.map((w) => (
                    <div
                      key={w}
                      className="py-1.5 text-center text-[10px] font-semibold text-ink-muted sm:py-2.5 sm:text-[12px]"
                    >
                      {w}
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {calendarCells.map((cell, idx) => {
                    if (!cell) {
                      return (
                        <div
                          key={`empty-${idx}`}
                          className="min-h-[76px] border-r border-b border-hairline bg-paper/35 p-1 sm:min-h-[104px] sm:p-2"
                        />
                      );
                    }
                    const dayEvs = events.filter((ev) => ev.eventDate === cell.iso);
                    const dayHols = holidays.filter((h) => h.date === cell.iso);
                    const isSelected = selectedDate === cell.iso;
                    return (
                      <div
                        key={cell.iso}
                        onClick={() => setSelectedDate(cell.iso)}
                        onDoubleClick={() => openAddModal(cell.iso)}
                        className={`min-h-[76px] cursor-pointer border-r border-b border-hairline p-1 transition-colors hover:bg-mist/35 sm:min-h-[104px] sm:p-2 ${
                          isSelected ? "bg-mist/55 ring-1 ring-inset ring-teal/50" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold ${
                              isSelected ? "bg-teal text-on" : "text-ink"
                            }`}
                          >
                            {cell.day}
                          </span>
                        </div>

                        <div className="mt-1 space-y-1">
                          {dayHols.map((h) => (
                            <p
                              key={h.id}
                              className="m-0 truncate rounded bg-paper px-1 py-0.5 text-[9.5px] font-semibold text-teal sm:px-1.5 sm:text-[10px]"
                              title={h.title}
                            >
                              {h.title}
                            </p>
                          ))}
                          {dayEvs.slice(0, 2).map((ev) => (
                            <p
                              key={ev.id}
                              className={`m-0 truncate rounded border px-1 py-0.5 text-[9.5px] font-medium sm:px-1.5 sm:text-[10.5px] ${
                                CATEGORY_STYLE[ev.category] || CATEGORY_STYLE.study
                              }`}
                            >
                              {ev.startTime ? `${ev.startTime.slice(0, 5)} ` : ""}
                              {ev.title}
                            </p>
                          ))}
                          {dayEvs.length > 2 ? (
                            <p className="m-0 text-[10px] text-ink-subtle">
                              +{dayEvs.length - 2} more
                            </p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : viewMode === "week" ? (
              <div className="grid divide-x divide-hairline sm:grid-cols-7">
                {weekDates.map((w) => {
                  const dayEvs = events.filter((ev) => ev.eventDate === w.iso);
                  const dayHols = holidays.filter((h) => h.date === w.iso);
                  return (
                    <div
                      key={w.iso}
                      onClick={() => setSelectedDate(w.iso)}
                      className={`min-h-0 cursor-pointer border-b border-hairline p-3 sm:min-h-[340px] sm:border-b-0 ${
                        selectedDate === w.iso ? "bg-mist/45" : ""
                      }`}
                    >
                      <p className="m-0 border-b border-hairline pb-2 text-[12.5px] font-semibold text-ink">
                        {w.label}
                      </p>
                      <div className="mt-2 space-y-1.5">
                        {dayHols.map((h) => (
                          <div key={h.id} className="rounded-lg bg-paper p-2 text-[11px] font-semibold text-teal">
                            {h.title}
                          </div>
                        ))}
                        {dayEvs.map((ev) => (
                          <div key={ev.id} className={`rounded-lg border p-2 text-[11.5px] ${CATEGORY_STYLE[ev.category]}`}>
                            <p className="m-0 font-semibold">{ev.title}</p>
                            {ev.startTime ? <p className="m-0 mt-0.5 text-[10px]">{ev.startTime.slice(0, 5)}</p> : null}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Day Agenda View */
              <div className="p-4 sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-3">
                  <h2 className="m-0 font-serif text-[18px] font-medium text-ink sm:text-[22px]">
                    Schedule for {selectedDate}
                  </h2>
                  <button
                    type="button"
                    onClick={() => openAddModal(selectedDate)}
                    className="h-8 cursor-pointer rounded-lg bg-teal px-3 text-[12px] font-semibold text-on"
                  >
                    + Add on {selectedDate}
                  </button>
                </div>
                {selectedDayHolidays.length === 0 && selectedDayEvents.length === 0 ? (
                  <p className="py-10 text-center text-[14px] text-ink-muted">
                    Nothing scheduled for {selectedDate}. Add an exam, birthday, or study block.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {selectedDayHolidays.map((h) => (
                      <div key={h.id} className="rounded-xl border border-teal/30 bg-mist/40 p-3.5 text-[13.5px] font-medium text-ink">
                        Official / Cultural Holiday: <strong className="text-teal">{h.title}</strong>
                      </div>
                    ))}
                    {selectedDayEvents.map((ev) => (
                      <div key={ev.id} className="flex items-start justify-between gap-3 rounded-xl border border-hairline bg-paper p-4">
                        <div>
                          <span className={`inline-block rounded-md border px-2 py-0.5 text-[10.5px] font-semibold uppercase ${CATEGORY_STYLE[ev.category]}`}>
                            {ev.category}
                          </span>
                          <p className="m-0 mt-1.5 text-[15px] font-semibold text-ink">{ev.title}</p>
                          {ev.startTime ? <p className="m-0 mt-0.5 text-[12px] text-ink-muted">Time: {ev.startTime.slice(0, 5)}</p> : null}
                          {ev.notes ? <p className="m-0 mt-1 text-[13px] text-ink-muted">{ev.notes}</p> : null}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteEvent(ev.id)}
                          className="cursor-pointer rounded-lg border border-hairline bg-card px-2.5 py-1 text-[12px] text-red-700 hover:bg-alert"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Side Day Agenda & Cultural Legend */}
          <aside className="space-y-4">
            <div className="rounded-2xl border border-hairline bg-card p-5">
              <div className="flex items-center justify-between">
                <h2 className="m-0 font-serif text-[18px] font-medium text-ink">
                  {selectedDate}
                </h2>
                <button
                  type="button"
                  onClick={() => openAddModal(selectedDate)}
                  className="cursor-pointer rounded-lg border border-hairline bg-paper px-2.5 py-1 text-[12px] font-medium text-teal hover:bg-mist"
                >
                  + Event
                </button>
              </div>

              <div className="mt-3 space-y-2">
                {selectedDayHolidays.map((h) => (
                  <div key={h.id} className="rounded-xl border border-teal/25 bg-mist/40 px-3 py-2 text-[12.5px] font-medium text-ink">
                    {h.title}
                  </div>
                ))}
                {selectedDayEvents.length === 0 ? (
                  <p className="py-4 text-[13px] text-ink-muted">
                    No exams or birthdays on this date yet.
                  </p>
                ) : (
                  selectedDayEvents.map((ev) => (
                    <div key={ev.id} className="rounded-xl border border-hairline bg-paper p-3 text-[12.5px]">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-semibold text-ink">{ev.title}</span>
                        <button
                          type="button"
                          onClick={() => void handleDeleteEvent(ev.id)}
                          className="cursor-pointer text-[11px] text-red-700 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                      <p className="m-0 mt-1 text-[11px] text-ink-muted capitalize">
                        {ev.category} {ev.startTime ? `· ${ev.startTime.slice(0, 5)}` : ""}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-hairline bg-card p-5">
              <h3 className="m-0 font-serif text-[16px] font-medium text-ink">
                Smart Alert Rules
              </h3>
              <ul className="mt-2.5 mb-0 space-y-1.5 pl-4 text-[12.5px] text-ink-muted">
                <li><strong>Birthdays:</strong> Celebratory bell notification on day-of.</li>
                <li><strong>Exams:</strong> Alert 2 hours before + follow-up 1 hour later if unacknowledged + start-time reminder.</li>
                <li><strong>Live Classes:</strong> Coming in next release.</li>
              </ul>
            </div>
          </aside>
        </div>
      </div>

      {/* Add Calendar Event Modal */}
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#211B18]/50 p-4 backdrop-blur-[2px] sm:items-center"
        >
          <form onSubmit={handleSaveEvent} className="animate-slide-up w-full max-w-[480px] space-y-4 rounded-2xl border border-hairline bg-card p-6 shadow-2xl">
            <h2 className="m-0 font-serif text-[22px] font-medium text-ink">
              Add Calendar Event
            </h2>
            {errMsg ? (
              <p className="m-0 rounded-lg bg-alert px-3 py-2 text-[13px] text-ink">{errMsg}</p>
            ) : null}

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { id: "exam", label: "Exam" },
                { id: "birthday", label: "Birthday" },
                { id: "study", label: "Study" },
                { id: "deadline", label: "Deadline" },
              ].map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setEvCategory(cat.id)}
                  className={`h-9 cursor-pointer rounded-xl border text-[12.5px] font-semibold ${
                    evCategory === cat.id ? "border-teal bg-mist text-teal" : "border-hairline bg-paper text-ink-muted"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            <input
              type="text"
              autoFocus
              required
              value={evTitle}
              onChange={(e) => setEvTitle(e.target.value)}
              placeholder={evCategory === "birthday" ? "Friend's Birthday (e.g. Ali)" : "Event title (e.g. Math Midterm Exam)"}
              className="min-h-[42px] w-full rounded-xl border border-hairline bg-paper px-3.5 text-[14px] text-ink"
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-ink-muted">Date (2025–2030)</label>
                <input
                  type="date"
                  min="2025-01-01"
                  max="2030-12-31"
                  required
                  value={evDate}
                  onChange={(e) => setEvDate(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-hairline bg-paper px-3 text-[13.5px] text-ink"
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-ink-muted">Time (for Exam alerts)</label>
                <input
                  type="time"
                  value={evTime}
                  onChange={(e) => setEvTime(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-hairline bg-paper px-3 text-[13.5px] text-ink"
                />
              </div>
            </div>

            {data.courses.length > 0 ? (
              <CustomSelect
                ariaLabel="Event Study Set"
                variant="paper"
                buttonClassName="min-h-[40px]"
                value={evCourseId}
                onChange={(val) => setEvCourseId(val)}
                options={[
                  { value: "", label: "Personal / General" },
                  ...data.courses.map((c) => ({ value: c.id, label: c.title })),
                ]}
              />
            ) : null}

            <textarea
              rows={2}
              value={evNotes}
              onChange={(e) => setEvNotes(e.target.value)}
              placeholder="Optional notes or syllabus topics..."
              className="w-full rounded-xl border border-hairline bg-paper p-3 text-[13.5px] text-ink"
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-9 cursor-pointer rounded-xl border border-hairline bg-paper px-4 text-[13px] font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 cursor-pointer rounded-xl bg-teal px-5 text-[13px] font-semibold text-on"
              >
                {saving ? "Saving..." : "Save Event"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </AppShell>
  );
}
