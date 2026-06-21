import type { Metadata } from "next";
import { LiveConnection } from "../components/live-connection";
import { Providers } from "../components/providers";
import { Shell } from "../components/shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "AgentReceiptsLive",
  description: "Cryptographically verifiable AI agent action trails",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <LiveConnection />
          <Shell>{children}</Shell>
        </Providers>
      </body>
    </html>
  );
}
