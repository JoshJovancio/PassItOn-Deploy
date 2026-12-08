import { Suspense } from "react";
import { VerifyOtpView } from "@/modules/auth";
import { Skeleton } from "@/components/ui/Skeleton";

export default function VerifyOtpPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[500px] px-5 py-12">
          <Skeleton className="h-[360px] w-full rounded-[22px]" />
        </div>
      }
    >
      <VerifyOtpView />
    </Suspense>
  );
}
