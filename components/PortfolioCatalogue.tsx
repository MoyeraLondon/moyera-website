"use client";

import { SiteImage } from "./SiteImage";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Project } from "@/lib/content";
import { Wordmark } from "./Brand";
import { BRAND_MOTTO } from "@/lib/brand";
import { Filters } from "./CatalogueFilters";

const portfolioCategories = [
  "All studies",
  "Brand Identity",
  "Photography",
  "Film",
  "Music Videos",
  "Campaigns",
  "Creative Direction",
];

export function ProjectVisual({ project }: { project: Project }) {
  return project.image ? (
    <SiteImage
      src={project.image}
      alt={
        project.visual === "shell"
          ? "Conceptual shell still-life with lavender and ivory contours"
          : "Conceptual ivory fabric sculpture against a plum architectural background"
      }
      loading="lazy"
    />
  ) : (
    <div className="identity-study">
      <Wordmark decorative tone="plum" lockup="core" />
      <span>{BRAND_MOTTO}</span>
    </div>
  );
}
export function PortfolioCatalogue({ projects }: { projects: Project[] }) {
  const [category, setCategory] = useState(portfolioCategories[0]);
  const filtered = projects.filter(
    p => category === portfolioCategories[0] || p.category === category
  );
  return (
    <div className="portfolio-catalogue">
      <Filters
        options={portfolioCategories}
        selected={category}
        onChange={setCategory}
        label="Filter conceptual portfolio"
      />
      <p className="results-count" role="status">
        {filtered.length}{" "}
        {filtered.length === 1 ? "conceptual study" : "conceptual studies"} ·
        Not completed client projects
      </p>
      <div className="portfolio-grid">
        {filtered.map(p => (
          <Link
            className={`project-card project-${p.visual}`}
            key={p.slug}
            href={`/studios/portfolio/${p.slug}`}
          >
            <div className="project-image">
              <ProjectVisual project={p} />
              <span className="concept-tag">Concept study</span>
            </div>
            <div className="project-caption">
              <div>
                <p className="eyebrow">{p.category}</p>
                <h3>{p.title}</h3>
              </div>
              <ArrowUpRight aria-hidden="true" />
            </div>
          </Link>
        ))}
      </div>
      {!filtered.length && (
        <div className="empty-state">
          <h3>A space for future work.</h3>
          <p>
            No approved {category.toLowerCase()} projects have been supplied
            yet. Start a project with us.
          </p>
          <Link href="/studios/contact?type=Creative+Project">
            Start a conversation <ArrowUpRight size={16} />
          </Link>
        </div>
      )}
    </div>
  );
}
