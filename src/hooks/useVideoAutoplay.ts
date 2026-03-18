import { useRef, useEffect, useState, useCallback } from "react";

/**
 * Hook that manages video autoplay with IntersectionObserver.
 *
 * Strategies used:
 * 1. MutationObserver watches the video element and removes `controls`
 *    attribute immediately if the browser ever re-adds it.
 * 2. IntersectionObserver re-triggers play() when the video scrolls
 *    back into the viewport.
 * 3. Multiple readiness strategies (canplay, playing, timeupdate)
 *    so the state transition is reliable across browsers.
 */
export function useVideoAutoplay() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const forcePlay = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;

    // Always ensure muted + no controls before play
    video.muted = true;
    video.controls = false;
    video.removeAttribute("controls");

    try {
      if (!video.paused) {
        setIsPlaying(true);
        return;
      }
      const p = video.play();
      if (p !== undefined) await p;
      setIsPlaying(true);
    } catch {
      // Autoplay blocked — static image stays visible
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // ---- MutationObserver: strip controls if browser re-adds them ----
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === "attributes" && m.attributeName === "controls") {
          if (video.hasAttribute("controls")) {
            video.controls = false;
            video.removeAttribute("controls");
          }
        }
      }
    });
    mo.observe(video, { attributes: true, attributeFilter: ["controls"] });

    // ---- Initial play attempt ----
    const markPlaying = () => setIsPlaying(true);

    if (!video.paused) {
      markPlaying();
    } else if (video.readyState >= 3) {
      forcePlay();
    } else {
      const onCanPlay = () => forcePlay();
      const onPlaying = () => markPlaying();
      const onTimeUpdate = () => {
        markPlaying();
        video.removeEventListener("timeupdate", onTimeUpdate);
      };

      video.addEventListener("canplay", onCanPlay);
      video.addEventListener("playing", onPlaying);
      video.addEventListener("timeupdate", onTimeUpdate);

      cleanupRef.current = () => {
        video.removeEventListener("canplay", onCanPlay);
        video.removeEventListener("playing", onPlaying);
        video.removeEventListener("timeupdate", onTimeUpdate);
      };
    }

    // ---- IntersectionObserver: re-trigger on scroll back ----
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) forcePlay();
        }
      },
      { threshold: 0.1 }
    );
    io.observe(video);

    return () => {
      mo.disconnect();
      io.disconnect();
      cleanupRef.current?.();
      cleanupRef.current = null;
    };
  }, [forcePlay]);

  return { videoRef, isPlaying };
}
