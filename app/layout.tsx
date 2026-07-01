import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mubadala DC Open Quiz",
  description: "Interactive trivia quiz with coupon rewards and admin analytics."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
