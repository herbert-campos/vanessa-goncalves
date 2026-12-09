import { useEffect, useRef, useState } from "react";
/** Vídeo do hero da Dra. Vanessa (arquivo local em public/; atmosfera de consultório — poltrona, luz dourada, livros e plantas). */
const HERO_VIDEO_URL = "/vanessa-psicologia.mp4";

/** The static photo remains underneath, including during loading or playback failure. */
export function HeroVideo({ poster }: { poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => { setEnabled(!motion.matches); setVisible(false); };
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const video = ref.current;
    if (!enabled || !video) return;
    let cancelled = false;
    let attempting = false;
    let attemptId = 0;
    let reloadAfter = 0;
    let frame: number | undefined;
    const fallback = () => {
      if (cancelled) return;
      setVisible(false);
    };
    const timeout = window.setTimeout(fallback, 10000);
    const resume = (fromGesture = false) => {
      if (cancelled || (attempting && !fromGesture) || document.visibilityState === "hidden") return;
      if (video.error) {
        if (Date.now() < reloadAfter) return;
        reloadAfter = Date.now() + 15000;
        video.load();
      }
      if (!video.paused && !video.ended) return;
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;
      attempting = true;
      const id = ++attemptId;
      void video.play().catch(() => {
        if (id === attemptId) fallback();
      }).finally(() => {
        if (id === attemptId) attempting = false;
      });
    };
    const retryPlayback = () => resume();
    // Watchdog: if frames stop advancing (stalled decoder, stuck play promise), force a fresh start.
    let lastTime = -1;
    let stuckTicks = 0;
    const watchdog = () => {
      if (cancelled || document.visibilityState === "hidden") return;
      if (!video.paused && video.currentTime === lastTime) stuckTicks++;
      else if (video.paused && attempting) stuckTicks++;
      else stuckTicks = 0;
      lastTime = video.currentTime;
      if (stuckTicks >= 2) {
        stuckTicks = 0;
        attempting = false;
        attemptId++;
        const t = video.currentTime;
        video.pause();
        video.load();
        try { video.currentTime = t; } catch { /* ignore */ }
      }
      resume();
    };
    // Call play synchronously inside the gesture, even if autoplay is still pending.
    const unlock = () => resume(true);
    const gestures = ["touchstart", "touchmove", "touchend", "pointerdown", "click", "scroll", "wheel"] as const;
    const reveal = () => {
      const show = () => {
        if (cancelled) return;
        window.clearTimeout(timeout);
        setVisible(true);
      };
      if (video.requestVideoFrameCallback) {
        if (frame !== undefined) video.cancelVideoFrameCallback?.(frame);
        frame = video.requestVideoFrameCallback(show);
      }
      else if (video.readyState >= 2) show();
    };
    video.addEventListener("playing", reveal);
    video.addEventListener("canplay", retryPlayback);
    video.addEventListener("ended", retryPlayback);
    video.addEventListener("error", fallback);
    document.addEventListener("visibilitychange", retryPlayback);
    for (const gesture of gestures) window.addEventListener(gesture, unlock, { passive: true, capture: true });
    window.addEventListener("pageshow", retryPlayback);
    window.addEventListener("online", retryPlayback);
    const retry = window.setInterval(watchdog, 3000);
    resume();
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      window.clearInterval(retry);
      video.removeEventListener("playing", reveal);
      video.removeEventListener("canplay", retryPlayback);
      video.removeEventListener("ended", retryPlayback);
      video.removeEventListener("error", fallback);
      document.removeEventListener("visibilitychange", retryPlayback);
      for (const gesture of gestures) window.removeEventListener(gesture, unlock, true);
      window.removeEventListener("pageshow", retryPlayback);
      window.removeEventListener("online", retryPlayback);
      if (frame !== undefined) video.cancelVideoFrameCallback?.(frame);
      video.pause();
    };
  }, [enabled]);

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      <img src={poster} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full scale-105 object-cover" />
      <video
        ref={ref} src={HERO_VIDEO_URL} poster={poster} autoPlay={enabled} loop muted playsInline
        preload="auto" disablePictureInPicture tabIndex={-1}
        className={`absolute inset-0 h-full w-full scale-105 object-cover transition-opacity duration-700 motion-reduce:transition-none ${visible ? "opacity-100" : "opacity-0"}`}
      />
    </div>
  );
}