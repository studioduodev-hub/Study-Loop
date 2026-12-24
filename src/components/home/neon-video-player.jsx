import { useEffect, useRef, useState } from "react";
import { NenoLogo } from "@/components/dashboard/neno-logo";

export function NeonVideoPlayer() {
  const containerRef = useRef(null);
  const videoRef = useRef(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    const video = videoRef.current;
    if (!el || !video) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            video.muted = true;
            video.play().then(() => setPlaying(true)).catch(() => {});
          } else {
            video.pause();
            setPlaying(false);
          }
        }
      },
      { threshold: 0.35 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function togglePlay() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().then(() => setPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setPlaying(false);
    }
  }

  return (
    <div ref={containerRef} className="relative mx-auto max-w-[980px] pt-8">
      {/* Mascot peeking cleanly above the video frame */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 z-10 flex -translate-x-1/2 items-center justify-center rounded-full border-2 border-[#FAF8F4] bg-[#EFD9FB] p-1 shadow-[0_8px_20px_rgba(20,20,20,0.12)]"
      >
        <NenoLogo size={54} happy={playing} />
      </div>

      {/* Real H.264 MP4 promo video — zero download button, zero playback speed menu, zero right-click save */}
      <div
        role="button"
        tabIndex={0}
        aria-label={playing ? "Pause Study Loop promo video" : "Play Study Loop promo video"}
        onClick={togglePlay}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            togglePlay();
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="group relative cursor-pointer overflow-hidden rounded-[28px] border border-black/10 bg-[#EFD9FB] shadow-[0_24px_55px_-28px_rgba(20,20,20,0.32)] transition-[transform,box-shadow] duration-300 hover:-translate-y-0.5 hover:shadow-[0_30px_65px_-28px_rgba(20,20,20,0.4)]"
      >
        <video
          ref={videoRef}
          src="/videos/neon-ai.mp4"
          autoPlay
          controls={false}
          controlsList="nodownload noplaybackrate noremoteplayback"
          disablePictureInPicture
          disableRemotePlayback
          muted
          loop
          playsInline
          preload="auto"
          aria-label="Study Loop Finn AI promo video"
          className="block aspect-video w-full bg-[#EFD9FB] object-cover select-none"
        />

        {!playing ? (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#FCD7FF] px-5 py-2.5 text-[14px] font-semibold text-[#141414] shadow-lg">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
              <span>Play Demo</span>
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
