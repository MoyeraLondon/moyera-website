import type { MetadataRoute } from "next";
import { PUBLIC_ORIGIN } from "@/lib/canonical-paths";

export default function robots(): MetadataRoute.Robots {
  const disallow = ["/api/", "/admin", "/test", "/tests", "/thank-you", "/404"];
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow },
      ...["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended", "OAI-SearchBot"].map(userAgent => ({ userAgent, allow: "/", disallow })),
    ],
    sitemap: `${PUBLIC_ORIGIN}/sitemap.xml`,
  };
}
