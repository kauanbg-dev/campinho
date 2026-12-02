import type { Metadata } from "next";
import { ExampleScreen } from "@/components/example-screen";

export const metadata: Metadata = {
  title: "Exemplo",
};

export default function Page() {
  return <ExampleScreen />;
}
