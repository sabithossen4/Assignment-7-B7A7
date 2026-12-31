import { Payments } from "@/components/finance";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Payments · admin" };
export default function Page() {
  return (
    <>
      <small>admin / Campus portal</small>
      <h1>Payments</h1>
      <Suspense fallback={<Loading />}>
        <Payments role="admin" />
      </Suspense>
    </>
  );
}
