import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { ArrowDown, ArrowUpRight } from "lucide-react";

export interface HeroScreenProps {
  backdropSrc: string;
  posterAvif: string;
  posterWebp: string;
  videoWebm: string;
  videoMp4: string;
  appUrl: string;
  apkUrl: string;
  guideUrl: string;
}

export function HeroScreen({
  backdropSrc,
  posterAvif,
  posterWebp,
  videoWebm,
  videoMp4,
  appUrl,
  apkUrl,
  guideUrl,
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
      <div className="stage-bg" aria-hidden="true">
        <img src={backdropSrc} alt="" loading="eager" fetchPriority="high" />
        <div className="stage-bg__scrim stage-bg__scrim--hero" />
      </div>

      <div className="hero-stage">
        <div className="hero-header">
          <motion.p
            className="eyebrow eyebrow--light"
            initial={false}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            Voice-first health companion · Malayalam · Hindi · English
          </motion.p>

          <motion.h1
            id="hero-title"
            className="hero-title"
            initial={false}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          >
            Your health, in&nbsp;your&nbsp;words.
          </motion.h1>

          <motion.p
            className="hero-sub"
            initial={false}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          >
            Speak naturally with Ayu. Verify every care plan. Keep every record on your phone.
          </motion.p>

          <motion.div
            className="hero-actions"
            initial={false}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          >
            <a className="glass-cta glass-cta--primary" href={appUrl} rel="noopener">
              <span>Open Sva</span>
              <ArrowUpRight size={16} strokeWidth={2.2} aria-hidden="true" />
            </a>
            <div className="hero-links">
              <a className="glass-link" href={apkUrl} rel="noopener">
                Android APK
              </a>
              <a className="glass-link" href="#install">
                iPhone
              </a>
              <a className="glass-link" href={guideUrl}>
                Guide
              </a>
            </div>
          </motion.div>
        </div>

        <motion.div
          className="hero-pond-wrap"
          initial={false}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          whileHover={{ y: -3, transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] } }}
        >
          <div className="hero-pond-bezel">
            <div className="hero-pond-frame">
              <picture className="hero-pond-frame__poster">
                <source srcSet={posterAvif} type="image/avif" />
                <source srcSet={posterWebp} type="image/webp" />
                <img
                  src={posterWebp}
                  alt="Ayu, a pastel pink axolotl, resting in a pale satin porcelain pond with smooth river stones"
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

          <div className="hero-foot-cue">
            <p className="hero-whisper">
              Works without an account · Family circle unlocks after you sign in
            </p>
            <a href="#voice" className="glide-cue">
              <span>Glide down with Ayu</span>
              <ArrowDown size={14} strokeWidth={2} aria-hidden="true" />
            </a>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
