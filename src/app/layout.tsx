import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import { FieldBackdrop } from "@/components/field-backdrop";
import { KeyboardSafe } from "@/components/keyboard-safe";
import "./globals.css";

const body = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-body",
});

export const metadata: Metadata = {
  title: {
    default: "Campinho",
    template: "%s · Campinho",
  },
  description: "Lista de quem vai, gols da noite e sorteio dos times.",
};

export const viewport: Viewport = {
  themeColor: "#163828",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export const preferredRegion = ["gru1"];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${body.variable} h-full`}>
      <body className="flex min-h-dvh flex-col">
        <FieldBackdrop />
        <KeyboardSafe />
        {children}
      </body>
    </html>
  );
}
