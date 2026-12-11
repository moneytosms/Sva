import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { ArrowDown, ArrowUpRight } from "lucide-react";

export interface HeroScreenProps {
  posterAvif: string;
  posterWebp: string;
  videoWebm: string;
  videoMp4: string;
  appUrl: string;
  apkUrl: string;
}

export function HeroScreen({
  posterAvif,
  posterWebp,
  videoWebm,
  videoMp4,
  appUrl,
  apkUrl,
}: HeroScreenProps) {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;

    let loaded = false;
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!loaded) {
              loaded = true;
              video.querySelectorAll<HTMLSourceElement>("source[data-src]").forEach((src) => {
                src.src = src.dataset.src ?? "";
              });
              video.load();
            }
            video
              .play()
              .then(() => video.classList.add("is-playing"))
              .catch(() => undefined);
          } else {
            video.pause();
          }
        }
      },
      { threshold: 0.15 },
    );

    io.observe(video);
    return () => {
      io.disconnect();
      video.pause();
    };
  }, []);

  return (
    <section
      className="screen screen--hero chapter"
      id="top"
      data-nav-tone="navy"
      aria-labelledby="hero-title"
    >
      <div className="hero-ambient" aria-hidden="true" />

      <div className="hero-stage">
        <motion.div
          className="hero-header"
          initial={false}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
        >
          <h1 id="hero-title" className="hero-title">
            Your health, in&nbsp;your&nbsp;words.
          </h1>

          <p className="hero-sub">
            Speak naturally with Ayu. Check every medicine before it saves.
          </p>

          <div className="hero-actions">
            <a className="glass-cta glass-cta--primary" href={appUrl} rel="noopener">
              <span>Try Sva</span>
              <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
            </a>
            <div className="hero-links">
              <a className="glass-link" href={apkUrl} rel="noopener">
                Android
              </a>
              <span className="hero-link-sep" aria-hidden="true">·</span>
              <a className="glass-link" href="#get-sva">
                iPhone
              </a>
            </div>
          </div>
        </motion.div>

        <motion.div
          className="hero-pond-wrap"
          initial={false}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          whileHover={{ y: -3, transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] } }}
        >
          <div className="hero-pond-bezel">
            <div className="hero-pond-frame">
              <picture className="hero-pond-frame__poster">
                <source srcSet={posterAvif} type="image/avif" />
                <source srcSet={posterWebp} type="image/webp" />
                <img
                  src={posterWebp}
                  alt="Ayu, a pastel pink axolotl, resting in a pale satin porcelain pond"
                  width={1280}
                  height={720}
                  decoding="async"
                  fetchPriority="high"
                />
              </picture>
              <video
                ref={videoRef}
                className="hero-pond-frame__video"
                muted
                loop
                playsInline
                preload="none"
                poster={posterWebp}
                aria-hidden="true"
                width={1280}
                height={720}
              >
                <source data-src={videoWebm} type="video/webm" />
                <source data-src={videoMp4} type="video/mp4" />
              </video>
            </div>
          </div>

          <a href="#how-it-works" className="glide-cue">
            <span>See how it works</span>
            <ArrowDown size={14} strokeWidth={2} aria-hidden="true" />
          </a>
        </motion.div>
      </div>
    </section>
  );
}
