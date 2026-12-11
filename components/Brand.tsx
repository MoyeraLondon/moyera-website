import { SiteImage } from "./SiteImage";
import { BRAND_LOGOS, BRAND_CORE_LOGOS, BRAND_PLAIN_LOGOS } from "@/lib/brand";

export function Wordmark({
  className = "",
  decorative = false,
  tone = "purple",
  lockup = "core",
  src,
  priority = false,
}: {
  className?: string;
  decorative?: boolean;
  tone?: keyof typeof BRAND_LOGOS;
  lockup?: "london" | "core" | "logo";
  src?: string;
  priority?: boolean;
}) {
  const logos =
    lockup === "core"
      ? BRAND_CORE_LOGOS
      : lockup === "logo"
        ? BRAND_PLAIN_LOGOS
        : BRAND_LOGOS;
  return (
    <SiteImage
      className={`wordmark ${className}`}
      src={src ?? logos[tone]}
      alt={
        decorative
          ? ""
          : "MOYERA logo — MOY stacked above ERA in a square frame"
      }
      aria-hidden={decorative || undefined}
      width={2000}
      height={2000}
      priority={priority}
      sizes={priority ? "64px" : undefined}
      draggable={false}
    />
  );
}

export function BrandSymbol({
  tone = "plum",
  className = "",
  label = "",
}: {
  tone?: keyof typeof BRAND_LOGOS;
  className?: string;
  label?: string;
}) {
  return (
    <SiteImage
      className={`brand-symbol ${className}`}
      src={BRAND_LOGOS[tone]}
      alt={label}
      aria-hidden={label ? undefined : true}
      width={2000}
      height={2000}
      draggable={false}
    />
  );
}

export function Contours({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`contours ${className}`}
      viewBox="0 0 600 650"
      fill="none"
      aria-hidden="true"
    >
      {Array.from({ length: 15 }, (_, i) => (
        <path
          key={i}
          d={`M${90 + i * 9} 680C${-170 + i * 12} ${160 + i * 13} ${290 + i * 7} ${80 + i * 15} ${680 - i * 9} ${-70 + i * 18}`}
          stroke="currentColor"
          strokeWidth="0.75"
        />
      ))}
    </svg>
  );
}
