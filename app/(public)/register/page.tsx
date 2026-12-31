import { Auth } from "@/components/auth";
export const metadata = {
  title: "Student registration",
  description: "Create your student account at Alder University.",
  openGraph: {
    title: "Join Alder University",
    description: "Register for a student account.",
  },
};
export default function Register() {
  return <Auth signup />;
}
