import { useEffect, useRef, useState } from "react";

/**
 * Interactive Laptop Screen Region Capture:
 * 1. Requests getDisplayMedia frame -> grabs bitmap onto an offscreen canvas -> stops share immediately.
 * 2. Lets user drag a selection rectangle over any specific area of the screenshot.
 * 3. Crops and compresses to JPEG base64 (~<= 1200px) so Neno AI can read math, diagrams, or code errors.
 */
export function ScreenCaptureModal({ open, onClose, onCapture }) {
  const imgRef = useRef(null);
  const [frameUrl, setFrameUrl] = useState("");
  const [capturing, setCapturing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [dragStart, setDragStart] = useState(null);
  const [dragBox, setDragBox] = useState(null);

  useEffect(() => {
    if (!open) {
      setFrameUrl("");
      setDragStart(null);
      setDragBox(null);
      setErrorMsg("");
      return;
    }

    let cancelled = false;
    async function grabScreenFrame() {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        setErrorMsg("Screen capture is not supported in this browser. Try Chrome or Edge.");
        return;
      }
      setCapturing(true);
      setErrorMsg("");
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { cursor: "never" },
          audio: false,
        });
        const video = document.createElement("video");
        video.srcObject = stream;
        video.muted = true;
        await video.play();

        await new Promise((r) => window.setTimeout(r, 120));
        const width = video.videoWidth || 1280;
        const height = video.videoHeight || 720;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(video, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
        if (!cancelled) {
          setFrameUrl(dataUrl);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error && err.name === "NotAllowedError"
              ? "Screen share permission was cancelled."
              : "Could not capture screen frame.",
          );
        }
      } finally {
        stream?.getTracks().forEach((t) => t.stop());
        if (!cancelled) setCapturing(false);
      }
    }

    void grabScreenFrame();
    return () => {
      cancelled = true;
    };
  }, [open]);

  if (!open) return null;

  function toRelativeCoords(clientX, clientY) {
    const el = imgRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    return { x, y };
  }

  function handleMouseDown(e) {
    if (!frameUrl) return;
    const pt = toRelativeCoords(e.clientX, e.clientY);
    setDragStart(pt);
    setDragBox({ x: pt.x, y: pt.y, w: 0, h: 0 });
  }

  function handleMouseMove(e) {
    if (!dragStart) return;
    const pt = toRelativeCoords(e.clientX, e.clientY);
    setDragBox({
      x: Math.min(dragStart.x, pt.x),
      y: Math.min(dragStart.y, pt.y),
      w: Math.abs(pt.x - dragStart.x),
      h: Math.abs(pt.y - dragStart.y),
    });
  }

  function handleMouseUp() {
    setDragStart(null);
  }

  function exportSelectedArea(fullFrame = false) {
    const el = imgRef.current;
    if (!el || !frameUrl) return;
    const img = new Image();
    img.onload = () => {
      const scaleX = img.naturalWidth / el.clientWidth;
      const scaleY = img.naturalHeight / el.clientHeight;
      const useBox = !fullFrame && dragBox && dragBox.w > 18 && dragBox.h > 18;
      const sx = useBox ? Math.round(dragBox.x * scaleX) : 0;
      const sy = useBox ? Math.round(dragBox.y * scaleY) : 0;
      const sw = useBox ? Math.round(dragBox.w * scaleX) : img.naturalWidth;
      const sh = useBox ? Math.round(dragBox.h * scaleY) : img.naturalHeight;

      const maxDim = 1200;
      const ratio = Math.min(1, maxDim / Math.max(sw, sh));
      const dw = Math.max(1, Math.round(sw * ratio));
      const dh = Math.max(1, Math.round(sh * ratio));

      const out = document.createElement("canvas");
      out.width = dw;
      out.height = dh;
      const ctx = out.getContext("2d");
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
      const croppedUrl = out.toDataURL("image/jpeg", 0.85);
      onCapture?.(croppedUrl);
      onClose?.();
    };
    img.src = frameUrl;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Capture Screen Area for Finn"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#211B18]/65 p-4 backdrop-blur-[2px]"
    >
      <div className="animate-slide-up w-full max-w-[820px] rounded-2xl border border-hairline bg-card p-5 text-ink shadow-2xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="m-0 font-serif text-[20px] font-medium text-ink">
              Capture Screen Area for Finn
            </h2>
            <p className="m-0 mt-0.5 text-[12.5px] text-ink-muted">
              Drag a box over the question, diagram, or code snippet you want Finn to read.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onClose?.()}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-hairline bg-paper text-ink"
          >
            ✕
          </button>
        </div>

        {errorMsg ? (
          <div className="rounded-xl border border-hairline bg-alert p-4 text-[13.5px] text-ink">
            {errorMsg}
          </div>
        ) : capturing ? (
          <div className="flex h-64 items-center justify-center rounded-xl border border-hairline bg-paper text-[14px] text-ink-muted">
            Select a window or screen tab to capture...
          </div>
        ) : frameUrl ? (
          <div className="relative flex justify-center overflow-hidden rounded-xl border border-hairline bg-[#211B18] p-2 select-none">
            <div
              className="relative inline-block cursor-crosshair"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
            >
              <img
                ref={imgRef}
                src={frameUrl}
                alt="Captured screen"
                draggable={false}
                className="h-auto max-h-[56vh] w-auto max-w-full object-contain"
              />
              {dragBox && dragBox.w > 4 && dragBox.h > 4 ? (
                <div
                  style={{
                    left: dragBox.x,
                    top: dragBox.y,
                    width: dragBox.w,
                    height: dragBox.h,
                  }}
                  className="pointer-events-none absolute border-2 border-[#E08968] bg-[#E08968]/15 shadow-[0_0_0_9999px_rgba(0,0,0,0.42)]"
                />
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={() => onClose?.()}
            className="h-9 cursor-pointer rounded-xl border border-hairline bg-paper px-4 text-[13px] font-medium text-ink"
          >
            Cancel
          </button>
          {frameUrl ? (
            <>
              <button
                type="button"
                onClick={() => exportSelectedArea(true)}
                className="h-9 cursor-pointer rounded-xl border border-hairline bg-card px-4 text-[13px] font-medium text-ink hover:bg-mist"
              >
                Use Full Capture
              </button>
              <button
                type="button"
                disabled={!dragBox || dragBox.w < 18}
                onClick={() => exportSelectedArea(false)}
                className="h-9 cursor-pointer rounded-xl bg-teal px-5 text-[13px] font-semibold text-on disabled:opacity-50"
              >
                Attach Selected Area
              </button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
