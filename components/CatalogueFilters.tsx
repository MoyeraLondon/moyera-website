"use client";

export function Filters({
  options,
  selected,
  onChange,
  label,
}: {
  options: string[];
  selected: string;
  onChange: (s: string) => void;
  label: string;
}) {
  return (
    <div className="filters" role="group" aria-label={label}>
      {options.map(option => (
        <button
          key={option}
          type="button"
          className={selected === option ? "selected" : ""}
          aria-pressed={selected === option}
          onClick={() => onChange(option)}
        >
          {option}
        </button>
      ))}
    </div>
  );
}
