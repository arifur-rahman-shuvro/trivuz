import { notFound } from "next/navigation";
import Detail from "@/modules/progress/bright/Detail";
import { VIEWS, type View } from "@/modules/progress/bright/views";

export default async function Page({ params }: { params: Promise<{ view: string }> }) {
  const { view } = await params;
  if (!Object.hasOwn(VIEWS, view)) notFound();
  return <Detail view={view as View} />;
}
