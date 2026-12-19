import type { RoleKey } from "../settings";
import type { StaffPermission } from "./auth";
import { apiDownloadBlob, apiRequest, apiRequestWithMeta, apiUpload } from "./client";

export type AdminExcelEntity = "products" | "branches" | "coupons" | "customers" | "orders" | "delivery-zones";
export type AdminImportEntity = "products" | "branches" | "coupons" | "delivery-zones";

export const adminApi = {
  // Dashboard & Reports
  getDashboard: (query?: { from?: string; to?: string }) =>
    apiRequest<Record<string, unknown>>("/api/v1/admin/dashboard", { channel: "staff", query }),
  getSalesReport: (query?: { from?: string; to?: string; branchId?: string; status?: string; groupBy?: "day" | "branch" | "category" | "product" | "paymentMethod" }) =>
    apiRequest<Record<string, unknown>>("/api/v1/admin/reports/sales", { channel: "staff", query }),

  // Orders
  listOrders: (query?: Record<string, string | number | boolean | undefined>) =>
    apiRequest<{ data: unknown[]; meta: { page: number; limit: number; total: number; totalPages: number } }>(
      "/api/v1/admin/orders",
      { channel: "staff", query },
    ),
  getOrder: (id: string) =>
    apiRequestWithMeta<Record<string, unknown>>(`/api/v1/admin/orders/${encodeURIComponent(id)}`, { channel: "staff" }),
  createOrder: (body: unknown, idempotencyKey: string) =>
    apiRequest<Record<string, unknown>>("/api/v1/admin/orders", {
      method: "POST",
      channel: "staff",
      idempotencyKey,
      body,
    }),
  archiveOrder: (id: string, ifMatch: string | number) =>
    apiRequest<void>(`/api/v1/admin/orders/${encodeURIComponent(id)}/archive`, {
      method: "POST",
      channel: "staff",
      ifMatch,
    }),
  restoreOrder: (id: string) =>
    apiRequest<void>(`/api/v1/admin/orders/${encodeURIComponent(id)}/restore`, {
      method: "POST",
      channel: "staff",
    }),
  updateOrder: (id: string, body: unknown, ifMatch: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/orders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      channel: "staff",
      ifMatch,
      body,
    }),
  transitionOrderStatus: (id: string, to: string, note: string | undefined, ifMatch?: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/orders/${encodeURIComponent(id)}/status`, {
      method: "POST",
      channel: "staff",
      ...(ifMatch !== undefined ? { ifMatch } : {}),
      body: note ? { to, note } : { to },
    }),

  // Products
  listProducts: (query?: Record<string, string | number | boolean | undefined>) =>
    apiRequest<{ data: unknown[]; meta: { page: number; limit: number; total: number; totalPages: number } }>(
      "/api/v1/admin/products",
      { channel: "staff", query },
    ),
  createProduct: (body: unknown) =>
    apiRequest<Record<string, unknown>>("/api/v1/admin/products", { method: "POST", channel: "staff", body }),
  updateProduct: (id: string, body: unknown, ifMatch: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/products/${encodeURIComponent(id)}`, {
      method: "PATCH",
      channel: "staff",
      ifMatch,
      body,
    }),
  archiveProduct: (id: string, ifMatch: string | number) =>
    apiRequest<void>(`/api/v1/admin/products/${encodeURIComponent(id)}/archive`, {
      method: "POST",
      channel: "staff",
      ifMatch,
    }),
  restoreProduct: (id: string) =>
    apiRequest<void>(`/api/v1/admin/products/${encodeURIComponent(id)}/restore`, {
      method: "POST",
      channel: "staff",
    }),

  // Inventory
  listInventory: (query?: Record<string, string | number | boolean | undefined>) =>
    apiRequest<{ data: unknown[]; meta: unknown }>("/api/v1/admin/inventory", { channel: "staff", query }),
  listInventoryAlerts: () =>
    apiRequest<{ data: unknown[] }>("/api/v1/admin/inventory/alerts", { channel: "staff" }),
  listInventoryMovements: (query?: Record<string, string | number | undefined>) =>
    apiRequest<{ data: unknown[]; meta: unknown }>("/api/v1/admin/inventory/movements", { channel: "staff", query }),
  adjustInventory: (productId: string, body: { delta?: number; setTo?: number; note?: string }, ifMatch?: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/inventory/${encodeURIComponent(productId)}/adjustments`, {
      method: "POST",
      channel: "staff",
      ...(ifMatch !== undefined ? { ifMatch } : {}),
      body,
    }),

  // Branches, Coupons, Customers
  listBranches: (query?: Record<string, string | number | boolean | undefined>) =>
    apiRequest<{ data: unknown[] }>("/api/v1/admin/branches", { channel: "staff", query }),
  createBranch: (body: unknown) =>
    apiRequest<Record<string, unknown>>("/api/v1/admin/branches", { method: "POST", channel: "staff", body }),
  updateBranch: (id: string, body: unknown, ifMatch: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/branches/${encodeURIComponent(id)}`, {
      method: "PATCH",
      channel: "staff",
      ifMatch,
      body,
    }),
  archiveBranch: (id: string, ifMatch: string | number) =>
    apiRequest<void>(`/api/v1/admin/branches/${encodeURIComponent(id)}/archive`, {
      method: "POST",
      channel: "staff",
      ifMatch,
    }),
  restoreBranch: (id: string) =>
    apiRequest<void>(`/api/v1/admin/branches/${encodeURIComponent(id)}/restore`, {
      method: "POST",
      channel: "staff",
    }),

  listCoupons: (query?: Record<string, string | number | boolean | undefined>) =>
    apiRequest<{ data: unknown[] }>("/api/v1/admin/coupons", { channel: "staff", query }),
  createCoupon: (body: unknown) =>
    apiRequest<Record<string, unknown>>("/api/v1/admin/coupons", { method: "POST", channel: "staff", body }),
  updateCoupon: (id: string, body: unknown, ifMatch: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/coupons/${encodeURIComponent(id)}`, {
      method: "PATCH",
      channel: "staff",
      ifMatch,
      body,
    }),
  archiveCoupon: (id: string, ifMatch: string | number) =>
    apiRequest<void>(`/api/v1/admin/coupons/${encodeURIComponent(id)}/archive`, {
      method: "POST",
      channel: "staff",
      ifMatch,
    }),
  restoreCoupon: (id: string) =>
    apiRequest<void>(`/api/v1/admin/coupons/${encodeURIComponent(id)}/restore`, {
      method: "POST",
      channel: "staff",
    }),

  listCustomers: (query?: Record<string, string | number | undefined>) =>
    apiRequest<{ data: unknown[]; meta: unknown }>("/api/v1/admin/customers", { channel: "staff", query }),
  updateCustomer: (id: string, body: unknown, ifMatch: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/customers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      channel: "staff",
      ifMatch,
      body,
    }),

  // Hero Slides
  listHeroSlides: () => apiRequestWithMeta<{ data: unknown[] }>("/api/v1/admin/hero-slides", { channel: "staff" }),
  createHeroSlide: (body: unknown) =>
    apiRequest<Record<string, unknown>>("/api/v1/admin/hero-slides", { method: "POST", channel: "staff", body }),
  updateHeroSlide: (id: string, body: unknown, ifMatch?: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/hero-slides/${encodeURIComponent(id)}`, {
      method: "PATCH",
      channel: "staff",
      ...(ifMatch !== undefined ? { ifMatch } : {}),
      body,
    }),
  reorderHeroSlides: (ids: string[], ifMatch: string) =>
    apiRequest<void>("/api/v1/admin/hero-slides/order", {
      method: "PUT",
      channel: "staff",
      ifMatch,
      body: { ids },
    }),
  deleteHeroSlide: (id: string) =>
    apiRequest<void>(`/api/v1/admin/hero-slides/${encodeURIComponent(id)}`, { method: "DELETE", channel: "staff" }),

  // Delivery Zones
  listDeliveryZones: () => apiRequest<{ data: unknown[] }>("/api/v1/admin/delivery-zones", { channel: "staff" }),
  createDeliveryZone: (body: { city: string; district: string; deliveryCostMinor: number; active: boolean }) =>
    apiRequest<Record<string, unknown>>("/api/v1/admin/delivery-zones", { method: "POST", channel: "staff", body }),
  updateDeliveryZone: (id: string, body: unknown, ifMatch?: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/delivery-zones/${encodeURIComponent(id)}`, {
      method: "PATCH",
      channel: "staff",
      ...(ifMatch !== undefined ? { ifMatch } : {}),
      body,
    }),
  deleteDeliveryZone: (id: string) =>
    apiRequest<void>(`/api/v1/admin/delivery-zones/${encodeURIComponent(id)}`, { method: "DELETE", channel: "staff" }),

  // Settings
  getSettings: <T>(section: "store" | "contact" | "smtp" | "notifications" | "seo") =>
    apiRequestWithMeta<T>(`/api/v1/admin/settings/${section}`, { channel: "staff" }),
  saveSettings: <T>(section: "store" | "contact" | "smtp" | "notifications" | "seo", body: unknown, ifMatch?: string | number) =>
    apiRequestWithMeta<T>(`/api/v1/admin/settings/${section}`, {
      method: "PUT",
      channel: "staff",
      ...(ifMatch !== undefined ? { ifMatch } : {}),
      body,
    }),
  testSmtp: () => apiRequest<{ ok: boolean }>("/api/v1/admin/settings/smtp/test", { method: "POST", channel: "staff" }),

  // Users, Permissions & Audit
  listUsers: () => apiRequest<{ data: unknown[] }>("/api/v1/admin/users", { channel: "staff" }),
  createUser: (body: { name: string; email: string; password?: string; role: RoleKey; branchId?: string | null; active?: boolean }) =>
    apiRequest<Record<string, unknown>>("/api/v1/admin/users", { method: "POST", channel: "staff", body }),
  updateUser: (id: string, body: { name?: string; role?: RoleKey; branchId?: string | null; active?: boolean }, ifMatch?: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      channel: "staff",
      ...(ifMatch !== undefined ? { ifMatch } : {}),
      body,
    }),
  resetUserPassword: (id: string) =>
    apiRequest<void>(`/api/v1/admin/users/${encodeURIComponent(id)}/reset-password`, { method: "POST", channel: "staff" }),

  getPermissions: () => apiRequestWithMeta<{ matrix: Record<RoleKey, StaffPermission[]> }>("/api/v1/admin/permissions", { channel: "staff" }),
  savePermissions: (matrix: Record<RoleKey, StaffPermission[]>, ifMatch?: string) =>
    apiRequestWithMeta<{ matrix: Record<RoleKey, StaffPermission[]> }>("/api/v1/admin/permissions", {
      method: "PUT",
      channel: "staff",
      ...(ifMatch !== undefined ? { ifMatch } : {}),
      body: { matrix },
    }),

  listAuditLogs: (query?: Record<string, string | number | undefined>) =>
    apiRequest<{ data: unknown[]; meta: unknown }>("/api/v1/admin/audit-logs", { channel: "staff", query }),

  // Contact Messages
  listMessages: (query?: { page?: number; limit?: number; status?: "new" | "read" | "archived" }) =>
    apiRequest<{ data: unknown[]; meta: { page: number; limit: number; total: number; totalPages: number } }>(
      "/api/v1/admin/messages",
      { channel: "staff", query },
    ),
  getMessage: (id: string) =>
    apiRequestWithMeta<Record<string, unknown>>(`/api/v1/admin/messages/${encodeURIComponent(id)}`, {
      channel: "staff",
    }),
  updateMessage: (id: string, status: "new" | "read" | "archived", ifMatch: string | number) =>
    apiRequest<Record<string, unknown>>(`/api/v1/admin/messages/${encodeURIComponent(id)}`, {
      method: "PATCH",
      channel: "staff",
      ifMatch,
      body: { status },
    }),

  // Media Upload
  uploadMedia: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiUpload<{ url: string; id?: string }>("/api/v1/admin/media", form, "staff");
  },

  // Backend Excel Export / Template / Import
  exportExcel: (entity: AdminExcelEntity, query?: Record<string, string | number | undefined>) =>
    apiDownloadBlob(`/api/v1/admin/export/${entity}`, query, "staff"),
  downloadTemplate: (entity: AdminExcelEntity) =>
    apiDownloadBlob(`/api/v1/admin/import/${entity}/template`, undefined, "staff"),
  importExcel: (entity: AdminImportEntity, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiUpload<{
      dryRun?: boolean;
      total?: number;
      created?: number;
      imported?: number;
      updated?: number;
      failed?: number;
      errors?: { row?: number; path?: string; code?: string; message?: string; messageAr?: string }[];
    }>(
      `/api/v1/admin/import/${entity}`,
      form,
      "staff",
    );
  },
};
