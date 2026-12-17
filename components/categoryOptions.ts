import { CATEGORIES, CATEGORY_META } from "@/lib/defaults";
import type { SelectOption } from "./pickers";

/** Категории для выпадающего списка: устаревшие скрыты, но текущая остаётся видимой. */
export function categoryOptions(current?: string): SelectOption[] {
  return CATEGORIES.filter((c) => !CATEGORY_META[c].legacy || c === current).map((c) => ({ value: c, label: CATEGORY_META[c].label, color: CATEGORY_META[c].color }));
}
