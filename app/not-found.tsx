import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-24 text-center">
      <h1 className="text-2xl font-semibold text-slate-50">Page not found</h1>
      <Link href="/" className="mt-4 inline-block text-corona hover:underline">Back to overview</Link>
    </div>
  );
}
