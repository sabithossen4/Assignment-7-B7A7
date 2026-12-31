import Link from "next/link";
export const metadata = {
  title: "Campus services",
  description: "Choose the right portal for your work.",
  openGraph: {
    title: "Campus services",
    description: "Choose the right portal for your work.",
  },
};
export default function Page() {
  return (
    <section className="wrap article">
      <small>Alder University</small>
      <h1>Campus services</h1>
      <p>Choose the right portal for your work.</p>
      <article>
        <h2>Student services</h2>
        <p>
          Register during the enrollment window, check meeting times, view
          attendance, pay fees and review your transcript.
        </p>
      </article>
      <article>
        <h2>Teaching services</h2>
        <p>
          Open a section roster to record attendance. Create assessments, submit
          marks and publish the complete section.
        </p>
      </article>
      <article>
        <h2>Registrar services</h2>
        <p>
          Manage academic programs, course prerequisites, teaching assignments
          and student accounts. Issue fees and review payment activity.
        </p>
      </article>
      <Link href="/login" className="btn">
        Go to sign in →
      </Link>
    </section>
  );
}
