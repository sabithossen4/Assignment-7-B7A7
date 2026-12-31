import { Overview } from "@/components/overview";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Overview · instructor" };
export default function Page() {
  return (
    <>
      <small>instructor / Campus portal</small>
      <h1>Overview</h1>
      <Suspense fallback={<Loading />}>
        <Overview role="instructor" />
      </Suspense>
    </>
  );
}
