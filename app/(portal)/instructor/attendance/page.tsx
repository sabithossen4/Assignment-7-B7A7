import { Attendance } from "@/components/teaching";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Attendance · instructor" };
export default function Page() {
  return (
    <>
      <small>instructor / Campus portal</small>
      <h1>Attendance</h1>
      <Suspense fallback={<Loading />}>
        <Attendance />
      </Suspense>
    </>
  );
}
