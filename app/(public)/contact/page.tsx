import Link from "next/link";
export const metadata = {
  title: "Contact the registrar",
  description:
    "For account access, program assignment and registration questions.",
  openGraph: {
    title: "Contact the registrar",
    description:
      "For account access, program assignment and registration questions.",
  },
};
export default function Page() {
  return (
    <section className="wrap article">
      <small>Alder University</small>
      <h1>Contact the registrar</h1>
      <p>For account access, program assignment and registration questions.</p>
      <article>
        <h2>Academic support</h2>
        <p>
          Include your registered email, course code and term. Never send your
          password, card information or login tokens.
        </p>
      </article>
      <article>
        <h2>Payment enquiries</h2>
        <p>
          Include the fee description and payment reference shown in your
          payment history.
        </p>
      </article>
      <a className="btn" href={"mailto:" + process.env.ADMIN_EMAIL}>
        {process.env.ADMIN_EMAIL}
      </a>
    </section>
  );
}
