import { useEffect, useRef } from "react";
import { motion, useScroll, useTransform } from "motion/react";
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
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const pondScale = useTransform(scrollYProgress, [0, 1], [1, 0.94]);
  const pondY = useTransform(scrollYProgress, [0, 1], [0, 32]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, -24]);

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
      ref={sectionRef}
      className="apple-hero chapter"
      id="top"
      data-nav-tone="porcelain"
      aria-labelledby="hero-title"
    >
      <div className="apple-hero__glow" aria-hidden="true" />

      <div className="apple-hero__inner">
        <motion.div className="apple-hero__copy" style={{ y: textY }}>
          <p className="apple-eyebrow">Malayalam · Hindi · English</p>
          <h1 id="hero-title" className="apple-hero__title">
            Your health, in&nbsp;your&nbsp;words.
          </h1>
          <p className="apple-hero__sub">
            A calm home for your family&apos;s medicines, prescriptions, and checkups. Talk to Ayu
            after a clinic visit, confirm every instruction together, and keep records safely on
            your phone.
          </p>

          <div className="apple-hero__actions">
            <a className="apple-btn apple-btn--primary" href={appUrl} rel="noopener">
              <span>Try Sva</span>
              <ArrowUpRight size={17} strokeWidth={2.2} aria-hidden="true" />
            </a>
            <div className="apple-hero__links">
              <a className="apple-text-link" href={apkUrl} rel="noopener">
                Download for Android
              </a>
              <span className="apple-dot-sep" aria-hidden="true">·</span>
              <a className="apple-text-link" href="#get-sva">
                Add to iPhone
              </a>
            </div>
          </div>

          <p className="apple-hero__note">
            Starts right on your phone. No sign-up needed until you invite family.
          </p>
        </motion.div>

        <motion.div className="apple-hero__stage" style={{ scale: pondScale, y: pondY }}>
          <div className="apple-pond">
            <picture className="apple-pond__poster">
              <source srcSet={posterAvif} type="image/avif" />
              <source srcSet={posterWebp} type="image/webp" />
              <img
                src={posterWebp}
                alt="Ayu, a pastel pink axolotl, resting calmly in a pale porcelain pond"
                width={1280}
                height={720}
                decoding="async"
                fetchPriority="high"
              />
            </picture>
            <video
              ref={videoRef}
              className="apple-pond__video"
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

          <a href="#how-it-works" className="apple-scroll-cue">
            <span>See how a visit becomes a care plan</span>
            <ArrowDown size={15} strokeWidth={2} aria-hidden="true" />
          </a>
        </motion.div>
      </div>
    </section>
  );
}
