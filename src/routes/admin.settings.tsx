import { createFileRoute } from "@tanstack/react-router";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Globe,
  History,
  KeyRound,
  Mail,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Store,
  Trash2,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { inputCls, PageHead, Panel, tableCls } from "@/components/admin/ui";
import {
  downloadDeliveryZonesTemplate,
  exportDeliveryZonesToExcel,
  importDeliveryZonesFromExcelFile,
} from "@/lib/excel";
import {
  permissionModules,
  useSettings,
  type AdminUser,
  type DeliveryZone,
  type PermissionModule,
  type RoleKey,
} from "@/lib/settings";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { roleLabels } from "./admin";
import { adminApi } from "@/lib/api/admin";
import { staffAuth, type StaffSessionInfo } from "@/lib/api/auth";
import { ApiProblemError, fromMinor, getAccessToken, isNetworkError, toMinor } from "@/lib/api/client";
import { onWsInvalidate } from "@/lib/api/ws";

export const Route = createFileRoute("/admin/settings")({
  head: () => ({
    meta: [
      { title: "الإعدادات | لوحة إدارة أبو طه" },
      { name: "description", content: "إعدادات متجر أبو طه والمستخدمون والصلاحيات وSMTP والتواصل وسجل العمليات." },
      { property: "og:title", content: "الإعدادات | لوحة إدارة أبو طه" },
      { property: "og:description", content: "إدارة الإعدادات الكاملة لمتجر أبو طه." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminSettings,
});

type TabId = "permissions" | "store" | "delivery" | "contact" | "smtp" | "notifications" | "security" | "audit";

function unwrapSection(res: { data: Record<string, unknown>; etag: string | null } | null): {
  value: Record<string, unknown> | null;
  etag: string | null;
} {
  if (!res?.data) return { value: null, etag: null };
  const val = (res.data["value"] ?? res.data) as Record<string, unknown>;
  const etag =
    res.etag ?? (typeof res.data["version"] === "number" ? String(res.data["version"]) : null);
  return { value: val, etag };
}

const roleKeys: RoleKey[] = ["gm", "branch", "orders", "content"];

function AdminSettings() {
  const { audit, branches } = useStore();
  const { settings, setSettings, resetAll } = useSettings();
  const [tab, setTab] = useState<TabId>("permissions");
  const [showPass, setShowPass] = useState(false);
  const [showNewUserPass, setShowNewUserPass] = useState(false);
  const [auditQuery, setAuditQuery] = useState("");
  const [newUser, setNewUser] = useState<{ name: string; email: string; password: string; role: RoleKey; branch: string }>({
    name: "",
    email: "",
    password: "",
    role: "orders",
    branch: "كل الفروع",
  });
  const zoneFileRef = useRef<HTMLInputElement>(null);
  const [zoneImporting, setZoneImporting] = useState(false);
  const [zoneQuery, setZoneQuery] = useState("");
  const [zoneCity, setZoneCity] = useState("all");
  const [newZone, setNewZone] = useState<{ city: string; district: string; deliveryCost: number }>({
    city: "",
    district: "",
    deliveryCost: settings.store.deliveryFee,
  });
  const [etags, setEtags] = useState<Record<string, string | null>>({});
  const [userVersions, setUserVersions] = useState<Record<string, number>>({});
  const [zoneVersions, setZoneVersions] = useState<Record<string, number>>({});
  const [apiAudit, setApiAudit] = useState<{ action: string; by: string; at: string }[]>([]);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditLoading, setAuditLoading] = useState(false);
  const [testingSmtp, setTestingSmtp] = useState(false);
  const [pwForm, setPwForm] = useState({ current: "", next: "", confirm: "" });
  const [pwBusy, setPwBusy] = useState(false);
  const [sessions, setSessions] = useState<StaffSessionInfo[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);

  const loadSessions = useCallback(async () => {
    if (!getAccessToken("staff")) return;
    setSessionsLoading(true);
    try {
      const res = await staffAuth.listSessions();
      setSessions(res.data ?? []);
    } catch {
      /* ignore */
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === "security") void loadSessions();
  }, [tab, loadSessions]);

  useEffect(() => {
    if (tab !== "audit" || !getAccessToken("staff")) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setAuditLoading(true);
      adminApi
        .listAuditLogs({
          page: auditPage,
          limit: 20,
          ...(auditQuery.trim() ? { q: auditQuery.trim() } : {}),
        })
        .then((res) => {
          if (cancelled) return;
          const rows = (res.data as Record<string, unknown>[]).map((a) => ({
            action: String(a["action"] || a["event"] || ""),
            by: String(a["actorName"] || a["actorEmail"] || a["by"] || "النظام"),
            at: String(a["createdAt"] || a["at"] || new Date().toISOString()),
          }));
          setApiAudit(rows);
          const meta = (res.meta ?? {}) as { total?: number; totalPages?: number };
          setAuditTotal(Number(meta.total ?? rows.length));
          setAuditTotalPages(Math.max(1, Number(meta.totalPages ?? 1)));
        })
        .catch(() => {
          /* keep existing/local audit fallback */
        })
        .finally(() => {
          if (!cancelled) setAuditLoading(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [tab, auditPage, auditQuery]);

  const loadBackendSettings = useCallback(async () => {
    if (!getAccessToken("staff")) return;
    try {
      const [
        storeRes,
        contactRes,
        smtpRes,
        notifRes,
        seoRes,
        permRes,
        zonesRes,
        usersRes,
        auditRes,
      ] = await Promise.all([
        adminApi.getSettings<Record<string, unknown>>("store").catch(() => null),
        adminApi.getSettings<Record<string, unknown>>("contact").catch(() => null),
        adminApi.getSettings<Record<string, unknown>>("smtp").catch(() => null),
        adminApi.getSettings<Record<string, unknown>>("notifications").catch(() => null),
        adminApi.getSettings<Record<string, unknown>>("seo").catch(() => null),
        adminApi.getPermissions().catch(() => null),
        adminApi.listDeliveryZones().catch(() => null),
        adminApi.listUsers().catch(() => null),
        adminApi.listAuditLogs({ limit: 50 }).catch(() => null),
      ]);

      const storeUnwrapped = unwrapSection(storeRes);
      const contactUnwrapped = unwrapSection(contactRes);
      const smtpUnwrapped = unwrapSection(smtpRes);
      const notifUnwrapped = unwrapSection(notifRes);
      const seoUnwrapped = unwrapSection(seoRes);
      const permEtag =
        permRes?.etag ??
        (typeof (permRes?.data as Record<string, unknown> | undefined)?.["version"] === "number"
          ? String((permRes?.data as Record<string, unknown>)["version"])
          : null);

      setEtags({
        store: storeUnwrapped.etag,
        contact: contactUnwrapped.etag,
        smtp: smtpUnwrapped.etag,
        notifications: notifUnwrapped.etag,
        seo: seoUnwrapped.etag,
        permissions: permEtag,
      });

      const nextUserVersions: Record<string, number> = {};
      const mappedUsers: AdminUser[] | null = usersRes?.data
        ? (usersRes.data as Record<string, unknown>[]).map((u) => {
            const id = String(u["id"] || "");
            if (typeof u["version"] === "number") nextUserVersions[id] = u["version"];
            const br = branches.find((b) => b.id === u["branchId"]);
            return {
              id,
              name: String(u["name"] || ""),
              email: String(u["email"] || ""),
              role: (u["role"] || "orders") as RoleKey,
              branch: br ? br.name : u["branchId"] ? String(u["branchId"]) : "كل الفروع",
              active: u["isActive"] !== false && u["active"] !== false,
            };
          })
        : null;
      if (mappedUsers) setUserVersions(nextUserVersions);

      const nextZoneVersions: Record<string, number> = {};
      const mappedZones: DeliveryZone[] | null = zonesRes?.data
        ? (zonesRes.data as Record<string, unknown>[]).map((z) => {
            const id = String(z["id"] || "");
            if (typeof z["version"] === "number") nextZoneVersions[id] = z["version"];
            return {
              id,
              city: String(z["city"] || ""),
              district: String(z["district"] || ""),
              deliveryCost:
                typeof z["deliveryCostMinor"] === "number"
                  ? fromMinor(z["deliveryCostMinor"])
                  : Number(z["deliveryCost"] ?? 0),
              active: z["isActive"] !== false && z["active"] !== false,
            };
          })
        : null;
      if (mappedZones) setZoneVersions(nextZoneVersions);

      if (auditRes?.data) {
        setApiAudit(
          (auditRes.data as Record<string, unknown>[]).map((a) => ({
            action: String(a["action"] || a["event"] || ""),
            by: String(a["actorName"] || a["actorEmail"] || a["by"] || "النظام"),
            at: String(a["createdAt"] || a["at"] || new Date().toISOString()),
          })),
        );
        const meta = (auditRes.meta ?? {}) as { total?: number; totalPages?: number };
        setAuditTotal(Number(meta.total ?? auditRes.data.length));
        setAuditTotalPages(Math.max(1, Number(meta.totalPages ?? 1)));
      }

      const storeVal = storeUnwrapped.value;
      const mappedStore = storeVal
        ? {
            ...settings.store,
            ...(storeVal as Partial<typeof settings.store>),
            ...(typeof storeVal["deliveryFeeMinor"] === "number"
              ? { deliveryFee: fromMinor(storeVal["deliveryFeeMinor"]) }
              : {}),
            ...(typeof storeVal["freeDeliveryAboveMinor"] === "number"
              ? { freeDeliveryAbove: fromMinor(storeVal["freeDeliveryAboveMinor"]) }
              : {}),
            ...(typeof storeVal["minOrderAmountMinor"] === "number"
              ? { minOrderAmount: fromMinor(storeVal["minOrderAmountMinor"]) }
              : {}),
          }
        : undefined;

      setSettings({
        ...settings,
        ...(mappedStore ? { store: mappedStore } : {}),
        ...(contactUnwrapped.value ? { contact: { ...settings.contact, ...(contactUnwrapped.value as Partial<typeof settings.contact>) } } : {}),
        ...(smtpUnwrapped.value ? { smtp: { ...settings.smtp, ...(smtpUnwrapped.value as Partial<typeof settings.smtp>) } } : {}),
        ...(notifUnwrapped.value ? { notifications: { ...settings.notifications, ...(notifUnwrapped.value as Partial<typeof settings.notifications>) } } : {}),
        ...(seoUnwrapped.value ? { seo: { ...settings.seo, ...(seoUnwrapped.value as Partial<typeof settings.seo>) } } : {}),
        ...(permRes?.data?.matrix ? { permissions: permRes.data.matrix as Record<RoleKey, PermissionModule[]> } : {}),
        ...(mappedUsers && mappedUsers.length ? { users: mappedUsers } : {}),
        ...(mappedZones && mappedZones.length ? { deliveryZones: mappedZones } : {}),
      });
    } catch {
      // Offline fallback
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void loadBackendSettings();
    const handler = () => void loadBackendSettings();
    window.addEventListener("abutaha-staff-ready", handler);
    const unsubWs = onWsInvalidate(["settings", "delivery-zones", "users", "permissions"], () => {
      if (getAccessToken("staff")) void loadBackendSettings();
    });
    return () => {
      window.removeEventListener("abutaha-staff-ready", handler);
      unsubWs();
    };
  }, [loadBackendSettings]);

  const tabs: { id: TabId; label: string; icon: typeof ShieldCheck }[] = [
    { id: "permissions", label: "المستخدمون والصلاحيات", icon: ShieldCheck },
    { id: "store", label: "إعدادات المتجر", icon: Store },
    { id: "delivery", label: "مناطق التوصيل", icon: MapPin },
    { id: "contact", label: "التواصل والموقع", icon: Globe },
    { id: "smtp", label: "البريد (SMTP)", icon: Mail },
    { id: "notifications", label: "الإشعارات و SEO / GEO / AEO", icon: Bell },
    { id: "security", label: "أمان الحساب والجلسات", icon: KeyRound },
    { id: "audit", label: "سجل العمليات", icon: History },
  ];

  const togglePerm = async (role: RoleKey, mod: PermissionModule) => {
    if (role === "gm") return; // Prevent locking out General Manager
    const current = settings.permissions[role];
    const next = current.includes(mod) ? current.filter((m) => m !== mod) : [...current, mod];
    const nextMatrix = { ...settings.permissions, [role]: next };
    setSettings({ ...settings, permissions: nextMatrix });
    if (getAccessToken("staff")) {
      try {
        const res = await adminApi.savePermissions(nextMatrix as unknown as Record<RoleKey, never[]>, etags["permissions"] ?? undefined);
        setEtags((prev) => ({ ...prev, permissions: res.etag ?? prev["permissions"] ?? null }));
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر حفظ الصلاحيات");
          void loadBackendSettings();
          return;
        }
      }
    }
    toast.success("تم تحديث الصلاحيات");
  };

  const addUser = async (e: FormEvent) => {
    e.preventDefault();
    const name = newUser.name.trim();
    const email = newUser.email.trim().toLowerCase();
    const password = newUser.password;
    if (!name || !email) {
      toast.error("أدخل اسم المستخدم والبريد الإلكتروني");
      return;
    }
    if (!getAccessToken("staff") && password.length < 6) {
      toast.error("كلمة المرور يجب أن تكون 6 أحرف على الأقل");
      return;
    }
    if (settings.users.some((u) => u.email.toLowerCase() === email)) {
      toast.error("هذا البريد الإلكتروني مسجل بالفعل");
      return;
    }
    if (getAccessToken("staff")) {
      try {
        const br = branches.find((b) => b.name === newUser.branch);
        await adminApi.createUser({
          name,
          email,
          role: newUser.role,
          branchId: br ? br.id : null,
        });
        await loadBackendSettings();
        setNewUser({ name: "", email: "", password: "", role: "orders", branch: "كل الفروع" });
        toast.success(`تمت دعوة المستخدم ${name} وإرسال رابط تعيين كلمة المرور إلى بريده`);
        return;
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر إضافة المستخدم");
          return;
        }
        if (!isNetworkError(err)) {
          toast.error("تعذر إضافة المستخدم");
          return;
        }
      }
    }
    const created: AdminUser = {
      id: `u-${crypto.randomUUID().slice(0, 6)}`,
      name,
      email,
      password,
      role: newUser.role,
      branch: newUser.branch,
      active: true,
    };
    setSettings({ ...settings, users: [...settings.users, created] });
    setNewUser({ name: "", email: "", password: "", role: "orders", branch: "كل الفروع" });
    toast.success(`تمت إضافة المستخدم ${name}`);
  };

  const updateUser = async (id: string, patch: Partial<AdminUser>) => {
    setSettings({
      ...settings,
      users: settings.users.map((u) => (u.id === id ? { ...u, ...patch } : u)),
    });
    if (getAccessToken("staff")) {
      try {
        const br = patch.branch ? branches.find((b) => b.name === patch.branch) : undefined;
        await adminApi.updateUser(
          id,
          {
            ...(patch.role ? { role: patch.role } : {}),
            ...(patch.active !== undefined ? { active: patch.active } : {}),
            ...(patch.branch ? { branchId: br ? br.id : null } : {}),
          },
          userVersions[id] !== undefined ? String(userVersions[id]) : undefined,
        );
        await loadBackendSettings();
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر تحديث المستخدم");
          await loadBackendSettings();
          return;
        }
      }
    }
    toast.success("تم تحديث بيانات المستخدم");
  };

  const removeUser = async (id: string) => {
    const target = settings.users.find((u) => u.id === id);
    if (!target) return;
    if (target.role === "gm" && settings.users.filter((u) => u.role === "gm").length <= 1) {
      toast.error("لا يمكن حذف آخر مدير عام");
      return;
    }
    if (getAccessToken("staff")) {
      try {
        await adminApi.updateUser(
          id,
          { active: false },
          userVersions[id] !== undefined ? String(userVersions[id]) : undefined,
        );
        await loadBackendSettings();
        toast.success(`تم حذف ${target.name}`);
        return;
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر حذف المستخدم");
          return;
        }
      }
    }
    setSettings({ ...settings, users: settings.users.filter((u) => u.id !== id) });
    toast.success(`تم حذف ${target.name}`);
  };

  const addZone = async (e: FormEvent) => {
    e.preventDefault();
    const city = newZone.city.trim();
    const district = newZone.district.trim();
    const deliveryCost = Number(newZone.deliveryCost);
    if (!city || !district) {
      toast.error("أدخل اسم المدينة والحي / المنطقة");
      return;
    }
    if (!Number.isFinite(deliveryCost) || deliveryCost < 0) {
      toast.error("أدخل تكلفة توصيل صحيحة");
      return;
    }
    if (settings.deliveryZones.some((z) => z.city === city && z.district === district)) {
      toast.error("هذه المنطقة مسجلة بالفعل");
      return;
    }
    if (getAccessToken("staff")) {
      try {
        await adminApi.createDeliveryZone({
          city,
          district,
          deliveryCostMinor: toMinor(deliveryCost),
          active: true,
        });
        await loadBackendSettings();
        setNewZone({ city, district: "", deliveryCost: settings.store.deliveryFee });
        toast.success(`تمت إضافة منطقة ${city} — ${district}`);
        return;
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر إضافة منطقة التوصيل");
          return;
        }
      }
    }
    const created: DeliveryZone = {
      id: `dz-${crypto.randomUUID().slice(0, 6)}`,
      city,
      district,
      deliveryCost,
      active: true,
    };
    setSettings({ ...settings, deliveryZones: [...settings.deliveryZones, created] });
    setNewZone({ city, district: "", deliveryCost: settings.store.deliveryFee });
    toast.success(`تمت إضافة منطقة ${city} — ${district}`);
  };

  const updateZone = async (id: string, patch: Partial<DeliveryZone>) => {
    setSettings({
      ...settings,
      deliveryZones: settings.deliveryZones.map((z) => (z.id === id ? { ...z, ...patch } : z)),
    });
    if (getAccessToken("staff")) {
      try {
        await adminApi.updateDeliveryZone(
          id,
          {
            ...(patch.city !== undefined ? { city: patch.city } : {}),
            ...(patch.district !== undefined ? { district: patch.district } : {}),
            ...(patch.deliveryCost !== undefined ? { deliveryCostMinor: toMinor(patch.deliveryCost) } : {}),
            ...(patch.active !== undefined ? { active: patch.active } : {}),
          },
          zoneVersions[id] !== undefined ? String(zoneVersions[id]) : undefined,
        );
        await loadBackendSettings();
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر تحديث منطقة التوصيل");
          await loadBackendSettings();
        }
      }
    }
  };

  const removeZone = async (id: string) => {
    const target = settings.deliveryZones.find((z) => z.id === id);
    if (!target) return;
    if (getAccessToken("staff")) {
      try {
        await adminApi.deleteDeliveryZone(id);
        await loadBackendSettings();
        toast.success(`تم حذف منطقة ${target.city} — ${target.district}`);
        return;
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر حذف المنطقة");
          return;
        }
      }
    }
    setSettings({ ...settings, deliveryZones: settings.deliveryZones.filter((z) => z.id !== id) });
    toast.success(`تم حذف منطقة ${target.city} — ${target.district}`);
  };

  const handleImportZones = async (file: File | undefined) => {
    if (!file) return;
    setZoneImporting(true);
    try {
      if (getAccessToken("staff")) {
        try {
          const res = await adminApi.importExcel("delivery-zones", file);
          await loadBackendSettings();
          const imported = Number(res.created ?? res.imported ?? 0);
          const updated = Number(res.updated ?? 0);
          const errs = Array.isArray(res.errors) ? res.errors : [];
          if (errs.length > 0) {
            const firstMsg = errs[0]?.messageAr || errs[0]?.message || "خطأ في الصف";
            toast.warning(`تمت إضافة ${imported} وتحديث ${updated} مع ${errs.length} أخطاء (${firstMsg})`);
          } else if (imported + updated > 0) {
            toast.success(`تم استيراد ${imported} منطقة جديدة وتحديث ${updated} منطقة`);
          } else {
            toast.info("لا توجد مناطق صالحة للاستيراد");
          }
          return;
        } catch (err) {
          if (err instanceof ApiProblemError) {
            const firstErr = err.errors?.[0]?.messageAr;
            toast.error(firstErr ? `${err.messageAr}: ${firstErr}` : err.messageAr || "تعذر استيراد مناطق التوصيل");
            return;
          }
          if (!isNetworkError(err)) throw err;
        }
      }

      const { zones, errors } = await importDeliveryZonesFromExcelFile(file);
      const merged = [...settings.deliveryZones];
      let added = 0;
      let updated = 0;
      for (const z of zones) {
        const idx = merged.findIndex((m) => m.city === z.city && m.district === z.district);
        if (idx >= 0) {
          merged[idx] = { ...merged[idx]!, deliveryCost: z.deliveryCost, active: z.active };
          updated++;
        } else {
          merged.push(z);
          added++;
        }
      }
      if (added + updated > 0) {
        setSettings({ ...settings, deliveryZones: merged });
      }
      if (errors.length > 0) {
        toast.warning(`تمت إضافة ${added} وتحديث ${updated} مع ${errors.length} أخطاء (مثال: صف ${errors[0]!.row}: ${errors[0]!.message})`);
      } else if (added + updated > 0) {
        toast.success(`تم استيراد ${added} منطقة جديدة وتحديث ${updated} منطقة`);
      } else {
        toast.info("لا توجد مناطق صالحة للاستيراد");
      }
    } catch {
      toast.error("تعذر قراءة ملف Excel. تأكد من استخدام القالب الصحيح.");
    } finally {
      setZoneImporting(false);
      if (zoneFileRef.current) zoneFileRef.current.value = "";
    }
  };

  const zoneCities = Array.from(new Set(settings.deliveryZones.map((z) => z.city).filter(Boolean)));
  const filteredZones = settings.deliveryZones.filter((z) => {
    if (zoneCity !== "all" && z.city !== zoneCity) return false;
    if (zoneQuery) {
      const term = zoneQuery.trim().toLowerCase();
      if (!z.city.toLowerCase().includes(term) && !z.district.toLowerCase().includes(term)) return false;
    }
    return true;
  });

  const isRemoteAudit = Boolean(getAccessToken("staff")) && apiAudit.length > 0;
  const effectiveAudit = isRemoteAudit ? apiAudit : audit;
  const filteredAudit = isRemoteAudit
    ? effectiveAudit
    : effectiveAudit.filter(
        (a) =>
          !auditQuery ||
          a.action.toLowerCase().includes(auditQuery.trim().toLowerCase()) ||
          a.by.toLowerCase().includes(auditQuery.trim().toLowerCase()),
      );
  const effectiveAuditTotalPages = isRemoteAudit ? auditTotalPages : Math.max(1, Math.ceil(filteredAudit.length / 20));
  const effectiveAuditTotal = isRemoteAudit ? auditTotal : filteredAudit.length;
  const pagedAudit = isRemoteAudit ? filteredAudit : filteredAudit.slice((auditPage - 1) * 20, auditPage * 20);

  const branchOptions = ["كل الفروع", ...branches.map((b) => b.name)];

  return (
    <>
      <PageHead title="الإعدادات">
        <Button
          type="button"
          variant="outline"
          className="h-10 rounded-xl"
          onClick={() => {
            resetAll();
            toast.success("تمت استعادة الإعدادات الافتراضية");
          }}
        >
          <RotateCcw className="h-4 w-4" />
          استعادة الافتراضي
        </Button>
      </PageHead>

      <p className="mb-4 text-sm text-muted-foreground">
        تُحفظ هذه الإعدادات محلياً في المتصفح (<code className="rounded bg-muted px-1.5 py-0.5 text-xs">abutaha-settings-v1</code>) وجاهزة للربط بخادم خلفي مستقبلاً.
      </p>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="أقسام الإعدادات"
        className="mb-5 flex flex-wrap gap-2 rounded-2xl border border-border bg-card p-2 shadow-card"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-colors",
              tab === t.id ? "bg-gold-grad text-brown-deep shadow-gold" : "text-foreground/80 hover:bg-secondary",
            )}
          >
            <t.icon className="h-4 w-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Users & Permissions */}
      {tab === "permissions" && (
        <div className="space-y-5">
          <Panel title="مصفوفة الصلاحيات حسب الدور">
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th>القسم / الوحدة</th>
                    {roleKeys.map((r) => (
                      <th key={r} className="text-center">{roleLabels[r]}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {permissionModules.map((mod) => (
                    <tr key={mod.key}>
                      <td className="font-bold">{mod.label}</td>
                      {roleKeys.map((r) => {
                        const checked = settings.permissions[r].includes(mod.key);
                        return (
                          <td key={r} className="text-center">
                            <input
                              type="checkbox"
                              aria-label={`${roleLabels[r]} - ${mod.label}`}
                              className="h-4 w-4 cursor-pointer accent-gold disabled:cursor-not-allowed disabled:opacity-60"
                              checked={checked}
                              disabled={r === "gm"}
                              onChange={() => togglePerm(r, mod.key)}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              يمتلك <b>{roleLabels.gm}</b> صلاحية الوصول الكامل دائماً لمنع فقدان إدارة النظام.
            </p>
          </Panel>

          <Panel title="إدارة المستخدمين">
            <form onSubmit={addUser} className="mb-5 grid gap-3 rounded-xl border border-border bg-secondary/40 p-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1 text-xs font-bold">
                <span>الاسم</span>
                <input
                  value={newUser.name}
                  onChange={(e) => setNewUser((u) => ({ ...u, name: e.target.value }))}
                  placeholder="مثال: محمد سالم"
                  className={`${inputCls} h-10 w-full rounded-xl bg-card`}
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                <span>البريد الإلكتروني</span>
                <input
                  type="email"
                  dir="ltr"
                  value={newUser.email}
                  onChange={(e) => setNewUser((u) => ({ ...u, email: e.target.value }))}
                  placeholder="user@abutaha.com"
                  className={`${inputCls} h-10 w-full rounded-xl bg-card text-right`}
                />
              </label>
              <label className="grid gap-1 text-xs font-bold">
                <span>كلمة المرور</span>
                <div className="relative">
                  <input
                    dir="ltr"
                    type={showNewUserPass ? "text" : "password"}
                    autoComplete="new-password"
                    value={newUser.password}
                    onChange={(e) => setNewUser((u) => ({ ...u, password: e.target.value }))}
                    placeholder="6 أحرف على الأقل"
                    className={`${inputCls} h-10 w-full rounded-xl bg-card pl-10 text-right`}
                  />
                  <button
                    type="button"
                    aria-label={showNewUserPass ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                    onClick={() => setShowNewUserPass((v) => !v)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showNewUserPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>
              <label className="grid gap-1 text-xs font-bold">
                <span>الدور</span>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser((u) => ({ ...u, role: e.target.value as RoleKey }))}
                  className={`${inputCls} h-10 w-full rounded-xl bg-card`}
                >
                  {roleKeys.map((r) => (
                    <option key={r} value={r}>{roleLabels[r]}</option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-bold">
                <span>الفرع</span>
                <select
                  value={newUser.branch}
                  onChange={(e) => setNewUser((u) => ({ ...u, branch: e.target.value }))}
                  className={`${inputCls} h-10 w-full rounded-xl bg-card`}
                >
                  {branchOptions.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </label>
              <div className="flex items-end">
                <Button type="submit" variant="gold" className="h-10 w-full rounded-xl">
                  <Plus className="h-4 w-4" /> إضافة مستخدم
                </Button>
              </div>
            </form>

            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th>الاسم</th>
                    <th>البريد</th>
                    <th>الدور</th>
                    <th>الفرع</th>
                    <th>الحالة</th>
                    <th>إجراءات</th>
                  </tr>
                </thead>
                <tbody>
                  {settings.users.map((u) => (
                    <tr key={u.id}>
                      <td className="font-bold">{u.name}</td>
                      <td dir="ltr" className="text-right text-sm">{u.email}</td>
                      <td>
                        <select
                          aria-label={`دور ${u.name}`}
                          value={u.role}
                          onChange={(e) => updateUser(u.id, { role: e.target.value as RoleKey })}
                          className={`${inputCls} h-9 rounded-lg text-xs`}
                        >
                          {roleKeys.map((r) => (
                            <option key={r} value={r}>{roleLabels[r]}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          aria-label={`فرع ${u.name}`}
                          value={u.branch}
                          onChange={(e) => updateUser(u.id, { branch: e.target.value })}
                          className={`${inputCls} h-9 rounded-lg text-xs`}
                        >
                          {branchOptions.map((b) => (
                            <option key={b} value={b}>{b}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Switch
                            dir="ltr"
                            aria-label={`تفعيل ${u.name}`}
                            checked={u.active}
                            onCheckedChange={(active) => updateUser(u.id, { active })}
                          />
                          <span className={`text-xs font-bold ${u.active ? "text-success" : "text-muted-foreground"}`}>
                            {u.active ? "نشط" : "معطّل"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-1">
                          {getAccessToken("staff") && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-9 w-9 text-gold"
                              title="إرسال رابط تعيين كلمة المرور"
                              aria-label={`إعادة تعيين كلمة مرور ${u.name}`}
                              onClick={async () => {
                                try {
                                  await adminApi.resetUserPassword(u.id);
                                  toast.success(`تم إرسال رابط تعيين كلمة المرور إلى ${u.email}`);
                                } catch (err) {
                                  toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر إرسال الرابط");
                                }
                              }}
                            >
                              <KeyRound className="h-4 w-4" />
                            </Button>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-9 w-9 text-destructive"
                            aria-label={`حذف ${u.name}`}
                            onClick={() => removeUser(u.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      )}

      {/* Tab 2: Store & Checkout */}
      {tab === "store" && (
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (getAccessToken("staff")) {
              try {
                const payload = {
                  storeName: settings.store.storeName,
                  currencyLabel: settings.store.currencyLabel,
                  currencyCode: settings.store.currencyCode,
                  deliveryFeeMinor: toMinor(settings.store.deliveryFee),
                  freeDeliveryAboveMinor: toMinor(settings.store.freeDeliveryAbove),
                  minOrderAmountMinor: toMinor(settings.store.minOrderAmount),
                  taxPercent: settings.store.taxPercent,
                  orderPrefix: settings.store.orderPrefix,
                  acceptOrders: settings.store.acceptOrders,
                  maintenanceMode: settings.store.maintenanceMode,
                  payments: settings.store.payments,
                };
                const res = await adminApi.saveSettings("store", payload, etags["store"] ?? undefined);
                setEtags((prev) => ({ ...prev, store: res.etag ?? prev["store"] ?? null }));
              } catch (err) {
                if (err instanceof ApiProblemError) {
                  toast.error(err.messageAr || "تعذر حفظ إعدادات المتجر");
                  return;
                }
              }
            }
            toast.success("تم حفظ إعدادات المتجر");
          }}
        >
          <Panel title="الإعدادات العامة والأسعار">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1 text-sm font-bold">
                <span>اسم المتجر</span>
                <input
                  value={settings.store.storeName}
                  onChange={(e) => setSettings({ ...settings, store: { ...settings.store, storeName: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>رمز العملة</span>
                <input
                  value={settings.store.currencyLabel}
                  onChange={(e) => setSettings({ ...settings, store: { ...settings.store, currencyLabel: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>كود العملة (ISO)</span>
                <input
                  dir="ltr"
                  value={settings.store.currencyCode}
                  onChange={(e) => setSettings({ ...settings, store: { ...settings.store, currencyCode: e.target.value.toUpperCase() } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>رسوم التوصيل الافتراضية ({settings.store.currencyLabel})</span>
                <input
                  type="number"
                  min={0}
                  value={settings.store.deliveryFee}
                  onChange={(e) => setSettings({ ...settings, store: { ...settings.store, deliveryFee: Number(e.target.value) } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>توصيل مجاني فوق ({settings.store.currencyLabel})</span>
                <input
                  type="number"
                  min={0}
                  value={settings.store.freeDeliveryAbove}
                  onChange={(e) => setSettings({ ...settings, store: { ...settings.store, freeDeliveryAbove: Number(e.target.value) } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>الحد الأدنى للطلب ({settings.store.currencyLabel})</span>
                <input
                  type="number"
                  min={0}
                  value={settings.store.minOrderAmount}
                  onChange={(e) => setSettings({ ...settings, store: { ...settings.store, minOrderAmount: Number(e.target.value) } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>نسبة الضريبة (%)</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={settings.store.taxPercent}
                  onChange={(e) => setSettings({ ...settings, store: { ...settings.store, taxPercent: Number(e.target.value) } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>بادئة رقم الطلب</span>
                <input
                  dir="ltr"
                  value={settings.store.orderPrefix}
                  onChange={(e) => setSettings({ ...settings, store: { ...settings.store, orderPrefix: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
            </div>
          </Panel>

          <div className="grid gap-5 lg:grid-cols-2">
            <Panel title="حالة المتجر">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <b className="block text-sm">استقبال الطلبات أونلاين</b>
                    <span className="text-xs text-muted-foreground">إتاحة إتمام الطلب عبر الموقع</span>
                  </div>
                  <Switch
                    dir="ltr"
                    checked={settings.store.acceptOrders}
                    onCheckedChange={(acceptOrders) => setSettings({ ...settings, store: { ...settings.store, acceptOrders } })}
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <b className="block text-sm">وضع الصيانة</b>
                    <span className="text-xs text-muted-foreground">إيقاف المتجر مؤقتاً أثناء التحديثات</span>
                  </div>
                  <Switch
                    dir="ltr"
                    checked={settings.store.maintenanceMode}
                    onCheckedChange={(maintenanceMode) => setSettings({ ...settings, store: { ...settings.store, maintenanceMode } })}
                  />
                </div>
              </div>
            </Panel>

            <Panel title="طرق الدفع المفعّلة">
              <div className="space-y-4">
                {([
                  ["cod", "الدفع عند الاستلام"],
                  ["card", "البطاقة البنكية"],
                  ["wallet", "المحفظة الإلكترونية"],
                ] as const).map(([k, label]) => (
                  <div key={k} className="flex items-center justify-between gap-3">
                    <b className="text-sm">{label}</b>
                    <Switch
                      dir="ltr"
                      checked={settings.store.payments[k]}
                      onCheckedChange={(val) =>
                        setSettings({
                          ...settings,
                          store: {
                            ...settings.store,
                            payments: { ...settings.store.payments, [k]: val },
                          },
                        })
                      }
                    />
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <Button type="submit" variant="gold" className="h-11 px-8">
            <Save className="h-4 w-4" /> حفظ إعدادات المتجر
          </Button>
        </form>
      )}

      {/* Tab: Delivery Zones */}
      {tab === "delivery" && (
        <Panel title={`مناطق التوصيل (${settings.deliveryZones.length})`}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-xl"
              onClick={async () => {
                if (getAccessToken("staff")) {
                  try {
                    const blob = await adminApi.downloadTemplate("delivery-zones");
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "abutaha-delivery-zones-template.xlsx";
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success("تم تنزيل قالب مناطق التوصيل");
                    return;
                  } catch {
                    // Fall through to local template
                  }
                }
                downloadDeliveryZonesTemplate();
                toast.success("تم تنزيل قالب مناطق التوصيل");
              }}
            >
              <FileSpreadsheet className="h-4 w-4 text-gold" />
              قالب Excel
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-xl"
              onClick={async () => {
                if (getAccessToken("staff")) {
                  try {
                    const blob = await adminApi.exportExcel("delivery-zones");
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `abutaha-delivery-zones-${new Date().toISOString().slice(0, 10)}.xlsx`;
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success("تم تصدير مناطق التوصيل إلى Excel");
                    return;
                  } catch {
                    // Fall through to local export
                  }
                }
                exportDeliveryZonesToExcel(filteredZones);
                toast.success(`تم تصدير ${filteredZones.length} منطقة إلى Excel`);
              }}
            >
              <Download className="h-4 w-4 text-brown" />
              تصدير Excel ({filteredZones.length})
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-10 rounded-xl"
              disabled={zoneImporting}
              onClick={() => zoneFileRef.current?.click()}
            >
              <Upload className="h-4 w-4 text-success" />
              {zoneImporting ? "جارٍ الاستيراد..." : "استيراد Excel"}
            </Button>
            <input
              ref={zoneFileRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              aria-label="استيراد ملف Excel لمناطق التوصيل"
              onChange={(e) => handleImportZones(e.target.files?.[0])}
            />
          </div>

          <form
            onSubmit={addZone}
            className="mb-5 grid gap-3 rounded-xl border border-border bg-secondary/40 p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_160px_auto] lg:items-end"
          >
            <label className="grid gap-1 text-xs font-bold">
              <span>اسم المدينة / المحافظة</span>
              <input
                value={newZone.city}
                onChange={(e) => setNewZone((z) => ({ ...z, city: e.target.value }))}
                placeholder="مثال: القاهرة"
                className={`${inputCls} h-10 w-full rounded-xl bg-card`}
              />
            </label>
            <label className="grid gap-1 text-xs font-bold">
              <span>الحي / المنطقة</span>
              <input
                value={newZone.district}
                onChange={(e) => setNewZone((z) => ({ ...z, district: e.target.value }))}
                placeholder="مثال: المعادي"
                className={`${inputCls} h-10 w-full rounded-xl bg-card`}
              />
            </label>
            <label className="grid gap-1 text-xs font-bold">
              <span>تكلفة التوصيل ({settings.store.currencyLabel})</span>
              <input
                type="number"
                min={0}
                step="any"
                value={newZone.deliveryCost}
                onChange={(e) => setNewZone((z) => ({ ...z, deliveryCost: Number(e.target.value) }))}
                className={`${inputCls} h-10 w-full rounded-xl bg-card`}
              />
            </label>
            <Button type="submit" variant="gold" className="h-10 rounded-xl">
              <Plus className="h-4 w-4" /> إضافة منطقة
            </Button>
          </form>

          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <input
                aria-label="بحث مناطق التوصيل"
                value={zoneQuery}
                onChange={(e) => setZoneQuery(e.target.value)}
                placeholder="بحث باسم المدينة أو الحي..."
                className={`${inputCls} w-full rounded-xl pl-10`}
              />
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
            <select
              aria-label="تصفية حسب المدينة"
              value={zoneCity}
              onChange={(e) => setZoneCity(e.target.value)}
              className={`${inputCls} rounded-xl`}
            >
              <option value="all">كل المدن</option>
              {zoneCities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {(zoneQuery || zoneCity !== "all") && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-10 rounded-xl"
                onClick={() => { setZoneQuery(""); setZoneCity("all"); }}
              >
                <RotateCcw className="h-4 w-4" /> مسح
              </Button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>المدينة</th>
                  <th>الحي / المنطقة</th>
                  <th>تكلفة التوصيل ({settings.store.currencyLabel})</th>
                  <th>الحالة</th>
                  <th>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredZones.map((z) => (
                  <tr key={z.id}>
                    <td>
                      <input
                        aria-label={`مدينة ${z.district}`}
                        value={z.city}
                        onChange={(e) => updateZone(z.id, { city: e.target.value })}
                        className={`${inputCls} h-9 w-36 rounded-lg font-bold`}
                      />
                    </td>
                    <td>
                      <input
                        aria-label={`منطقة ${z.district}`}
                        value={z.district}
                        onChange={(e) => updateZone(z.id, { district: e.target.value })}
                        className={`${inputCls} h-9 w-44 rounded-lg`}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        aria-label={`تكلفة توصيل ${z.district}`}
                        value={z.deliveryCost}
                        onChange={(e) => updateZone(z.id, { deliveryCost: Number(e.target.value) })}
                        className={`${inputCls} h-9 w-24 rounded-lg font-bold`}
                      />
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        <Switch
                          dir="ltr"
                          aria-label={`تفعيل منطقة ${z.district}`}
                          checked={z.active}
                          onCheckedChange={(active) => updateZone(z.id, { active })}
                        />
                        <span className={`text-xs font-bold ${z.active ? "text-success" : "text-muted-foreground"}`}>
                          {z.active ? "مفعّلة" : "معطّلة"}
                        </span>
                      </div>
                    </td>
                    <td>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-9 w-9 text-destructive"
                        aria-label={`حذف منطقة ${z.district}`}
                        onClick={() => removeZone(z.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!filteredZones.length && (
              <p className="p-8 text-center text-sm text-muted-foreground">لا توجد مناطق توصيل مطابقة</p>
            )}
          </div>
        </Panel>
      )}

      {/* Tab 3: Website Contact & Social */}
      {tab === "contact" && (
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (getAccessToken("staff")) {
              try {
                const res = await adminApi.saveSettings("contact", settings.contact, etags["contact"] ?? undefined);
                setEtags((prev) => ({ ...prev, contact: res.etag ?? prev["contact"] ?? null }));
              } catch (err) {
                if (err instanceof ApiProblemError) {
                  toast.error(err.messageAr || "تعذر حفظ بيانات التواصل");
                  return;
                }
              }
            }
            toast.success("تم حفظ بيانات التواصل والموقع");
          }}
        >
          <Panel title="بيانات التواصل الرئيسية">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-bold">
                <span>رقم الهاتف</span>
                <input
                  dir="ltr"
                  value={settings.contact.phone}
                  onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, phone: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>رقم واتساب (بصيغة دولية بدون +)</span>
                <input
                  dir="ltr"
                  value={settings.contact.whatsapp}
                  onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, whatsapp: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>البريد الإلكتروني</span>
                <input
                  type="email"
                  dir="ltr"
                  value={settings.contact.email}
                  onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, email: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>رابط الموقع</span>
                <input
                  dir="ltr"
                  value={settings.contact.web}
                  onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, web: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>مواعيد العمل</span>
                <input
                  value={settings.contact.workingHours}
                  onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, workingHours: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>رابط الخريطة</span>
                <input
                  type="url"
                  dir="ltr"
                  value={settings.contact.mapUrl}
                  onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, mapUrl: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold sm:col-span-2">
                <span>العنوان الرئيسي</span>
                <input
                  value={settings.contact.address}
                  onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, address: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
            </div>
          </Panel>

          <Panel title="روابط التواصل الاجتماعي">
            <div className="grid gap-4 sm:grid-cols-2">
              {([
                ["facebook", "فيسبوك (Facebook)", "https://facebook.com/..."],
                ["instagram", "إنستجرام (Instagram)", "https://instagram.com/..."],
                ["twitter", "إكس / تويتر (X)", "https://x.com/..."],
                ["tiktok", "تيك توك (TikTok)", "https://tiktok.com/@..."],
              ] as const).map(([key, label, placeholder]) => (
                <label key={key} className="grid gap-1 text-sm font-bold">
                  <span>{label}</span>
                  <input
                    type="url"
                    dir="ltr"
                    placeholder={placeholder}
                    value={settings.contact[key]}
                    onChange={(e) => setSettings({ ...settings, contact: { ...settings.contact, [key]: e.target.value } })}
                    className={`${inputCls} w-full rounded-xl text-right`}
                  />
                </label>
              ))}
            </div>
          </Panel>

          <Button type="submit" variant="gold" className="h-11 px-8">
            <Save className="h-4 w-4" /> حفظ بيانات التواصل
          </Button>
        </form>
      )}

      {/* Tab 4: SMTP */}
      {tab === "smtp" && (
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (getAccessToken("staff")) {
              try {
                const res = await adminApi.saveSettings("smtp", settings.smtp, etags["smtp"] ?? undefined);
                setEtags((prev) => ({ ...prev, smtp: res.etag ?? prev["smtp"] ?? null }));
                toast.success("تم حفظ إعدادات SMTP");
                return;
              } catch (err) {
                if (err instanceof ApiProblemError) {
                  toast.error(err.messageAr || "تعذر حفظ إعدادات SMTP");
                  return;
                }
              }
            }
            toast.success("تم حفظ إعدادات SMTP محلياً");
          }}
        >
          <Panel title="إعدادات خادم البريد (SMTP)">
            <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 p-4">
              <div>
                <b className="block text-sm">تفعيل إرسال البريد الإلكتروني</b>
                <span className="text-xs text-muted-foreground">إرسال تأكيدات الطلبات وتنبيهات الإدارة عبر SMTP</span>
              </div>
              <Switch
                dir="ltr"
                checked={settings.smtp.enabled}
                onCheckedChange={(enabled) => setSettings({ ...settings, smtp: { ...settings.smtp, enabled } })}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className="grid gap-1 text-sm font-bold lg:col-span-2">
                <span>خادم SMTP (Host)</span>
                <input
                  dir="ltr"
                  placeholder="smtp.gmail.com"
                  value={settings.smtp.host}
                  onChange={(e) => setSettings({ ...settings, smtp: { ...settings.smtp, host: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>المنفذ (Port)</span>
                <input
                  type="number"
                  dir="ltr"
                  placeholder="587"
                  value={settings.smtp.port}
                  onChange={(e) => setSettings({ ...settings, smtp: { ...settings.smtp, port: Number(e.target.value) } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>التشفير</span>
                <select
                  value={settings.smtp.encryption}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      smtp: { ...settings.smtp, encryption: e.target.value as "tls" | "ssl" | "none" },
                    })
                  }
                  className={`${inputCls} w-full rounded-xl`}
                >
                  <option value="tls">TLS (موصى به — 587)</option>
                  <option value="ssl">SSL (465)</option>
                  <option value="none">بدون تشفير (25)</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>اسم المستخدم</span>
                <input
                  dir="ltr"
                  placeholder="user@domain.com"
                  value={settings.smtp.username}
                  onChange={(e) => setSettings({ ...settings, smtp: { ...settings.smtp, username: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>كلمة المرور / App Password</span>
                <div className="relative">
                  <input
                    dir="ltr"
                    type={showPass ? "text" : "password"}
                    value={settings.smtp.password}
                    onChange={(e) => setSettings({ ...settings, smtp: { ...settings.smtp, password: e.target.value } })}
                    className={`${inputCls} w-full rounded-xl pl-10 text-right`}
                  />
                  <button
                    type="button"
                    aria-label={showPass ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                    onClick={() => setShowPass((v) => !v)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>اسم المرسل (From Name)</span>
                <input
                  value={settings.smtp.fromName}
                  onChange={(e) => setSettings({ ...settings, smtp: { ...settings.smtp, fromName: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>بريد المرسل (From Email)</span>
                <input
                  type="email"
                  dir="ltr"
                  value={settings.smtp.fromEmail}
                  onChange={(e) => setSettings({ ...settings, smtp: { ...settings.smtp, fromEmail: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>بريد الرد (Reply-To)</span>
                <input
                  type="email"
                  dir="ltr"
                  value={settings.smtp.replyTo}
                  onChange={(e) => setSettings({ ...settings, smtp: { ...settings.smtp, replyTo: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
            </div>
            <p className="mt-4 rounded-xl border border-gold/40 bg-secondary/40 p-3 text-xs text-muted-foreground">
              ملاحظة أمنية: هذا التطبيق يعمل حالياً بدون خادم خلفي، لذا تُحفظ بيانات SMTP محلياً في المتصفح لأغراض التهيئة فقط. عند ربط الخادم، انقل كلمة المرور إلى متغيرات البيئة (Environment Variables) على الخادم.
            </p>
          </Panel>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="gold" className="h-11 px-8">
              <Save className="h-4 w-4" /> حفظ إعدادات SMTP
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={testingSmtp}
              className="h-11"
              onClick={async () => {
                if (!settings.smtp.host || !settings.smtp.fromEmail) {
                  toast.error("أكمل بيانات الخادم وبريد المرسل أولاً");
                  return;
                }
                if (getAccessToken("staff")) {
                  setTestingSmtp(true);
                  try {
                    await adminApi.testSmtp();
                    toast.success("تم إرسال رسالة الاختبار عبر SMTP بنجاح");
                  } catch (err) {
                    toast.error(err instanceof ApiProblemError ? err.messageAr : "فشل اختبار إرسال SMTP");
                  } finally {
                    setTestingSmtp(false);
                  }
                  return;
                }
                toast.info("الإعدادات صالحة للحفظ. إرسال البريد الفعلي يتطلب تسجيل الدخول.");
              }}
            >
              <Send className="h-4 w-4" /> {testingSmtp ? "جاري الاختبار..." : "اختبار الإعدادات"}
            </Button>
          </div>
        </form>
      )}

      {/* Tab 5: Notifications & SEO */}
      {tab === "notifications" && (
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (getAccessToken("staff")) {
              try {
                const [nRes, sRes] = await Promise.all([
                  adminApi.saveSettings("notifications", settings.notifications, etags["notifications"] ?? undefined),
                  adminApi.saveSettings("seo", settings.seo, etags["seo"] ?? undefined),
                ]);
                setEtags((prev) => ({
                  ...prev,
                  notifications: nRes.etag ?? prev["notifications"] ?? null,
                  seo: sRes.etag ?? prev["seo"] ?? null,
                }));
              } catch (err) {
                if (err instanceof ApiProblemError) {
                  toast.error(err.messageAr || "تعذر حفظ الإعدادات");
                  return;
                }
              }
            }
            toast.success("تم حفظ إعدادات الإشعارات و SEO");
          }}
        >
          <Panel title="الإشعارات والتنبيهات">
            <div className="grid gap-4 sm:grid-cols-2">
              {([
                ["notifyNewOrder", "إشعار عند وصول طلب جديد"],
                ["notifyLowStock", "تنبيه انخفاض المخزون"],
                ["notifyCustomerEmail", "إرسال تأكيد الطلب للعميل"],
                ["notifyWhatsapp", "تنبيهات واتساب للطلبات"],
              ] as const).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/30 p-3">
                  <b className="text-sm">{label}</b>
                  <Switch
                    dir="ltr"
                    checked={settings.notifications[key]}
                    onCheckedChange={(val) =>
                      setSettings({ ...settings, notifications: { ...settings.notifications, [key]: val } })
                    }
                  />
                </div>
              ))}
              <label className="grid gap-1 text-sm font-bold">
                <span>بريد تنبيهات الإدارة</span>
                <input
                  type="email"
                  dir="ltr"
                  value={settings.notifications.adminAlertEmail}
                  onChange={(e) =>
                    setSettings({ ...settings, notifications: { ...settings.notifications, adminAlertEmail: e.target.value } })
                  }
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>حد تنبيه انخفاض المخزون</span>
                <input
                  type="number"
                  min={0}
                  value={settings.notifications.lowStockThreshold}
                  onChange={(e) =>
                    setSettings({ ...settings, notifications: { ...settings.notifications, lowStockThreshold: Number(e.target.value) } })
                  }
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
            </div>
          </Panel>

          <Panel title="تحسين محركات البحث (SEO) والتحليلات">
            <div className="mb-4 rounded-xl border border-border bg-background p-4" dir="rtl">
              <div className="mb-1 text-[11px] font-bold text-muted-foreground">معاينة نتيجة البحث (Google Preview)</div>
              <div className="text-xs text-success" dir="ltr">{settings.seo.canonicalUrl || "https://www.abutaha.com"}</div>
              <div className="mt-0.5 text-lg font-bold text-primary">{settings.seo.metaTitle || "عنوان الموقع"}</div>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{settings.seo.metaDescription || "وصف الموقع..."}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-bold sm:col-span-2">
                <span className="flex justify-between"><span>عنوان الموقع (Meta Title)</span><span className="text-xs font-normal text-muted-foreground">{settings.seo.metaTitle.length} / 60</span></span>
                <input
                  value={settings.seo.metaTitle}
                  onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, metaTitle: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold sm:col-span-2">
                <span className="flex justify-between"><span>وصف الموقع (Meta Description)</span><span className="text-xs font-normal text-muted-foreground">{settings.seo.metaDescription.length} / 160</span></span>
                <textarea
                  rows={3}
                  value={settings.seo.metaDescription}
                  onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, metaDescription: e.target.value } })}
                  className="rounded-xl border border-border bg-card p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <label className="grid gap-1 text-sm font-bold sm:col-span-2">
                <span>الكلمات المفتاحية</span>
                <input
                  value={settings.seo.keywords}
                  onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, keywords: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>الرابط الأساسي (Canonical URL)</span>
                <input
                  type="url"
                  dir="ltr"
                  placeholder="https://www.abutaha.com"
                  value={settings.seo.canonicalUrl}
                  onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, canonicalUrl: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>فهرسة محركات البحث (Robots)</span>
                <select
                  value={settings.seo.robots}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      seo: { ...settings.seo, robots: e.target.value as "index, follow" | "noindex, nofollow" },
                    })
                  }
                  className={`${inputCls} w-full rounded-xl`}
                >
                  <option value="index, follow">index, follow (سماح بالفهرسة)</option>
                  <option value="noindex, nofollow">noindex, nofollow (منع الفهرسة)</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>Google Analytics ID</span>
                <input
                  dir="ltr"
                  placeholder="G-XXXXXXXXXX"
                  value={settings.seo.googleAnalyticsId}
                  onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, googleAnalyticsId: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>Meta Pixel ID</span>
                <input
                  dir="ltr"
                  placeholder="1234567890"
                  value={settings.seo.metaPixelId}
                  onChange={(e) => setSettings({ ...settings, seo: { ...settings.seo, metaPixelId: e.target.value } })}
                  className={`${inputCls} w-full rounded-xl text-right`}
                />
              </label>
            </div>
          </Panel>

          <Panel title="GEO — التحسين لمحركات الذكاء الاصطناعي التوليدية">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-bold sm:col-span-2">
                <span>ملخص العلامة التجارية للذكاء الاصطناعي (AI Brand Summary)</span>
                <textarea
                  rows={3}
                  value={settings.seo.geo.brandSummary}
                  onChange={(e) =>
                    setSettings({ ...settings, seo: { ...settings.seo, geo: { ...settings.seo.geo, brandSummary: e.target.value } } })
                  }
                  placeholder="وصف واضح ومختصر ودقيق يُستخدم لتعريف ChatGPT / Gemini / Perplexity بعلامة أبو طه..."
                  className="rounded-xl border border-border bg-card p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>مناطق الخدمة (Service Areas)</span>
                <input
                  value={settings.seo.geo.serviceAreas}
                  onChange={(e) =>
                    setSettings({ ...settings, seo: { ...settings.seo, geo: { ...settings.seo.geo, serviceAreas: e.target.value } } })
                  }
                  placeholder="القاهرة، الجيزة، مدينة نصر..."
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <label className="grid gap-1 text-sm font-bold">
                <span>حقائق الثقة والكيان (Entity Facts)</span>
                <input
                  value={settings.seo.geo.entityFacts}
                  onChange={(e) =>
                    setSettings({ ...settings, seo: { ...settings.seo, geo: { ...settings.seo.geo, entityFacts: e.target.value } } })
                  }
                  placeholder="مكونات طبيعية • 5 فروع • توصيل يومي"
                  className={`${inputCls} w-full rounded-xl`}
                />
              </label>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/30 p-3">
                <div>
                  <b className="block text-sm">السماح لزواحف الذكاء الاصطناعي</b>
                  <span className="text-xs text-muted-foreground">GPTBot, ClaudeBot, PerplexityBot, Google-Extended</span>
                </div>
                <Switch
                  dir="ltr"
                  checked={settings.seo.geo.allowAiCrawlers}
                  onCheckedChange={(allowAiCrawlers) =>
                    setSettings({ ...settings, seo: { ...settings.seo, geo: { ...settings.seo.geo, allowAiCrawlers } } })
                  }
                />
              </div>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/30 p-3">
                <div>
                  <b className="block text-sm">تفعيل ملف llms.txt</b>
                  <span className="text-xs text-muted-foreground">تضمين ملخص المتجر والروابط الرئيسية لنماذج AI</span>
                </div>
                <Switch
                  dir="ltr"
                  checked={settings.seo.geo.llmsTxtEnabled}
                  onCheckedChange={(llmsTxtEnabled) =>
                    setSettings({ ...settings, seo: { ...settings.seo, geo: { ...settings.seo.geo, llmsTxtEnabled } } })
                  }
                />
              </div>
            </div>
          </Panel>

          <Panel title="AEO — التحسين لمحركات الإجابة والبحث الصوتي">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/30 p-3">
                <div>
                  <b className="block text-sm">تفعيل البيانات المنظمة (Schema JSON-LD)</b>
                  <span className="text-xs text-muted-foreground">تحسين ظهور المتجر في Featured Snippets</span>
                </div>
                <Switch
                  dir="ltr"
                  checked={settings.seo.aeo.schemaEnabled}
                  onCheckedChange={(schemaEnabled) =>
                    setSettings({ ...settings, seo: { ...settings.seo, aeo: { ...settings.seo.aeo, schemaEnabled } } })
                  }
                />
              </div>
              <label className="grid gap-1 text-sm font-bold">
                <span>نوع النشاط (Schema Type)</span>
                <select
                  value={settings.seo.aeo.schemaType}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      seo: {
                        ...settings.seo,
                        aeo: {
                          ...settings.seo.aeo,
                          schemaType: e.target.value as "Bakery" | "FoodEstablishment" | "Store",
                        },
                      },
                    })
                  }
                  className={`${inputCls} w-full rounded-xl`}
                >
                  <option value="Bakery">Bakery (مخبز وحلواني)</option>
                  <option value="FoodEstablishment">FoodEstablishment (منشأة غذائية)</option>
                  <option value="Store">Store (متجر)</option>
                </select>
              </label>
            </div>

            <div className="mt-5 space-y-3 border-t border-border pt-4">
              <div className="flex items-center justify-between gap-2">
                <b className="text-sm">الأسئلة الشائعة (FAQ Schema — {settings.seo.aeo.faqs.length})</b>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="rounded-xl"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      seo: {
                        ...settings.seo,
                        aeo: {
                          ...settings.seo.aeo,
                          faqs: [
                            ...settings.seo.aeo.faqs,
                            { id: `faq-${crypto.randomUUID().slice(0, 6)}`, question: "", answer: "" },
                          ],
                        },
                      },
                    })
                  }
                >
                  <Plus className="h-4 w-4" /> إضافة سؤال
                </Button>
              </div>
              {settings.seo.aeo.faqs.map((faq, idx) => (
                <div key={faq.id} className="grid gap-2 rounded-xl border border-border bg-secondary/40 p-3">
                  <div className="flex items-center gap-2">
                    <input
                      aria-label={`سؤال ${idx + 1}`}
                      placeholder="السؤال (مثال: ما هي مواعيد التوصيل؟)"
                      value={faq.question}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          seo: {
                            ...settings.seo,
                            aeo: {
                              ...settings.seo.aeo,
                              faqs: settings.seo.aeo.faqs.map((item, n) =>
                                n === idx ? { ...item, question: e.target.value } : item,
                              ),
                            },
                          },
                        })
                      }
                      className={`${inputCls} h-9 flex-1 rounded-lg bg-card text-sm font-bold`}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-9 w-9 shrink-0 text-destructive"
                      aria-label={`حذف سؤال ${idx + 1}`}
                      onClick={() =>
                        setSettings({
                          ...settings,
                          seo: {
                            ...settings.seo,
                            aeo: {
                              ...settings.seo.aeo,
                              faqs: settings.seo.aeo.faqs.filter((_, n) => n !== idx),
                            },
                          },
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  <textarea
                    rows={2}
                    aria-label={`إجابة ${idx + 1}`}
                    placeholder="الإجابة المباشرة والمختصرة..."
                    value={faq.answer}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        seo: {
                          ...settings.seo,
                          aeo: {
                            ...settings.seo.aeo,
                            faqs: settings.seo.aeo.faqs.map((item, n) =>
                              n === idx ? { ...item, answer: e.target.value } : item,
                            ),
                          },
                        },
                      })
                    }
                    className="rounded-lg border border-border bg-card p-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              ))}
              {!settings.seo.aeo.faqs.length && (
                <p className="text-xs text-muted-foreground">أضف أسئلة وإجابات مباشرة لتحسين الظهور في مقتطفات Google وإجابات الذكاء الاصطناعي.</p>
              )}
            </div>
          </Panel>

          <Button type="submit" variant="gold" className="h-11 px-8">
            <Save className="h-4 w-4" /> حفظ الإشعارات و SEO / GEO / AEO
          </Button>
        </form>
      )}

      {/* Tab 6: Staff Security & Active Sessions */}
      {tab === "security" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="تغيير كلمة المرور الخاصة بي">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!pwForm.current || pwForm.next.length < 8) {
                  toast.error("أدخل كلمة المرور الحالية وكلمة مرور جديدة (8 أحرف على الأقل)");
                  return;
                }
                if (pwForm.next !== pwForm.confirm) {
                  toast.error("كلمتا المرور غير متطابقتين");
                  return;
                }
                setPwBusy(true);
                try {
                  await staffAuth.changePassword(pwForm.current, pwForm.next);
                  setPwForm({ current: "", next: "", confirm: "" });
                  toast.success("تم تحديث كلمة المرور بنجاح");
                } catch (err) {
                  toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر تغيير كلمة المرور");
                } finally {
                  setPwBusy(false);
                }
              }}
              className="space-y-4"
            >
              <label className="block text-sm font-semibold">
                كلمة المرور الحالية
                <input
                  type="password"
                  dir="ltr"
                  value={pwForm.current}
                  onChange={(e) => setPwForm((p) => ({ ...p, current: e.target.value }))}
                  className={`${inputCls} mt-1 w-full text-right`}
                />
              </label>
              <label className="block text-sm font-semibold">
                كلمة المرور الجديدة
                <input
                  type="password"
                  dir="ltr"
                  value={pwForm.next}
                  onChange={(e) => setPwForm((p) => ({ ...p, next: e.target.value }))}
                  className={`${inputCls} mt-1 w-full text-right`}
                />
              </label>
              <label className="block text-sm font-semibold">
                تأكيد كلمة المرور الجديدة
                <input
                  type="password"
                  dir="ltr"
                  value={pwForm.confirm}
                  onChange={(e) => setPwForm((p) => ({ ...p, confirm: e.target.value }))}
                  className={`${inputCls} mt-1 w-full text-right`}
                />
              </label>
              <Button type="submit" variant="gold" disabled={pwBusy || !getAccessToken("staff")} className="h-11 w-full">
                <KeyRound className="h-4 w-4" /> {pwBusy ? "جارٍ التحديث..." : "تحديث كلمة المرور"}
              </Button>
            </form>
          </Panel>

          <Panel title="الجلسات النشطة">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs text-muted-foreground">الأجهزة والمتصفحات المسجل الدخول منها حالياً لحسابك.</p>
              <Button type="button" variant="outline" size="sm" onClick={() => void loadSessions()} disabled={sessionsLoading}>
                <RotateCcw className="h-4 w-4" /> تحديث
              </Button>
            </div>
            {sessionsLoading ? (
              <p className="py-6 text-center text-sm text-muted-foreground">جارٍ تحميل الجلسات...</p>
            ) : sessions.length ? (
              <ul className="divide-y divide-border text-sm">
                {sessions.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <div className="truncate font-bold">
                        {s.userAgent || "جلسة نشطة"}
                        {s.current && <span className="mr-2 rounded-full bg-gold/20 px-2 py-0.5 text-xs text-brown-deep">الحالية</span>}
                      </div>
                      <div className="text-xs text-muted-foreground" suppressHydrationWarning>
                        {s.ip || "—"} • {new Date(s.createdAt).toLocaleString("en-GB")}
                      </div>
                    </div>
                    {!s.current && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-destructive"
                        onClick={async () => {
                          try {
                            await staffAuth.revokeSession(s.id);
                            setSessions((cur) => cur.filter((x) => x.id !== s.id));
                            toast.success("تم إنهاء الجلسة");
                          } catch (err) {
                            toast.error(err instanceof ApiProblemError ? err.messageAr : "تعذر إنهاء الجلسة");
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" /> إنهاء
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">لا توجد جلسات نشطة متاحة</p>
            )}
          </Panel>
        </div>
      )}

      {/* Tab 7: Audit Log */}
      {tab === "audit" && (
        <Panel title="سجل العمليات الحساسة">
          <div className="relative mb-4">
            <input
              aria-label="بحث سجل العمليات"
              value={auditQuery}
              onChange={(e) => { setAuditQuery(e.target.value); setAuditPage(1); }}
              placeholder="بحث في العمليات أو اسم المستخدم..."
              className={`${inputCls} w-full rounded-xl pl-10`}
            />
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          {auditLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">جارٍ تحميل السجل...</p>
          ) : pagedAudit.length ? (
            <>
              <ul className="divide-y divide-border text-sm">
                {pagedAudit.map((a, i) => (
                  <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <b className="text-foreground">{a.action}</b>
                      <span className="mr-2 text-xs text-muted-foreground">— {a.by}</span>
                    </div>
                    <span className="text-xs text-muted-foreground" suppressHydrationWarning>
                      {new Date(a.at).toLocaleString("en-GB")}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs">
                <span className="text-muted-foreground">
                  صفحة {auditPage} من {effectiveAuditTotalPages} — إجمالي {effectiveAuditTotal} عملية
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={auditPage <= 1 || auditLoading}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronRight className="h-4 w-4" /> السابق
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={auditPage >= effectiveAuditTotalPages || auditLoading}
                    onClick={() => setAuditPage((p) => Math.min(effectiveAuditTotalPages, p + 1))}
                  >
                    التالي <ChevronLeft className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">لا توجد عمليات مسجلة بعد</p>
          )}
        </Panel>
      )}
    </>
  );
}
