import Link from "next/link";
export const metadata = {
  title: "About Alder",
  description:
    "How the university portal connects the registrar, instructors and students.",
  openGraph: {
    title: "About Alder",
    description:
      "How the university portal connects the registrar, instructors and students.",
  },
};
export default function Page() {
  return (
    <section className="wrap article">
      <small>Alder University</small>
      <h1>About Alder</h1>
      <p>
        How the university portal connects the registrar, instructors and
        students.
      </p>
      <article>
        <h2>Your academic record</h2>
        <p>
          Every course belongs to a program. A section connects that course to
          an instructor, a term and a weekly meeting time.
        </p>
      </article>
      <article>
        <h2>From class to transcript</h2>
        <p>
          Instructors mark attendance and grade exams. Once results are
          published, students can see their credit-weighted GPA.
        </p>
      </article>
      <Link href="/login" className="btn">
        Go to sign in →
      </Link>
    </section>
  );
}
