import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { MembersView } from "./view";

export const metadata: Metadata = { title: "Members" };

export default function Page() {
  return <Suspense fallback={<Loading />}><MembersView /></Suspense>;
}
