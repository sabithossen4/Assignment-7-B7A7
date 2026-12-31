import Link from "next/link";
import { BookOpen } from "lucide-react";
export default function Brand() {
  return (
    <Link href="/" className="brand">
      <span>
        <BookOpen size={23} />
      </span>
      Alder University
    </Link>
  );
}
