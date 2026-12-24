import Link from "@/lib/navigation";

function stripHtmlTags(html = "") {
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export function FilePreviewCard({
  doc,
  isMenuOpen,
  onToggleMenu,
  onRename,
  onDelete,
}) {
  const ext = (doc.fileType || "txt").toLowerCase();
  const isPpt = ext === "ppt" || ext === "pptx";
  const isPy = ext === "py";
  const isCpp = ext === "cpp";
  const cleanPreview = stripHtmlTags(doc.richContent || "");
  const codeLines = (doc.richContent || "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0)
    .slice(0, 5);

  return (
    <div className="group relative flex min-h-[228px] flex-col justify-between rounded-2xl border border-hairline bg-card p-4 transition-[border-color,box-shadow] duration-200 ease-out hover:border-teal/55 hover:shadow-md">
      {/* Visual Preview Artwork matching Study Loop Specification */}
      <Link href={`/documents/${doc.id}`} className="block flex-1 no-underline">
        {isPy ? (
          <div className="mb-3 grid h-[126px] grid-cols-[58px_1fr] items-center gap-3 overflow-hidden rounded-xl border border-hairline bg-paper px-3 py-2.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E5F2EE] text-[#141414] dark:bg-[#1E3530] dark:text-[#E08968]">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3c-3 0-4.5 1.3-4.5 3.5V9h5v1.5H7.2C4.7 10.5 3 12 3 14.8c0 2.7 1.6 4.2 4.2 4.2H9v-2.2c0-2 1.4-3.3 3.5-3.3h4.2c1.8 0 3.3-1.2 3.3-3.2V6.5C20 4.3 18 3 12 3Z" />
                <circle cx="9.8" cy="5.8" r="0.8" fill="currentColor" />
                <path d="M15 21c3 0 4.5-1.3 4.5-3.5V15h-5" />
                <circle cx="14.2" cy="18.2" r="0.8" fill="currentColor" />
              </svg>
            </div>
            <div className="min-w-0 space-y-1 font-mono text-[10.5px] leading-[1.35] text-ink-muted">
              {(codeLines.length > 0
                ? codeLines
                : ["def solve(n):", "  total = 0", "  for i in range(n):", "    total += i", "  return total"]
              ).map((line, i) => (
                <p key={i} className="m-0 truncate">
                  {line}
                </p>
              ))}
            </div>
          </div>
        ) : isCpp ? (
          <div className="mb-3 grid h-[126px] grid-cols-[58px_1fr] items-center gap-3 overflow-hidden rounded-xl border border-hairline bg-paper px-3 py-2.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E4EEF5] font-mono text-[13px] font-bold text-[#1B4965] dark:bg-[#1E2E3B] dark:text-[#7BC4F0]">
              C++
            </div>
            <div className="min-w-0 space-y-1 font-mono text-[10.5px] leading-[1.35] text-ink-muted">
              {(codeLines.length > 0
                ? codeLines
                : ["#include <iostream>", "using namespace std;", "int main() {", "  cout << \"Study Loop\";", "}"]
              ).map((line, i) => (
                <p key={i} className="m-0 truncate">
                  {line}
                </p>
              ))}
            </div>
          </div>
        ) : isPpt ? (
          <div className="mb-3 flex h-[126px] flex-col justify-between overflow-hidden rounded-xl border border-hairline bg-paper p-2.5">
            {[1, 2, 3].map((slideNum) => (
              <div
                key={slideNum}
                className="flex h-8 items-center gap-2 rounded-lg border border-hairline bg-card px-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-mist font-mono text-[10px] font-bold text-teal">
                  {slideNum}
                </span>
                <div className="flex-1 space-y-1">
                  <div className="h-1.5 w-3/4 rounded-full bg-ink/15" />
                  <div className="h-1 w-1/2 rounded-full bg-ink/10" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          /* PDF / DOCX / TXT — 3 mini pages stacked cleanly with smooth horizontal reveal */
          <div className="relative mb-3 flex h-[126px] items-center justify-center overflow-hidden rounded-xl border border-hairline bg-paper px-3 py-2">
            {/* Back Page 3 */}
            <div
              aria-hidden="true"
              className="absolute bottom-2.5 h-[98px] w-[96px] translate-x-0 rotate-0 rounded-lg border border-hairline bg-card/85 p-2 shadow-xs transition-[transform,opacity] duration-200 ease-out group-hover:translate-x-5 group-hover:rotate-[7deg]"
            >
              <div className="space-y-1.5 opacity-45">
                <div className="h-1 w-4/5 rounded bg-ink/25" />
                <div className="h-1 w-3/5 rounded bg-ink/20" />
                <div className="h-1 w-full rounded bg-ink/15" />
              </div>
            </div>
            {/* Middle Page 2 */}
            <div
              aria-hidden="true"
              className="absolute bottom-2.5 h-[100px] w-[100px] translate-x-0 rotate-0 rounded-lg border border-hairline bg-card/90 p-2 shadow-xs transition-[transform,opacity] duration-200 ease-out group-hover:-translate-x-5 group-hover:-rotate-[7deg]"
            >
              <div className="space-y-1.5 opacity-55">
                <div className="h-1 w-3/4 rounded bg-ink/25" />
                <div className="h-1 w-5/6 rounded bg-ink/20" />
                <div className="h-1 w-2/3 rounded bg-ink/15" />
              </div>
            </div>
            {/* Front Primary Page 1 */}
            <div className="relative z-10 flex h-[106px] w-[108px] flex-col justify-between rounded-lg border border-hairline bg-card p-2.5 shadow-sm transition-colors duration-200 group-hover:border-teal/40">
              <div className="space-y-1">
                <p className="m-0 truncate text-[9.5px] font-bold text-ink">
                  {doc.title}
                </p>
                <p className="m-0 line-clamp-4 text-[8.5px] leading-[1.35] text-ink-muted">
                  {cleanPreview || `${doc.courseTitle} — clean study notes & outline summary ready to view.`}
                </p>
              </div>
              <div className="flex gap-1">
                <span className="h-1 w-5 rounded-full bg-teal/40" />
                <span className="h-1 w-8 rounded-full bg-ink/15" />
              </div>
            </div>
          </div>
        )}

        <p className="m-0 line-clamp-2 text-[14.5px] font-semibold leading-snug text-ink">
          {doc.title}
        </p>
        <p className="mt-1 mb-0 truncate text-[12px] text-ink-muted">
          {doc.courseTitle}
        </p>
      </Link>

      {/* Bottom Footer: Extension Badge Bottom-Left + Three-Dot Menu Bottom-Right */}
      <div className="mt-3 flex items-center justify-between border-t border-hairline pt-2.5">
        <div className="flex items-center gap-1.5">
          <span className="rounded-md bg-paper px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase text-teal">
            .{ext}
          </span>
          <span className="text-[10.5px] text-ink-subtle">
            {ext === "txt" ? "Editable" : "View Only"}
          </span>
        </div>

        <div className="relative" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            aria-label={`More options for ${doc.title}`}
            onClick={() => onToggleMenu(doc.id)}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-ink-muted hover:bg-mist hover:text-ink"
          >
            ⋮
          </button>

          {isMenuOpen ? (
            <div className="animate-flyout absolute right-0 bottom-full z-40 mb-1 w-36 rounded-xl border border-hairline bg-card p-1 shadow-xl">
              <Link
                href={`/documents/${doc.id}`}
                className="block rounded-lg px-3 py-1.5 text-[12px] font-medium text-ink no-underline hover:bg-mist"
              >
                Open
              </Link>
              <button
                type="button"
                onClick={() => onRename(doc)}
                className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12px] font-medium text-ink hover:bg-mist"
              >
                Rename
              </button>
              <button
                type="button"
                onClick={() => onDelete(doc.id)}
                className="block w-full cursor-pointer rounded-lg px-3 py-1.5 text-left text-[12px] font-medium text-red-700 hover:bg-alert"
              >
                Delete
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
