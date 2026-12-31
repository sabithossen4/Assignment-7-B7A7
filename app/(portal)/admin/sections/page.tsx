import { Sections } from "@/components/sections";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Sections · admin" };
export default function Page() {
  return (
    <>
      <small>admin / Campus portal</small>
      <h1>Sections</h1>
      <Suspense fallback={<Loading />}>
        <Sections role="admin" />
      </Suspense>
    </>
  );
}
