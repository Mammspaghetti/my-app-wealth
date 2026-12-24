import type { Metadata } from "next";
import { BudgetView } from "./budget-view";

export const metadata: Metadata = { title: "Revenus · mes finances" };

export default function Page() {
  return <BudgetView />;
}
