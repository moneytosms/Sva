import { useEffect, useRef, useState } from "react";
import { MotionConfig } from "motion/react";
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
  const progressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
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

      // Match the navbar tone and active pill to the chapter currently beneath the top dock.
      const probeY = 72;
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
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <FloatingGlassNav
        activeSection={activeSection}
        tone={navTone}
        progressRef={progressRef}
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
