import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/loading";
import { SettingsView } from "./view";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return <Suspense fallback={<Loading />}><SettingsView /></Suspense>;
}
