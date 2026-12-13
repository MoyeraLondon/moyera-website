import { programmeSectionId } from "./programme-sections";
import type { Content } from "./content";
import { absolutePublicUrl, PUBLIC_ORIGIN, SERVICE_PATHS, STATIC_REDIRECTS } from "./canonical-paths";
import { articlePath } from "./business";
import { insightFaqs } from "./insight-documents";
import { getImageDelivery, imageDelivery } from "./image-delivery";
import { SEO_ICONS } from "./seo-assets";
import { LEGAL_UPDATED_DATE } from "./legal-policy";
import programmes from "../content/flagship-programmes.json";
import {
  breadcrumbsFor, ENTITY_DESCRIPTION, getDraftSeo, SEO_BRAND,
  SEO_DRAFT_MODIFIED, WHAT_WE_DO_PATH,
} from "./seo-draft";

export const ORGANIZATION_ID = `${PUBLIC_ORIGIN}/#organization`;
export const WEBSITE_ID = `${PUBLIC_ORIGIN}/#website`;
export const organization = {
  "@context": "https://schema.org",
  "@type": ["Organization", "ProfessionalService"],
  "@id": ORGANIZATION_ID,
  name: SEO_BRAND,
  alternateName: ["MOYERA", "MOYERA Ltd"],
  legalName: "MOYERA Ltd",
  description: ENTITY_DESCRIPTION,
  url: `${PUBLIC_ORIGIN}/`,
  logo: { "@type": "ImageObject", url: absolutePublicUrl(SEO_ICONS[512]), width: 512, height: 512 },
  email: "info@moyera.com",
  address: {
    "@type": "PostalAddress", streetAddress: "Unit 1-28, Echo Building, East Bay Lane, Hackney Wick",
    addressLocality: "London", addressRegion: "England", postalCode: "E15 2SJ", addressCountry: "GB",
  },
  areaServed: [
    { "@type": "Country", name: "United Kingdom" },
    { "@type": "Place", name: "Africa" },
    { "@type": "Place", name: "Europe" },
    { "@type": "Place", name: "South America" },
  ],
  founder: {
    "@type": "Person", "@id": `${PUBLIC_ORIGIN}/#stephane-forbes`, name: "Stephane Forbes",
    sameAs: "https://www.linkedin.com/in/stephaneforbes/",
  },
  sameAs: [
    "https://www.linkedin.com/company/moyera-london/",
    "https://www.instagram.com/moyeralondon/",
    "https://www.facebook.com/profile.php?id=1537166619468933",
  ],
};
export const website = {
  "@type": "WebSite", "@id": WEBSITE_ID, name: SEO_BRAND, url: `${PUBLIC_ORIGIN}/`,
  description: ENTITY_DESCRIPTION, inLanguage: "en-GB", publisher: { "@id": ORGANIZATION_ID },
};
export const siteStructuredData = {
  "@context": "https://schema.org", "@graph": [organization, website],
};

export function jsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

function serviceNode(url: string, name: string, description: string, category: string, serviceType = name) {
  return {
    "@type": "Service", "@id": `${url}#service`, name, description, url, category, serviceType,
    provider: { "@id": ORGANIZATION_ID }, areaServed: organization.areaServed,
    availableChannel: { "@type": "ServiceChannel", serviceUrl: absolutePublicUrl("/contact") },
  };
}

export function pageStructuredData(route: string, data: Content) {
  // Retired standalone routes describe the destination page, never a separate entity.
  route = (STATIC_REDIRECTS[route] ?? route).split("#")[0];
  const seo = getDraftSeo(route, data);
  const url = absolutePublicUrl(route);
  const service = data.services.find(item => item.arm === "london" && SERVICE_PATHS[item.slug] === route);
  const course = data.courses.find(item => `/academy/${item.slug}` === route);
  const article = data.articles.find(item => articlePath(item) === route);
  const legal = ["/privacy-policy", "/cookies"].includes(route);
  const nodes: Record<string, unknown>[] = [{
    "@type": route === "/about" ? "AboutPage" : route === "/contact" ? "ContactPage" : "WebPage",
    "@id": `${url}#webpage`, name: seo.title, description: seo.description, url,
    dateModified: article?.publicationDate ?? (legal ? LEGAL_UPDATED_DATE : SEO_DRAFT_MODIFIED),
    inLanguage: "en-GB", isPartOf: { "@id": WEBSITE_ID }, publisher: { "@id": ORGANIZATION_ID },
    ...(route !== "/" ? { breadcrumb: { "@id": `${url}#breadcrumbs` } } : {}),
  }];
  if (route !== "/") nodes.push({
    "@type": "BreadcrumbList", "@id": `${url}#breadcrumbs`,
    itemListElement: breadcrumbsFor(route, data).map((item, index) => ({
      "@type": "ListItem", position: index + 1, name: item.name,
      item: absolutePublicUrl(item.href ?? route),
    })),
  });
  if (service) {
    const category = service.slug === "training-development" ? "Training"
      : service.slug === "ai-strategy-governance" ? "Governance" : "Transformation";
    nodes.push(serviceNode(url, service.title, seo.summary || service.overview, category));
  }
  if (course) {
    nodes.push(serviceNode(url, course.title, seo.summary, "Training", "Professional training"));
    nodes.push({
      "@type": "Course", "@id": `${url}#course`, name: course.title, description: seo.summary, url,
      provider: { "@id": ORGANIZATION_ID }, educationalLevel: course.category, inLanguage: "en-GB",
    });
  }
  if (route === WHAT_WE_DO_PATH) {
    // Actual published programme names/promises also support subsequent CMS text edits.
    const categories: Readonly<Record<string, string>> = {
      "digital-leadership": "Training", "workflow-pilot": "Transformation",
      "leadership-lab": "Implementation", "ai-governance-review": "Governance",
    };
    const offerings = programmes.filter(item => Object.hasOwn(categories, item.id)).map(item => ({
      id: programmeSectionId(item.id), name: item.title, description: item.promise, category: categories[item.id],
    }));
    for (const offering of offerings) nodes.push({
      ...serviceNode(`${url}#${offering.id}`, offering.name, offering.description, offering.category),
      "@id": `${url}#service-${offering.id}`,
    });
    nodes.push({
      "@type": "ItemList", "@id": `${url}#offerings`, name: "What We Do",
      itemListElement: offerings.map((offering, index) => ({
        "@type": "ListItem", position: index + 1, item: { "@id": `${url}#service-${offering.id}` },
      })),
    });
  }
  // ContactFAQSection owns the sole FAQ graph and its exact eight visible questions.
  if (article) {
    const cms = article.markdown !== undefined;
    const asset = getImageDelivery(article.image);
    const image = absolutePublicUrl(cms ? article.image :
      (asset ? imageDelivery(asset, "full").src : undefined) ?? article.image);
    nodes.push({
      "@type": "Article", "@id": `${url}#article`, headline: article.title,
      description: cms ? article.metaDescription || article.excerpt : article.excerpt,
      datePublished: article.publicationDate ?? new Date(article.date).toISOString().slice(0, 10),
      author: article.author === "MOYERA London"
        ? { "@id": ORGANIZATION_ID, "@type": "Organization", name: article.author }
        : { "@type": "Person", name: article.author },
      publisher: { "@id": ORGANIZATION_ID }, image,
      mainEntityOfPage: { "@type": "WebPage", "@id": `${url}#webpage` }, inLanguage: "en-GB",
    });
    // Only an article's own visible "Frequently asked questions" section, word for word.
    const faqs = cms ? [] : insightFaqs(article.slug);
    if (faqs.length) nodes.push({
      "@type": "FAQPage", "@id": `${url}#faq`, url, inLanguage: "en-GB",
      isPartOf: { "@id": `${url}#webpage` },
      mainEntity: faqs.map(item => ({
        "@type": "Question", name: item.question,
        acceptedAnswer: { "@type": "Answer", text: item.answer },
      })),
    });
  }
  return { "@context": "https://schema.org", "@graph": nodes };
}
