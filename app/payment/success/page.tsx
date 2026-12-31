import { Return } from "@/components/finance";
import { Suspense } from "react";
import Loading from "@/app/loading";
export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Return cancel={false} />
    </Suspense>
  );
}
