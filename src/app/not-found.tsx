import Link from "next/link";

export default function NotFound() {
  return (
    <div className="load">
      This page isn’t here, or it isn’t available to you. <Link href="/courses">Back to courses</Link>
    </div>
  );
}
