import type { ReactNode } from "react";
import { ActionLink, PageHero } from "./Primitives";
import { INNER_BANNER_PHOTOS } from "@/lib/banner-photos";

export function ConsultingPageBanner({
  eyebrow,
  title,
  text,
  className = "",
  showAction = true,
}: {
  eyebrow: string;
  title: ReactNode;
  text: string;
  className?: string;
  showAction?: boolean;
}) {
  const compactMobileDiscovery = className.split(/\s+/).some(
    name => name === "services-page-hero" || name === "about-page-hero"
  );
  return (
    <PageHero
      eyebrow={eyebrow}
      title={title}
      text={text}
      className={`consulting-page-banner ${className}`}
      showContours={false}
      photo={className.split(/\s+/).map(name => INNER_BANNER_PHOTOS[name]).find(Boolean)}
    >
      {showAction && (
        <ActionLink
          href="/contact#book"
          className={`banner-diagnostic-button${compactMobileDiscovery ? " draft21-discovery-cta" : ""}`}
          showArrow={false}
        >
          Book a discovery session
        </ActionLink>
      )}
    </PageHero>
  );
}
