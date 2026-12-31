import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { PlansView } from "./view";

export const metadata: Metadata = { title: "Plans" };

export default function Page() {
  return <Suspense fallback={<Loading />}><PlansView /></Suspense>;
}
