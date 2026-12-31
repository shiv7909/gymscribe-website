import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { EditMemberView } from "./view";

export const metadata: Metadata = { title: "Edit member" };

/** The page is the same for every member, so it is made once and kept. The browser reads the member itself. */
export const generateStaticParams = () => [];

export default function Page() {
  return <Suspense fallback={<Loading />}><EditMemberView /></Suspense>;
}
