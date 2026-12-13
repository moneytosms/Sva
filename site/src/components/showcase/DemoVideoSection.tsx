export interface DemoVideoSectionProps {
  videoMp4: string;
  poster: string;
}

export function DemoVideoSection({ videoMp4, poster }: DemoVideoSectionProps) {
  return (
    <section
      className="screen-compact screen--porcelain-soft chapter"
      id="demo"
      data-nav-tone="porcelain"
      aria-labelledby="demo-heading"
    >
      <div className="screen__inner">
        <header className="section-head section-head--center">
          <p className="eyebrow">Watch the demo</p>
          <h2 id="demo-heading">Sva in ninety seconds.</h2>
        </header>

        {/* preload="none" keeps the 2.5 MB file off the first load; it streams on play. */}
        <video
          className="demo-video"
          controls
          playsInline
          preload="none"
          poster={poster}
          width={960}
          height={540}
        >
          <source src={videoMp4} type="video/mp4" />
        </video>
      </div>
    </section>
  );
}
