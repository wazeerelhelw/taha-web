import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { downloadExcelTemplate, exportRecordsToExcel, importRecordsFromExcelFile } from "@/lib/excel";
import { recordId, type RecordKind, type ShopRecord } from "@/lib/shop-records";
import { useStore } from "@/lib/store";
import { adminApi } from "@/lib/api/admin";
import { ApiProblemError, getAccessToken, isNetworkError } from "@/lib/api/client";

const importFieldLabels: Record<string, string> = {
  group: "المجموعة (القيم المسموحة: eastern أو western)",
  categoryId: "القسم (categoryId — القيم المتاحة: eastern, kunafa, basbousa, gateau, western, biscuits, offers)",
  category: "القسم",
  name: "الاسم",
  slug: "الرابط المختصر (slug)",
  sku: "كود الصنف (SKU)",
  priceMinor: "السعر",
  price: "السعر",
  stock: "الكمية / المخزون",
  minStock: "الحد الأدنى للمخزون",
  unit: "الوحدة",
  imageUrl: "رابط الصورة",
  image: "رابط الصورة",
  city: "المدينة (cairo أو giza)",
  address: "العنوان",
  phone: "رقم الهاتف",
  hours: "ساعات العمل",
  lat: "خط العرض (lat)",
  lng: "خط الطول (lng)",
  code: "الكود",
  title: "العنوان",
  type: "نوع الخصم (fixed أو percent)",
  value: "قيمة الخصم",
  minOrderMinor: "الحد الأدنى للطلب",
  minOrder: "الحد الأدنى للطلب",
  expiresOn: "تاريخ الانتهاء (YYYY-MM-DD)",
  expires: "تاريخ الانتهاء",
  district: "الحي / المنطقة",
  deliveryCostMinor: "تكلفة التوصيل",
  deliveryCost: "تكلفة التوصيل",
};

function formatImportError(
  raw: { row?: number; path?: string; message?: string; messageAr?: string },
  fallbackIndex: number,
): { row: number; message: string } {
  const path = raw.path ?? "";
  const match = path.match(/^rows\[(\d+)\](?:\.(.+))?$/);
  const row = raw.row ?? (match ? Number(match[1]) + 2 : fallbackIndex + 1);
  const fieldKey = match?.[2] ?? path.split(".").pop() ?? "";
  const fieldLabel = importFieldLabels[fieldKey] ?? fieldKey;
  const msg = raw.messageAr || raw.message || "قيمة غير صحيحة";
  return {
    row,
    message: fieldLabel ? `حقل «${fieldLabel}»: ${msg}` : msg,
  };
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function ExcelActions({
  kind,
  rows,
  fileName,
}: {
  kind: RecordKind;
  rows: ShopRecord[];
  fileName?: string;
}) {
  const { cloud } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<{ imported: number; updated: number; errors: { row: number; message: string }[] } | null>(null);

  const handleExport = async () => {
    if (getAccessToken("staff")) {
      try {
        const blob = await adminApi.exportExcel(kind);
        downloadBlob(blob, fileName || `abutaha-${kind}-${new Date().toISOString().slice(0, 10)}.xlsx`);
        toast.success("تم تصدير البيانات إلى Excel");
        return;
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر تصدير الملف");
          return;
        }
        if (!isNetworkError(err)) {
          toast.error("تعذر تصدير الملف");
          return;
        }
      }
    }
    try {
      exportRecordsToExcel(kind, rows, fileName);
      toast.success(`تم تصدير ${rows.length} سجل إلى Excel`);
    } catch {
      toast.error("تعذر تصدير الملف");
    }
  };

  const handleTemplate = async () => {
    if (getAccessToken("staff")) {
      try {
        const blob = await adminApi.downloadTemplate(kind);
        downloadBlob(blob, `abutaha-${kind}-template.xlsx`);
        toast.success("تم تنزيل قالب Excel الجاهز");
        return;
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر تنزيل القالب");
          return;
        }
        if (!isNetworkError(err)) {
          toast.error("تعذر تنزيل القالب");
          return;
        }
      }
    }
    try {
      downloadExcelTemplate(kind);
      toast.success("تم تنزيل قالب Excel الجاهز");
    } catch {
      toast.error("تعذر تنزيل القالب");
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      if (getAccessToken("staff") && (kind === "products" || kind === "branches" || kind === "coupons")) {
        try {
          const res = await adminApi.importExcel(kind, file);
          const imported = Number(res.created ?? res.imported ?? 0);
          const updated = Number(res.updated ?? 0);
          const errs = Array.isArray(res.errors) ? res.errors : [];
          window.dispatchEvent(new Event("abutaha-staff-ready"));
          if (errs.length > 0) {
            setReport({
              imported,
              updated,
              errors: errs.map((e, i) => formatImportError(e, i)),
            });
            toast.warning(`تم استيراد ${imported + updated} سجل مع ${errs.length} أخطاء`);
          } else {
            toast.success(`تم استيراد ${imported} سجل جديد وتحديث ${updated} سجل`);
          }
          return;
        } catch (err) {
          if (err instanceof ApiProblemError) {
            const fieldErrs = err.errors?.length
              ? err.errors.map((fe, i) => formatImportError(fe, i))
              : [{ row: 1, message: err.messageAr || "يوجد أخطاء في ملف الاستيراد" }];
            setReport({ imported: 0, updated: 0, errors: fieldErrs });
            toast.error(err.messageAr || "تعذر استيراد الملف");
            return;
          }
          if (!isNetworkError(err)) throw err;
        }
      }

      const { records, errors } = await importRecordsFromExcelFile(kind, file);
      const existingIds = new Set((cloud.records?.[kind] ?? []).map((r) => recordId(r)));
      let imported = 0;
      let updated = 0;

      for (const rec of records) {
        const id = recordId(rec);
        const isNew = !existingIds.has(id);
        await cloud.saveRecord({ kind, record: rec, create: isNew, archived: false });
        existingIds.add(id);
        if (isNew) imported++;
        else updated++;
      }

      if (errors.length > 0) {
        setReport({ imported, updated, errors });
        toast.warning(`تم استيراد ${imported + updated} سجل مع ${errors.length} أخطاء`);
      } else if (imported + updated > 0) {
        toast.success(`تم استيراد ${imported} سجل جديد وتحديث ${updated} سجل`);
      } else {
        toast.info("لا توجد صفوف صالحة للاستيراد");
      }
    } catch {
      toast.error("تعذر قراءة ملف Excel. تأكد من استخدام القالب الصحيح.");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" className="h-10 rounded-xl" onClick={handleTemplate}>
          <FileSpreadsheet className="h-4 w-4 text-gold" />
          قالب Excel
        </Button>
        <Button type="button" variant="outline" className="h-10 rounded-xl" onClick={handleExport}>
          <Download className="h-4 w-4 text-brown" />
          تصدير Excel ({rows.length})
        </Button>
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-xl"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
        >
          <Upload className="h-4 w-4 text-success" />
          {busy ? "جارٍ الاستيراد..." : "استيراد Excel"}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          aria-label="استيراد ملف Excel"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      <Dialog open={!!report} onOpenChange={(open) => { if (!open) setReport(null); }}>
        <DialogContent dir="rtl" className="max-h-[85vh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl">
          <DialogTitle>تقرير استيراد Excel</DialogTitle>
          <DialogDescription>
            تمت إضافة {report?.imported ?? 0} سجل جديد وتحديث {report?.updated ?? 0} سجل.
          </DialogDescription>
          {report?.errors.length ? (
            <div className="mt-2 space-y-2">
              <p className="text-sm font-bold text-destructive">صفوف تعذر استيرادها ({report.errors.length}):</p>
              <ul className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs">
                {report.errors.map((err, i) => (
                  <li key={i} className="flex items-start gap-2 rounded-lg bg-card/80 px-2.5 py-2 leading-relaxed">
                    <span className="shrink-0 rounded-md bg-destructive/10 px-2 py-0.5 font-extrabold text-destructive">
                      صف {err.row}
                    </span>
                    <span className="text-foreground break-words">{err.message}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="mt-4 flex justify-end">
            <Button type="button" variant="gold" className="h-10" onClick={() => setReport(null)}>حسناً</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
