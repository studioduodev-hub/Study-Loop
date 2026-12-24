export function playFocusChime() {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 880]; // clean D5 -> A5 gentle chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.16 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.16);
      osc.stop(ctx.currentTime + idx * 0.16 + 0.48);
    });
  } catch {
    // Ignore autoplay blocks cleanly
  }
}

/**
 * Evaluates due notifications from calendarEvents & profile state:
 * - Birthday today
 * - Exam: 2h before, 1h follow-up (if 2h alert not acknowledged), at exam start time
 * - Absence >= 2 days inactivity reminder
 */
export function evaluatePendingAlerts({
  calendarEvents = [],
  existingNotifications = [],
  absenceDays = 0,
  prefs = { exams: true, birthdays: true, inactivity: true },
}) {
  const existingMap = new Map(
    existingNotifications.map((n) => [n.dedupeKey || n.dedupe_key, n]),
  );
  const candidates = [];
  const now = new Date();
  const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate(),
  ).padStart(2, "0")}`;
  const todayMonthDay = todayIso.slice(5);

  if (prefs.inactivity !== false && absenceDays >= 2) {
    const key = `inactivity-${todayIso}`;
    if (!existingMap.has(key)) {
      candidates.push({
        kind: "inactivity",
        title: "Finn missed you!",
        body: `You were away for ${absenceDays} days — welcome back! Let's do one quick 10-minute review today.`,
        dedupeKey: key,
      });
    }
  }

  for (const ev of calendarEvents) {
    if (prefs.birthdays !== false && ev.category === "birthday" && ev.eventDate?.slice(5) === todayMonthDay) {
      const key = `birthday-${ev.id}-${todayIso}`;
      if (!existingMap.has(key)) {
        candidates.push({
          kind: "birthday",
          href: "/calendar",
          title: `Birthday reminder: ${ev.title}`,
          body: ev.notes || "Wish them a happy birthday and celebrate cleanly today!",
          dedupeKey: key,
        });
      }
    }

    if (prefs.exams !== false && ev.category === "exam" && ev.eventDate) {
      const timePart = ev.startTime || "09:00";
      const examAt = new Date(`${ev.eventDate}T${timePart.slice(0, 5)}:00`);
      const diffMinutes = Math.round((examAt.getTime() - now.getTime()) / 60000);

      // 2 hours before (61..125 mins before)
      const twoHourKey = `exam-2h-${ev.id}`;
      if (diffMinutes <= 125 && diffMinutes > 60 && !existingMap.has(twoHourKey)) {
        candidates.push({
          kind: "exam",
          href: "/calendar",
          title: `Exam in ~2 hours: ${ev.title}`,
          body: `Starts at ${timePart.slice(0, 5)}. Tap Got it so we know you're ready.`,
          dedupeKey: twoHourKey,
        });
      }

      // 1 hour later follow-up (if still <= 60 mins left AND exam event wasn't acknowledged)
      const prevTwoHour = existingMap.get(twoHourKey);
      const oneHourKey = `exam-1h-${ev.id}`;
      const wasAck = Boolean(ev.acknowledgedAt || prevTwoHour?.read);
      if (diffMinutes <= 60 && diffMinutes > 0 && !wasAck && !existingMap.has(oneHourKey)) {
        candidates.push({
          kind: "exam",
          href: "/calendar",
          title: `1 hour left — ${ev.title} soon!`,
          body: `Your exam starts at ${timePart.slice(0, 5)}. Open your study set or tap Got it.`,
          dedupeKey: oneHourKey,
        });
      }

      // Exam start time reached (between 0 and -30 mins)
      const startKey = `exam-start-${ev.id}`;
      if (diffMinutes <= 0 && diffMinutes >= -30 && !existingMap.has(startKey)) {
        candidates.push({
          kind: "exam",
          href: "/calendar",
          title: `Exam time now: ${ev.title}`,
          body: `Your scheduled exam window (${timePart.slice(0, 5)}) has arrived. Best of luck!`,
          dedupeKey: startKey,
        });
      }
    }
  }

  return candidates;
}
