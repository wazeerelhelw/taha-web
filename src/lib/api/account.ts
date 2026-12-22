import { apiRequest } from "./client";
import type { CustomerProfile } from "./auth";

export type CustomerAddress = {
  id: string;
  label: string;
  zoneId: string;
  city?: string;
  district?: string;
  details: string;
  isDefault: boolean;
};

export type MyOrderSummary = {
  orderNumber: string;
  status: string;
  totalMinor: number;
  itemsCount: number;
  createdAt: string;
  trackingToken?: string;
};

export type ReorderResponse = {
  items: { productId: string; sizeId?: string | null; weightId?: string | null; addonIds?: string[]; qty: number }[];
  skipped: number;
};

export const accountApi = {
  updateProfile: (body: { name?: string; email?: string | null }) =>
    apiRequest<CustomerProfile>("/api/v1/me", { method: "PATCH", channel: "customer", body }),

  deleteAccount: () =>
    apiRequest<void>("/api/v1/me", { method: "DELETE", channel: "customer" }),

  changePhone: (phone: string, code?: string) =>
    apiRequest<void>("/api/v1/me/phone", {
      method: "POST",
      channel: "customer",
      body: code ? { phone, code } : { phone },
    }),

  listAddresses: () =>
    apiRequest<{ data: CustomerAddress[] }>("/api/v1/me/addresses", { channel: "customer" }),

  createAddress: (body: { label: string; zoneId: string; details: string }) =>
    apiRequest<{ data: CustomerAddress }>("/api/v1/me/addresses", {
      method: "POST",
      channel: "customer",
      body,
    }),

  updateAddress: (id: string, body: { label?: string; zoneId?: string; details?: string }) =>
    apiRequest<{ data: CustomerAddress }>(`/api/v1/me/addresses/${encodeURIComponent(id)}`, {
      method: "PATCH",
      channel: "customer",
      body,
    }),

  deleteAddress: (id: string) =>
    apiRequest<void>(`/api/v1/me/addresses/${encodeURIComponent(id)}`, {
      method: "DELETE",
      channel: "customer",
    }),

  setDefaultAddress: (id: string) =>
    apiRequest<void>(`/api/v1/me/addresses/${encodeURIComponent(id)}/default`, {
      method: "POST",
      channel: "customer",
    }),

  listFavorites: () =>
    apiRequest<{ data: string[] }>("/api/v1/me/favorites", { channel: "customer" }),

  addFavorite: (productId: string) =>
    apiRequest<void>(`/api/v1/me/favorites/${encodeURIComponent(productId)}`, {
      method: "PUT",
      channel: "customer",
    }),

  removeFavorite: (productId: string) =>
    apiRequest<void>(`/api/v1/me/favorites/${encodeURIComponent(productId)}`, {
      method: "DELETE",
      channel: "customer",
    }),

  listOrders: (page = 1, limit = 20) =>
    apiRequest<{ data: MyOrderSummary[]; meta: { page: number; limit: number; total: number; totalPages: number } }>(
      "/api/v1/me/orders",
      { channel: "customer", query: { page, limit } },
    ),

  reorder: (orderNumber: string) =>
    apiRequest<ReorderResponse>(`/api/v1/me/orders/${encodeURIComponent(orderNumber)}/reorder`, {
      method: "POST",
      channel: "customer",
    }),

  listNotifications: (query?: { page?: number; limit?: number; unread?: boolean }) =>
    apiRequest<{
      data: CustomerNotification[];
      meta: { page: number; limit: number; total: number; totalPages: number };
    }>("/api/v1/me/notifications", {
      channel: "customer",
      query: {
        ...(query?.page ? { page: query.page } : {}),
        ...(query?.limit ? { limit: query.limit } : {}),
        ...(query?.unread ? { unread: "true" } : {}),
      },
    }),

  getUnreadNotificationsCount: () =>
    apiRequest<{ count: number }>("/api/v1/me/notifications/unread-count", {
      channel: "customer",
    }),

  markNotificationRead: (id: string) =>
    apiRequest<CustomerNotification>(`/api/v1/me/notifications/${encodeURIComponent(id)}/read`, {
      method: "POST",
      channel: "customer",
    }),

  markAllNotificationsRead: () =>
    apiRequest<{ updated: number }>("/api/v1/me/notifications/read-all", {
      method: "POST",
      channel: "customer",
    }),
};

export type CustomerNotification = {
  id: string;
  type:
    | "order_new"
    | "order_confirmed"
    | "order_preparing"
    | "order_delivering"
    | "order_done"
    | "order_cancelled"
    | string;
  title: string;
  body: string;
  orderNumber: string;
  createdAt: string;
  readAt: string | null;
};
