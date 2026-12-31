import { Directory } from "@/components/admin";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Directory · admin" };
export default function Page() {
  return (
    <>
      <small>admin / Campus portal</small>
      <h1>Directory</h1>
      <Suspense fallback={<Loading />}>
        <Directory />
      </Suspense>
    </>
  );
}
