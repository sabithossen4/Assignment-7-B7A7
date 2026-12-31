import { Myclasses } from "@/components/student";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "My classes · student" };
export default function Page() {
  return (
    <>
      <small>student / Campus portal</small>
      <h1>My classes</h1>
      <Suspense fallback={<Loading />}>
        <Myclasses />
      </Suspense>
    </>
  );
}
