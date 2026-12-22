import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Check, Download, MapPin, Phone, Printer, User, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { inputCls, PageHead, Panel, StatusBadge } from "@/components/admin/ui";
import {
  contact,
  fmt,
  paymentLabels,
  sourceLabels,
  statusFlow,
  statusLabels,
  type Order,
  type OrderStatus,
} from "@/lib/data";
import { img } from "@/lib/images";
import { useStore } from "@/lib/store";
import { adminApi } from "@/lib/api/admin";
import { ApiProblemError, fromMinor, getAccessToken, isNetworkError } from "@/lib/api/client";
import { onWsInvalidate } from "@/lib/api/ws";

export const Route = createFileRoute("/admin/orders/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `تفاصيل الطلب #${params.id} | إدارة أبو طه` },
      { name: "description", content: "عرض وتحديث تفاصيل الطلب داخل لوحة إدارة أبو طه." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminOrderDetails,
});

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = () => resolve(null);
    el.src = src;
  });
}

async function downloadOrderReceipt(o: Order, contactInfo = contact) {
  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      /* fallback font */
    }
  }
  const logoImg = await loadImage(img.logoDark);

  const W = 820;
  const OUTER_PAD = 32;
  const CARD_X = OUTER_PAD;
  const CARD_Y = OUTER_PAD;
  const CARD_W = W - OUTER_PAD * 2;
  const PAD = 42;
  const INNER_W = CARD_W - PAD * 2;
  const RIGHT = CARD_X + CARD_W - PAD;
  const LEFT = CARD_X + PAD;
  const FONT = '"Cairo", "Segoe UI", Tahoma, Arial, sans-serif';

  const heroH = 156;
  const metaStripH = 66;
  const infoCardsH = 122;
  const tableHeaderH = 44;
  const rowH = 58;
  const itemsH = Math.max(1, o.items.length) * rowH;
  const totalsBoxH = o.discount > 0 ? 176 : 142;
  const footerH = 104;
  const CARD_H = heroH + metaStripH + infoCardsH + tableHeaderH + itemsH + totalsBoxH + footerH + 64;
  const H = CARD_H + OUTER_PAD * 2;

  const scale = 2.5;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(W * scale);
  canvas.height = Math.round(H * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.scale(scale, scale);

  const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const clipText = (text: string, maxW: number): string => {
    if (ctx.measureText(text).width <= maxW) return text;
    let s = text;
    while (s.length > 0 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1);
    return `${s}…`;
  };

  const statusColors: Record<OrderStatus, { bg: string; fg: string; dot: string }> = {
    new: { bg: "#f4ead5", fg: "#5b4122", dot: "#c89f54" },
    confirmed: { bg: "#e8f0fe", fg: "#1e4b8f", dot: "#3b82f6" },
    preparing: { bg: "#fef3c7", fg: "#92400e", dot: "#d97706" },
    delivering: { bg: "#e0f2fe", fg: "#075985", dot: "#0284c7" },
    done: { bg: "#e6f6ef", fg: "#166534", dot: "#16a34a" },
    cancelled: { bg: "#fde8e8", fg: "#9b1c1c", dot: "#dc2626" },
  };

  // Warm parchment background
  ctx.fillStyle = "#f5efe4";
  ctx.fillRect(0, 0, W, H);

  // Soft shadow behind card
  ctx.save();
  ctx.shadowColor = "rgba(58, 39, 22, 0.16)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = "#ffffff";
  roundRect(CARD_X, CARD_Y, CARD_W, CARD_H, 24);
  ctx.fill();
  ctx.restore();

  // Subtle card border
  ctx.strokeStyle = "#e6dac4";
  ctx.lineWidth = 1.5;
  roundRect(CARD_X, CARD_Y, CARD_W, CARD_H, 24);
  ctx.stroke();

  // Clip inner header banner
  ctx.save();
  roundRect(CARD_X, CARD_Y, CARD_W, CARD_H, 24);
  ctx.clip();

  // Luxury Espresso Brown gradient header
  const heroGrad = ctx.createLinearGradient(CARD_X, CARD_Y, CARD_X + CARD_W, CARD_Y + heroH);
  heroGrad.addColorStop(0, "#46311f");
  heroGrad.addColorStop(0.55, "#2f2014");
  heroGrad.addColorStop(1, "#22160d");
  ctx.fillStyle = heroGrad;
  ctx.fillRect(CARD_X, CARD_Y, CARD_W, heroH);

  // Subtle radial gold glow
  const glow = ctx.createRadialGradient(RIGHT - 60, CARD_Y + 70, 10, RIGHT - 60, CARD_Y + 70, 220);
  glow.addColorStop(0, "rgba(212, 175, 106, 0.22)");
  glow.addColorStop(1, "rgba(212, 175, 106, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(CARD_X, CARD_Y, CARD_W, heroH);

  // Double gold rule at bottom of hero
  ctx.fillStyle = "#c89f54";
  ctx.fillRect(CARD_X, CARD_Y + heroH - 6, CARD_W, 4);
  ctx.fillStyle = "rgba(234, 211, 162, 0.5)";
  ctx.fillRect(CARD_X, CARD_Y + heroH - 12, CARD_W, 1.5);
  ctx.restore();

  // Brand logo + title (Right side in RTL)
  ctx.direction = "rtl";
  ctx.textBaseline = "top";
  let brandTextX = RIGHT;
  if (logoImg && logoImg.naturalWidth > 0) {
    const lh = 66;
    const lw = Math.min(130, (logoImg.naturalWidth / logoImg.naturalHeight) * lh);
    ctx.drawImage(logoImg, RIGHT - lw, CARD_Y + 34, lw, lh);
    brandTextX = RIGHT - lw - 18;
  }

  ctx.textAlign = "right";
  ctx.fillStyle = "#f2dec0";
  ctx.font = `800 26px ${FONT}`;
  ctx.fillText("أبو طه للحلويات", brandTextX, CARD_Y + 38);

  ctx.fillStyle = "#d4af6a";
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText("طعم أصيل وجودة فاخرة — القاهرة والجيزة", brandTextX, CARD_Y + 74);

  ctx.fillStyle = "rgba(242, 222, 192, 0.72)";
  ctx.font = `500 11.5px ${FONT}`;
  ctx.fillText(`${contactInfo.phone}  •  ${contactInfo.web}`, brandTextX, CARD_Y + 98);

  // Invoice badge (Left side in RTL)
  ctx.textAlign = "left";
  ctx.fillStyle = "#d4af6a";
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText("إيصال طلب رسمي", LEFT, CARD_Y + 38);

  ctx.fillStyle = "#ffffff";
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText(`#${o.id}`, LEFT, CARD_Y + 56);

  // Status pill inside header
  const sc = statusColors[o.status];
  const stLabel = statusLabels[o.status];
  ctx.font = `700 12px ${FONT}`;
  const stW = Math.max(88, ctx.measureText(stLabel).width + 36);
  const stY = CARD_Y + 98;
  ctx.fillStyle = sc.bg;
  roundRect(LEFT, stY, stW, 26, 13);
  ctx.fill();
  // Status dot
  ctx.fillStyle = sc.dot;
  ctx.beginPath();
  ctx.arc(LEFT + stW - 14, stY + 13, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = sc.fg;
  ctx.textAlign = "center";
  ctx.fillText(stLabel, LEFT + (stW - 12) / 2, stY + 5);

  // Meta strip (Date | Branch | Payment | Source)
  let y = CARD_Y + heroH + 18;
  ctx.fillStyle = "#fbf8f2";
  roundRect(LEFT, y, INNER_W, 50, 12);
  ctx.fill();
  ctx.strokeStyle = "#ede2ce";
  ctx.lineWidth = 1;
  ctx.stroke();

  const metas = [
    { k: "تاريخ الطلب", v: new Date(o.createdAt).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" }) },
    { k: "الفرع", v: o.branch || "—" },
    { k: "طريقة الدفع", v: paymentLabels[o.payment] },
    { k: "المصدر", v: sourceLabels[o.source] },
  ];
  const mColW = INNER_W / metas.length;
  metas.forEach((m, i) => {
    const cx = RIGHT - i * mColW - mColW / 2;
    if (i > 0) {
      ctx.strokeStyle = "#e8dcc6";
      ctx.beginPath();
      ctx.moveTo(RIGHT - i * mColW, y + 10);
      ctx.lineTo(RIGHT - i * mColW, y + 40);
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.fillStyle = "#8a7763";
    ctx.font = `600 10.5px ${FONT}`;
    ctx.fillText(m.k, cx, y + 9);
    ctx.fillStyle = "#2b2118";
    ctx.font = `800 12.5px ${FONT}`;
    ctx.fillText(clipText(m.v, mColW - 16), cx, y + 26);
  });

  // Customer & Delivery Info Cards
  y += metaStripH + 2;
  const gap = 14;
  const boxW = (INNER_W - gap) / 2;
  const boxH = 104;

  // Customer card (Right)
  const rBoxX = RIGHT - boxW;
  ctx.fillStyle = "#ffffff";
  roundRect(rBoxX, y, boxW, boxH, 14);
  ctx.fill();
  ctx.strokeStyle = "#e8dcc6";
  ctx.stroke();
  // Gold side accent
  ctx.fillStyle = "#c89f54";
  roundRect(RIGHT - 5, y + 14, 5, boxH - 28, 2.5);
  ctx.fill();

  ctx.textAlign = "right";
  ctx.fillStyle = "#a07a34";
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText("◈  بيانات العميل", RIGHT - 18, y + 14);
  ctx.fillStyle = "#2b2118";
  ctx.font = `800 16px ${FONT}`;
  ctx.fillText(clipText(o.customer, boxW - 36), RIGHT - 18, y + 36);
  ctx.fillStyle = "#5c4d3e";
  ctx.font = `600 13px ${FONT}`;
  ctx.direction = "ltr";
  ctx.fillText(o.phone, RIGHT - 18, y + 60);
  if (o.email) {
    ctx.fillStyle = "#7a6855";
    ctx.font = `500 11.5px ${FONT}`;
    ctx.fillText(clipText(o.email, boxW - 36), RIGHT - 18, y + 80);
  }
  ctx.direction = "rtl";

  // Delivery card (Left)
  ctx.fillStyle = "#ffffff";
  roundRect(LEFT, y, boxW, boxH, 14);
  ctx.fill();
  ctx.strokeStyle = "#e8dcc6";
  ctx.stroke();
  ctx.fillStyle = "#4a3520";
  roundRect(LEFT + boxW - 5, y + 14, 5, boxH - 28, 2.5);
  ctx.fill();

  const lRight = LEFT + boxW - 18;
  ctx.textAlign = "right";
  ctx.fillStyle = "#a07a34";
  ctx.font = `700 11px ${FONT}`;
  ctx.fillText("◈  عنوان التوصيل", lRight, y + 14);
  ctx.fillStyle = "#2b2118";
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText(clipText(`${o.governorate} — ${o.area}`, boxW - 36), lRight, y + 36);
  ctx.fillStyle = "#5c4d3e";
  ctx.font = `500 12.5px ${FONT}`;
  ctx.fillText(clipText(o.address, boxW - 36), lRight, y + 60);
  ctx.fillStyle = "#8a7763";
  ctx.font = `500 11px ${FONT}`;
  ctx.fillText("التوصيل السريع داخل القاهرة والجيزة", lRight, y + 80);

  // Items Table Header
  y += infoCardsH;
  ctx.fillStyle = "#3b2919";
  roundRect(LEFT, y, INNER_W, tableHeaderH, 10);
  ctx.fill();

  const colIdx = RIGHT - 22;
  const colName = RIGHT - 48;
  const colQty = LEFT + 258;
  const colUnit = LEFT + 148;
  const colLine = LEFT + 16;

  ctx.fillStyle = "#f2dec0";
  ctx.font = `700 12.5px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("#", colIdx, y + 14);
  ctx.textAlign = "right";
  ctx.fillText("الصنف / المواصفات", colName, y + 14);
  ctx.textAlign = "center";
  ctx.fillText("الكمية", colQty, y + 14);
  ctx.textAlign = "center";
  ctx.fillText("سعر الوحدة", colUnit, y + 14);
  ctx.textAlign = "left";
  ctx.fillText("الإجمالي", colLine, y + 14);

  // Item Rows
  y += tableHeaderH;
  o.items.forEach((item, i) => {
    if (i % 2 === 1) {
      ctx.fillStyle = "#fcfaf5";
      ctx.fillRect(LEFT, y, INNER_W, rowH);
    }

    // Index circle
    ctx.fillStyle = "#f3ead9";
    ctx.beginPath();
    ctx.arc(colIdx, y + rowH / 2, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#4a3520";
    ctx.font = `700 11px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), colIdx, y + rowH / 2 - 7);

    // Name + Variant
    ctx.textAlign = "right";
    ctx.fillStyle = "#2b2118";
    ctx.font = `800 14px ${FONT}`;
    ctx.fillText(clipText(item.name, 260), colName, y + 11);
    ctx.fillStyle = "#8a7763";
    ctx.font = `500 11.5px ${FONT}`;
    ctx.fillText(clipText(item.variant, 260), colName, y + 32);

    // Qty pill
    ctx.fillStyle = "#f3ead9";
    roundRect(colQty - 20, y + rowH / 2 - 12, 40, 24, 12);
    ctx.fill();
    ctx.fillStyle = "#3b2919";
    ctx.font = `800 12.5px ${FONT}`;
    ctx.textAlign = "center";
    ctx.fillText(`×${item.qty}`, colQty, y + rowH / 2 - 8);

    // Unit Price
    ctx.fillStyle = "#5c4d3e";
    ctx.font = `600 12.5px ${FONT}`;
    ctx.fillText(`${fmt(item.unitPrice)} ج.م`, colUnit, y + rowH / 2 - 8);

    // Line Total
    ctx.textAlign = "left";
    ctx.fillStyle = "#2b2118";
    ctx.font = `800 13.5px ${FONT}`;
    ctx.fillText(`${fmt(item.unitPrice * item.qty)} ج.م`, colLine, y + rowH / 2 - 8);

    y += rowH;
    ctx.strokeStyle = "#eee4d2";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(LEFT, y);
    ctx.lineTo(RIGHT, y);
    ctx.stroke();
  });

  // Totals Summary Box
  y += 20;
  const sumW = 300;
  const sumX = LEFT;
  const sumH = o.discount > 0 ? 152 : 122;

  ctx.fillStyle = "#fbf7ee";
  roundRect(sumX, y, sumW, sumH, 14);
  ctx.fill();
  ctx.strokeStyle = "#e3d3b4";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  let sy = y + 18;
  const drawSumRow = (label: string, val: string, color = "#2b2118", bold = false) => {
    ctx.textAlign = "right";
    ctx.fillStyle = bold ? "#2b2118" : "#6e5d4b";
    ctx.font = `${bold ? 800 : 600} ${bold ? 16 : 13}px ${FONT}`;
    ctx.fillText(label, sumX + sumW - 18, sy);
    ctx.textAlign = "left";
    ctx.fillStyle = color;
    ctx.font = `${bold ? 800 : 700} ${bold ? 19 : 13}px ${FONT}`;
    ctx.fillText(val, sumX + 18, sy - (bold ? 2 : 0));
    sy += bold ? 34 : 26;
  };

  drawSumRow("المجموع الفرعي", `${fmt(o.subtotal)} ج.م`);
  drawSumRow("رسوم التوصيل", `${fmt(o.delivery)} ج.م`);
  if (o.discount > 0) {
    drawSumRow("الخصم", `-${fmt(o.discount)} ج.م`, "#166534");
  }
  ctx.strokeStyle = "#c89f54";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sumX + 18, sy + 2);
  ctx.lineTo(sumX + sumW - 18, sy + 2);
  ctx.stroke();
  sy += 12;
  drawSumRow("الإجمالي النهائي", `${fmt(o.total)} ج.م`, "#8c2f1b", true);

  // Thank you note beside totals box (Right side)
  ctx.textAlign = "right";
  ctx.fillStyle = "#4a3520";
  ctx.font = `800 15px ${FONT}`;
  ctx.fillText("شكراً لاختياركم أبو طه للحلويات", RIGHT, y + 26);
  ctx.fillStyle = "#7a6855";
  ctx.font = `500 12px ${FONT}`;
  ctx.fillText("جميع الحلويات تُحضَّر طازجة يومياً بأجود المكونات", RIGHT, y + 52);
  ctx.fillText("الطبيعية والسمن البلدي والمكسرات الفاخرة.", RIGHT, y + 72);
  ctx.fillStyle = "#a07a34";
  ctx.font = `700 11.5px ${FONT}`;
  ctx.fillText("✓ الأسعار شاملة الضريبة", RIGHT, y + 98);

  // Ornamental footer divider
  y += sumH + 34;
  ctx.strokeStyle = "#e6dac4";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(LEFT, y + 7);
  ctx.lineTo(W / 2 - 26, y + 7);
  ctx.moveTo(W / 2 + 26, y + 7);
  ctx.lineTo(RIGHT, y + 7);
  ctx.stroke();
  ctx.fillStyle = "#c89f54";
  ctx.font = `700 14px ${FONT}`;
  ctx.textAlign = "center";
  ctx.fillText("◈", W / 2, y);

  // Footer contact strip
  ctx.fillStyle = "#6e5d4b";
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText(`${contactInfo.web}   •   ${contactInfo.email}   •   ${contactInfo.phone}`, W / 2, y + 26);
  ctx.fillStyle = "#9c8b78";
  ctx.font = `500 10.5px ${FONT}`;
  ctx.fillText(`تم إصدار الإيصال إلكترونياً — ${new Date().toLocaleString("en-GB")}`, W / 2, y + 48);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `abutaha-receipt-${o.id}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function mapApiOrder(raw: Record<string, unknown>): {
  order: Order;
  uuid: string;
  version?: number;
  allowedTransitions?: OrderStatus[];
} {
  const totals = (raw["totals"] as Record<string, unknown> | undefined) ?? {};
  const branch = (raw["branch"] as Record<string, unknown> | undefined) ?? {};
  const itemsRaw = Array.isArray(raw["items"]) ? (raw["items"] as Record<string, unknown>[]) : [];
  const historyRaw = Array.isArray(raw["history"]) ? (raw["history"] as Record<string, unknown>[]) : [];
  const totalMinor = typeof totals["totalMinor"] === "number" ? totals["totalMinor"] : (Number(raw["totalMinor"]) || 0);
  const subtotalMinor = typeof totals["subtotalMinor"] === "number" ? totals["subtotalMinor"] : totalMinor;
  const deliveryMinor = typeof totals["deliveryMinor"] === "number" ? totals["deliveryMinor"] : 0;
  const discountMinor = typeof totals["discountMinor"] === "number" ? totals["discountMinor"] : 0;

  const order: Order = {
    id: String(raw["orderNumber"] || raw["id"] || ""),
    customer: String(raw["customerName"] || raw["customer"] || ""),
    phone: String(raw["phone"] || ""),
    ...(raw["email"] ? { email: String(raw["email"]) } : {}),
    governorate: String(raw["governorate"] || "القاهرة"),
    area: String(raw["area"] || ""),
    address: String(raw["address"] || ""),
    branch: String(branch["name"] || raw["branchName"] || raw["branchId"] || ""),
    payment: (raw["paymentMethod"] || raw["payment"] || "cod") as Order["payment"],
    source: (raw["source"] || "web") as Order["source"],
    status: (raw["status"] || "pending") as OrderStatus,
    ...(raw["notes"] ? { notes: String(raw["notes"]) } : {}),
    ...(raw["couponCode"] ? { coupon: String(raw["couponCode"]) } : {}),
    subtotal: fromMinor(subtotalMinor),
    delivery: fromMinor(deliveryMinor),
    discount: fromMinor(discountMinor),
    total: fromMinor(totalMinor),
    createdAt: String(raw["createdAt"] || new Date().toISOString()),
    items: itemsRaw.map((it) => {
      const qty = Number(it["qty"] || it["quantity"] || 1);
      const unitMinor = typeof it["unitMinor"] === "number" ? it["unitMinor"] : (Number(it["unitPriceMinor"]) || 0);
      const variant = it["variantLabel"] ? String(it["variantLabel"]) : it["variant"] ? String(it["variant"]) : it["size"] ? String(it["size"]) : undefined;
      return {
        productId: String(it["productId"] || ""),
        name: String(it["productName"] || it["name"] || ""),
        image: String(it["imageUrl"] || it["image"] || img.mixed),
        variant: variant ?? "",
        qty,
        unitPrice: fromMinor(unitMinor),
      };
    }),
    history: historyRaw.map((h) => ({
      status: (h["to"] || h["status"] || "pending") as OrderStatus,
      at: String(h["createdAt"] || h["at"] || ""),
      by: String(h["actorName"] || h["by"] || "النظام"),
    })),
  };

  return {
    order,
    uuid: String(raw["id"] ?? ""),
    ...(typeof raw["version"] === "number" ? { version: raw["version"] } : {}),
    ...(Array.isArray(raw["allowedTransitions"])
      ? { allowedTransitions: raw["allowedTransitions"] as OrderStatus[] }
      : {}),
  };
}

function AdminOrderDetails() {
  const { id } = Route.useParams();
  const { orders, setOrderStatus, siteContact, cloud } = useStore();
  const localOrder = orders.find((x) => x.id === id);

  const [apiOrder, setApiOrder] = useState<Order | null>(null);
  const [apiUuid, setApiUuid] = useState("");
  const [apiVersion, setApiVersion] = useState<number | undefined>(undefined);
  const [allowedTransitions, setAllowedTransitions] = useState<OrderStatus[] | undefined>(undefined);
  const [loadingApi, setLoadingApi] = useState<boolean>(() => Boolean(getAccessToken("staff")));
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    let active = true;
    const loadOrder = async () => {
      if (!getAccessToken("staff")) {
        setLoadingApi(false);
        return;
      }
      setLoadingApi(true);
      try {
        const res = await adminApi.getOrder(id);
        if (!active) return;
        const mapped = mapApiOrder(res.data);
        setApiOrder(mapped.order);
        setApiUuid(mapped.uuid);
        setApiVersion(mapped.version);
        setAllowedTransitions(mapped.allowedTransitions);
      } catch (err) {
        if (!active) return;
        if (!isNetworkError(err)) {
          // If id was orderNumber instead of UUID, try listing orders to resolve UUID
          try {
            const list = await adminApi.listOrders({ q: id, limit: 10 });
            const found = (list.data as Record<string, unknown>[]).find(
              (row) => String(row["id"]) === id || String(row["orderNumber"]) === id,
            );
            if (found && found["id"]) {
              const res2 = await adminApi.getOrder(String(found["id"]));
              if (!active) return;
              const mapped = mapApiOrder(res2.data);
              setApiOrder(mapped.order);
              setApiUuid(mapped.uuid);
              setApiVersion(mapped.version);
              setAllowedTransitions(mapped.allowedTransitions);
              return;
            }
          } catch {
            // Fall through to local store
          }
        }
      } finally {
        if (active) setLoadingApi(false);
      }
    };
    void loadOrder();
    const handler = () => void loadOrder();
    window.addEventListener("abutaha-staff-ready", handler);
    const unsubWs = onWsInvalidate(["orders"], () => {
      if (getAccessToken("staff")) void loadOrder();
    });
    return () => {
      active = false;
      window.removeEventListener("abutaha-staff-ready", handler);
      unsubWs();
    };
  }, [id]);

  const o = apiOrder ?? localOrder;

  if (loadingApi && !o) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-card">
        <p className="text-sm font-bold text-muted-foreground">جاري تحميل تفاصيل الطلب...</p>
      </div>
    );
  }

  if (!o) {
    return (
      <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-card">
        <h1 className="text-xl font-extrabold">الطلب غير موجود</h1>
        <p className="mt-1 text-sm text-muted-foreground">لم يتم العثور على طلب برقم #{id}.</p>
        <Button asChild variant="gold" className="mt-5 h-10 rounded-xl">
          <Link to="/admin/orders">
            <ArrowRight className="h-4 w-4" /> العودة إلى الطلبات
          </Link>
        </Button>
      </div>
    );
  }

  const idx = statusFlow.indexOf(o.status);

  const handleStatusChange = async (next: OrderStatus) => {
    if (next === o.status || updatingStatus) return;
    if (getAccessToken("staff")) {
      if (!apiOrder || !apiUuid) {
        toast.error("تعذر تحميل الطلب من الخادم. حدّث الصفحة ثم حاول مرة أخرى");
        return;
      }
      setUpdatingStatus(true);
      try {
        // The page URL carries the order number; the API only accepts the order UUID here.
        const res = await adminApi.transitionOrderStatus(
          apiUuid,
          next,
          undefined,
          apiVersion !== undefined ? String(apiVersion) : undefined,
        );
        const mapped = mapApiOrder(res);
        setApiOrder(mapped.order);
        setApiVersion(mapped.version);
        setAllowedTransitions(mapped.allowedTransitions);
        toast.success(`تم تحديث حالة الطلب #${o.id} إلى "${statusLabels[next]}"`);
        void cloud.retry();
      } catch (err) {
        if (err instanceof ApiProblemError) {
          toast.error(err.messageAr || "تعذر تحديث حالة الطلب");
        } else if (isNetworkError(err)) {
          toast.error("انقطع الاتصال ولم يتأكد تغيير الحالة. حدّث الصفحة للتأكد ثم حاول مرة أخرى");
        } else {
          toast.error("حدث خطأ أثناء تحديث حالة الطلب");
        }
      } finally {
        setUpdatingStatus(false);
      }
      return;
    }
    setOrderStatus(o.id, next);
    toast.success(`تم تحديث حالة الطلب #${o.id} إلى "${statusLabels[next]}"`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="outline" size="sm" className="h-10 rounded-xl">
          <Link to="/admin/orders">
            <ArrowRight className="h-4 w-4" /> العودة للطلبات
          </Link>
        </Button>
        <span className="text-xs text-muted-foreground" suppressHydrationWarning>
          تاريخ الإنشاء: {new Date(o.createdAt).toLocaleString("en-GB")}
        </span>
      </div>

      <PageHead title={`طلب #${o.id}`}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge s={o.status} />
          <select
            aria-label="تحديث حالة الطلب"
            value={o.status}
            disabled={updatingStatus}
            onChange={(e) => void handleStatusChange(e.target.value as OrderStatus)}
            className={`${inputCls} h-10 rounded-xl font-bold`}
          >
            {Object.entries(statusLabels).map(([k, v]) => {
              const disabledOpt =
                allowedTransitions && k !== o.status && !allowedTransitions.includes(k as OrderStatus);
              return (
                <option key={k} value={k} disabled={disabledOpt}>
                  {v}
                </option>
              );
            })}
          </select>
          <Button
            type="button"
            variant="gold"
            className="h-10 rounded-xl"
            onClick={async () => {
              await downloadOrderReceipt(o, siteContact);
              toast.success(`تم تحميل إيصال الطلب #${o.id} بصيغة PNG`);
            }}
          >
            <Download className="h-4 w-4" /> تحميل الإيصال
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-10 rounded-xl"
            onClick={() => window.print()}
          >
            <Printer className="h-4 w-4" /> طباعة
          </Button>
        </div>
      </PageHead>

      {/* Progress */}
      <Panel title="تقدم الطلب">
        {o.status === "cancelled" ? (
          <p className="flex items-center gap-2 font-bold text-destructive">
            <XCircle className="h-5 w-5" /> تم إلغاء هذا الطلب
          </p>
        ) : (
          <ol className="flex items-start gap-2">
            {statusFlow.map((s, i) => (
              <li key={s} className="flex flex-1 flex-col items-center text-center">
                <button
                  type="button"
                  onClick={() => handleStatusChange(s)}
                  className={`flex h-10 w-10 items-center justify-center rounded-full transition-transform hover:scale-105 ${
                    i <= idx
                      ? "bg-gold-grad text-brown-deep shadow-gold"
                      : "border border-border bg-background text-muted-foreground"
                  }`}
                  title={`تغيير الحالة إلى ${statusLabels[s]}`}
                >
                  {i <= idx ? <Check className="h-5 w-5" /> : i + 1}
                </button>
                <span className={`mt-1.5 text-xs font-bold ${i <= idx ? "text-foreground" : "text-muted-foreground"}`}>
                  {statusLabels[s]}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Panel>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        {/* Items */}
        <Panel title={`المنتجات (${o.items.length})`}>
          <ul className="divide-y divide-border">
            {o.items.map((item, k) => (
              <li key={k} className="flex items-center gap-3 py-3">
                <img src={item.image} alt="" className="h-14 w-16 shrink-0 rounded-xl border border-border object-cover" />
                <div className="min-w-0 flex-1">
                  <b className="block truncate">{item.name}</b>
                  <span className="text-xs text-muted-foreground">
                    {item.variant} • {fmt(item.unitPrice)} ج.م × {item.qty}
                  </span>
                </div>
                <b className="shrink-0 text-price tabular-nums">{fmt(item.unitPrice * item.qty)} ج.م</b>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">المجموع الفرعي</dt>
              <dd className="font-bold tabular-nums">{fmt(o.subtotal)} ج.م</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">رسوم التوصيل</dt>
              <dd className="font-bold tabular-nums">{fmt(o.delivery)} ج.م</dd>
            </div>
            {o.discount > 0 && (
              <div className="flex justify-between text-success">
                <dt>الخصم</dt>
                <dd className="font-bold tabular-nums">-{fmt(o.discount)} ج.م</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-3 text-base font-extrabold">
              <dt>الإجمالي</dt>
              <dd className="text-price tabular-nums">{fmt(o.total)} ج.م</dd>
            </div>
          </dl>
        </Panel>

        {/* Customer & Metadata */}
        <div className="space-y-5">
          <Panel title="بيانات العميل والتوصيل">
            <dl className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <div>
                  <dt className="text-xs text-muted-foreground">العميل</dt>
                  <dd className="font-bold">{o.customer}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <div>
                  <dt className="text-xs text-muted-foreground">الهاتف</dt>
                  <dd dir="ltr" className="text-right font-bold">{o.phone}</dd>
                </div>
              </div>
              {o.email && (
                <div>
                  <dt className="text-xs text-muted-foreground">البريد الإلكتروني</dt>
                  <dd dir="ltr" className="text-right font-bold">{o.email}</dd>
                </div>
              )}
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                <div>
                  <dt className="text-xs text-muted-foreground">العنوان</dt>
                  <dd className="font-bold">{o.governorate} — {o.area}</dd>
                  <dd className="text-xs text-muted-foreground">{o.address}</dd>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-border pt-3">
                <div>
                  <dt className="text-xs text-muted-foreground">الفرع</dt>
                  <dd className="font-bold">{o.branch || "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">طريقة الدفع</dt>
                  <dd className="font-bold">{paymentLabels[o.payment]}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">المصدر</dt>
                  <dd className="font-bold">{sourceLabels[o.source]}</dd>
                </div>
              </div>
            </dl>
          </Panel>

          <Panel title="سجل الحالات">
            {o.history.length ? (
              <ul className="space-y-2.5 text-sm">
                {o.history.map((h, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 rounded-xl bg-secondary/40 px-3 py-2">
                    <div>
                      <b className="text-foreground">{statusLabels[h.status]}</b>
                      <span className="mr-2 text-xs text-muted-foreground">— {h.by}</span>
                    </div>
                    <span className="text-[11px] text-muted-foreground" suppressHydrationWarning>
                      {new Date(h.at).toLocaleString("en-GB")}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">لا يوجد سجل تغييرات بعد</p>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
