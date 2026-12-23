import type { Metadata } from "next";
import { GroupView } from "../finance/group-view";

export const metadata: Metadata = { title: "Mobilier · mes finances" };

export default function Page() {
  return <GroupView id="mobilier" />;
}
