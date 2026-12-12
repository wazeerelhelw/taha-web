import { useRef, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { downloadExcelTemplate, exportRecordsToExcel, importRecordsFromExcelFile } from "@/lib/excel";
import { recordId, type RecordKind, type ShopRecord } from "@/lib/shop-records";
import { useStore } from "@/lib/store";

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

  const handleExport = () => {
    try {
      exportRecordsToExcel(kind, rows, fileName);
      toast.success(`تم تصدير ${rows.length} سجل إلى Excel`);
    } catch {
      toast.error("تعذر تصدير الملف");
    }
  };

  const handleTemplate = () => {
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
              <ul className="max-h-60 space-y-1.5 overflow-y-auto rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs">
                {report.errors.map((err, i) => (
                  <li key={i} className="break-words">
                    <b>صف {err.row}:</b> {err.message}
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
