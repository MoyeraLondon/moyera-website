"use client";
import { useEffect, useRef, useState } from "react";

/** Muted looping marble background; respects reduced motion and can be paused. */
export function RdHeroVideo({ video, poster }: { video: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setAllowed(!reduce.matches);
    sync();
    reduce.addEventListener("change", sync);
    return () => reduce.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (!allowed) {
      element.pause();
      return;
    }
    element.play().then(
      () => setPlaying(true),
      () => setPlaying(false)
    );
  }, [allowed]);

  return (
    <>
      <video
        ref={ref}
        className="rd-home-hero__video"
        poster={poster}
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden="true"
        tabIndex={-1}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      >
        <source src={video} type="video/mp4" />
      </video>
      {allowed ? (
        <button
          type="button"
          className="rd-home-hero__pause"
          aria-label={playing ? "Pause background animation" : "Play background animation"}
          onClick={() => {
            const element = ref.current;
            if (!element) return;
            if (element.paused) void element.play();
            else element.pause();
          }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
            {playing ? (
              <path d="M3 2h3v10H3zM8 2h3v10H8z" />
            ) : (
              <path d="M3 2l9 5-9 5z" />
            )}
          </svg>
        </button>
      ) : null}
    </>
  );
}
