import Studio from "@/components/studio/Studio";
import { loadGuides } from "@/lib/guide/load-guides";

export default async function Page() {
  return <Studio guides={await loadGuides()} />;
}
