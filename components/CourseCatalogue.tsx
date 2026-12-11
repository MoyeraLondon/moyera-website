"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import type { Course } from "@/lib/content";
import { Filters } from "./CatalogueFilters";

const courseCategories = [
  "All programmes",
  "Executive Education",
  "AI & Digital Skills",
  "Project & Product Management",
  "Leadership & Transformation",
];

export function CourseComingSoonLabel() {
  return (
    <span
      className="course-coming-soon"
      style={{
        color: "var(--plum)",
        display: "inline-block",
        fontSize: "0.65rem",
        fontWeight: 600,
        letterSpacing: "0.08em",
        lineHeight: 1.3,
        marginLeft: "0.65rem",
        verticalAlign: "middle",
      }}
    >
      COMING SOON
    </span>
  );
}

export function CourseCatalogue({ courses }: { courses: Course[] }) {
  const [category, setCategory] = useState(courseCategories[0]);
  const [query, setQuery] = useState("");
  const filtered = useMemo(
    () =>
      courses.filter(
        c =>
          (category === courseCategories[0] || c.category === category) &&
          `${c.title} ${c.audience}`.toLowerCase().includes(query.toLowerCase())
      ),
    [category, query, courses]
  );
  return (
    <div className="catalogue">
      <div className="catalogue-toolbar">
        <Filters
          options={courseCategories}
          selected={category}
          onChange={setCategory}
          label="Filter training programmes"
        />
        <label className="search-box">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search programmes</span>
          <input
            type="search"
            placeholder="Find a programme"
            value={query}
            onChange={e => setQuery(e.target.value)}
          />
        </label>
      </div>
      <p className="results-count" role="status">
        {filtered.length} {filtered.length === 1 ? "programme" : "programmes"} ·
        All durations are provisional
      </p>
      <div className="course-list">
        {filtered.map((course, i) => (
          <Link
            className="course-row"
            href={`/academy/${course.slug}`}
            key={course.slug}
          >
            <span className="row-index">{String(i + 1).padStart(2, "0")}</span>
            <div>
              <span className="eyebrow">{course.category}</span>
              <h3>
                {course.title}
                {course.status === "COMING SOON" && <CourseComingSoonLabel />}
              </h3>
              {[
                "ai-foundations",
                "ai-intermediate",
                "ai-advanced",
                "product-management",
              ].includes(course.slug) && (
                <p className="course-summary">{course.overview}</p>
              )}
            </div>
            <span className="course-duration">{course.duration}</span>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        ))}
      </div>
      {!filtered.length && (
        <div className="empty-state">
          <h3>No programmes found.</h3>
          <p>
            Try a different keyword or category, or ask us about a bespoke
            programme.
          </p>
          <button
            onClick={() => {
              setCategory(courseCategories[0]);
              setQuery("");
            }}
          >
            Reset filters
          </button>
        </div>
      )}
    </div>
  );
}
