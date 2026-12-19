import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { Price } from "@/components/site/Shared";
import { fromMinor } from "@/lib/api/client";
import { storefrontApi, type TrackOrderResponse } from "@/lib/api/storefront";
import { onWsInvalidate, realtimeWs } from "@/lib/api/ws";
import { paymentLabels, statusFlow, statusLabels, type OrderStatus } from "@/lib/data";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/orders/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `تتبع الطلب #${params.id} | أبو طه` },
      { name: "description", content: "تابع حالة طلبك من أبو طه للحلويات." },
      { property: "og:title", content: "تتبع الطلب | أبو طه" },
      { property: "og:description", content: "حالة طلبك لحظة بلحظة." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Track,
});

function Track() {
  const { id } = Route.useParams();
  const { orders } = useStore();
  const localOrder = orders.find((x) => x.id === id);
  const [remoteOrder, setRemoteOrder] = useState<TrackOrderResponse | null>(null);
  const [loading, setLoading] = useState(!localOrder);

  useEffect(() => {
    if (localOrder) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    realtimeWs.trackOrder(id);
    const load = async () => {
      try {
        const res = await storefrontApi.trackByToken(id);
        if (!cancelled) setRemoteOrder(res);
      } catch {
        /* ignore if offline or unknown token */
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    const unsub = onWsInvalidate(["orders"], () => {
      void load();
    });
    return () => {
      cancelled = true;
      unsub();
    };
  }, [id, localOrder]);

  if (loading) {
    return <div className="container-site py-20 text-center text-muted-foreground">جارٍ تحميل بيانات الطلب...</div>;
  }

  if (!localOrder && !remoteOrder) {
    return (
      <div className="container-site py-20 text-center">
        <h1 className="text-2xl font-bold">الطلب غير موجود</h1>
        <Link to="/account" className="mt-3 inline-block text-gold underline">طلباتي</Link>
      </div>
    );
  }

  const orderStatus = (localOrder?.status ?? remoteOrder!.status) as OrderStatus;
  const orderNumber = localOrder?.id ?? remoteOrder!.orderNumber;
  const total = localOrder ? localOrder.total : fromMinor(remoteOrder!.totals.totalMinor);
  const idx = statusFlow.indexOf(orderStatus);

  return (
    <div className="container-site max-w-3xl py-10">
      <h1 className="text-3xl font-extrabold">تتبع الطلب #{orderNumber}</h1>
      <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-card">
        {orderStatus === "cancelled" ? (
          <p className="flex items-center gap-2 font-bold text-destructive"><XCircle />تم إلغاء الطلب</p>
        ) : (
          <ol className="flex items-start">
            {statusFlow.map((s, i) => (
              <li key={s} className="flex flex-1 flex-col items-center text-center">
                <span className={`flex h-10 w-10 items-center justify-center rounded-full ${i <= idx ? "bg-gold-grad text-brown-deep" : "border border-border text-muted-foreground"}`}>
                  {i <= idx ? <Check className="h-5 w-5" /> : i + 1}
                </span>
                <span className={`mt-1 text-xs font-bold ${i <= idx ? "" : "text-muted-foreground"}`}>{statusLabels[s]}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="mt-6 rounded-2xl border border-border bg-card p-6 shadow-card">
        {localOrder ? (
          <>
            <ul className="divide-y divide-border">
              {localOrder.items.map((i, k) => (
                <li key={k} className="flex items-center gap-3 py-3">
                  <img src={i.image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                  <div className="flex-1"><b>{i.name}</b><div className="text-xs text-muted-foreground">{i.variant} × {i.qty}</div></div>
                  <Price value={i.unitPrice * i.qty} />
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-between border-t border-border pt-3 font-extrabold">
              <span>الإجمالي ({paymentLabels[localOrder.payment]})</span>
              <Price value={total} />
            </div>
          </>
        ) : (
          <>
            <ul className="divide-y divide-border">
              {remoteOrder!.items.map((i, k) => (
                <li key={k} className="flex items-center gap-3 py-3">
                  {i.imageUrl && <img src={i.imageUrl} alt="" className="h-12 w-12 rounded-lg object-cover" />}
                  <div className="flex-1"><b>{i.name}</b><div className="text-xs text-muted-foreground">{i.variantLabel} × {i.qty}</div></div>
                  <Price value={fromMinor(i.lineTotalMinor)} />
                </li>
              ))}
            </ul>
            <div className="mt-3 flex justify-between border-t border-border pt-3 font-extrabold">
              <span>الإجمالي</span>
              <Price value={total} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
