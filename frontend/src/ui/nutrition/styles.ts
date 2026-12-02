import {
  AppleIcon,
  BeanIcon,
  BeefIcon,
  CarrotIcon,
  CookieIcon,
  CupSodaIcon,
  EggIcon,
  FishIcon,
  MilkIcon,
  NutIcon,
  UtensilsIcon,
  WheatIcon,
} from "lucide-react";
import type { FoodCategory, Macro } from "../../utils/nutrition";

// One hue per macro, used everywhere: bars, donut, chips and the chart.
// `text` is for labels and values; `bar` for fills; `stroke` for SVG.
export const MACRO_STYLES: Record<
  Macro,
  { label: string; short: string; text: string; bar: string; stroke: string }
> = {
  protein: {
    label: "Protein",
    short: "P",
    text: "text-orange-600 dark:text-orange-400",
    bar: "bg-orange-500",
    stroke: "stroke-orange-500",
  },
  carbs: {
    label: "Carbs",
    short: "C",
    text: "text-sky-600 dark:text-sky-400",
    bar: "bg-sky-500",
    stroke: "stroke-sky-500",
  },
  fat: {
    label: "Fat",
    short: "F",
    text: "text-violet-600 dark:text-violet-400",
    bar: "bg-violet-500",
    stroke: "stroke-violet-500",
  },
};

export const CATEGORY_ICONS: Record<FoodCategory, typeof AppleIcon> = {
  meat: BeefIcon,
  fish: FishIcon,
  dairy: MilkIcon,
  eggs: EggIcon,
  grains: WheatIcon,
  vegetables: CarrotIcon,
  fruit: AppleIcon,
  nuts: NutIcon,
  legumes: BeanIcon,
  snacks: CookieIcon,
  drinks: CupSodaIcon,
  other: UtensilsIcon,
};

export const categoryIcon = (category?: string) =>
  CATEGORY_ICONS[category as FoodCategory] ?? UtensilsIcon;
