import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getContent, type Content } from "@/lib/content";
import { allRoutes, legacyDestination, metadataFor } from "@/lib/routes";
import { articlePath } from "@/lib/business";
import { SERVICE_PATHS } from "@/lib/canonical-paths";
import { jsonLd, pageStructuredData } from "@/lib/structured-data";
import { AcademyPage } from "@/components/BusinessPages";
import { PrivacyPage, StoryPage } from "@/components/EditorialPages";
import { ArticlePage, CoursePage } from "@/components/DetailPages";
import { WHAT_WE_DO_PATH } from "@/lib/seo-draft";
import { RdHome } from "@/components/rd/RdHome";
import { RdServices } from "@/components/rd/RdServices";
import { RdServicePage } from "@/components/rd/RdServicePage";
import { RdAbout } from "@/components/rd/RdAbout";
import { RdContact } from "@/components/rd/RdContact";
import { RdInsights } from "@/components/rd/RdInsights";

export const dynamic = "force-dynamic";
type Props = {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug = [] } = await params;
  const route = `/${slug.join("/")}`;
  const data = await getContent();
  if (
    !allRoutes(data).some(entry => entry.path === route) &&
    !legacyDestination(route, data)
  )
    notFound();
  return metadataFor(route, data);
}

function renderRoute(route: string, data: Content) {
  if (route === "/") return <RdHome data={data} />;
  if (route === WHAT_WE_DO_PATH) return <RdServices data={data} />;
  if (route === "/about") return <RdAbout data={data} />;
  if (route === "/insights") return <RdInsights data={data} />;
  if (route === "/our-story") return <StoryPage data={data} />;
  if (route === "/academy") return <AcademyPage data={data} />;
  if (route === "/contact") return <RdContact />;
  if (route === "/privacy-policy" || route === "/cookies")
    return <PrivacyPage data={data} cookies={route === "/cookies"} />;
  const service = data.services.find(
    s => s.arm === "london" && SERVICE_PATHS[s.slug] === route
  );
  if (service) return <RdServicePage service={service} />;
  const course = data.courses.find(c => route === `/academy/${c.slug}`);
  if (course) return <CoursePage course={course} />;
  const article = data.articles.find(a => route === articlePath(a));
  if (article) return <ArticlePage article={article} />;
  notFound();
}

export default async function Page({ params, searchParams }: Props) {
  const { slug = [] } = await params;
  const route = `/${slug.join("/")}`;
  const data = await getContent();
  const destination = legacyDestination(route, data);
  if (destination) {
    const query = await searchParams;
    const forwarded = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (Array.isArray(value)) value.forEach(v => forwarded.append(key, v));
      else if (value !== undefined) forwarded.set(key, value);
    }
    const [path, fragment] = destination.split("#");
    permanentRedirect(
      `${path}${forwarded.size ? `?${forwarded}` : ""}${fragment ? `#${fragment}` : ""}`
    );
  }
  if (!allRoutes(data).some(r => r.path === route)) notFound();
  const page = renderRoute(route, data);
  return (
    <>
      {page}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(pageStructuredData(route, data)),
        }}
      />
    </>
  );
}
