import { FiHeart, FiCoffee, FiActivity, FiBookOpen, FiBriefcase, FiMoon, FiUser } from "react-icons/fi";

// One colour + icon per life area. Keys match the `category` enum in section 8.1.
export const CATEGORIES = {
  health: { label: "Health", color: "var(--c-health)", Icon: FiHeart },
  diet: { label: "Diet", color: "var(--c-diet)", Icon: FiCoffee },
  fitness: { label: "Fitness", color: "var(--c-fitness)", Icon: FiActivity },
  education: { label: "Study", color: "var(--c-education)", Icon: FiBookOpen },
  career: { label: "Career", color: "var(--c-career)", Icon: FiBriefcase },
  sleep: { label: "Sleep", color: "var(--c-sleep)", Icon: FiMoon },
  personal: { label: "Personal", color: "var(--c-personal)", Icon: FiUser },
};

// The six areas shown on the life-balance chart.
export const BALANCE_AREAS = ["health", "diet", "fitness", "education", "career", "sleep"];

export function cat(key) {
  return CATEGORIES[key] || CATEGORIES.personal;
}

export function CategoryDot({ category, size = 10 }) {
  return (
    <span
      className="cat-dot"
      style={{ background: cat(category).color, width: size, height: size }}
      aria-hidden="true"
    />
  );
}

export function CategoryTag({ category }) {
  const c = cat(category);
  const { Icon } = c;
  return (
    <span className="cat-tag" style={{ "--tag": c.color }}>
      <Icon aria-hidden="true" /> {c.label}
    </span>
  );
}
