import { Auditlog } from "@/components/admin";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Audit log · admin" };
export default function Page() {
  return (
    <>
      <small>admin / Campus portal</small>
      <h1>Audit log</h1>
      <Suspense fallback={<Loading />}>
        <Auditlog />
      </Suspense>
    </>
  );
}
