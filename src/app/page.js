import { Suspense } from "react";
import RequestList from "@/components/RequestList";
import { LoadingState } from "@/components/ui";

export default function HomePage() {
  return (
    <Suspense fallback={<LoadingState label="Loading requests…" />}>
      <RequestList />
    </Suspense>
  );
}
