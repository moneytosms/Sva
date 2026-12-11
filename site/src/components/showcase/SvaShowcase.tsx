import { useEffect, useState } from "react";
import { MotionConfig } from "motion/react";
import Lenis from "lenis";
import { FloatingGlassNav } from "./FloatingGlassNav";
import { AyuSwimBackdrop } from "./AyuSwimBackdrop";
import { HeroScreen } from "./HeroScreen";
import { VoiceAndReceiptScreen } from "./VoiceAndReceiptScreen";
import { FeaturesBentoScreen } from "./FeaturesBentoScreen";
import { SafetyScreen } from "./SafetyScreen";
import { FamilyCivicScreen } from "./FamilyCivicScreen";
import { PrivacyFinaleScreen } from "./PrivacyFinaleScreen";

export interface SvaShowcaseProps {
  appUrl: string;
  apkUrl: string;
  guideUrl: string;
  repoUrl: string;
  posterAvif: string;
  posterWebp: string;
  videoWebm: string;
  videoMp4: string;
  heroBackdrop: string;
  morningBackdrop: string;
  waterBackdrop: string;
  darkBackdrop: string;
  coastalBackdrop: string;
  ayuListeningSvg: string;
  ayuConcernedSvg: string;
}

export function SvaShowcase(props: SvaShowcaseProps) {
  const [activeSection, setActiveSection] = useState<string>("top");
  const [navTone, setNavTone] = useState<"navy" | "porcelain">("navy");
  const [scrollProgress, setScrollProgress] = useState<number>(0);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(pointer: fine) and (min-width: 960px)").matches;

    let lenis: Lenis | null = null;
    let rafId = 0;

    if (!reduced && finePointer) {
      lenis = new Lenis({
        duration: 0.78,
        easing: (t) => 1 - Math.pow(1 - t, 3),
        smoothWheel: true,
        touchMultiplier: 1.15,
      });

      const loop = (time: number) => {
        lenis?.raf(time);
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    }

    const updateProgress = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.max(0, Math.min(1, window.scrollY / maxScroll)));
    };

    updateProgress();
    window.addEventListener("scroll", updateProgress, { passive: true });
    window.addEventListener("resize", updateProgress, { passive: true });

    const chapters = Array.from(document.querySelectorAll<HTMLElement>(".chapter[id]"));
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const el = entry.target as HTMLElement;
            setActiveSection(el.id);
            const tone = el.dataset.navTone === "porcelain" ? "porcelain" : "navy";
            setNavTone(tone);
          }
        }
      },
      { rootMargin: "-42% 0px -42% 0px", threshold: 0 },
    );

    chapters.forEach((chapter) => io.observe(chapter));

    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
      io.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
      lenis?.destroy();
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <FloatingGlassNav
        activeSection={activeSection}
        tone={navTone}
        scrollProgress={scrollProgress}
        appUrl={props.appUrl}
        guideUrl={props.guideUrl}
      />

      <AyuSwimBackdrop />

      <main id="main" tabIndex={-1} className="showcase-flow">
        <HeroScreen
          backdropSrc={props.heroBackdrop}
          posterAvif={props.posterAvif}
          posterWebp={props.posterWebp}
          videoWebm={props.videoWebm}
          videoMp4={props.videoMp4}
          appUrl={props.appUrl}
          apkUrl={props.apkUrl}
          guideUrl={props.guideUrl}
        />

        <VoiceAndReceiptScreen
          backdropSrc={props.morningBackdrop}
          ayuListeningSvg={props.ayuListeningSvg}
        />

        <FeaturesBentoScreen backdropSrc={props.waterBackdrop} />

        <SafetyScreen
          backdropSrc={props.darkBackdrop}
          ayuConcernedSvg={props.ayuConcernedSvg}
        />

        <FamilyCivicScreen backdropSrc={props.coastalBackdrop} />

        <PrivacyFinaleScreen
          backdropSrc={props.darkBackdrop}
          appUrl={props.appUrl}
          apkUrl={props.apkUrl}
          guideUrl={props.guideUrl}
          repoUrl={props.repoUrl}
        />
      </main>
    </MotionConfig>
  );
}
