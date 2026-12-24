import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "@/lib/navigation";
import { StudyLoopMark } from "@/components/home/study-loop-logo";
import {
  KeyboardIcon,
  SettingsGearIcon,
  ShieldIcon,
  SparklesOutlineIcon,
  TrashIcon,
  UsageChartIcon,
} from "@/components/neno/finn-icons";
import { CustomSelect } from "@/components/shared/custom-select";
import { ToggleSwitch } from "@/components/shared/toggle-switch";
import { applyTheme, getSavedTheme } from "@/lib/theme";
import { triggerStudentRefresh } from "@/lib/student/StudentProvider";

const LANGUAGES = [
  "English (United States)",
  "English (United Kingdom)",
  "Urdu",
  "Roman Urdu / Hinglish",
  "French",
  "Spanish",
  "Arabic",
  "Japanese",
  "Chinese",
];

const COUNTRIES = [
  "Pakistan",
  "United States",
  "United Kingdom",
  "India",
  "Saudi Arabia",
  "UAE",
  "Canada",
  "Other",
];

const TRADITIONS = [
  { value: "Muslim", label: "Muslim (Islamic + National)" },
  { value: "Christian", label: "Christian (+ National)" },
  { value: "Jewish", label: "Jewish (+ National)" },
  { value: "Hindu", label: "Hindu (+ National)" },
  { value: "National Only", label: "National Holidays Only" },
];

export function AntiGravitySettingsModal({ open, onClose, profile }) {
  const [section, setSection] = useState("menu"); // menu | identity | finn | appearance | notifications | calendar
  const [search, setSearch] = useState("");
  const [firstName, setFirstName] = useState(profile.firstName || "");
  const [lastName, setLastName] = useState(profile.lastName || "");
  const [studentCode, setStudentCode] = useState(profile.studentCode || "");
  const [username, setUsername] = useState(profile.username || "");
  const [language, setLanguage] = useState(profile.language || "English (United States)");
  const [countryRegion, setCountryRegion] = useState(profile.countryRegion || "Pakistan");
  const [calendarTradition, setCalendarTradition] = useState(profile.calendarTradition || "Muslim");
  const [neonTrainingNotes, setNeonTrainingNotes] = useState(profile.neonTrainingNotes || "");
  const [showOnLeaderboard, setShowOnLeaderboard] = useState(profile.showOnLeaderboard !== false);
  const [notifPrefs, setNotifPrefs] = useState(() => ({
    exams: true,
    birthdays: true,
    inactivity: true,
    sound: true,
    ...(profile.notificationPrefs || {}),
  }));
  const [themeMode, setThemeMode] = useState(() => getSavedTheme());
  const [saveState, setSaveState] = useState("idle"); // idle | saving | done | error
  const [errorMsg, setErrorMsg] = useState("");
  const avatarInputRef = useRef(null);
  const [avatarPreview, setAvatarPreview] = useState(() => {
    if (typeof window === "undefined") return "";
    try {
      return window.localStorage.getItem("sl_profile_avatar_v1") || "";
    } catch {
      return "";
    }
  });

  useEffect(() => {
    if (!open) return;
    setSection("menu");
    setSearch("");
    setFirstName(profile.firstName || "");
    setLastName(profile.lastName || "");
    setStudentCode(profile.studentCode || "");
    setUsername(profile.username || "");
    setLanguage(profile.language || "English (United States)");
    setCountryRegion(profile.countryRegion || "Pakistan");
    setCalendarTradition(profile.calendarTradition || "Muslim");
    setNeonTrainingNotes(profile.neonTrainingNotes || "");
    setShowOnLeaderboard(profile.showOnLeaderboard !== false);
    setNotifPrefs({
      exams: true,
      birthdays: true,
      inactivity: true,
      sound: true,
      ...(profile.notificationPrefs || {}),
    });
    setSaveState("idle");
    setErrorMsg("");
  }, [open, profile]);

  const menuRows = useMemo(
    () => [
      { id: "identity", label: "Account, Photo & Handle", desc: "Name, avatar picture, Student ID" },
      { id: "finn", label: "Finn AI & Language", desc: language },
      { id: "appearance", label: "Theme & Study Loop Logo", desc: "Paper / Dark & 5 Shield Marks" },
      { id: "notifications", label: "Notifications & Sound", desc: "Exam reminders & focus chime" },
      { id: "calendar", label: "Calendar & Culture", desc: `${countryRegion} · ${calendarTradition}` },
    ].filter(
      (item) =>
        !search.trim() ||
        item.label.toLowerCase().includes(search.toLowerCase()) ||
        item.desc.toLowerCase().includes(search.toLowerCase()),
    ),
    [search, language, countryRegion, calendarTradition],
  );

  if (!open) return null;

  function handleAvatarFilePick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    if (file.size > 2 * 1024 * 1024) {
      setErrorMsg("Profile photo must be under 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      setAvatarPreview(dataUrl);
      try {
        window.localStorage.setItem("sl_profile_avatar_v1", dataUrl);
        window.dispatchEvent(new CustomEvent("studyloop:avatar"));
      } catch {
        setErrorMsg("Photo too large for browser storage.");
      }
    };
    reader.readAsDataURL(file);
  }

  async function saveChanges(extra = {}) {
    setSaveState("saving");
    setErrorMsg("");
    try {
      const res = await fetch("/api/profile/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName,
          lastName,
          studentCode,
          username,
          language,
          countryRegion,
          calendarTradition,
          neonTrainingNotes,
          showOnLeaderboard,
          notificationPrefs: notifPrefs,
          ...extra,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSaveState("error");
        setErrorMsg(json.error || "Could not save settings.");
        return;
      }
      setSaveState("done");
      triggerStudentRefresh();
      window.setTimeout(() => setSaveState("idle"), 1500);
    } catch {
      setSaveState("error");
      setErrorMsg("Network error saving settings.");
    }
  }

  const popupNode = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Study Loop Settings"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-[150] flex items-end justify-start bg-[#211B18]/40 p-3 sm:pb-4 sm:pl-16"
    >
      {/* Compact Left-Side Drill-Down Settings Popup (Zero giant multi-column sidebar!) */}
      <div className="animate-flyout flex max-h-[82vh] w-full max-w-[392px] flex-col overflow-hidden rounded-2xl border border-hairline bg-card text-ink shadow-[0_24px_60px_rgba(43,35,32,0.32)]">
        <div className="flex items-center justify-between border-b border-hairline px-4 py-3">
          <div className="flex items-center gap-2">
            {section !== "menu" ? (
              <button
                type="button"
                onClick={() => setSection("menu")}
                className="cursor-pointer rounded-lg px-2 py-1 text-[12px] font-semibold text-teal hover:bg-mist"
              >
                ← Back
              </button>
            ) : (
              <SettingsGearIcon size={16} />
            )}
            <h2 className="m-0 font-serif text-[18px] font-medium text-ink">
              {section === "menu"
                ? "Settings"
                : section === "identity"
                  ? "Account & Photo"
                  : section === "finn"
                    ? "Finn AI & Language"
                    : section === "appearance"
                      ? "Theme & Logo"
                      : section === "notifications"
                        ? "Notifications"
                        : "Calendar & Culture"}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onClose?.()}
            aria-label="Close settings"
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-mist hover:text-ink"
          >
            ✕
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-[13px]">
          {errorMsg ? (
            <p role="alert" className="m-0 rounded-xl border border-hairline bg-alert px-3 py-2 text-[12px] text-ink">
              {errorMsg}
            </p>
          ) : null}

          {section === "menu" ? (
            <div className="space-y-1.5">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search settings..."
                className="mb-2 min-h-[36px] w-full rounded-xl border border-hairline bg-paper px-3 text-[12.5px] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none"
              />

              <div className="mb-2 flex items-center gap-3 rounded-xl border border-hairline bg-paper p-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal font-serif text-sm font-semibold text-white">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt={profile.fullName} className="h-full w-full object-cover" />
                  ) : (
                    (firstName?.[0] || "M").toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="m-0 truncate font-serif text-[14.5px] font-semibold text-ink">
                    {profile.fullName}
                  </p>
                  <p className="m-0 truncate font-mono text-[11px] text-teal">
                    /@{username} · #{studentCode}
                  </p>
                </div>
                <span className="rounded-md bg-mist px-2 py-0.5 text-[10.5px] font-semibold text-teal">
                  {profile.planTier === "plus" ? "Plus" : "Free"}
                </span>
              </div>

              {menuRows.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setSection(row.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors hover:bg-mist"
                >
                  <div className="min-w-0">
                    <p className="m-0 text-[13px] font-semibold text-ink">{row.label}</p>
                    <p className="m-0 truncate text-[11px] text-ink-muted">{row.desc}</p>
                  </div>
                  <span className="shrink-0 text-xs text-teal">›</span>
                </button>
              ))}

              <div className="my-2 border-t border-hairline" />

              <div className="flex items-center justify-between rounded-xl px-3 py-2">
                <span className="flex items-center gap-2 text-[12.5px] font-medium text-ink">
                  <UsageChartIcon />
                  <span>Weekly Leaderboard</span>
                </span>
                <ToggleSwitch
                  label="Show Me on Weekly Leaderboard"
                  checked={showOnLeaderboard}
                  onChange={(checked) => {
                    setShowOnLeaderboard(checked);
                    void saveChanges({ showOnLeaderboard: checked });
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() => void saveChanges({ clearAllChats: true })}
                className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium text-red-700 hover:bg-alert"
              >
                <TrashIcon />
                <span>Clear Finn chat history</span>
              </button>

              <div className="flex items-center justify-between border-t border-hairline pt-2.5 text-[12px]">
                <div className="flex items-center gap-3">
                  <Link href="/privacy" onClick={() => onClose?.()} className="inline-flex items-center gap-1 text-ink-muted no-underline hover:text-teal">
                    <ShieldIcon />
                    <span>Privacy</span>
                  </Link>
                  <Link href="/cookies" onClick={() => onClose?.()} className="text-ink-muted no-underline hover:text-teal">
                    Cookies
                  </Link>
                </div>
                <Link href="/profile" onClick={() => onClose?.()} className="inline-flex items-center gap-1 font-semibold text-teal no-underline hover:underline">
                  <KeyboardIcon />
                  <span>Full Profile →</span>
                </Link>
              </div>
            </div>
          ) : null}

          {section === "identity" ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-xl border border-hairline bg-paper p-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal font-serif text-base font-semibold text-white">
                  {avatarPreview ? (
                    <img src={avatarPreview} alt="Profile" className="h-full w-full object-cover" />
                  ) : (
                    (firstName?.[0] || "M").toUpperCase()
                  )}
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleAvatarFilePick}
                  className="hidden"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="h-8 cursor-pointer rounded-lg border border-hairline bg-card px-2.5 text-[11.5px] font-medium text-ink hover:border-teal"
                  >
                    Upload Photo
                  </button>
                  {avatarPreview ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAvatarPreview("");
                        window.localStorage.removeItem("sl_profile_avatar_v1");
                        window.dispatchEvent(new CustomEvent("studyloop:avatar"));
                      }}
                      className="h-8 cursor-pointer rounded-lg px-2 text-[11.5px] font-medium text-red-700 hover:bg-alert"
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11.5px] font-medium text-ink-muted">First Name</label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-hairline bg-paper px-3 text-[13px] text-ink focus:border-teal focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11.5px] font-medium text-ink-muted">Last Name</label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="h-9 w-full rounded-lg border border-hairline bg-paper px-3 text-[13px] text-ink focus:border-teal focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11.5px] font-medium text-ink-muted">Student ID</label>
                  <input
                    type="text"
                    value={studentCode}
                    onChange={(e) => setStudentCode(e.target.value)}
                    className="h-9 w-full rounded-lg border border-hairline bg-paper px-3 font-mono text-[12.5px] text-ink focus:border-teal focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11.5px] font-medium text-ink-muted">/@ Handle</label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) =>
                      setUsername(e.target.value.replace(/^[@/]+/, "").toLowerCase().replace(/[^a-z0-9._]/g, ""))
                    }
                    className="h-9 w-full rounded-lg border border-hairline bg-paper px-3 font-mono text-[12.5px] text-ink focus:border-teal focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11.5px] font-medium text-ink-muted">Account Email</label>
                <input
                  type="text"
                  readOnly
                  value={profile.email || ""}
                  className="h-9 w-full rounded-lg border border-hairline bg-mist/40 px-3 text-[12.5px] text-ink-muted"
                />
              </div>
            </div>
          ) : null}

          {section === "finn" ? (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-ink-muted">
                  Workspace &amp; Finn Language
                </label>
                <CustomSelect
                  ariaLabel="Workspace and Finn Language"
                  variant="paper"
                  value={language}
                  onChange={(val) => setLanguage(val)}
                  options={LANGUAGES.map((lang) => ({ value: lang, label: lang }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-ink-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <SparklesOutlineIcon />
                    <span>Custom Study Instructions</span>
                  </span>
                </label>
                <textarea
                  rows={4}
                  value={neonTrainingNotes}
                  onChange={(e) => setNeonTrainingNotes(e.target.value)}
                  placeholder="E.g. Always guide from my active Study Set first and give clean Python/C++ examples."
                  className="w-full rounded-xl border border-hairline bg-paper p-3 text-[12.5px] text-ink focus:border-teal focus:outline-none"
                />
              </div>
            </div>
          ) : null}

          {section === "appearance" ? (
            <div className="space-y-4">
              <div>
                <p className="m-0 mb-1.5 text-[12px] font-medium text-ink-muted">Workspace Theme</p>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-hairline bg-paper p-1">
                  {[
                    { id: "light", label: "Light Paper" },
                    { id: "dark", label: "Dark Slate" },
                    { id: "system", label: "Auto" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setThemeMode(opt.id);
                        applyTheme(opt.id);
                      }}
                      className={`h-8 cursor-pointer rounded-lg text-[12px] font-medium transition-colors ${
                        themeMode === opt.id ? "bg-teal text-on" : "text-ink-muted hover:text-ink"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-hairline bg-paper p-3">
                <p className="m-0 mb-1 text-[12px] font-medium text-ink-muted">Locked Study Loop Brand Logo</p>
                <div className="flex items-center gap-3">
                  <StudyLoopMark variant="ribbon" size={28} />
                  <div className="min-w-0">
                    <p className="m-0 text-[12.5px] font-semibold text-ink">Original Study Loop Mark</p>
                    <p className="m-0 text-[11px] text-ink-muted">Locked across splash screen &amp; workspace</p>
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {section === "notifications" ? (
            <div className="space-y-2.5">
              {[
                { key: "exams", title: "Exam Reminders", desc: "Alerts 2h & 1h before exam" },
                { key: "birthdays", title: "Birthdays", desc: "Calendar birthday alerts" },
                { key: "inactivity", title: "Streak Check-in", desc: "Warm check-in after 2 days away" },
                { key: "sound", title: "Focus Clock Chime", desc: "Sound when 25m timer finishes" },
              ].map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-paper p-3"
                >
                  <div>
                    <p className="m-0 text-[12.5px] font-semibold text-ink">{item.title}</p>
                    <p className="m-0 text-[11px] text-ink-muted">{item.desc}</p>
                  </div>
                  <ToggleSwitch
                    label={item.title}
                    checked={notifPrefs[item.key] !== false}
                    onChange={(checked) =>
                      setNotifPrefs((prev) => ({
                        ...prev,
                        [item.key]: checked,
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          ) : null}

          {section === "calendar" ? (
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-ink-muted">Country / Region</label>
                <CustomSelect
                  ariaLabel="Country or Region"
                  variant="paper"
                  value={countryRegion}
                  onChange={(val) => setCountryRegion(val)}
                  options={COUNTRIES.map((c) => ({ value: c, label: c }))}
                />
              </div>
              <div>
                <label className="mb-1 block text-[12px] font-medium text-ink-muted">Cultural / Faith Tradition</label>
                <CustomSelect
                  ariaLabel="Cultural or Faith Tradition"
                  variant="paper"
                  value={calendarTradition}
                  onChange={(val) => setCalendarTradition(val)}
                  options={TRADITIONS}
                />
              </div>
            </div>
          ) : null}
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-hairline bg-paper/70 px-4 py-2.5">
          <button
            type="button"
            onClick={() => onClose?.()}
            className="h-8 cursor-pointer rounded-lg border border-hairline bg-card px-3.5 text-[12px] font-medium text-ink hover:bg-mist"
          >
            Close
          </button>
          <button
            type="button"
            disabled={saveState === "saving"}
            onClick={() => void saveChanges()}
            className="h-8 cursor-pointer rounded-lg bg-teal px-4 text-[12px] font-semibold text-on hover:opacity-95 disabled:opacity-60"
          >
            {saveState === "saving" ? "Saving..." : saveState === "done" ? "Saved ✓" : "Save Settings"}
          </button>
        </footer>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(popupNode, document.body) : popupNode;
}
