import { Suspense } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { Skeleton } from "@/components/ui/Skeleton";
import { TransactionRoomView } from "@/modules/transactions/TransactionRoomView";

async function TransactionRoomLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <RouteGuard requireVerified>
      <TransactionRoomView transactionId={id} />
    </RouteGuard>
  );
}

export default function TransactionRoomPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1200px] px-5 py-10 lg:px-8">
          <Skeleton className="h-[520px] w-full rounded-3xl" />
        </div>
      }
    >
      <TransactionRoomLoader params={params} />
    </Suspense>
  );
}
