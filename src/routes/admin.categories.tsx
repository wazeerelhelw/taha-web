import { createFileRoute } from "@tanstack/react-router";
import { Check, FolderTree, Layers, Pencil, Plus, RotateCcw, Search, Trash2, Upload, X } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { inputCls, Kpi, PageHead, Panel, tableCls } from "@/components/admin/ui";
import { useCatalogTaxonomies, type TaxonomyOption } from "@/lib/catalog-taxonomies";
import { useStore } from "@/lib/store";
import { adminApi } from "@/lib/api/admin";
import { ApiProblemError, getAccessToken } from "@/lib/api/client";
import { fmt } from "@/lib/data";

export const Route = createFileRoute("/admin/categories")({
  head: () => ({
    meta: [
      { title: "إدارة الأقسام والمجموعات | لوحة إدارة أبو طه" },
      { name: "description", content: "إضافة وتعديل وتنظيم أقسام ومجموعات منتجات أبو طه." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminCategoriesPage,
});

function AdminCategoriesPage() {
  const { products } = useStore();
  const {
    categoryOptions,
    groupOptions,
    addCategory,
    updateCategory,
    removeCategory,
    addGroup,
    updateGroup,
    removeGroup,
  } = useCatalogTaxonomies();

  const [tab, setTab] = useState<"categories" | "groups">("categories");
  const [q, setQ] = useState("");
  const [originFilter, setOriginFilter] = useState<"all" | "builtin" | "custom">("all");

  // Add category form
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catImage, setCatImage] = useState("");
  const [uploadingCatImg, setUploadingCatImg] = useState(false);

  // Add group form
  const [grpName, setGrpName] = useState("");
  const [grpKey, setGrpKey] = useState("");
  const [grpDesc, setGrpDesc] = useState("");

  // Inline editing
  const [editingCat, setEditingCat] = useState<{
    value: string;
    label: string;
    description: string;
    image: string;
  } | null>(null);
  const [editingGrp, setEditingGrp] = useState<{
    value: string;
    label: string;
    description: string;
  } | null>(null);

  const customCatCount = categoryOptions.filter((c) => !c.isBuiltin).length;
  const customGrpCount = groupOptions.filter((g) => !g.isBuiltin).length;

  const filterList = (list: TaxonomyOption[]) =>
    list.filter((item) => {
      if (originFilter === "builtin" && !item.isBuiltin) return false;
      if (originFilter === "custom" && item.isBuiltin) return false;
      if (q.trim()) {
        const term = q.trim().toLowerCase();
        if (
          !item.label.toLowerCase().includes(term) &&
          !item.value.toLowerCase().includes(term) &&
          !(item.description ?? "").toLowerCase().includes(term)
        ) {
          return false;
        }
      }
      return true;
    });

  const filteredCats = filterList(categoryOptions);
  const filteredGrps = filterList(groupOptions);

  const handleUploadCategoryImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!getAccessToken("staff")) {
      toast.error("يجب تسجيل الدخول أولاً لرفع الصور إلى الخادم");
      return;
    }
    setUploadingCatImg(true);
    try {
      const res = await adminApi.uploadMedia(file);
      setCatImage(res.url);
      toast.success("تم رفع صورة القسم");
    } catch (err) {
      toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر رفع الصورة");
    } finally {
      setUploadingCatImg(false);
    }
  };

  const submitCategory = (e: FormEvent) => {
    e.preventDefault();
    const created = addCategory(catName, catSlug, {
      description: catDesc,
      image: catImage,
      active: true,
    });
    if (!created) {
      toast.error("أدخل اسم القسم الجديد");
      return;
    }
    setCatName("");
    setCatSlug("");
    setCatDesc("");
    setCatImage("");
    toast.success(`تمت إضافة قسم «${created.label}»`);
  };

  const submitGroup = (e: FormEvent) => {
    e.preventDefault();
    const created = addGroup(grpName, grpKey, {
      description: grpDesc,
      active: true,
    });
    if (!created) {
      toast.error("أدخل اسم المجموعة الجديدة");
      return;
    }
    setGrpName("");
    setGrpKey("");
    setGrpDesc("");
    toast.success(`تمت إضافة مجموعة «${created.label}»`);
  };

  const saveEditCategory = () => {
    if (!editingCat) return;
    if (!editingCat.label.trim()) {
      toast.error("اسم القسم مطلوب");
      return;
    }
    updateCategory(editingCat.value, {
      label: editingCat.label.trim(),
      description: editingCat.description.trim(),
      image: editingCat.image.trim(),
    });
    toast.success(`تم تحديث قسم «${editingCat.label.trim()}»`);
    setEditingCat(null);
  };

  const saveEditGroup = () => {
    if (!editingGrp) return;
    if (!editingGrp.label.trim()) {
      toast.error("اسم المجموعة مطلوب");
      return;
    }
    updateGroup(editingGrp.value, {
      label: editingGrp.label.trim(),
      description: editingGrp.description.trim(),
    });
    toast.success(`تم تحديث مجموعة «${editingGrp.label.trim()}»`);
    setEditingGrp(null);
  };

  return (
    <div className="space-y-5">
      <PageHead title="إدارة الأقسام والمجموعات" />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi icon={<FolderTree />} value={fmt(categoryOptions.length)} label="إجمالي الأقسام" />
        <Kpi icon={<Layers />} value={fmt(groupOptions.length)} label="إجمالي المجموعات" />
        <Kpi icon={<Plus />} value={fmt(customCatCount + customGrpCount)} label="إضافات مخصصة" />
        <Kpi icon={<Check />} value={fmt(products.length)} label="إجمالي المنتجات" />
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card p-2 shadow-card">
        <button
          type="button"
          onClick={() => setTab("categories")}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
            tab === "categories" ? "bg-gold-grad text-brown-deep shadow-gold" : "hover:bg-secondary"
          }`}
        >
          <FolderTree className="h-4 w-4" />
          الأقسام ({categoryOptions.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("groups")}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${
            tab === "groups" ? "bg-gold-grad text-brown-deep shadow-gold" : "hover:bg-secondary"
          }`}
        >
          <Layers className="h-4 w-4" />
          المجموعات ({groupOptions.length})
        </button>
      </div>

      {tab === "categories" ? (
        <div className="space-y-5">
          <Panel title="إضافة قسم جديد">
            <form onSubmit={submitCategory} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="grid gap-1 text-xs font-bold">
                <span>اسم القسم *</span>
                <input
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="مثال: تورتات المناسبات"
                  className={`${inputCls} h-10 rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                <span>المعرف (Slug)</span>
                <input
                  dir="ltr"
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  placeholder="cakes"
                  className={`${inputCls} h-10 rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                <span>الوصف</span>
                <input
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="وصف مختصر للقسم..."
                  className={`${inputCls} h-10 rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                <span>صورة القسم</span>
                <div className="flex items-center gap-1.5">
                  <input
                    dir="ltr"
                    value={catImage}
                    onChange={(e) => setCatImage(e.target.value)}
                    placeholder="/images/..."
                    className={`${inputCls} h-10 min-w-0 flex-1 rounded-xl text-right`}
                  />
                  <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-border bg-secondary px-3 text-xs font-bold hover:bg-secondary/80">
                    <Upload className="h-3.5 w-3.5" />
                    <span>{uploadingCatImg ? "..." : "رفع"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploadingCatImg}
                      className="hidden"
                      onChange={(e) => void handleUploadCategoryImage(e)}
                    />
                  </label>
                </div>
              </label>
              <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
                <Button type="submit" variant="gold" className="h-10 rounded-xl px-6">
                  <Plus className="h-4 w-4" /> إضافة القسم
                </Button>
              </div>
            </form>
          </Panel>

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-card">
            <div className="relative min-w-[200px] flex-1">
              <input
                aria-label="بحث الأقسام"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="بحث بالاسم أو المعرف..."
                className={`${inputCls} w-full rounded-xl pl-10`}
              />
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
            <select
              aria-label="نوع القسم"
              value={originFilter}
              onChange={(e) => setOriginFilter(e.target.value as "all" | "builtin" | "custom")}
              className={`${inputCls} rounded-xl`}
            >
              <option value="all">كل الأقسام</option>
              <option value="builtin">أقسام النظام</option>
              <option value="custom">أقسام مضافة</option>
            </select>
            {(q || originFilter !== "all") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 rounded-xl"
                onClick={() => {
                  setQ("");
                  setOriginFilter("all");
                }}
              >
                <RotateCcw className="h-4 w-4" /> مسح
              </Button>
            )}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>القسم</th>
                  <th>المعرف</th>
                  <th>الوصف</th>
                  <th>المنتجات</th>
                  <th>النوع</th>
                  <th>الحالة</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredCats.map((c) => {
                  const count = products.filter((p) => p.category === c.value).length;
                  const isEditing = editingCat?.value === c.value;
                  return (
                    <tr key={c.value}>
                      <td>
                        <div className="flex items-center gap-3">
                          {c.image ? (
                            <img src={c.image} alt={c.label} className="h-10 w-12 rounded-lg border border-border object-cover" />
                          ) : (
                            <div className="flex h-10 w-12 items-center justify-center rounded-lg border border-dashed border-border bg-secondary text-gold">
                              <FolderTree className="h-4 w-4" />
                            </div>
                          )}
                          {isEditing ? (
                            <input
                              value={editingCat.label}
                              onChange={(e) => setEditingCat({ ...editingCat, label: e.target.value })}
                              className={`${inputCls} h-9 w-40 rounded-lg`}
                            />
                          ) : (
                            <b>{c.label}</b>
                          )}
                        </div>
                      </td>
                      <td dir="ltr" className="text-right">
                        <code className="rounded bg-muted px-2 py-0.5 text-xs">{c.value}</code>
                      </td>
                      <td className="max-w-[220px] text-xs text-muted-foreground">
                        {isEditing ? (
                          <input
                            value={editingCat.description}
                            onChange={(e) => setEditingCat({ ...editingCat, description: e.target.value })}
                            placeholder="الوصف..."
                            className={`${inputCls} h-9 w-full rounded-lg text-xs`}
                          />
                        ) : (
                          c.description || "—"
                        )}
                      </td>
                      <td>
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-extrabold text-brown-deep">
                          {count} منتج
                        </span>
                      </td>
                      <td>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            c.isBuiltin ? "bg-muted text-muted-foreground" : "bg-gold/20 text-brown-deep"
                          }`}
                        >
                          {c.isBuiltin ? "أساسي" : "مخصص"}
                        </span>
                      </td>
                      <td>
                        {c.isBuiltin ? (
                          <span className="text-xs font-bold text-success">نشط</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Switch
                              dir="ltr"
                              checked={c.active !== false}
                              onCheckedChange={(checked) => updateCategory(c.value, { active: checked })}
                            />
                            <span className="text-xs font-bold">{c.active !== false ? "نشط" : "مخفي"}</span>
                          </div>
                        )}
                      </td>
                      <td>
                        {c.isBuiltin ? (
                          <span className="text-xs text-muted-foreground">مقفل</span>
                        ) : isEditing ? (
                          <div className="flex items-center gap-1">
                            <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-success" onClick={saveEditCategory}>
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditingCat(null)}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              aria-label={`تعديل ${c.label}`}
                              onClick={() =>
                                setEditingCat({
                                  value: c.value,
                                  label: c.label,
                                  description: c.description ?? "",
                                  image: c.image ?? "",
                                })
                              }
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-destructive"
                              aria-label={`حذف ${c.label}`}
                              onClick={() => {
                                removeCategory(c.value);
                                toast.success(
                                  count > 0
                                    ? `تم حذف قسم «${c.label}» (مرتبط بـ ${count} منتجات محلياً)`
                                    : `تم حذف قسم «${c.label}»`,
                                );
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!filteredCats.length && <p className="p-8 text-center text-muted-foreground">لا توجد أقسام مطابقة للبحث</p>}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <Panel title="إضافة مجموعة جديدة">
            <form onSubmit={submitGroup} className="grid gap-3 sm:grid-cols-3">
              <label className="grid gap-1 text-xs font-bold">
                <span>اسم المجموعة *</span>
                <input
                  required
                  value={grpName}
                  onChange={(e) => setGrpName(e.target.value)}
                  placeholder="مثال: مخبوزات ومعجنات"
                  className={`${inputCls} h-10 rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                <span>المعرف (Key)</span>
                <input
                  dir="ltr"
                  value={grpKey}
                  onChange={(e) => setGrpKey(e.target.value)}
                  placeholder="bakery"
                  className={`${inputCls} h-10 rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                <span>الوصف</span>
                <input
                  value={grpDesc}
                  onChange={(e) => setGrpDesc(e.target.value)}
                  placeholder="وصف مختصر للمجموعة..."
                  className={`${inputCls} h-10 rounded-xl`}
                />
              </label>
              <div className="sm:col-span-3 flex justify-end">
                <Button type="submit" variant="gold" className="h-10 rounded-xl px-6">
                  <Plus className="h-4 w-4" /> إضافة المجموعة
                </Button>
              </div>
            </form>
          </Panel>

          <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>المجموعة</th>
                  <th>المعرف</th>
                  <th>الوصف</th>
                  <th>المنتجات</th>
                  <th>النوع</th>
                  <th>الإجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredGrps.map((g) => {
                  const count = products.filter((p) => p.group === g.value).length;
                  const isEditing = editingGrp?.value === g.value;
                  return (
                    <tr key={g.value}>
                      <td>
                        {isEditing ? (
                          <input
                            value={editingGrp.label}
                            onChange={(e) => setEditingGrp({ ...editingGrp, label: e.target.value })}
                            className={`${inputCls} h-9 w-40 rounded-lg`}
                          />
                        ) : (
                          <b>{g.label}</b>
                        )}
                      </td>
                      <td dir="ltr" className="text-right">
                        <code className="rounded bg-muted px-2 py-0.5 text-xs">{g.value}</code>
                      </td>
                      <td className="max-w-[260px] text-xs text-muted-foreground">
                        {isEditing ? (
                          <input
                            value={editingGrp.description}
                            onChange={(e) => setEditingGrp({ ...editingGrp, description: e.target.value })}
                            placeholder="الوصف..."
                            className={`${inputCls} h-9 w-full rounded-lg text-xs`}
                          />
                        ) : (
                          g.description || "—"
                        )}
                      </td>
                      <td>
                        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-xs font-extrabold text-brown-deep">
                          {count} منتج
                        </span>
                      </td>
                      <td>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            g.isBuiltin ? "bg-muted text-muted-foreground" : "bg-gold/20 text-brown-deep"
                          }`}
                        >
                          {g.isBuiltin ? "أساسي" : "مخصص"}
                        </span>
                      </td>
                      <td>
                        {g.isBuiltin ? (
                          <span className="text-xs text-muted-foreground">مقفل</span>
                        ) : isEditing ? (
                          <div className="flex items-center gap-1">
                            <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-success" onClick={saveEditGroup}>
                              <Check className="h-4 w-4" />
                            </Button>
                            <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditingGrp(null)}>
                              <X className="h-4 w-4" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8"
                              aria-label={`تعديل ${g.label}`}
                              onClick={() =>
                                setEditingGrp({
                                  value: g.value,
                                  label: g.label,
                                  description: g.description ?? "",
                                })
                              }
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-destructive"
                              aria-label={`حذف ${g.label}`}
                              onClick={() => {
                                removeGroup(g.value);
                                toast.success(`تم حذف مجموعة «${g.label}»`);
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!filteredGrps.length && <p className="p-8 text-center text-muted-foreground">لا توجد مجموعات مطابقة للبحث</p>}
          </div>
        </div>
      )}
    </div>
  );
}
