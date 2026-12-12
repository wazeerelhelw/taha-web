import { useEffect, useState } from "react";
import { toast } from "sonner";
import { branches, coupons, customers, products, seedOrders } from "./data";
import { recordId, validateRecord, type RecordKind, type ShopRecord, type StoredRecord } from "./shop-records";

// Frontend-only records: saved in this browser's storage, no backend.
type Records = Record<RecordKind, StoredRecord[]>;
type AuditRow = { id: string; created_at: string; entity: string; record_id: string; action: string };
const KEY = "abutaha-records-v1";
const seed = (): Records => ({
  products: products.map((r) => ({ ...r, archived: false })),
  branches: branches.map((r) => ({ ...r, archived: false })),
  coupons: coupons.map((r) => ({ ...r, archived: false })),
  customers: customers.map((r) => ({ ...r, archived: false })),
  orders: seedOrders.map((r) => ({ ...r, archived: false })),
});

const normalizeAssetUrls = (raw: string) =>
  raw.replace(/\/__l5e\/assets-v1\/[^/"']+\/([^/"']+)/g, "/images/$1");

export function useCloudShop() {
  const [records, setRecords] = useState<Records>(seed);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) { const saved = JSON.parse(normalizeAssetUrls(raw)) as { records: Records; audit: AuditRow[] }; setRecords({ ...seed(), ...saved.records }); setAudit(saved.audit ?? []); } } catch { /* ignore */ }
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) localStorage.setItem(KEY, JSON.stringify({ records, audit })); }, [records, audit, loaded]);

  const saveRecord = async (change: { kind: RecordKind; record: ShopRecord; create?: boolean; archived?: boolean }) => {
    try {
      const valid = validateRecord(change.kind, change.record);
      const id = recordId(valid);
      const list = records[change.kind];
      if (change.create && list.some((r) => recordId(r) === id)) throw new Error("الكود أو المعرّف موجود بالفعل");
      const row = { ...valid, archived: change.archived ?? false } as StoredRecord;
      setRecords((all) => ({ ...all, [change.kind]: change.create ? [...all[change.kind], row] : all[change.kind].map((r) => (recordId(r) === id ? row : r)) }));
      const action = change.create ? "create" : change.archived ? "archive" : change.archived === false && list.find((r) => recordId(r) === id)?.archived ? "restore" : "update";
      setAudit((a) => [{ id: `${Date.now()}`, created_at: new Date().toISOString(), entity: change.kind, record_id: id, action }, ...a].slice(0, 200));
    } catch (e) {
      const msg = e instanceof Error && !("issues" in e) ? e.message : "تحقق من البيانات المدخلة";
      toast.error(msg);
      throw new Error(msg);
    }
  };
  return { user: null, isAdmin: true, ready: true, records, loading: false, error: null as Error | null, audit, saveRecord, saving: false, retry: async () => {} };
}
