import { createFileRoute, Link } from "@tanstack/react-router";
import { Banknote, Check, CheckCircle2, CreditCard, Lock, MapPin, ReceiptText, ShoppingBag, Trash2, User, Wallet } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Price, QtyStepper } from "@/components/site/Shared";
import { accountApi, type CustomerAddress } from "@/lib/api/account";
import { ApiProblemError, fromMinor, getAccessToken } from "@/lib/api/client";
import { storefrontApi, type ApiDeliveryZone, type ApiSiteConfig, type CartQuoteResponse, type DeliveryDayAvailability } from "@/lib/api/storefront";
import { applyCoupon, DELIVERY_FEE, paymentLabels, statusLabels, type Order, type OrderStatus } from "@/lib/data";
import { checkoutKey, clearCheckoutKey } from "@/lib/checkout";
import { useStore } from "@/lib/store";
import { img } from "@/lib/images";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "السلة وإتمام الطلب | أبو طه للحلويات" },
      { name: "description", content: "راجع سلتك وأكمل طلبك من أبو طه للحلويات بخطوات بسيطة." },
      { property: "og:title", content: "إتمام الطلب | أبو طه" },
      { property: "og:description", content: "أكمل طلبك من أبو طه بخطوات بسيطة." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CartPage,
});

const steps = ["السلة", "بيانات الطلب", "الدفع", "تأكيد الطلب"];
const field = "h-11 w-full rounded-xl border border-border bg-card px-4 text-sm outline-none focus:ring-2 focus:ring-ring aria-[invalid=true]:border-destructive";

function CartPage() {
  const { cart, setQty, removeFromCart, clearCart, branches, coupons, user } = useStore();
  const [step, setStep] = useState(0);
  const [code, setCode] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponErr, setCouponErr] = useState("");
  const [payment, setPayment] = useState<Order["payment"]>("cod");
  const [errors, setErrors] = useState<Partial<Record<"name" | "phone" | "email" | "governorate" | "area" | "address", string>>>({});
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [trackingToken, setTrackingToken] = useState<string | null>(null);
  const [siteConfig, setSiteConfig] = useState<ApiSiteConfig | null>(null);
  const [zones, setZones] = useState<ApiDeliveryZone[]>([]);
  const [customerName, setCustomerName] = useState(user?.name ?? "");
  const [customerPhone, setCustomerPhone] = useState(user?.phone ?? "");
  const [customerEmail, setCustomerEmail] = useState(user?.email ?? "");
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [gov, setGov] = useState("");
  const [area, setArea] = useState("");
  const [addressText, setAddressText] = useState("");
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id ?? "");
  const [slot, setSlot] = useState<"asap" | "12-15" | "15-18" | "18-21">("asap");
  const [selectedSlotId, setSelectedSlotId] = useState<string>("asap");
  const [availability, setAvailability] = useState<DeliveryDayAvailability[]>([]);
  const [quote, setQuote] = useState<CartQuoteResponse | null>(null);
  const [submitError, setSubmitError] = useState("");

  useEffect(() => {
    if (branches[0]?.id && !branches.some((b) => b.id === selectedBranchId)) {
      setSelectedBranchId(branches[0].id);
    }
  }, [branches, selectedBranchId]);

  useEffect(() => {
    if (!user) return;
    setCustomerName((prev) => prev || user.name || "");
    setCustomerPhone((prev) => prev || user.phone || "");
    setCustomerEmail((prev) => prev || user.email || "");
  }, [user]);

  useEffect(() => {
    if (!getAccessToken("customer")) return;
    let cancelled = false;
    accountApi
      .listAddresses()
      .then(({ data: list }) => {
        if (cancelled) return;
        setAddresses(list);
        const def = list.find((a) => a.isDefault) ?? list[0];
        if (def) {
          setSelectedAddressId((prev) => prev || def.id);
          setGov((prev) => prev || def.city || "");
          setArea((prev) => prev || def.district || "");
          setAddressText((prev) => prev || def.details || "");
        }
      })
      .catch(() => {
        /* ignore if unauthenticated or offline */
      });
    return () => { cancelled = true; };
  }, [user?.phone]);

  useEffect(() => {
    let cancelled = false;
    storefrontApi
      .getSiteConfig()
      .then((cfg) => {
        if (cancelled) return;
        setSiteConfig(cfg);
        setZones(cfg.deliveryZones ?? []);
        if (!cfg.payments[payment]) {
          const fallback = (["cod", "card", "wallet"] as const).find((k) => cfg.payments[k]);
          if (fallback) setPayment(fallback);
        }
      })
      .catch(() => {
        /* offline fallback */
      });
    return () => { cancelled = true; };
  }, []);

  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const selectedZone = zones.find((z) => z.city === gov && z.district === area) ?? zones.find((z) => z.city === gov);

  const loadAvailability = useCallback(async (branchId: string, zoneId?: string) => {
    if (!uuidRegex.test(branchId)) {
      setAvailability([]);
      return;
    }
    try {
      const res = await storefrontApi.getDeliveryAvailability({
        branchId,
        ...(zoneId && uuidRegex.test(zoneId) ? { zoneId } : {}),
        days: 7,
      });
      setAvailability(res.data ?? []);
    } catch {
      setAvailability([]);
    }
  }, []);

  useEffect(() => {
    if (!selectedBranchId) return;
    void loadAvailability(selectedBranchId, selectedZone?.id);
  }, [selectedBranchId, selectedZone?.id, loadAvailability]);

  useEffect(() => {
    if (!cart.length || !cart.every((c) => uuidRegex.test(c.productId))) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    storefrontApi
      .quoteCart({
        items: cart.map((c) => ({
          productId: c.productId,
          ...(c.sizeId ? { sizeId: c.sizeId } : {}),
          ...(c.weightId ? { weightId: c.weightId } : {}),
          addonIds: c.addonIds ?? [],
          qty: c.qty,
        })),
        ...(coupon ? { couponCode: coupon.code } : {}),
        ...(selectedZone ? { zoneId: selectedZone.id } : {}),
      })
      .then((q) => {
        if (!cancelled) {
          setQuote(q);
          if (q.coupon) {
            if (!q.coupon.applied) {
              setCouponErr(q.coupon.error || "كود الخصم غير صالح");
            } else {
              setCouponErr("");
            }
          }
        }
      })
      .catch(() => { /* fallback to local calc */ });
    return () => { cancelled = true; };
  }, [cart, coupon, selectedZone?.id]);

  const subtotal = quote ? fromMinor(quote.totals.subtotalMinor) : cart.reduce((s, c) => s + c.unitPrice * c.qty, 0);
  const discount = coupon ? applyCoupon(coupon.code, subtotal, coupons) : null;
  const disc = quote ? fromMinor(quote.totals.discountMinor) : (discount && discount.ok ? discount.discount : 0);
  const delivery = quote ? fromMinor(quote.totals.deliveryMinor) : (cart.length ? (selectedZone ? fromMinor(selectedZone.deliveryCostMinor) : DELIVERY_FEE) : 0);
  const total = quote ? fromMinor(quote.totals.totalMinor) : subtotal + delivery - disc;

  const tryCoupon = () => {
    const trimmed = code.trim();
    if (!trimmed) {
      setCoupon(null);
      setCouponErr("يرجى إدخال كود الخصم");
      return;
    }
    if (cart.length && cart.every((c) => uuidRegex.test(c.productId))) {
      setCouponErr("");
      setCoupon({ code: trimmed.toUpperCase(), discount: 0 });
      return;
    }
    const r = applyCoupon(trimmed, subtotal, coupons);
    if (r.ok) { setCoupon({ code: r.coupon.code, discount: r.discount }); setCouponErr(""); } else { setCoupon(null); setCouponErr(r.error); }
  };

  const ordersBlocked = siteConfig?.acceptOrders === false;
  // Items added while the shop was offline carry local ids that the server cannot accept.
  const staleItems = siteConfig ? cart.filter((c) => !uuidRegex.test(c.productId)) : [];
  const quoteBlocked = staleItems.length > 0 || (quote ? !quote.canCheckout : false);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (submitting || ordersBlocked || quoteBlocked) return;
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? "").trim();
    const errs: Partial<Record<"name" | "phone" | "email" | "governorate" | "area" | "address", string>> = {};
    if (v("name").length < 3) errs.name = "يرجى إدخال الاسم بالكامل";
    if (!/^\+?[0-9\s]{10,15}$/.test(v("phone"))) errs.phone = "رقم الهاتف غير صحيح";
    if (v("email") && !/^\S+@\S+\.\S+$/.test(v("email"))) errs.email = "البريد الإلكتروني غير صحيح";
    if (!v("governorate")) errs.governorate = "اختر المحافظة";
    if (!v("area")) errs.area = "اختر المنطقة";
    if (v("address").length < 5) errs.address = "يرجى إدخال العنوان بالتفصيل";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const fail = (message: string) => {
      setSubmitError(message);
      toast.error(message);
      setSubmitting(false);
      setStep(1);
    };
    setSubmitError("");
    setSubmitting(true);
    setStep(2);

    const branchObj = branches.find((b) => b.id === v("branch"));
    if (!branchObj || !uuidRegex.test(branchObj.id) || !cart.every((c) => uuidRegex.test(c.productId))) {
      fail("لم يتم إرسال طلبك: تعذر الاتصال بالمتجر. سلتك محفوظة، حدّث الصفحة وحاول مرة أخرى.");
      return;
    }

    void (async () => {
      try {
        const allZones = zones.length ? zones : (await storefrontApi.getDeliveryZones()).data;
        const matchedZone =
          allZones.find((z) => z.city === v("governorate") && z.district === v("area"));
        if (!matchedZone) {
          setZones(allZones);
          setArea("");
          fail("لم يتم إرسال طلبك: اختر منطقة التوصيل من القائمة المحدّثة ثم حاول مرة أخرى.");
          return;
        }

        const created = await storefrontApi.createOrder(
          {
            customer: { name: v("name"), phone: v("phone"), ...(v("email") ? { email: v("email") } : {}) },
            delivery: {
              zoneId: matchedZone.id,
              address: v("address"),
              branchId: branchObj.id,
              ...(availability.length > 0 && selectedSlotId !== "asap"
                ? { slotId: selectedSlotId }
                : { slot }),
            },
            ...(v("notes") ? { notes: v("notes") } : {}),
            paymentMethod: payment,
            items: cart.map((c) => ({
              productId: c.productId,
              ...(c.sizeId ? { sizeId: c.sizeId } : {}),
              ...(c.weightId ? { weightId: c.weightId } : {}),
              addonIds: c.addonIds ?? [],
              qty: c.qty,
            })),
            ...(coupon ? { couponCode: coupon.code } : {}),
            captchaToken: "local-dev",
          },
          checkoutKey(cart),
        );

        const mappedOrder: Order = {
          id: created.orderNumber,
          customer: v("name"),
          phone: v("phone"),
          email: v("email"),
          governorate: v("governorate"),
          area: v("area"),
          address: v("address"),
          branch: branchObj.name,
          payment,
          items: cart.map(({ key: _k, ...c }) => c),
          subtotal: fromMinor(created.totals.subtotalMinor),
          delivery: fromMinor(created.totals.deliveryMinor),
          discount: fromMinor(created.totals.discountMinor),
          total: fromMinor(created.totals.totalMinor),
          status: (created.status as OrderStatus) || "new",
          source: "website",
          createdAt: created.createdAt,
          history: [{ status: "new", at: created.createdAt, by: "العميل" }],
        };
        setTrackingToken(created.trackingToken ?? null);
        setOrder(mappedOrder);
        clearCheckoutKey();
        clearCart();
        setStep(3);
        setSubmitting(false);
        window.scrollTo({ top: 0 });
        return;
      } catch (err) {
        if (!(err instanceof ApiProblemError) || err.status >= 500) {
          // The order may or may not have arrived; the same key makes a retry safe.
          fail("لم يصلنا تأكيد طلبك بسبب مشكلة في الاتصال. سلتك وبياناتك محفوظة، اضغط «تأكيد الطلب» مرة أخرى ولن يتكرر الطلب.");
          return;
        }
        if (err.code === "IDEMPOTENCY_MISMATCH") {
          clearCheckoutKey();
          fail("وصلنا طلب سابق بنفس السلة لكن ببيانات مختلفة. تواصل معنا لتعديله، أو اضغط «تأكيد الطلب» مرة أخرى لإرسال طلب جديد.");
          return;
        }
        if (err.status === 409 || err.code === "DELIVERY_SLOT_UNAVAILABLE") {
          setSelectedSlotId("asap");
          void loadAvailability(branchObj.id, selectedZone?.id);
        }
        fail(err.messageAr);
      }
    })();
  };

  if (step === 3 && order) {
    return (
      <div className="container-site py-6 md:py-8"><Stepper step={4} />
        <div className="mx-auto mt-8 max-w-3xl">
          <div className="mb-6 text-center" role="status">
            <CheckCircle2 className="mx-auto h-12 w-12 text-success" strokeWidth={1.5} />
            <h1 className="mt-3 text-2xl font-extrabold md:text-3xl">تم تأكيد طلبك بنجاح</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">شكراً لاختيارك أبو طه. سنتواصل معك قريباً لتأكيد تفاصيل الطلب.</p>
          </div>
          <article aria-label="إيصال الطلب" className="overflow-hidden rounded-2xl border border-border border-t-4 border-t-gold bg-card shadow-card">
            <header className="flex flex-wrap items-center justify-between gap-4 bg-secondary/50 px-5 py-6 sm:px-8">
              <div>
                <img src={img.logo} alt="أبو طه للحلويات" width={1920} height={640} className="h-12 w-36 object-contain sm:h-14 sm:w-42" />
                <h2 className="mt-1 flex items-center gap-2 text-sm font-semibold text-muted-foreground"><ReceiptText className="h-4 w-4 text-gold" /> إيصال الطلب</h2>
              </div>
              <div className="text-end">
                <p className="text-xs text-muted-foreground">رقم الطلب</p>
                <p className="mt-1 text-2xl font-extrabold tracking-wide text-brown" dir="ltr">#{order.id}</p>
                <time dateTime={order.createdAt} className="mt-1 block text-xs text-muted-foreground">{new Date(order.createdAt).toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}</time>
              </div>
            </header>
            <div className="px-5 sm:px-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-border py-4">
                <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-secondary px-3 py-1.5 text-xs font-bold text-brown"><Check className="h-3.5 w-3.5" /> حالة الطلب: {statusLabels[order.status]}</span>
                <span className="text-xs text-muted-foreground">يرجى الاحتفاظ برقم الطلب للمتابعة</span>
              </div>
              <div className="grid gap-5 border-b border-dashed border-border py-5 text-sm sm:grid-cols-2">
                <section aria-label="بيانات العميل">
                  <h3 className="mb-2 flex items-center gap-2 font-bold text-brown"><User className="h-4 w-4 text-gold" /> بيانات العميل</h3>
                  <p className="font-semibold">{order.customer}</p>
                  <p className="mt-1 text-muted-foreground"><bdi dir="ltr">{order.phone}</bdi></p>
                  {order.email && <p className="mt-1 break-all text-muted-foreground"><bdi dir="ltr">{order.email}</bdi></p>}
                </section>
                <section aria-label="عنوان التوصيل">
                  <h3 className="mb-2 flex items-center gap-2 font-bold text-brown"><MapPin className="h-4 w-4 text-gold" /> عنوان التوصيل</h3>
                  <p className="break-words leading-6">{order.address}</p>
                  <p className="text-muted-foreground">{order.area}، {order.governorate}</p>
                  <p className="mt-2 text-xs text-muted-foreground">الفرع: {order.branch}</p>
                </section>
              </div>
              <section aria-label="تفاصيل الأصناف" className="py-5">
                <h3 className="mb-4 font-bold text-brown">تفاصيل الطلب</h3>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 rounded-lg bg-muted px-3 py-2 text-xs font-semibold text-muted-foreground"><span>الصنف / الكمية</span><span>الإجمالي</span></div>
                <ul className="divide-y divide-border">
                  {order.items.map((item, index) => (
                    <li key={`${item.productId}-${index}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 px-3 py-4">
                      <div className="min-w-0">
                        <p className="break-words text-sm font-bold">{item.name}</p>
                        {item.variant && <p className="mt-1 break-words text-xs text-muted-foreground">{item.variant}</p>}
                        <p className="mt-1 text-xs text-muted-foreground">{item.qty} × {item.unitPrice.toLocaleString("en-US")} ج.م</p>
                      </div>
                      <span className="whitespace-nowrap text-sm font-bold tabular-nums">{(item.unitPrice * item.qty).toLocaleString("en-US")} ج.م</span>
                    </li>
                  ))}
                </ul>
              </section>
              <div className="grid gap-5 border-t border-dashed border-border py-5 sm:grid-cols-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-bold text-brown"><Wallet className="h-4 w-4 text-gold" /> طريقة الدفع</h3>
                  <p className="mt-2 text-sm">{paymentLabels[order.payment]}</p>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">هذا إيصال طلب، وليس تأكيداً لسداد المبلغ.</p>
                </div>
                <dl className="space-y-2 text-sm">
                  <Row k="المجموع الفرعي" v={order.subtotal} />
                  <Row k="رسوم التوصيل" v={order.delivery} />
                  {order.discount > 0 && <Row k="الخصم" v={-order.discount} />}
                  <div className="flex items-center justify-between gap-3 rounded-xl bg-secondary px-4 py-3"><dt className="font-extrabold text-brown">الإجمالي</dt><dd className="whitespace-nowrap text-lg font-extrabold tabular-nums text-brown">{order.total.toLocaleString("en-US")} ج.م</dd></div>
                </dl>
              </div>
            </div>
            <footer className="border-t border-dashed border-border px-5 py-4 text-center text-xs text-muted-foreground">صُنع بكل حب، ليصل إليك بأجود مذاق — أبو طه للحلويات</footer>
          </article>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Button asChild variant="brown" className="h-12 flex-1"><Link to="/orders/$id" params={{ id: trackingToken || order.id }}>تتبع الطلب</Link></Button>
            <Button asChild variant="cream" className="h-12 flex-1"><Link to="/products" search={{ q: undefined, cat: undefined }}>متابعة التسوق</Link></Button>
          </div>
        </div>
      </div>
    );
  }

  if (!cart.length) {
    return (
      <div className="container-site py-8"><Stepper step={1} />
        <div className="mx-auto mt-8 max-w-md rounded-2xl border border-border bg-card p-10 text-center shadow-card">
          <ShoppingBag className="mx-auto h-14 w-14 text-gold" />
          <h1 className="mt-4 text-xl font-extrabold">سلتك فارغة</h1>
          <p className="mt-1 text-muted-foreground">أضف بعض الحلويات اللذيذة للبدء.</p>
          <Button asChild variant="gold" className="mt-5 h-11 px-8"><Link to="/products" search={{ q: undefined, cat: undefined }}>تسوق الآن</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="container-site py-8">
      <Stepper step={step + 1} />
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_380px]">
        <div>
          {step === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
              <h2 className="mb-4 text-xl font-extrabold">سلة التسوق</h2>
              <ul className="divide-y divide-border">
                {cart.map((c) => (
                  <li key={c.key} className="flex flex-wrap items-center gap-4 py-4">
                    <img src={c.image} alt="" className="h-20 w-20 rounded-xl object-cover" />
                    <div className="min-w-32 flex-1"><div className="font-extrabold">{c.name}</div><div className="text-sm text-muted-foreground">{c.variant}</div><Price value={c.unitPrice} className="text-sm" /></div>
                    <QtyStepper value={c.qty} onChange={(n) => setQty(c.key, n)} />
                    <Price value={c.unitPrice * c.qty} className="w-24 text-left" />
                    <button aria-label={`حذف ${c.name}`} onClick={() => removeFromCart(c.key)} className="flex h-11 w-11 items-center justify-center rounded-full text-destructive hover:bg-destructive/10"><Trash2 className="h-5 w-5" /></button>
                  </li>
                ))}
              </ul>
              {ordersBlocked && (
                <p role="alert" className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive">
                  المتجر لا يستقبل طلبات جديدة حالياً. يرجى المحاولة لاحقاً.
                </p>
              )}
              {staleItems.length > 0 && (
                <p role="alert" className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive">
                  هذه المنتجات لم تعد صالحة للطلب: {staleItems.map((c) => c.name).join("، ")}. احذفها من السلة وأضفها مرة أخرى من صفحة المنتجات.
                </p>
              )}
              {quote && quote.problems.length > 0 && (
                <ul role="alert" className="mt-4 space-y-1 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {quote.problems.map((prob, idx) => <li key={idx}>⚠ {prob.messageAr}</li>)}
                </ul>
              )}
              <Button variant="brown" disabled={ordersBlocked || quoteBlocked} className="mt-4 h-12 w-full text-base" onClick={() => setStep(1)}>متابعة إلى بيانات الطلب</Button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-5">
              {ordersBlocked && (
                <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive">
                  المتجر لا يستقبل طلبات جديدة حالياً.
                </p>
              )}
              {staleItems.length > 0 && (
                <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive">
                  هذه المنتجات لم تعد صالحة للطلب: {staleItems.map((c) => c.name).join("، ")}. احذفها من السلة وأضفها مرة أخرى من صفحة المنتجات.
                </p>
              )}
              {quote && quote.problems.length > 0 && (
                <ul role="alert" className="space-y-1 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                  {quote.problems.map((prob, idx) => <li key={idx}>⚠ {prob.messageAr}</li>)}
                </ul>
              )}
              <Card icon={<User />} title="بيانات العميل">
                <div className="grid gap-4 sm:grid-cols-2">
                  <F label="الاسم بالكامل" err={errors.name}><input name="name" value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="أدخل اسمك بالكامل" aria-invalid={!!errors.name} className={field} /></F>
                  <F label="رقم الهاتف" err={errors.phone}><input name="phone" type="tel" dir="ltr" value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="+20 100 000 0000" aria-invalid={!!errors.phone} className={`${field} text-right`} /></F>
                  <F label="البريد الإلكتروني (اختياري)" err={errors.email} full><input name="email" type="email" dir="ltr" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="example@email.com" aria-invalid={!!errors.email} className={`${field} text-right`} /></F>
                </div>
              </Card>
              <Card icon={<MapPin />} title="بيانات التوصيل">
                {addresses.length > 0 && (
                  <div className="mb-4">
                    <F label="اختر من عناوينك المحفوظة">
                      <select
                        className={field}
                        value={selectedAddressId}
                        onChange={(e) => {
                          const addr = addresses.find((a) => a.id === e.target.value);
                          setSelectedAddressId(e.target.value);
                          if (addr) {
                            setGov(addr.city || "");
                            setArea(addr.district || "");
                            setAddressText(addr.details || "");
                          }
                        }}
                      >
                        <option value="">إدخال عنوان جديد...</option>
                        {addresses.map((a) => (
                          <option key={a.id} value={a.id}>{a.label} — {a.city}، {a.district} ({a.details})</option>
                        ))}
                      </select>
                    </F>
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <F label="المحافظة" err={errors.governorate}>
                    <select
                      name="governorate"
                      aria-invalid={!!errors.governorate}
                      className={field}
                      value={gov}
                      onChange={(e) => { setGov(e.target.value); setArea(""); }}
                    >
                      <option value="" disabled>اختر المحافظة</option>
                      {(zones.length ? Array.from(new Set(zones.map((z) => z.city))) : ["القاهرة", "الجيزة"]).map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </F>
                  <F label="المنطقة" err={errors.area}>
                    <select
                      name="area"
                      aria-invalid={!!errors.area}
                      className={field}
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                    >
                      <option value="" disabled>اختر المنطقة</option>
                      {(zones.length
                        ? zones.filter((z) => !gov || z.city === gov).map((z) => z.district)
                        : ["التحرير", "مدينة نصر", "مصر الجديدة", "الدقي", "المهندسين", "الهرم"]
                      ).map((a) => <option key={a} value={a}>{a}</option>)}
                    </select>
                  </F>
                  <F label="العنوان بالتفصيل" err={errors.address} full><input name="address" value={addressText} onChange={(e) => setAddressText(e.target.value)} placeholder="الشارع، رقم المبنى، الدور، الشقة" aria-invalid={!!errors.address} className={field} /></F>
                  <F label="الفرع">
                    <select
                      name="branch"
                      value={selectedBranchId}
                      onChange={(e) => {
                        setSelectedBranchId(e.target.value);
                        setSelectedSlotId("asap");
                      }}
                      className={field}
                    >
                      {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </F>
                  <F label="موعد التوصيل">
                    {availability.length > 0 ? (
                      <select
                        name="slotId"
                        value={selectedSlotId}
                        onChange={(e) => setSelectedSlotId(e.target.value)}
                        className={field}
                      >
                        <option value="asap">في أقرب وقت</option>
                        {availability.map((day) => (
                          <optgroup
                            key={day.date}
                            label={new Date(`${day.date}T12:00:00`).toLocaleDateString("en-GB", {
                              weekday: "long",
                              month: "short",
                              day: "numeric",
                            })}
                          >
                            {day.slots.map((s) => (
                              <option key={s.id} value={s.id} disabled={!s.available}>
                                {s.labelAr}{!s.available && s.reasonAr ? ` (${s.reasonAr})` : ""}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    ) : (
                      <select name="slot" value={slot} onChange={(e) => setSlot(e.target.value as typeof slot)} className={field}>
                        <option value="asap">في أقرب وقت</option>
                        <option value="12-15">12:00 - 3:00 م</option>
                        <option value="15-18">3:00 - 6:00 م</option>
                        <option value="18-21">6:00 - 9:00 م</option>
                      </select>
                    )}
                  </F>
                  <F label="ملاحظات إضافية (اختياري)" full><textarea name="notes" rows={3} placeholder="أي ملاحظات خاصة بالطلب أو التوصيل" className={`${field} h-auto py-3`} /></F>
                </div>
              </Card>
              <Card icon={<CreditCard />} title="طريقة الدفع">
                <div className="grid gap-3 sm:grid-cols-3">
                  {([["cod", "الدفع عند الاستلام", "ادفع نقداً عند استلام الطلب", Banknote], ["card", "بطاقة بنكية", "Visa / Mastercard", CreditCard], ["wallet", "محفظة إلكترونية", "فودافون كاش، أورانج كاش...", Wallet]] as const).map(([id, t, s, I]) => {
                    const enabled = siteConfig ? siteConfig.payments[id] : true;
                    return (
                      <label key={id} className={`relative flex flex-col items-center rounded-xl border-2 p-4 text-center ${!enabled ? "cursor-not-allowed opacity-45" : "cursor-pointer"} ${payment === id ? "border-gold bg-secondary" : "border-border bg-card"}`}>
                        <input type="radio" name="payment" className="sr-only" disabled={!enabled} checked={payment === id} onChange={() => enabled && setPayment(id)} />
                        {payment === id && <Check className="absolute right-2 top-2 h-5 w-5 rounded-full bg-gold p-0.5 text-brown-deep" />}
                        <I className="h-8 w-8 text-gold" /><b className="mt-2">{t}</b><span className="text-xs text-muted-foreground">{enabled ? s : "غير متاح حالياً"}</span>
                      </label>
                    );
                  })}
                </div>
                {payment !== "cod" && <p className="mt-3 text-xs text-muted-foreground">سيتم تحويلك لبوابة الدفع الآمنة — لا نقوم بتخزين بيانات البطاقة.</p>}
              </Card>
              {submitError && (
                <p role="alert" className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-bold text-destructive">{submitError}</p>
              )}
              <Button type="submit" variant="brown" disabled={submitting || ordersBlocked || quoteBlocked} className="h-14 w-full text-lg"><Lock /> {submitting ? "جاري تأكيد الطلب..." : "تأكيد الطلب"}</Button>
              <button type="button" onClick={() => setStep(0)} className="w-full text-sm text-muted-foreground underline">العودة إلى السلة</button>
            </form>
          )}
        </div>
        <aside className="h-fit rounded-2xl border border-border bg-card p-5 shadow-card lg:sticky lg:top-32">
          <h2 className="mb-3 text-xl font-extrabold">ملخص الطلب</h2>
          <ul className="space-y-3">{cart.map((c) => (
            <li key={c.key} className="flex items-center gap-3"><img src={c.image} alt="" className="h-14 w-14 rounded-lg object-cover" /><div className="flex-1 text-sm"><b>{c.name}</b><div className="text-muted-foreground">{c.variant}</div><div className="text-muted-foreground">الكمية: {c.qty}</div></div><Price value={c.unitPrice * c.qty} className="text-sm" /></li>
          ))}</ul>
          <div className="mt-4 flex gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="كود الخصم" aria-label="كود الخصم" dir="ltr" className={`${field} text-right`} />
            <Button type="button" variant="cream" className="h-11 rounded-xl" onClick={tryCoupon}>تطبيق</Button>
          </div>
          {couponErr && <p role="alert" className="mt-1 text-xs text-destructive">⚠ {couponErr}</p>}
          {disc > 0 && <p className="mt-1 text-xs text-success">✓ تم تطبيق الكود {coupon?.code}</p>}
          <dl className="mt-4 space-y-2 border-t border-border pt-4 text-sm">
            <Row k="المجموع الفرعي" v={subtotal} />
            <Row k="رسوم التوصيل" v={delivery} />
            {disc > 0 && <Row k="الخصم" v={-disc} />}
            <div className="flex justify-between border-t border-border pt-3 text-lg font-extrabold"><dt>الإجمالي</dt><dd><Price value={total} /></dd></div>
          </dl>
          <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground"><Lock className="h-3 w-3" />جميع بياناتك محمية ومشفرة</p>
        </aside>
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: number }) { return <div className="flex justify-between"><dt className="text-muted-foreground">{k}</dt><dd className="font-bold">{v.toLocaleString("en-US")} ج.م</dd></div>; }
function Card({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return <section className="rounded-2xl border border-border bg-card p-5 shadow-card"><h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold"><span className="text-gold [&_svg]:h-5 [&_svg]:w-5">{icon}</span>{title}</h2>{children}</section>;
}
function F({ label, err, full, children }: { label: string; err?: string | undefined; full?: boolean; children: React.ReactNode }) {
  return <label className={`block ${full ? "sm:col-span-2" : ""}`}><span className="mb-1.5 block text-sm font-bold">{label}</span>{children}{err && <span role="alert" className="mt-1 block text-xs text-destructive">⚠ {err}</span>}</label>;
}
function Stepper({ step }: { step: number }) {
  return (
    <ol className="mx-auto flex max-w-3xl items-center" aria-label="مراحل الطلب">
      {steps.map((s, i) => (
        <li key={s} className="flex flex-1 items-center last:flex-none">
          <div className="flex flex-col items-center gap-1">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full font-bold ${i + 1 <= step ? "bg-gold-grad text-brown-deep" : "border border-border bg-card text-muted-foreground"}`}>{i + 1 < step ? <Check className="h-5 w-5" /> : i + 1}</span>
            <span className={`whitespace-nowrap text-xs font-bold md:text-sm ${i + 1 <= step ? "text-foreground" : "text-muted-foreground"}`}>{s}</span>
          </div>
          {i < steps.length - 1 && <span className={`mx-2 mb-5 h-0.5 flex-1 ${i + 1 < step ? "bg-gold" : "bg-border"}`} />}
        </li>
      ))}
    </ol>
  );
}
