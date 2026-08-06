import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Sidebar } from "@/components/Sidebar";

export const metadata: Metadata = {
  title: "AI Digital Nation Twin — Infrastructure Mission Control",
  description: "Live digital twin predicting cross-domain cascading infrastructure failures.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-void text-slate-200 min-h-screen flex flex-col font-sans antialiased">
        <Navbar />
        <div className="flex flex-1 overflow-hidden">
          <Sidebar />
          <main className="flex-1 overflow-y-auto bg-void bg-grid-pattern p-4 md:p-6">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
