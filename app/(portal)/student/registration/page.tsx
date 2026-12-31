import { Registration } from "@/components/student";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Registration · student" };
export default function Page() {
  return (
    <>
      <small>student / Campus portal</small>
      <h1>Registration</h1>
      <Suspense fallback={<Loading />}>
        <Registration />
      </Suspense>
    </>
  );
}
