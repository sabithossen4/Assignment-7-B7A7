import Link from "next/link";
export const metadata = {
  title: "Student questions",
  description: "Guidance on registration, examinations and payments.",
  openGraph: {
    title: "Student questions",
    description: "Guidance on registration, examinations and payments.",
  },
};
export default function Page() {
  return (
    <section className="wrap article">
      <small>Alder University</small>
      <h1>Student questions</h1>
      <p>Guidance on registration, examinations and payments.</p>
      <details>
        <summary>Why are no sections available?</summary>
        <p>
          Check your profile for a program. New accounts need a program
          assignment from the registrar before selecting a section.
        </p>
      </details>
      <details>
        <summary>Why was my enrollment declined?</summary>
        <p>
          Check the registration dates, remaining seats, passed prerequisites
          and timetable. Only one section of each course is permitted per term.
        </p>
      </details>
      <details>
        <summary>How is GPA calculated?</summary>
        <p>
          Each published grade point is weighted by its course credits.
          Unpublished results are excluded.
        </p>
      </details>
      <details>
        <summary>What happens when I cancel checkout?</summary>
        <p>
          The fee remains unpaid. Return to Fees to start a fresh Stripe test
          checkout.
        </p>
      </details>
      <Link href="/login" className="btn">
        Go to sign in →
      </Link>
    </section>
  );
}
