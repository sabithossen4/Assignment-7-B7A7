import { Fees } from "@/components/finance";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Fees · student" };
export default function Page() {
  return (
    <>
      <small>student / Campus portal</small>
      <h1>Fees</h1>
      <Suspense fallback={<Loading />}>
        <Fees role="student" />
      </Suspense>
    </>
  );
}
