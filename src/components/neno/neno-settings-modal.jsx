import Link from "@/lib/navigation";
import { useState } from "react";
import { createPortal } from "react-dom";
import {
  CodeBracketIcon,
  DownloadIcon,
  KeyboardIcon,
  SettingsGearIcon,
  ShieldIcon,
  SparklesOutlineIcon,
  TrashIcon,
  UsageChartIcon,
} from "@/components/neno/finn-icons";
import { CustomSelect } from "@/components/shared/custom-select";
import { ToggleSwitch } from "@/components/shared/toggle-switch";
export function NenoSettingsModal({ open, onClose, initialNotes, initialLanguage, planTier, sessionCount, prefs, onPrefsChange, onClearHistory, onExportChat, }) {
    const [section, setSection] = useState("menu");
    const [notes, setNotes] = useState(initialNotes);
    const [language, setLanguage] = useState(initialLanguage);
    const [saving, setSaving] = useState(false);
    const [feedback, setFeedback] = useState("");
    if (!open)
        return null;
    async function savePersonalSettings(e) {
        e.preventDefault();
        setSaving(true);
        setFeedback("");
        try {
            const res = await fetch("/api/profile/settings", {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    neonTrainingNotes: notes,
                    language,
                }),
            });
            if (!res.ok) {
                setFeedback("Could not save preferences.");
                return;
            }
            setFeedback("Saved Finn preferences.");
        }
        catch {
            setFeedback("Network error saving preferences.");
        }
        finally {
            setSaving(false);
        }
    }
    const drawerNode = (<div role="dialog" aria-modal="true" aria-label="Finn AI Settings" onClick={(e) => {
            if (e.target === e.currentTarget) {
                setSection("menu");
                onClose();
            }
        }} className="fixed inset-0 z-[100] flex items-stretch justify-end bg-[#141A18]/40">
      <div className="animate-flyout flex h-full w-full max-w-[376px] flex-col overflow-y-auto border-l border-hairline bg-card p-4 text-ink shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-hairline pb-3">
          <div className="flex items-center gap-2">
            <SettingsGearIcon size={16} />
            <h2 className="m-0 font-serif text-[18px] font-medium text-ink">
              Finn Settings
            </h2>
          </div>
          <button type="button" aria-label="Close Finn settings" onClick={() => { setSection("menu"); onClose(); }} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-mist hover:text-ink">
            ✕
          </button>
        </div>
        {section === "menu" ? (<div className="space-y-1 text-[13px]">
            <p className="m-0 px-2.5 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Account &amp; Quota
            </p>
            <button type="button" onClick={() => setSection("usage")} className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-mist">
              <span className="flex items-center gap-2.5 font-medium">
                <UsageChartIcon />
                <span>Usage limits</span>
              </span>
              <span className="text-xs text-ink-muted">50 / day</span>
            </button>
            <div className="flex items-center justify-between rounded-xl px-2.5 py-2">
              <span className="flex items-center gap-2.5 font-medium">
                <ShieldIcon />
                <span>Plan</span>
              </span>
              <span className="rounded-md bg-mist px-2 py-0.5 text-[11px] font-semibold text-teal">
                {planTier === "plus" ? "Plus" : "Free"}
              </span>
            </div>

            <div className="my-2 border-t border-hairline"/>
            <p className="m-0 px-2.5 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Tutor Behavior
            </p>

            <button type="button" onClick={() => setSection("personal")} className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-mist">
              <span className="flex items-center gap-2.5 font-medium">
                <SparklesOutlineIcon />
                <span>Custom instructions</span>
              </span>
              <span className="text-xs text-teal">Edit →</span>
            </button>

            <div className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 hover:bg-mist">
              <div className="min-w-0">
                <span className="flex items-center gap-2.5 font-medium">
                  <CodeBracketIcon />
                  <span>Code &amp; Developer mode</span>
                </span>
                <p className="m-0 pl-6 text-[11px] text-ink-muted">Python &amp; C++ fenced output</p>
              </div>
              <ToggleSwitch
                label="Developer Mode (1000L Code)"
                checked={prefs.developerMode}
                onChange={(next) => onPrefsChange({ ...prefs, developerMode: next })}
              />
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 hover:bg-mist">
              <div className="min-w-0">
                <span className="flex items-center gap-2.5 font-medium">
                  <SparklesOutlineIcon />
                  <span>Study set memory</span>
                </span>
                <p className="m-0 pl-6 text-[11px] text-ink-muted">Read your notes &amp; study plan automatically</p>
              </div>
              <ToggleSwitch
                label="Use Study Context Memory"
                checked={prefs.personalIntelligence}
                onChange={(next) =>
                  onPrefsChange({
                    ...prefs,
                    personalIntelligence: next,
                  })
                }
              />
            </div>

            <button type="button" onClick={() => setSection("shortcuts")} className="flex w-full cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-left hover:bg-mist">
              <span className="flex items-center gap-2.5 font-medium">
                <KeyboardIcon />
                <span>Keyboard shortcuts</span>
              </span>
              <kbd className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink-muted">
                Ctrl+/
              </kbd>
            </button>

            <div className="my-2 border-t border-hairline"/>
            <p className="m-0 px-2.5 pt-1 pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
              Data &amp; Chat
            </p>

            <button type="button" onClick={() => {
                onExportChat();
                onClose();
            }} className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium hover:bg-mist">
              <DownloadIcon />
              <span>Export current chat (.md)</span>
            </button>

            <button type="button" onClick={() => void onClearHistory().then(() => onClose())} className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 text-left font-medium text-red-700 hover:bg-alert">
              <TrashIcon />
              <span>Clear Finn history ({sessionCount})</span>
            </button>

            <div className="my-2 border-t border-hairline"/>

            <Link href="/profile" onClick={onClose} className="flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left font-medium text-teal no-underline hover:bg-mist">
              <span className="flex items-center gap-2.5">
                <SettingsGearIcon />
                <span>All Workspace Settings</span>
              </span>
              <span>→</span>
            </Link>
          </div>) : section === "personal" ? (<form onSubmit={savePersonalSettings} className="space-y-3 pt-1">
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setSection("menu")} className="cursor-pointer text-xs font-semibold text-teal">
                ← Back
              </button>
              <span className="text-xs font-semibold text-ink">
                Personal Intelligence
              </span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Preferred Finn Language
              </label>
              <CustomSelect
                ariaLabel="Preferred Finn Language"
                variant="paper"
                buttonClassName="h-9 text-xs"
                value={language}
                onChange={(val) => setLanguage(val)}
                options={[
                  { value: "English (United States)", label: "English (United States)" },
                  { value: "English (United Kingdom)", label: "English (United Kingdom)" },
                  { value: "Urdu", label: "Urdu / Roman Urdu" },
                  { value: "Arabic", label: "Arabic" },
                  { value: "French", label: "French" },
                  { value: "Spanish", label: "Spanish" },
                  { value: "Japanese", label: "Japanese" },
                  { value: "Chinese", label: "Chinese" },
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                Custom Instructions for Finn
              </label>
              <textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Keep code clean, explain step by step, focus on exam formulas..." className="w-full rounded-lg border border-hairline bg-paper p-2.5 text-xs text-ink focus:border-teal focus:outline-none"/>
            </div>

            {feedback ? (<p className="m-0 text-xs font-medium text-teal">{feedback}</p>) : null}

            <button type="submit" disabled={saving} className="h-9 w-full cursor-pointer rounded-lg bg-teal text-xs font-semibold text-on">
              {saving ? "Saving..." : "Save Instructions"}
            </button>
          </form>) : section === "usage" ? (<div className="space-y-3 p-3 text-xs">
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setSection("menu")} className="cursor-pointer font-semibold text-teal">
                ← Back
              </button>
              <span className="font-semibold">Usage Limits</span>
            </div>
            <p className="m-0 leading-relaxed text-ink-muted">
              Your Study Loop workspace includes up to <strong>50 Finn AI turns/day</strong>, full document reading, Python/C++ generation, and {sessionCount} saved sessions.
            </p>
          </div>) : (<div className="space-y-2.5 p-3 text-xs">
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => setSection("menu")} className="cursor-pointer font-semibold text-teal">
                ← Back
              </button>
              <span className="font-semibold">Keyboard Shortcuts</span>
            </div>
            <div className="space-y-1.5 text-ink-muted">
              <p className="m-0 flex justify-between">
                <span>Open Folder / File Commands</span>
                <kbd className="rounded bg-paper px-1.5 font-mono text-ink">/</kbd>
              </p>
              <p className="m-0 flex justify-between">
                <span>Send Message</span>
                <kbd className="rounded bg-paper px-1.5 font-mono text-ink">Enter</kbd>
              </p>
              <p className="m-0 flex justify-between">
                <span>Close Menu</span>
                <kbd className="rounded bg-paper px-1.5 font-mono text-ink">Esc</kbd>
              </p>
            </div>
          </div>)}
      </div>
    </div>);
    return typeof document !== "undefined" ? createPortal(drawerNode, document.body) : drawerNode;
}
