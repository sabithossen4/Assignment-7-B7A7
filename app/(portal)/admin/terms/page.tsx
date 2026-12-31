import { Terms } from "@/components/admin";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Terms · admin" };
export default function Page() {
  return (
    <>
      <small>admin / Campus portal</small>
      <h1>Terms</h1>
      <Suspense fallback={<Loading />}>
        <Terms />
      </Suspense>
    </>
  );
}
