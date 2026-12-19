import { createFileRoute } from "@tanstack/react-router";
import { Archive, CheckCircle2, Mail, MailOpen, Phone, RotateCcw, Search } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inputCls, Kpi, PageHead, tableCls } from "@/components/admin/ui";
import { adminApi } from "@/lib/api/admin";
import { ApiProblemError, getAccessToken } from "@/lib/api/client";
import { onWsInvalidate } from "@/lib/api/ws";
import { fmt } from "@/lib/data";

export const Route = createFileRoute("/admin/messages")({
  head: () => ({
    meta: [
      { title: "رسائل التواصل | لوحة إدارة أبو طه" },
      { name: "description", content: "عرض وإدارة رسائل العملاء الواردة من نموذج تواصل معنا." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminMessagesPage,
});

type ContactMessageRow = {
  id: string;
  name: string;
  phone: string;
  message: string;
  status: "new" | "read" | "archived";
  createdAt: string;
  version: number;
};

const statusLabelMap: Record<ContactMessageRow["status"], string> = {
  new: "جديدة",
  read: "مقروءة",
  archived: "مؤرشفة",
};

const statusClassMap: Record<ContactMessageRow["status"], string> = {
  new: "bg-gold/25 text-brown-deep",
  read: "bg-emerald-500/15 text-emerald-700",
  archived: "bg-muted text-muted-foreground",
};

function AdminMessagesPage() {
  const [rows, setRows] = useState<ContactMessageRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | "new" | "read" | "archived">("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<ContactMessageRow | null>(null);

  const loadMessages = useCallback(async () => {
    if (!getAccessToken("staff")) return;
    setLoading(true);
    try {
      const res = await adminApi.listMessages({
        limit: 100,
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      });
      const mapped = (res.data as Record<string, unknown>[]).map((m) => ({
        id: String(m["id"] || ""),
        name: String(m["name"] || ""),
        phone: String(m["phone"] || ""),
        message: String(m["message"] || ""),
        status: (m["status"] || "new") as ContactMessageRow["status"],
        createdAt: String(m["createdAt"] || new Date().toISOString()),
        version: Number(m["version"] ?? 1),
      }));
      setRows(mapped);
    } catch {
      /* ignore if offline */
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadMessages();
    const handler = () => void loadMessages();
    window.addEventListener("abutaha-staff-ready", handler);
    const unsubWs = onWsInvalidate(["messages"], () => {
      if (getAccessToken("staff")) void loadMessages();
    });
    return () => {
      window.removeEventListener("abutaha-staff-ready", handler);
      unsubWs();
    };
  }, [loadMessages]);

  const setStatus = async (row: ContactMessageRow, next: ContactMessageRow["status"]) => {
    if (!getAccessToken("staff")) {
      toast.error("يرجى تسجيل الدخول لإدارة الرسائل");
      return;
    }
    try {
      await adminApi.updateMessage(row.id, next, row.version);
      toast.success(`تم تحديث حالة الرسالة إلى «${statusLabelMap[next]}»`);
      if (selected?.id === row.id) setSelected({ ...row, status: next, version: row.version + 1 });
      await loadMessages();
    } catch (err) {
      toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر تحديث الرسالة");
    }
  };

  const filtered = rows.filter((r) => {
    if (!q.trim()) return true;
    const term = q.trim().toLowerCase();
    return (
      r.name.toLowerCase().includes(term) ||
      r.phone.toLowerCase().includes(term) ||
      r.message.toLowerCase().includes(term)
    );
  });

  const newCount = rows.filter((r) => r.status === "new").length;
  const readCount = rows.filter((r) => r.status === "read").length;

  return (
    <div className="space-y-5">
      <PageHead title="رسائل التواصل" />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Kpi icon={<Mail />} value={fmt(rows.length)} label="إجمالي الرسائل" />
        <Kpi icon={<MailOpen />} value={fmt(newCount)} label="رسائل جديدة" />
        <Kpi icon={<CheckCircle2 />} value={fmt(readCount)} label="تمت قراءتها" />
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-card">
        <div className="relative min-w-[200px] flex-1">
          <input
            aria-label="بحث الرسائل"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="بحث بالاسم أو الهاتف أو نص الرسالة..."
            className={`${inputCls} w-full rounded-xl pl-10`}
          />
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        </div>
        <select
          aria-label="حالة الرسالة"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
          className={`${inputCls} rounded-xl`}
        >
          <option value="all">كل الحالات</option>
          <option value="new">جديدة</option>
          <option value="read">مقروءة</option>
          <option value="archived">مؤرشفة</option>
        </select>
        {(q || statusFilter !== "all") && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-10 rounded-xl"
            onClick={() => {
              setQ("");
              setStatusFilter("all");
            }}
          >
            <RotateCcw className="h-4 w-4" /> مسح
          </Button>
        )}
      </div>

      {selected && (
        <div className="rounded-2xl border border-gold/50 bg-card p-5 shadow-card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-extrabold">{selected.name}</h3>
              <a dir="ltr" href={`tel:${selected.phone}`} className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:underline">
                <Phone className="h-3.5 w-3.5 text-gold" /> {selected.phone}
              </a>
            </div>
            <div className="flex items-center gap-2">
              {selected.status !== "read" && (
                <Button type="button" size="sm" variant="gold" className="h-9 rounded-xl" onClick={() => void setStatus(selected, "read")}>
                  <CheckCircle2 className="h-4 w-4" /> تحديد كمقروءة
                </Button>
              )}
              {selected.status !== "archived" && (
                <Button type="button" size="sm" variant="outline" className="h-9 rounded-xl" onClick={() => void setStatus(selected, "archived")}>
                  <Archive className="h-4 w-4" /> أرشفة
                </Button>
              )}
              <Button type="button" size="sm" variant="ghost" className="h-9 rounded-xl" onClick={() => setSelected(null)}>
                إغلاق
              </Button>
            </div>
          </div>
          <p className="rounded-xl bg-secondary/40 p-3 text-sm leading-relaxed whitespace-pre-wrap">{selected.message}</p>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
        <table className={tableCls}>
          <thead>
            <tr>
              <th>المرسل</th>
              <th>الهاتف</th>
              <th>الرسالة</th>
              <th>الحالة</th>
              <th>التاريخ</th>
              <th>الإجراءات</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((m) => (
              <tr
                key={m.id}
                onClick={() => setSelected(m)}
                className="cursor-pointer transition hover:bg-secondary/40"
              >
                <td><b>{m.name}</b></td>
                <td dir="ltr" className="text-right">{m.phone}</td>
                <td className="max-w-xs truncate text-xs text-muted-foreground">{m.message}</td>
                <td>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusClassMap[m.status]}`}>
                    {statusLabelMap[m.status]}
                  </span>
                </td>
                <td className="text-xs text-muted-foreground" suppressHydrationWarning>
                  {new Date(m.createdAt).toLocaleString("ar-EG")}
                </td>
                <td onClick={(e) => e.stopPropagation()}>
                  <div className="flex items-center gap-1">
                    {m.status === "new" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-emerald-700"
                        title="تحديد كمقروءة"
                        onClick={() => void setStatus(m, "read")}
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </Button>
                    )}
                    {m.status !== "archived" && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground"
                        title="أرشفة"
                        onClick={() => void setStatus(m, "archived")}
                      >
                        <Archive className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && !filtered.length && (
          <p className="p-8 text-center text-muted-foreground">لا توجد رسائل تواصل</p>
        )}
      </div>
    </div>
  );
}
