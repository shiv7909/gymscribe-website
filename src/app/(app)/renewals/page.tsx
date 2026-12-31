import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { RenewalsView } from "./view";

export const metadata: Metadata = { title: "Renewals" };

export default function Page() {
  return <Suspense fallback={<Loading />}><RenewalsView /></Suspense>;
}
