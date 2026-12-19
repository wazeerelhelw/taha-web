import { useCallback, useEffect, useState } from "react";
import { categories as builtinCategories } from "./data";
import { storefrontApi } from "./api/storefront";

export type TaxonomyOption = {
  value: string;
  label: string;
  description?: string;
  image?: string;
  active?: boolean;
  isBuiltin?: boolean;
};

const CUSTOM_CATEGORIES_KEY = "abutaha-custom-categories-v1";
const CUSTOM_GROUPS_KEY = "abutaha-custom-groups-v1";
const SYNC_EVENT = "abutaha-taxonomies-updated";

const builtinGroups: TaxonomyOption[] = [
  { value: "eastern", label: "حلويات شرقية", description: "كنافة، بقلاوة، بسبوسة وشرقيات يومية", active: true, isBuiltin: true },
  { value: "western", label: "حلويات غربية", description: "تورتات، جاتوه، تشيز كيك وبسكويت", active: true, isBuiltin: true },
];

function readCustom(key: string): TaxonomyOption[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<TaxonomyOption>[];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => typeof x?.value === "string" && typeof x?.label === "string" && x.value.trim() && x.label.trim())
      .map((x) => ({
        value: x.value!.trim(),
        label: x.label!.trim(),
        ...(x.description ? { description: String(x.description).trim() } : {}),
        ...(x.image ? { image: String(x.image).trim() } : {}),
        active: x.active !== false,
        isBuiltin: false,
      }));
  } catch {
    return [];
  }
}

function buildCategories(apiCats: TaxonomyOption[] = []): TaxonomyOption[] {
  const list: TaxonomyOption[] = builtinCategories.map((c) => ({
    value: c.id,
    label: c.name,
    image: c.image,
    active: true,
    isBuiltin: true,
  }));
  for (const c of apiCats) {
    if (!list.some((x) => x.value === c.value)) list.push({ ...c, active: true, isBuiltin: true });
  }
  for (const c of readCustom(CUSTOM_CATEGORIES_KEY)) {
    if (!list.some((x) => x.value === c.value)) list.push(c);
  }
  return list;
}

function buildGroups(): TaxonomyOption[] {
  const list: TaxonomyOption[] = [...builtinGroups];
  for (const g of readCustom(CUSTOM_GROUPS_KEY)) {
    if (!list.some((x) => x.value === g.value)) list.push(g);
  }
  return list;
}

export function slugifyTaxonomy(name: string, fallbackPrefix: string): string {
  const clean = name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^\w\u0600-\u06FF-]+/g, "")
    .replace(/^-+|-+$/g, "");
  return clean || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

export function useCatalogTaxonomies() {
  const [apiCategories, setApiCategories] = useState<TaxonomyOption[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<TaxonomyOption[]>(() => buildCategories());
  const [groupOptions, setGroupOptions] = useState<TaxonomyOption[]>(() => buildGroups());

  const refresh = useCallback(() => {
    setCategoryOptions(buildCategories(apiCategories));
    setGroupOptions(buildGroups());
  }, [apiCategories]);

  useEffect(() => {
    let active = true;
    storefrontApi
      .getCategories()
      .then((res) => {
        if (!active || !Array.isArray(res.data)) return;
        const mapped = res.data
          .filter((c) => c.id && c.name)
          .map((c) => ({ value: c.id, label: c.name, active: true, isBuiltin: true }));
        setApiCategories(mapped);
        setCategoryOptions(buildCategories(mapped));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener(SYNC_EVENT, refresh);
    return () => window.removeEventListener(SYNC_EVENT, refresh);
  }, [refresh]);

  const addCategory = (
    label: string,
    customSlug?: string,
    extra?: { description?: string; image?: string; active?: boolean },
  ): TaxonomyOption | null => {
    const cleanLabel = label.trim();
    if (!cleanLabel) return null;
    const value = customSlug?.trim() ? slugifyTaxonomy(customSlug, "cat") : slugifyTaxonomy(cleanLabel, "cat");
    const opt: TaxonomyOption = {
      value,
      label: cleanLabel,
      ...(extra?.description?.trim() ? { description: extra.description.trim() } : {}),
      ...(extra?.image?.trim() ? { image: extra.image.trim() } : {}),
      active: extra?.active !== false,
      isBuiltin: false,
    };
    const current = readCustom(CUSTOM_CATEGORIES_KEY);
    if (!current.some((c) => c.value === value)) {
      localStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify([...current, opt]));
    }
    window.dispatchEvent(new Event(SYNC_EVENT));
    return opt;
  };

  const updateCategory = (value: string, patch: Partial<Omit<TaxonomyOption, "value" | "isBuiltin">>) => {
    const current = readCustom(CUSTOM_CATEGORIES_KEY);
    const next = current.map((c) => (c.value === value ? { ...c, ...patch } : c));
    localStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SYNC_EVENT));
  };

  const removeCategory = (value: string) => {
    const next = readCustom(CUSTOM_CATEGORIES_KEY).filter((c) => c.value !== value);
    localStorage.setItem(CUSTOM_CATEGORIES_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SYNC_EVENT));
  };

  const addGroup = (
    label: string,
    customKey?: string,
    extra?: { description?: string; active?: boolean },
  ): TaxonomyOption | null => {
    const cleanLabel = label.trim();
    if (!cleanLabel) return null;
    const value = customKey?.trim() ? slugifyTaxonomy(customKey, "grp") : slugifyTaxonomy(cleanLabel, "grp");
    const opt: TaxonomyOption = {
      value,
      label: cleanLabel,
      ...(extra?.description?.trim() ? { description: extra.description.trim() } : {}),
      active: extra?.active !== false,
      isBuiltin: false,
    };
    const current = readCustom(CUSTOM_GROUPS_KEY);
    if (!current.some((g) => g.value === value)) {
      localStorage.setItem(CUSTOM_GROUPS_KEY, JSON.stringify([...current, opt]));
    }
    window.dispatchEvent(new Event(SYNC_EVENT));
    return opt;
  };

  const updateGroup = (value: string, patch: Partial<Omit<TaxonomyOption, "value" | "isBuiltin">>) => {
    const current = readCustom(CUSTOM_GROUPS_KEY);
    const next = current.map((g) => (g.value === value ? { ...g, ...patch } : g));
    localStorage.setItem(CUSTOM_GROUPS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SYNC_EVENT));
  };

  const removeGroup = (value: string) => {
    const next = readCustom(CUSTOM_GROUPS_KEY).filter((g) => g.value !== value);
    localStorage.setItem(CUSTOM_GROUPS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(SYNC_EVENT));
  };

  return {
    categoryOptions,
    groupOptions,
    addCategory,
    updateCategory,
    removeCategory,
    addGroup,
    updateGroup,
    removeGroup,
  };
}
