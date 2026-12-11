import { SiteImage } from "./SiteImage";
const methodIcons = [
  {
    name: "listen",
    purple: "/manus-storage/method-listen-purple_afe22b27.png",
    white: "/manus-storage/method-listen-white_a37a4ef4.png",
  },
  {
    name: "align",
    purple: "/manus-storage/method-align-purple_ce0c2a7d.png",
    white: "/manus-storage/method-align-white_55d8c0c1.png",
  },
  {
    name: "build",
    purple: "/manus-storage/method-build-purple_d2044a03.png",
    white: "/manus-storage/method-build-white_129fe4e2.png",
  },
  {
    name: "prove",
    purple: "/manus-storage/method-prove-purple_e01416bb.png",
    white: "/manus-storage/method-prove-white_2fbdc972.png",
  },
  {
    name: "sustain",
    purple: "/manus-storage/method-sustain-purple_9cd11d4f.png",
    white: "/manus-storage/method-sustain-white_b7efba9d.png",
  },
] as const;

export function MethodIcon({
  step,
  white = false,
}: {
  step: number;
  white?: boolean;
}) {
  const icon = methodIcons[step];
  return (
    <SiteImage
      className="method-icon"
      data-method-icon={icon.name}
      src={white ? icon.white : icon.purple}
      width={125}
      height={125}
      alt=""
      aria-hidden="true"
      loading="lazy"
      draggable={false}
    />
  );
}
