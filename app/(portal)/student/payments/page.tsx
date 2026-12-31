import { Payments } from "@/components/finance";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Payments · student" };
export default function Page() {
  return (
    <>
      <small>student / Campus portal</small>
      <h1>Payments</h1>
      <Suspense fallback={<Loading />}>
        <Payments role="student" />
      </Suspense>
    </>
  );
}
