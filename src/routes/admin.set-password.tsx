import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ApiProblemError } from "@/lib/api/client";
import { staffAuth } from "@/lib/api/auth";
import { img } from "@/lib/images";

export const Route = createFileRoute("/admin/set-password")({
  head: () => ({
    meta: [
      { title: "تعيين كلمة المرور | إدارة أبو طه" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: SetStaffPassword,
});

function SetStaffPassword() {
  const navigate = useNavigate();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Read token from URL fragment (#token=...) so it is never sent in query logs, then scrub it immediately.
    const hash = window.location.hash.replace(/^#/, "");
    const params = new URLSearchParams(hash);
    const t = params.get("token")?.trim() ?? "";
    if (t) {
      setToken(t);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!token) {
      setError("رابط تعيين كلمة المرور غير صالح أو منتهي الصلاحية");
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError("كلمة المرور يجب أن تكون بين 8 و 128 حرفاً");
      return;
    }
    if (password !== confirm) {
      setError("كلمتا المرور غير متطابقتين");
      return;
    }

    setBusy(true);
    try {
      await staffAuth.resetPassword(token, password);
      toast.success("تم تعيين كلمة المرور بنجاح، يمكنك تسجيل الدخول الآن");
      navigate({ to: "/admin" });
    } catch (err) {
      setError(err instanceof ApiProblemError ? err.messageAr : "تعذر تعيين كلمة المرور");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-card">
        <div className="mb-6 flex flex-col items-center text-center">
          <img src={img.logoDark} alt="أبو طه" className="h-16 w-auto" />
          <h1 className="mt-3 text-2xl font-extrabold">تعيين كلمة المرور</h1>
          <p className="mt-1 text-sm text-muted-foreground">أدخل كلمة مرور قوية من 8 أحرف على الأقل</p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <label className="grid gap-1.5 text-sm font-bold">
            <span>كلمة المرور الجديدة</span>
            <div className="relative">
              <input
                required
                dir="ltr"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="8 أحرف على الأقل"
                className="h-11 w-full rounded-xl border border-border bg-background px-4 pl-10 text-right text-sm outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="button"
                aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                onClick={() => setShow((v) => !v)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          <label className="grid gap-1.5 text-sm font-bold">
            <span>تأكيد كلمة المرور</span>
            <div className="relative">
              <input
                required
                dir="ltr"
                type={show ? "text" : "password"}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="أعد كتابة كلمة المرور"
                className="h-11 w-full rounded-xl border border-border bg-background px-4 pl-10 text-right text-sm outline-none focus:ring-2 focus:ring-ring"
              />
              <button
                type="button"
                aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                onClick={() => setShow((v) => !v)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </label>

          {error && <p role="alert" className="text-sm font-bold text-destructive">{error}</p>}

          <Button type="submit" variant="gold" disabled={busy} className="h-11 w-full rounded-xl text-base">
            <KeyRound className="h-4 w-4" /> {busy ? "جارٍ الحفظ..." : "حفظ كلمة المرور"}
          </Button>
        </form>

        <div className="mt-5 border-t border-border pt-4 text-center">
          <Link to="/admin" className="text-sm font-bold text-muted-foreground hover:text-gold">
            العودة لتسجيل الدخول
          </Link>
        </div>
      </div>
    </div>
  );
}
