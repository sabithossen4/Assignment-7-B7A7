import { Profile } from "@/components/common";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Profile · student" };
export default function Page() {
  return (
    <>
      <small>student / Campus portal</small>
      <h1>Profile</h1>
      <Suspense fallback={<Loading />}>
        <Profile />
      </Suspense>
    </>
  );
}
