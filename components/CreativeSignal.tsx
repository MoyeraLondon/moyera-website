import { Aperture, Camera, ScanLine, Sparkles } from "lucide-react";

const icons = [Aperture, Camera, ScanLine, Sparkles];

export function CreativeSignal() {
  return (
    <section
      className="creative-signal"
      aria-label="MOYERA Studios creative signal"
    >
      <div className="wrap creative-signal-inner">
        <div className="creative-signal-copy">
          <p className="eyebrow">A moving point of view</p>
          <p>Identity. Light. Story. Expression.</p>
        </div>
        <div className="creative-icon-field" aria-hidden="true">
          {icons.map((Icon, index) => (
            <span
              className={`creative-icon creative-icon-${index + 1}`}
              key={index}
            >
              <Icon size={index === 1 ? 34 : 25} strokeWidth={1.2} />
            </span>
          ))}
          <span className="creative-signal-line" />
        </div>
      </div>
    </section>
  );
}
