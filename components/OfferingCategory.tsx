import "./offering-category.css";

export function OfferingCategory({ category, onImage = false }: { category: string; onImage?: boolean }) {
  if (!category) return null;
  return <span className={`offering-category${onImage ? " offering-category--image" : ""}`}>{category}</span>;
}
