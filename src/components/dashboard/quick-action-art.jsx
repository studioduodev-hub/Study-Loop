import { NenoLogo } from "@/components/dashboard/neno-logo";

export function QuickActionArt({ kind }) {
  switch (kind) {
    case "flashcards":
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/8 bg-[#DFF8C8] text-[#141414]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <rect x="6" y="4" width="14" height="11" rx="2" fill="#FFFFFF" />
            <rect x="4" y="8" width="14" height="12" rx="2" fill="#FAF8F4" />
            <path d="M7.5 13h7M7.5 16.5h4.5" stroke="#141414" />
          </svg>
        </span>
      );

    case "quiz":
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/8 bg-[#BFEEF7] text-[#141414]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="4" width="16" height="16" rx="3" fill="#FFFFFF" />
            <path d="M8 9.5l1.5 1.5L12.5 8" stroke="#141414" />
            <path d="M14.5 9.5h2.5M8 14.5h9" />
          </svg>
        </span>
      );

    case "documents":
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/8 bg-[#FCF08E] text-[#141414]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 7a2 2 0 0 1 2-2h4.2l1.8 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" fill="#FFFFFF" />
            <path d="M7.5 12.5h9M7.5 15.5h6" stroke="#141414" />
          </svg>
        </span>
      );

    case "upload":
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/8 bg-[#F3EFE6] text-[#141414]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="13" width="16" height="7" rx="2" fill="#FFFFFF" />
            <path d="M12 15V5M8.5 8.5 12 5l3.5 3.5" stroke="#141414" />
          </svg>
        </span>
      );

    case "plan":
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/8 bg-[#EFD9FB] text-[#141414]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="5" width="16" height="15" rx="2.5" fill="#FFFFFF" />
            <path d="M8 3.5V6.5M16 3.5V6.5M4 10h16" />
            <circle cx="9.5" cy="14.5" r="1.4" fill="#141414" stroke="none" />
            <path d="M13 14.5h4" />
          </svg>
        </span>
      );

    case "lectures":
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/8 bg-[#FCF08E] text-[#141414]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="5" width="18" height="14" rx="2.5" fill="#FFFFFF" />
            <polygon points="10.2 9.2 15.8 12 10.2 14.8" fill="#141414" stroke="#141414" />
          </svg>
        </span>
      );

    case "neno":
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/8 bg-[#EFD9FB]">
          <NenoLogo size={22} />
        </span>
      );

    case "videos":
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/8 bg-[#EFD9FB] text-[#141414]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="5" width="18" height="14" rx="2.5" fill="#FFFFFF" />
            <polygon points="10.2 9.2 15.8 12 10.2 14.8" fill="#141414" stroke="#141414" />
          </svg>
        </span>
      );

    case "audio":
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/8 bg-[#BFEEF7] text-[#141414]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 18V5l12-2v13" stroke="#141414" />
            <circle cx="6" cy="18" r="3" fill="#FFFFFF" />
            <circle cx="18" cy="16" r="3" fill="#FFFFFF" />
          </svg>
        </span>
      );

    case "games":
    default:
      return (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/8 bg-[#DFF8C8] text-[#141414]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="4" width="16" height="16" rx="2.5" fill="#FFFFFF" />
            <path d="M9 17h6M10 17c0-3 1.2-4.8 3-6.2l-1.8-1.3c.7-1.3 2.1-2.2 3.8-2.2v2.2l1.6 1.2c-.8 1.5-2.1 2.2-2.8 3.1V17" stroke="#141414" />
          </svg>
        </span>
      );
  }
}
