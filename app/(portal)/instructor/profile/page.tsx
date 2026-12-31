import { Profile } from "@/components/common";
import { Suspense } from "react";
import Loading from "@/app/loading";
export const metadata = { title: "Profile · instructor" };
export default function Page() {
  return (
    <>
      <small>instructor / Campus portal</small>
      <h1>Profile</h1>
      <Suspense fallback={<Loading />}>
        <Profile />
      </Suspense>
    </>
  );
}
