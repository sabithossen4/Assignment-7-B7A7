import { Reports } from "@/components/teaching";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Reports · instructor" };
export default function Page() {
  return (
    <>
      <small>instructor / Campus portal</small>
      <h1>Reports</h1>
      <Suspense fallback={<Loading />}>
        <Reports />
      </Suspense>
    </>
  );
}
