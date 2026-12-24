import { useEffect, useRef, useState } from "react";

export function CustomSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select...",
  ariaLabel,
  variant = "light", // light | paper | dark
  className = "",
  buttonClassName = "",
  menuClassName = "",
  align = "left",
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const selected = options.find((opt) => String(opt.value) === String(value));

  const triggerTone =
    variant === "paper"
      ? "border border-hairline bg-paper text-ink hover:border-ink/30"
      : "border border-hairline bg-card text-ink hover:border-ink/30";

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={(e) => {
          e.stopPropagation();
          if (disabled) return;
          setOpen((v) => !v);
        }}
        className={`flex h-9 w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 pr-2.5 text-[13px] font-medium transition-colors focus:outline-none disabled:cursor-not-allowed disabled:opacity-55 ${triggerTone} ${buttonClassName}`}
      >
        <span className="min-w-0 flex-1 truncate text-left">
          {selected?.label ?? placeholder}
        </span>
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md opacity-75">
          <svg
            width="13"
            height="13"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </span>
      </button>

      {open ? (
        <div
          role="listbox"
          className={`animate-flyout absolute top-full z-[130] mt-1.5 max-h-60 min-w-full w-max max-w-[280px] overflow-y-auto rounded-2xl border border-hairline bg-card p-1.5 text-ink shadow-[0_18px_42px_rgba(20,20,20,0.16)] ${
            align === "right" ? "right-0" : "left-0"
          } ${menuClassName}`}
        >
          {options.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <button
                key={String(opt.value)}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={(e) => {
                  e.stopPropagation();
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-left text-[12.5px] font-medium transition-colors ${
                  isSelected
                    ? "bg-[#FCF08E]/55 font-semibold text-[#141414] dark:bg-mist dark:text-ink"
                    : "text-ink hover:bg-mist/70"
                }`}
              >
                <span className="min-w-0 flex-1 truncate">{opt.label}</span>
                {isSelected ? (
                  <svg
                    width="13"
                    height="13"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    className="shrink-0"
                  >
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
