import { Suspense } from "react";
import { LoginView } from "@/modules/auth";
import { Skeleton } from "@/components/ui/Skeleton";

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[980px] px-5 py-12">
          <Skeleton className="h-[450px] w-full rounded-[25px]" />
        </div>
      }
    >
      <LoginView />
    </Suspense>
  );
}
