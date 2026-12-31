import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { ReportsView } from "./view";

export const metadata: Metadata = { title: "Reports" };

export default function Page() {
  return <Suspense fallback={<Loading />}><ReportsView /></Suspense>;
}
