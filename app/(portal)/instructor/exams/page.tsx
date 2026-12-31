import { Exams } from "@/components/teaching";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Exams · instructor" };
export default function Page() {
  return (
    <>
      <small>instructor / Campus portal</small>
      <h1>Exams</h1>
      <Suspense fallback={<Loading />}>
        <Exams />
      </Suspense>
    </>
  );
}
