import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { DashboardView } from "./view";

export const metadata: Metadata = { title: "Home" };

export default function Page() {
  return <Suspense fallback={<Loading />}><DashboardView /></Suspense>;
}
