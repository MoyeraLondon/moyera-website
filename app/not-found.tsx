import { PageHero, ActionLink } from "@/components/Primitives";
import { jsonLd } from "@/lib/structured-data";
import { PUBLIC_ORIGIN } from "@/lib/canonical-paths";

export default function NotFound() {
  return <>
    <PageHero
      eyebrow="404 / A different direction"
      title={<>This page has moved<br /><em>or no longer exists.</em></>}
      text=""
    >
      <ActionLink href="/">Home</ActionLink>
      <ActionLink href="/what-we-do">What We Do</ActionLink>
      <ActionLink href="/contact">Contact</ActionLink>
    </PageHero>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: `${PUBLIC_ORIGIN}/` }, { "@type": "ListItem", position: 2, name: "Page not found" }] }) }} />
  </>;
}
