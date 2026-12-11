"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import type { BusinessMedia } from "@/lib/content";
import { SiteImage } from "./SiteImage";
import { SignalVisualiser } from "./SignalVisualiser";

type DataConnection = {
  saveData?: boolean;
  addEventListener?: (type: "change", listener: () => void) => void;
  removeEventListener?: (type: "change", listener: () => void) => void;
};

export function MotionMedia({
  media,
  label,
  className = "",
  compact = false,
  visualiser = false,
  playText = "Play motion",
  iconOnly = false,
  posterOnlyOnMobile = false,
  posterFirst = false,
  videoLabel,
  posterSize,
}: {
  media: BusinessMedia;
  label: string;
  className?: string;
  compact?: boolean;
  visualiser?: boolean;
  playText?: string;
  iconOnly?: boolean;
  posterOnlyOnMobile?: boolean;
  /** Home's poster-first policy also permits mobile video when preferences allow. */
  posterFirst?: boolean;
  videoLabel?: string;
  posterSize?: { width: number; height: number };
}) {
  const container = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const poster = useRef<HTMLImageElement>(null);
  const [permitted, setPermitted] = useState(false);
  const [inView, setInView] = useState(false);
  const [wantsMotion, setWantsMotion] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [posterReady, setPosterReady] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const guardedVideo = posterFirst || posterOnlyOnMobile;
  // Home has no video node/source until its poster arrives and motion is allowed.
  const posterOnly = guardedVideo && (!permitted || !posterReady);
  const hasVideo = Boolean(media.video) && !failed && !posterOnly;

  useEffect(() => {
    // Cached SSR images can finish before React attaches the onLoad handler.
    setPosterReady(Boolean(poster.current?.complete));
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const phone = window.matchMedia(
      "(max-width: 767.98px), (pointer: coarse) and (max-height: 500px) and (max-width: 1024px)"
    );
    const connection = (
      navigator as Navigator & { connection?: DataConnection }
    ).connection;
    let motionTimer: ReturnType<typeof setTimeout> | undefined;
    let idle: number | undefined;
    const update = () => {
      if (motionTimer) clearTimeout(motionTimer);
      if (idle !== undefined) window.cancelIdleCallback?.(idle);
      const allowed =
        !preference.matches &&
        !connection?.saveData &&
        (!posterOnlyOnMobile || !phone.matches);
      if (!allowed) {
        video.current?.pause();
        setPlaying(false);
      }
      if (allowed && posterFirst && phone.matches) {
        setPermitted(false);
        // The poster remains visible while initial font, content and UI work finishes.
        motionTimer = setTimeout(() => {
          if (window.requestIdleCallback) {
            idle = window.requestIdleCallback(() => setPermitted(true), {
              timeout: 2000,
            });
          } else {
            setPermitted(true);
          }
        }, 3000);
      } else {
        setPermitted(allowed);
      }
    };
    update();
    preference.addEventListener("change", update);
    connection?.addEventListener?.("change", update);
    if (guardedVideo) phone.addEventListener("change", update);
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.08 }
    );
    if (container.current) observer.observe(container.current);
    return () => {
      if (motionTimer) clearTimeout(motionTimer);
      if (idle !== undefined) window.cancelIdleCallback?.(idle);
      preference.removeEventListener("change", update);
      connection?.removeEventListener?.("change", update);
      if (guardedVideo) phone.removeEventListener("change", update);
      observer.disconnect();
    };
  }, [posterOnlyOnMobile, posterFirst, guardedVideo, media.poster]);

  useEffect(() => {
    setFailed(false);
    setVideoReady(false);
    setPlaying(false);
  }, [media.video]);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (!permitted || !inView || !wantsMotion || failed) {
      element.pause();
      return;
    }
    element.play().catch(() => setPlaying(false));
  }, [permitted, inView, wantsMotion, failed, posterOnly]);

  function toggleMotion() {
    if (posterOnly) return;
    if (playing) setWantsMotion(false);
    else {
      // Legacy explicit play remains available; guarded Home never overrides preferences.
      if (!guardedVideo) setPermitted(true);
      setWantsMotion(true);
      video.current?.play().catch(() => setPlaying(false));
    }
  }
  return (
    <div
      ref={container}
      className={`motion-media ${compact ? "motion-compact" : ""} ${className}`}
      data-motion-playing={playing}
      data-poster-only={
        guardedVideo ? posterOnly || failed || !media.video : undefined
      }
    >
      <SiteImage
        ref={poster}
        className="motion-poster"
        src={media.poster}
        alt={videoLabel && (posterOnly || !playing) ? videoLabel : ""}
        decorative={!videoLabel || (!posterOnly && playing)}
        aria-hidden={videoLabel && (posterOnly || !playing) ? undefined : true}
        width={posterSize?.width}
        height={posterSize?.height}
        priority={!compact}
        loading={compact ? "lazy" : "eager"}
        onLoad={() => setPosterReady(true)}
        onError={() => setPosterReady(true)}
      />
      {hasVideo ? (
        <video
          ref={video}
          className={`motion-video ${playing || (posterFirst && videoReady) ? "is-playing" : ""}`}
          src={media.video}
          // The responsive image supplies Home's poster without a second full-size request.
          poster={
            guardedVideo ? undefined : poster.current?.currentSrc || undefined
          }
          autoPlay={
            (guardedVideo && permitted && inView && wantsMotion) || undefined
          }
          muted
          loop
          playsInline
          preload={guardedVideo ? "metadata" : "none"}
          aria-label={videoLabel}
          aria-hidden={videoLabel ? undefined : true}
          tabIndex={-1}
          onLoadedData={() => setVideoReady(true)}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onError={() => {
            setFailed(true);
            setPlaying(false);
          }}
        />
      ) : null}
      <div className="motion-shade" aria-hidden="true" />
      {visualiser ? (
        <SignalVisualiser active={playing && inView && permitted} />
      ) : null}
      {hasVideo && (!guardedVideo || videoReady) ? (
        <button
          type="button"
          className={`motion-toggle${iconOnly ? " motion-toggle-icon" : ""}`}
          onClick={toggleMotion}
          aria-label={`${playing ? "Pause" : "Play"} ${label} background video`}
        >
          {playing ? (
            <Pause size={iconOnly ? 18 : 13} aria-hidden="true" />
          ) : (
            <Play size={iconOnly ? 18 : 13} aria-hidden="true" />
          )}
          {!iconOnly ? (
            <span>{playing ? "Pause motion" : playText}</span>
          ) : null}
        </button>
      ) : null}
    </div>
  );
}
