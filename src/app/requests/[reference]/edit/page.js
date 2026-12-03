import { Suspense } from "react";
import EditRequest from "@/components/EditRequest";
import { LoadingState } from "@/components/ui";

export default function EditRequestPage() {
  return (
    <Suspense fallback={<LoadingState label="Loading request…" />}>
      <EditRequest />
    </Suspense>
  );
}
