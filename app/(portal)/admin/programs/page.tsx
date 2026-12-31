import { Programs } from "@/components/admin";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Programs · admin" };
export default function Page() {
  return (
    <>
      <small>admin / Campus portal</small>
      <h1>Programs</h1>
      <Suspense fallback={<Loading />}>
        <Programs />
      </Suspense>
    </>
  );
}
