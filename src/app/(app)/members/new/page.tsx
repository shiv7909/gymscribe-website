import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { NewMemberView } from "./view";

export const metadata: Metadata = { title: "Add member" };

export default function Page() {
  return <Suspense fallback={<Loading />}><NewMemberView /></Suspense>;
}
