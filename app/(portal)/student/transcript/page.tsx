import { Transcript } from "@/components/student";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Transcript · student" };
export default function Page() {
  return (
    <>
      <small>student / Campus portal</small>
      <h1>Transcript</h1>
      <Suspense fallback={<Loading />}>
        <Transcript />
      </Suspense>
    </>
  );
}
