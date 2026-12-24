import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { createClient } from "@/lib/supabase/client";
import { speakReplyText, stopReplySpeech } from "@/lib/student/voice";

const VIDEOS_KEY = "sl_explainer_videos_v1";

const SLIDE_TINTS = [
  "bg-[#EFD9FB]",
  "bg-[#FCF08E]",
  "bg-[#BFEEF7]",
  "bg-[#DFF8C8]",
];

function loadSavedVideos() {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(VIDEOS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function buildFallbackDeck(topic) {
  return [
    { heading: `1. What is ${topic}?`, body: `Start with the core definition in one plain sentence and connect it to something you already know.` },
    { heading: "2. Why It Matters", body: `Exams test how ${topic} connects to real examples, cause-and-effect, and step-by-step problems.` },
    { heading: "3. Key Steps / Parts", body: "Break the topic into 3 bite-sized pieces so you can recall each part independently under pressure." },
    { heading: "4. Quick Self-Check", body: `Close your notes and explain ${topic} out loud in 30 seconds — spot any gap and revisit that slide.` },
  ];
}

function cleanSlideText(text = "") {
  return text
    .replace(/\*\*|__/g, "")
    .replace(/^#+\s*/, "")
    .replace(/`/g, "")
    .trim();
}

export function ExplainerVideosStudio({ data }) {
  const [topic, setTopic] = useState("");
  const [videos, setVideos] = useState(loadSavedVideos);
  const [activeVideo, setActiveVideo] = useState(null);
  const [slideIdx, setSlideIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadFromCloud() {
      const supabase = createClient();
      if (!supabase) return;
      const { data: rows, error } = await supabase
        .from("explainer_videos")
        .select("id, title, slides, created_at")
        .order("created_at", { ascending: false })
        .limit(20);
      if (cancelled || error || !rows || rows.length === 0) return;
      const mapped = rows.map((r) => ({
        id: r.id,
        title: r.title,
        slides: Array.isArray(r.slides) ? r.slides : [],
        createdAt: new Date(r.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      }));
      setVideos(mapped);
      try {
        window.localStorage.setItem(VIDEOS_KEY, JSON.stringify(mapped.slice(0, 12)));
      } catch {
        // ignore
      }
    }
    void loadFromCloud();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!playing || !activeVideo) return;
    const current = activeVideo.slides[slideIdx];
    let cancelled = false;
    if (current) {
      const text = `${current.heading}. ${current.body}`;
      void speakReplyText(text, () => {}).catch(() => {
        if (!cancelled && typeof window !== "undefined" && "speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
        }
      });
    }
    const id = window.setTimeout(() => {
      if (slideIdx + 1 < activeVideo.slides.length) {
        setSlideIdx((i) => i + 1);
      } else {
        setPlaying(false);
      }
    }, 5200);
    return () => {
      cancelled = true;
      window.clearTimeout(id);
      stopReplySpeech();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, [playing, slideIdx, activeVideo]);

  function persist(next) {
    setVideos(next);
    try {
      window.localStorage.setItem(VIDEOS_KEY, JSON.stringify(next.slice(0, 12)));
    } catch {
      // ignore storage errors
    }
  }

  async function handleGenerate(e) {
    e.preventDefault();
    const clean = topic.trim();
    if (!clean) return;
    setGenerating(true);
    let slides = buildFallbackDeck(clean);

    try {
      const res = await fetch("/api/neon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `Create a 4-slide animated explainer script for "${clean}". Return ONLY 4 numbered items in exact format:\n1. Short Heading :: One clear teaching sentence.\n2. Short Heading :: One clear teaching sentence.\n3. Short Heading :: One clear teaching sentence.\n4. Short Heading :: One clear teaching sentence.`,
          mode: "chat",
          history: [],
        }),
      });
      if (res.ok) {
        const payload = await res.json();
        const lines = (payload.reply || "")
          .split("\n")
          .map((l) => l.trim())
          .filter((l) => l.includes("::"));
        if (lines.length >= 3) {
          slides = lines.slice(0, 5).map((line, i) => {
            const [head, body] = line.split("::");
            return {
              heading: (head || `Slide ${i + 1}`).replace(/^[*\-\d.\s]+/, "").trim(),
              body: (body || "").trim(),
            };
          });
        }
      }
    } catch {
      // use clean fallback storyboard
    } finally {
      const vid = {
        id: `vid-${Date.now()}`,
        title: clean,
        slides,
        createdAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      };
      persist([vid, ...videos]);
      const supabase = createClient();
      if (supabase && data.profile?.id) {
        void supabase
          .from("explainer_videos")
          .insert({
            user_id: data.profile.id,
            title: vid.title,
            slides: vid.slides,
          })
          .select("id")
          .single()
          .then(({ data: inserted }) => {
            if (inserted?.id) {
              setVideos((prev) => prev.map((it) => (it.id === vid.id ? { ...it, id: inserted.id } : it)));
            }
          });
      }
      setActiveVideo(vid);
      setSlideIdx(0);
      setTopic("");
      setGenerating(false);
    }
  }

  return (
    <AppShell
      activeRoute="videos"
      profile={data.profile}
      courses={data.courses}
      folders={data.folders}
      documents={data.documents}
      videos={data.videos}
      activities={data.activities}
      chatSessions={data.chatSessions}
    >
      <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-5 sm:gap-6">
        <div>
          <p className="m-0 text-[11.5px] font-semibold uppercase tracking-[0.08em] text-ink-subtle">
            Narrated Explainer Slides
          </p>
          <h1 className="m-0 mt-1 font-serif text-[26px] font-medium tracking-[-0.02em] text-ink sm:text-[32px]">
            Turn your topics into <em className="font-normal italic">Explainer Slides</em>
          </h1>
          <p className="m-0 mt-1 text-[14px] text-ink-muted">
            Generate narrated slide-by-slide explainer walkthroughs you can listen to and step through.
          </p>
        </div>

        <form onSubmit={handleGenerate} className="flex flex-col gap-3 rounded-3xl border border-hairline bg-card p-4 shadow-sm sm:flex-row sm:items-center">
          <input
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Topic to explain (e.g. Photosynthesis, Binary Search, Supply & Demand)..."
            className="h-12 w-full rounded-full border border-hairline bg-paper px-5 text-[15px] text-ink placeholder:text-ink-subtle focus:border-teal focus:outline-none sm:min-w-0 sm:flex-1"
          />
          <button
            type="submit"
            disabled={generating || !topic.trim()}
            className="inline-flex h-12 w-full shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#141414] px-6 text-[14px] font-semibold whitespace-nowrap text-white transition-[transform,opacity] hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
          >
            {generating ? "Creating..." : "+ Create Explainer"}
          </button>
        </form>

        {activeVideo ? (
          <div className={`animate-finn-msg rounded-3xl border border-black/10 p-4 text-[#141414] transition-colors duration-300 sm:p-8 ${SLIDE_TINTS[slideIdx % SLIDE_TINTS.length]}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] font-semibold text-[#141414]/65">
              <span>{activeVideo.title}</span>
              <span className="tabular-nums">
                Slide {slideIdx + 1} / {activeVideo.slides.length}
              </span>
            </div>
            <div className="py-6 text-center sm:py-10">
              <h2 className="m-0 font-serif text-[24px] font-medium leading-[1.15] sm:text-[clamp(28px,4vw,40px)]">
                {cleanSlideText(activeVideo.slides[slideIdx]?.heading)}
              </h2>
              <p className="mx-auto mt-3 mb-0 max-w-[40rem] text-[15px] leading-[1.6] text-[#141414]/80 sm:mt-4 sm:text-[17px]">
                {cleanSlideText(activeVideo.slides[slideIdx]?.body)}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/10 pt-4">
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:items-center">
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  className="h-10 cursor-pointer rounded-full border border-black/15 bg-white/75 px-4 text-[13px] font-medium hover:bg-white sm:order-1 sm:h-9"
                >
                  ← Prev
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (playing) {
                      setPlaying(false);
                      stopReplySpeech();
                    } else {
                      setPlaying(true);
                    }
                  }}
                  className="col-span-2 h-10 cursor-pointer rounded-full bg-[#141414] px-5 text-[13px] font-semibold text-white hover:opacity-90 sm:order-2 sm:h-9"
                >
                  {playing ? "Pause" : "Play with Voice"}
                </button>
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => Math.min(activeVideo.slides.length - 1, i + 1))}
                  className="h-10 cursor-pointer rounded-full border border-black/15 bg-white/75 px-4 text-[13px] font-medium hover:bg-white sm:order-3 sm:h-9"
                >
                  Next →
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPlaying(false);
                  stopReplySpeech();
                  setActiveVideo(null);
                }}
                className="w-full cursor-pointer text-center text-[13px] font-medium text-[#141414]/70 hover:text-[#141414] sm:w-auto"
              >
                Close player
              </button>
            </div>
          </div>
        ) : null}

        <div>
          <h2 className="m-0 mb-3 text-[16px] font-semibold text-ink">My Explainers ({videos.length})</h2>
          {videos.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-hairline bg-card p-10 text-center">
              <p className="m-0 font-serif text-[20px] text-ink">No explainer slides yet</p>
              <p className="m-0 mt-1 text-[13.5px] text-ink-muted">
                Enter any topic above to generate a narrated 4-slide explainer walkthrough.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {videos.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setActiveVideo(v);
                    setSlideIdx(0);
                    setPlaying(false);
                  }}
                  className={`flex cursor-pointer flex-col items-start rounded-3xl border border-black/10 p-5 text-left text-[#141414] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_28px_rgba(20,20,20,0.08)] ${SLIDE_TINTS[idx % SLIDE_TINTS.length]}`}
                >
                  <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold">
                    {v.slides.length} slides
                  </span>
                  <p className="m-0 mt-3 font-serif text-[19px] leading-snug font-medium sm:text-[20px]">{cleanSlideText(v.title)}</p>
                  <p className="m-0 mt-1 text-[12px] text-[#141414]/65">{v.createdAt}</p>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
