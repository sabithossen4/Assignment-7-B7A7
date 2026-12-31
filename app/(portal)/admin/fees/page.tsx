import { Fees } from "@/components/finance";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Fees · admin" };
export default function Page() {
  return (
    <>
      <small>admin / Campus portal</small>
      <h1>Fees</h1>
      <Suspense fallback={<Loading />}>
        <Fees role="admin" />
      </Suspense>
    </>
  );
}
