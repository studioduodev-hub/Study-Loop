const STICKER_POS_KEY = "studyloop_set_sticker_pos_v1";
const SET_ORDER_KEY = "studyloop_set_order_v1";
const SET_ANIMALS_KEY = "studyloop_set_animals_v1";

// 20 /unslop-calibrated study set paper & studio palettes (light + dark pairs, >=4.5:1 text contrast)
export const SET_COLORS = [
  { id: "stone", label: "Butter Yellow", cls: "bg-[#FCF08E] dark:bg-[#3A3412]", swatch: "#FCF08E" },
  { id: "lavender", label: "Soft Lilac", cls: "bg-[#EFD9FB] dark:bg-[#2E2235]", swatch: "#EFD9FB" },
  { id: "sky", label: "Sky Cyan", cls: "bg-[#BFEEF7] dark:bg-[#173036]", swatch: "#BFEEF7" },
  { id: "mint", label: "Lime Mint", cls: "bg-[#DFF8C8] dark:bg-[#1E3119]", swatch: "#DFF8C8" },
  { id: "teal", label: "Cool Aqua", cls: "bg-[#D5ECE6] dark:bg-[#1D342E]", swatch: "#D5ECE6" },
  { id: "butter", label: "Cream Paper", cls: "bg-[#F5EFC8] dark:bg-[#332E1C]", swatch: "#F5EFC8" },
  { id: "peach", label: "Warm Apricot", cls: "bg-[#FCE0CA] dark:bg-[#39271F]", swatch: "#FCE0CA" },
  { id: "rose", label: "Blush Clay", cls: "bg-[#F9D8DC] dark:bg-[#392125]", swatch: "#F9D8DC" },
  { id: "sand", label: "Desert Linen", cls: "bg-[#F1E8D5] dark:bg-[#312A1F]", swatch: "#F1E8D5" },
  { id: "slate", label: "Cool Pebble", cls: "bg-[#E2E6EC] dark:bg-[#212930]", swatch: "#E2E6EC" },
  { id: "olive", label: "Olive Moss", cls: "bg-[#E4ECCE] dark:bg-[#252E1E]", swatch: "#E4ECCE" },
  { id: "terracotta", label: "Terracotta Sand", cls: "bg-[#F7DDD0] dark:bg-[#39251C]", swatch: "#F7DDD0" },
  { id: "cornflower", label: "Cornflower Mist", cls: "bg-[#DCE5FA] dark:bg-[#1F2738]", swatch: "#DCE5FA" },
  { id: "pistachio", label: "Pistachio Paper", cls: "bg-[#E4F2D1] dark:bg-[#24311E]", swatch: "#E4F2D1" },
  { id: "plum", label: "Dusk Plum", cls: "bg-[#EED8F2] dark:bg-[#322234]", swatch: "#EED8F2" },
  { id: "butterscotch", label: "Honey Ochre", cls: "bg-[#FBE6BA] dark:bg-[#362C1A]", swatch: "#FBE6BA" },
  { id: "glacier", label: "Glacier Frost", cls: "bg-[#D9F1F6] dark:bg-[#1C2F34]", swatch: "#D9F1F6" },
  { id: "cedar", label: "Cedar Bark", cls: "bg-[#EAE0D5] dark:bg-[#2F251E]", swatch: "#EAE0D5" },
  { id: "smoke", label: "Studio Graphite", cls: "bg-[#E6E6E4] dark:bg-[#262827]", swatch: "#E6E6E4" },
  { id: "coral", label: "Coral Chalk", cls: "bg-[#FCDFD8] dark:bg-[#3A231E]", swatch: "#FCDFD8" },
];

export const SET_LOOK_PRESETS = [
  { id: "sunny", label: "Sunny", color: "butter", icon: "compass", animalBadge: "eagle", funBadge: "star" },
  { id: "latenight", label: "Late Night", color: "slate", icon: "atom", animalBadge: "owl", funBadge: "coffee" },
  { id: "math", label: "Math Focus", color: "sky", icon: "calc", animalBadge: "fox", funBadge: "brain" },
  { id: "notebook", label: "Notebook", color: "stone", icon: "note", animalBadge: "panda", funBadge: "zap" },
  { id: "lab", label: "Science Lab", color: "teal", icon: "flask", animalBadge: "dolphin", funBadge: "gem" },
  { id: "sprint", label: "Exam Sprint", color: "peach", icon: "target", animalBadge: "lion", funBadge: "rocket" },
];

export const SET_ICON_OPTIONS = [
  { id: "book", label: "Book" },
  { id: "compass", label: "Compass" },
  { id: "code", label: "Code" },
  { id: "flask", label: "Lab Flask" },
  { id: "target", label: "Target" },
  { id: "note", label: "Notes" },
  { id: "atom", label: "Science" },
  { id: "globe", label: "Geography" },
  { id: "calc", label: "Math" },
  { id: "cap", label: "Graduation" },
];

export const ANIMAL_BADGES = [
  { id: "", label: "None", short: "" },
  { id: "owl", label: "Night Owl", short: "Owl" },
  { id: "fox", label: "Clever Fox", short: "Fox" },
  { id: "cat", label: "Study Cat", short: "Cat" },
  { id: "panda", label: "Calm Panda", short: "Panda" },
  { id: "koala", label: "Koala", short: "Koala" },
  { id: "lion", label: "Brave Lion", short: "Lion" },
  { id: "dolphin", label: "Dolphin", short: "Dolphin" },
  { id: "eagle", label: "Sharp Eagle", short: "Eagle" },
  { id: "turtle", label: "Steady Turtle", short: "Turtle" },
  { id: "bee", label: "Busy Bee", short: "Bee" },
];

export const FUN_BADGES = [
  { id: "", label: "None", short: "" },
  { id: "trophy", label: "Top Goal", short: "Top" },
  { id: "rocket", label: "Fast Track", short: "Fast" },
  { id: "star", label: "Star Set", short: "Star" },
  { id: "brain", label: "Deep Think", short: "Think" },
  { id: "zap", label: "High Focus", short: "Focus" },
  { id: "coffee", label: "Late Night", short: "Night" },
  { id: "gem", label: "Core Exam", short: "Core" },
  { id: "puzzle", label: "Logic", short: "Logic" },
  { id: "music", label: "Study Flow", short: "Flow" },
  { id: "fire", label: "Streak", short: "Streak" },
];

// Persist draggable sticker position (x%, y%) per Study Set cleanly in browser storage
export function getStickerPositions() {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(STICKER_POS_KEY) || "{}");
  } catch {
    return {};
  }
}

export function saveStickerPosition(courseId, pos) {
  if (typeof window === "undefined" || !courseId) return;
  const all = getStickerPositions();
  all[courseId] = {
    x: Math.max(8, Math.min(86, Math.round(pos.x))),
    y: Math.max(12, Math.min(80, Math.round(pos.y))),
  };
  window.localStorage.setItem(STICKER_POS_KEY, JSON.stringify(all));
}

export function getSavedSetAnimalsMap() {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(window.localStorage.getItem(SET_ANIMALS_KEY) || "{}");
  } catch {
    return {};
  }
}

export function saveSetAnimals(courseId, animalIds) {
  if (typeof window === "undefined" || !courseId) return;
  const all = getSavedSetAnimalsMap();
  all[courseId] = Array.isArray(animalIds) ? animalIds.filter(Boolean) : [];
  window.localStorage.setItem(SET_ANIMALS_KEY, JSON.stringify(all));
}

export function getSavedSetOrder() {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(SET_ORDER_KEY) || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSetOrder(ids) {
  if (typeof window === "undefined" || !Array.isArray(ids)) return;
  window.localStorage.setItem(SET_ORDER_KEY, JSON.stringify(ids));
}

// Illustrated flat editorial SVG Animal Stickers (zero raw emojis)
export function AnimalSticker({ id, size = 34, className = "" }) {
  if (!id) return null;
  switch (id) {
    case "owl":
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="21" r="14" fill="#6F5643" stroke="#FAF6EF" strokeWidth="2" />
          <path d="M9 12L14 14.5M31 12L26 14.5" stroke="#533D2D" strokeWidth="3" strokeLinecap="round" />
          <circle cx="15" cy="19" r="4.5" fill="#FAF6EF" />
          <circle cx="25" cy="19" r="4.5" fill="#FAF6EF" />
          <circle cx="15.3" cy="19" r="2" fill="#2B2320" />
          <circle cx="24.7" cy="19" r="2" fill="#2B2320" />
          <path d="M18 22.5L20 25.5L22 22.5Z" fill="#E8A33D" />
          <path d="M13 28.5C16.5 31 23.5 31 27 28.5" stroke="#D9C6B0" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case "fox":
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M8 9L15 15L20 13.5L25 15L32 9L31 23C31 29 26 33 20 33C14 33 9 29 9 23L8 9Z" fill="#D96B2B" stroke="#FAF6EF" strokeWidth="2" strokeLinejoin="round" />
          <path d="M10.5 23C13.5 22 17 24.5 20 31.5C23 24.5 26.5 22 29.5 23C29 28.5 25 32.5 20 32.5C15 32.5 11 28.5 10.5 23Z" fill="#FAF6EF" />
          <circle cx="15" cy="20.5" r="1.8" fill="#2B2320" />
          <circle cx="25" cy="20.5" r="1.8" fill="#2B2320" />
          <circle cx="20" cy="26.5" r="2" fill="#2B2320" />
        </svg>
      );
    case "cat":
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M9 10L15.5 15H24.5L31 10V23C31 29.2 26.2 33 20 33C13.8 33 9 29.2 9 23V10Z" fill="#475451" stroke="#FAF6EF" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="15" cy="21" r="1.8" fill="#E8A33D" />
          <circle cx="25" cy="21" r="1.8" fill="#E8A33D" />
          <path d="M18.5 24.5H21.5L20 26.5Z" fill="#F29E9D" />
          <path d="M7 22H12M7 25H12M28 22H33M28 25H33" stroke="#C2BDB4" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "panda":
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="11.5" cy="12" r="4.2" fill="#2B2320" />
          <circle cx="28.5" cy="12" r="4.2" fill="#2B2320" />
          <circle cx="20" cy="22" r="12.5" fill="#FAF6EF" stroke="#2B2320" strokeWidth="2" />
          <ellipse cx="15" cy="20.5" rx="3.4" ry="4" transform="rotate(-18 15 20.5)" fill="#2B2320" />
          <ellipse cx="25" cy="20.5" rx="3.4" ry="4" transform="rotate(18 25 20.5)" fill="#2B2320" />
          <circle cx="15.4" cy="20" r="1.2" fill="#FAF6EF" />
          <circle cx="24.6" cy="20" r="1.2" fill="#FAF6EF" />
          <ellipse cx="20" cy="25" rx="2" ry="1.4" fill="#2B2320" />
        </svg>
      );
    case "koala":
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="10" cy="18" r="5.5" fill="#8C979A" stroke="#FAF6EF" strokeWidth="1.8" />
          <circle cx="30" cy="18" r="5.5" fill="#8C979A" stroke="#FAF6EF" strokeWidth="1.8" />
          <circle cx="20" cy="21.5" r="11.5" fill="#9AA4A7" stroke="#FAF6EF" strokeWidth="2" />
          <circle cx="15" cy="20" r="1.7" fill="#2B2320" />
          <circle cx="25" cy="20" r="1.7" fill="#2B2320" />
          <ellipse cx="20" cy="23.5" rx="2.6" ry="3.6" fill="#32383A" />
        </svg>
      );
    case "lion":
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20.5" r="14" fill="#B5652B" stroke="#FAF6EF" strokeWidth="2" />
          <circle cx="20" cy="21" r="9.5" fill="#E8A33D" />
          <circle cx="16.5" cy="19.5" r="1.5" fill="#2B2320" />
          <circle cx="23.5" cy="19.5" r="1.5" fill="#2B2320" />
          <path d="M18.5 23L20 24.8L21.5 23Z" fill="#5B3318" />
          <path d="M17.5 26.5C19 27.5 21 27.5 22.5 26.5" stroke="#5B3318" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case "dolphin":
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="14" fill="#D3EFF6" stroke="#FAF6EF" strokeWidth="2" />
          <path d="M10 24C11 16 17 12 24 13C27 13.5 29.5 16 31 18.5L26 19.5C24.5 21.5 21 22.5 17 22.5L13 27L10 24Z" fill="#2A7B88" />
          <path d="M17 13L19.5 9.5L21 13.5" fill="#2A7B88" />
          <circle cx="25.5" cy="16.5" r="1.2" fill="#FAF6EF" />
        </svg>
      );
    case "eagle":
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20.5" r="13.5" fill="#4A3728" stroke="#FAF6EF" strokeWidth="2" />
          <path d="M12 18C12 13 15.5 9.5 20 9.5C24.5 9.5 28 13 28 18C28 21.5 25 23.5 20 23.5C15 23.5 12 21.5 12 18Z" fill="#FAF6EF" />
          <circle cx="16.2" cy="17.5" r="1.4" fill="#2B2320" />
          <circle cx="23.8" cy="17.5" r="1.4" fill="#2B2320" />
          <path d="M18 20L20 25L22 20Z" fill="#E8A33D" />
        </svg>
      );
    case "turtle":
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="14" fill="#F7EBE1" stroke="#FAF6EF" strokeWidth="2" />
          <path d="M10 24C10 17.5 14.5 13 20 13C25.5 13 30 17.5 30 24H10Z" fill="#141414" />
          <circle cx="31.5" cy="21" r="3.5" fill="#4E9F8B" />
          <circle cx="32.5" cy="20.2" r="1" fill="#2B2320" />
          <path d="M14 24V27.5M25 24V27.5" stroke="#4E9F8B" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case "bee":
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <ellipse cx="15" cy="13" rx="4.5" ry="3" transform="rotate(-25 15 13)" fill="#D3EFF6" stroke="#2B2320" strokeWidth="1.4" />
          <ellipse cx="25" cy="13" rx="4.5" ry="3" transform="rotate(25 25 13)" fill="#D3EFF6" stroke="#2B2320" strokeWidth="1.4" />
          <ellipse cx="20" cy="22.5" rx="9" ry="7.5" fill="#E8A33D" stroke="#2B2320" strokeWidth="1.8" />
          <path d="M16 16.2V28.8M20 15.2V29.8M24 16.2V28.8" stroke="#2B2320" strokeWidth="2.2" />
        </svg>
      );
  }
}

export function SetBadgeIcon({ name, size = 18 }) {
  switch (name) {
    case "compass":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.08" />
          <polygon points="15.8 8.2 13.6 13.6 8.2 15.8 10.4 10.4 15.8 8.2" fill="currentColor" fillOpacity="0.22" />
        </svg>
      );
    case "code":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="3" fill="currentColor" fillOpacity="0.08" />
          <path d="M9 10l-2.5 2 2.5 2M15 10l2.5 2-2.5 2M13 9l-2 6" />
        </svg>
      );
    case "flask":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 3h6M10 3v5.2L5.3 16.8A2.2 2.2 0 0 0 7.2 20h9.6a2.2 2.2 0 0 0 1.9-3.2L14 8.2V3" />
          <path d="M7.2 15.5h9.6l1.4 2.3a1 1 0 0 1-.86 1.5H6.66a1 1 0 0 1-.86-1.5l1.4-2.3Z" fill="currentColor" fillOpacity="0.24" stroke="none" />
        </svg>
      );
    case "target":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" fill="currentColor" fillOpacity="0.12" />
          <circle cx="12" cy="12" r="1.6" fill="currentColor" />
        </svg>
      );
    case "note":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 3.5h8.5L19.5 8.5V20.5H6z" fill="currentColor" fillOpacity="0.08" />
          <path d="M14.5 3.5V8.5H19.5M9 13h6M9 16.8h4.5" />
        </svg>
      );
    case "atom":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="2" fill="currentColor" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(42 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-42 12 12)" />
          <ellipse cx="12" cy="12" rx="9" ry="3.8" />
        </svg>
      );
    case "globe":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.08" />
          <path d="M3 12h18M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
        </svg>
      );
    case "calc":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="3" width="16" height="18" rx="2.5" fill="currentColor" fillOpacity="0.08" />
          <rect x="7.5" y="6.5" width="9" height="3.2" rx="0.8" fill="currentColor" fillOpacity="0.22" />
          <path d="M8 13.5h2M12 13.5h2M16 13.5h.01M8 17h2M12 17h2M16 17h.01" />
        </svg>
      );
    case "cap":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 9.5L12 4.5 2 9.5l10 5 10-5z" fill="currentColor" fillOpacity="0.16" />
          <path d="M6 12v4.8c3 2.5 9 2.5 12 0V12M20.5 10.5v5.5" />
        </svg>
      );
    case "book":
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2.5H20v19H6.5A2.5 2.5 0 0 1 4 19V5A2.5 2.5 0 0 1 6.5 2.5z" fill="currentColor" fillOpacity="0.09" />
          <path d="M9 7.5h6.5M9 11h4.5" />
        </svg>
      );
  }
}

export function EmblemGlyph({ id, size = 13 }) {
  switch (id) {
    case "trophy":
    case "star":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="12 2 15 8.5 22 9.3 17 14 18.4 21 12 17.5 5.6 21 7 14 2 9.3 9 8.5 12 2" />
        </svg>
      );
    case "rocket":
    case "zap":
    case "fire":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
        </svg>
      );
    case "brain":
    case "puzzle":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v18M8 6a3 3 0 0 0-3 3c0 1 .4 1.8 1 2.4A3.5 3.5 0 0 0 5 15a3 3 0 0 0 3 3h1M16 6a3 3 0 0 1 3 3c0 1-.4 1.8-1 2.4A3.5 3.5 0 0 1 19 15a3 3 0 0 1-3 3h-1" />
        </svg>
      );
    case "coffee":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8z" />
        </svg>
      );
    case "gem":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="6 3 18 3 22 9 12 21 2 9 6 3" />
        </svg>
      );
    case "music":
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18V5l12-2v13" />
          <circle cx="6" cy="18" r="3" />
          <circle cx="18" cy="16" r="3" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <circle cx="9.5" cy="10" r="1" fill="currentColor" />
          <circle cx="14.5" cy="10" r="1" fill="currentColor" />
          <path d="M8.5 14.5a5 5 0 0 0 7 0" />
        </svg>
      );
  }
}

export function PaletteIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="13.5" cy="6.5" r=".75" fill="currentColor" />
      <circle cx="17.5" cy="10.5" r=".75" fill="currentColor" />
      <circle cx="8.5" cy="7.5" r=".75" fill="currentColor" />
      <circle cx="6.5" cy="12.5" r=".75" fill="currentColor" />
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z" />
    </svg>
  );
}

export function badgeEmoji(list, id) {
  if (!id) return "";
  return list.find((b) => b.id === id)?.short || list.find((b) => b.id === id)?.label || "";
}

export function FunBadgeSeal({ fun }) {
  if (!fun) return null;
  return (
    <span
      title={fun.label}
      className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[#E8A33D]/55 bg-[#FFF6E5] px-2.5 text-[11px] font-semibold text-[#6F4307] shadow-xs dark:border-[#E8A33D]/40 dark:bg-[#3A2E19] dark:text-[#F8D082]"
    >
      <EmblemGlyph id={fun.id} size={12} />
      <span>{fun.short}</span>
    </span>
  );
}

export function getSetTheme(course) {
  const colorObj = SET_COLORS.find((c) => c.id === course?.color) || SET_COLORS[0];
  const savedAnimalsMap = getSavedSetAnimalsMap();
  const rawList = savedAnimalsMap[course?.id];
  const animalIds = Array.isArray(rawList)
    ? rawList
    : course?.animalBadge
      ? [course.animalBadge]
      : [];
  const animals = animalIds
    .map((id) => ANIMAL_BADGES.find((b) => b.id === id && b.id))
    .filter(Boolean);
  const animal = animals[0] || null;
  const fun = FUN_BADGES.find((b) => b.id === course?.funBadge && b.id);
  const posMap = getStickerPositions();
  const stickerPos = posMap[course?.id] || { x: 74, y: 18 };
  return {
    color: colorObj,
    icon: course?.iconName || course?.icon || "book",
    animal,
    animals,
    fun,
    stickerPos,
    customImage: course?.customImage || "",
    drawingDataUrl: course?.drawingDataUrl || "",
  };
}
