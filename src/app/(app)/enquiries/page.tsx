import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { EnquiriesView } from "./view";

export const metadata: Metadata = { title: "Enquiries" };

export default function Page() {
  return <Suspense fallback={<Loading />}><EnquiriesView /></Suspense>;
}
