import Link from "next/link";
export default function Missing() {
  return (
    <main className="wrap py-24">
      <small>404</small>
      <h1>Page not found</h1>
      <Link href="/" className="btn">
        Return to campus
      </Link>
    </main>
  );
}
