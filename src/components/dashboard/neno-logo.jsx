export function FinnLogo({ working = false, happy = false, size = 28 }) {
  // Study Loop companion mark ("Finn"):
  // Clean editorial Smiling Fox avatar inside a soft pastel lilac circle,
  // matching StudyFetch's Sparky badge aesthetic with crisp scale at every size.
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EFD9FB] transition-transform duration-200 ${
        working ? "scale-105" : ""
      } ${happy ? "-rotate-3" : ""}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <img
        src="/finn-avatar.png"
        alt=""
        width={size}
        height={size}
        draggable={false}
        className="h-full w-full scale-[1.14] object-cover select-none"
      />
    </span>
  );
}

export function NenoLogo(props) {
  return <FinnLogo {...props} />;
}
