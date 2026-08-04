import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/social/reset-password-form";

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="relative min-h-screen bg-slate-950 px-4 py-12 text-white">
          <div className="mx-auto w-full max-w-md rounded-3xl border border-white/10 bg-white/5 p-6">
            Loading reset form...
          </div>
        </main>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
