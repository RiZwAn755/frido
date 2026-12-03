import { Suspense } from "react";
import RequestDetail from "@/components/RequestDetail";
import { LoadingState } from "@/components/ui";

export default function RequestPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading request…" />}>
      <RequestDetail />
    </Suspense>
  );
}
