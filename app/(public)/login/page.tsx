import { Auth } from "@/components/auth";
export const metadata = {
  title: "Sign in",
  description: "Access your campus account or explore a demo role.",
  openGraph: {
    title: "Alder portal sign in",
    description: "Access your academic workspace.",
  },
};
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  return <Auth selected={(await searchParams).role} />;
}
