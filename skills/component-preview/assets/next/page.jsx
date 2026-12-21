// Copy to app/previews/[[...name]]/page.jsx.
// Component previews, in development only: /previews/ is the index, /previews/preview.html?p=<Name>
// one preview, the same addresses as the skill's HTML files. Next serves no HTML file through its
// compiler, so this route stands in for previews/index.html and previews/preview.html (app/previews/Previews.jsx).
import { notFound } from "next/navigation";
import { Previews } from "../Previews";

export const metadata = { title: "Previews", robots: { index: false } };

export default async function PreviewsPage({ params }) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { name } = await params;
  return <Previews page={name?.[0] ?? ""} />;
}
