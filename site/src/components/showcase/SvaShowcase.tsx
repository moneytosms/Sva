import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { MotionConfig } from "motion/react";
import { FloatingGlassNav } from "./FloatingGlassNav";
import { AyuSwimBackdrop } from "./AyuSwimBackdrop";
import { HeroScreen } from "./HeroScreen";
import { DemoVideoSection } from "./DemoVideoSection";
import { FeatureTabsSection } from "./FeatureTabsSection";
import { CareBentoSection } from "./CareBentoSection";
import { ToolsMarqueeSection } from "./ToolsMarqueeSection";
import { SafetyScreen } from "./SafetyScreen";
import { GetSvaFinale } from "./GetSvaFinale";

export interface SvaShowcaseProps {
  appUrl: string;
  apkUrl: string;
  repoUrl: string;
  pitchUrl: string;
  posterAvif: string;
  posterWebp: string;
  videoWebm: string;
  videoMp4: string;
  demoMp4: string;
  demoPoster: string;
  ayuListeningSvg: string;
  ayuHappySvg: string;
  ayuConcernedSvg: string;
}

export function SvaShowcase(props: SvaShowcaseProps) {
  const [activeSection, setActiveSection] = useState<string>("top");
  const [navTone, setNavTone] = useState<"navy" | "porcelain">("navy");
  const progressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lenis: Lenis | null = null;
    let lenisRaf = 0;

    if (!reduced) {
      lenis = new Lenis({
        duration: 1.0,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
      });

      const raf = (time: number) => {
        lenis?.raf(time);
        lenisRaf = requestAnimationFrame(raf);
      };
      lenisRaf = requestAnimationFrame(raf);
    }

    const chapters = Array.from(document.querySelectorAll<HTMLElement>(".chapter[id]"));
    let lastSection = "top";
    let lastTone: "navy" | "porcelain" = "navy";
    let ticking = false;

    const syncScroll = () => {
      ticking = false;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      if (progressRef.current) {
        progressRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }

      const probeY = 76;
      let current = chapters[0];
      for (const chapter of chapters) {
        const rect = chapter.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom > probeY) {
          current = chapter;
          break;
        }
      }

      if (current) {
        const nextSection = current.id;
        const nextTone = current.dataset.navTone === "porcelain" ? "porcelain" : "navy";
        if (nextSection !== lastSection) {
          lastSection = nextSection;
          setActiveSection(nextSection);
        }
        if (nextTone !== lastTone) {
          lastTone = nextTone;
          setNavTone(nextTone);
        }
      }
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(syncScroll);
      }
    };

    syncScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (lenisRaf) cancelAnimationFrame(lenisRaf);
      lenis?.destroy();
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <FloatingGlassNav
        activeSection={activeSection}
        tone={navTone}
        progressRef={progressRef}
        appUrl={props.appUrl}
        pitchUrl={props.pitchUrl}
      />

      <AyuSwimBackdrop tone={navTone === "navy" ? "deep" : "shallow"} />

      <main id="main" tabIndex={-1} className="showcase-flow">
        <HeroScreen
          posterAvif={props.posterAvif}
          posterWebp={props.posterWebp}
          videoWebm={props.videoWebm}
          videoMp4={props.videoMp4}
          appUrl={props.appUrl}
          apkUrl={props.apkUrl}
        />

        <DemoVideoSection videoMp4={props.demoMp4} poster={props.demoPoster} />

        <FeatureTabsSection
          ayuListeningSvg={props.ayuListeningSvg}
          ayuHappySvg={props.ayuHappySvg}
        />

        <CareBentoSection ayuListeningSvg={props.ayuListeningSvg} />

        <ToolsMarqueeSection />

        <SafetyScreen ayuConcernedSvg={props.ayuConcernedSvg} />

        <GetSvaFinale
          appUrl={props.appUrl}
          apkUrl={props.apkUrl}
          repoUrl={props.repoUrl}
        />
      </main>
    </MotionConfig>
  );
}
