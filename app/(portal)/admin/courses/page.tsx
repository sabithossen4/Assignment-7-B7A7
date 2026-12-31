import { Courses } from "@/components/admin";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Courses · admin" };
export default function Page() {
  return (
    <>
      <small>admin / Campus portal</small>
      <h1>Courses</h1>
      <Suspense fallback={<Loading />}>
        <Courses />
      </Suspense>
    </>
  );
}
