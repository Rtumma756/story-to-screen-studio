import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Story-to-Screen Studio",
  description:
    "A production studio for animated shorts — simple enough for a 5-year-old to make a movie.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
  },
  appleWebApp: { capable: true, title: "Story Studio" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0c0a12",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <script
          dangerouslySetInnerHTML={{
            /* Reduced-motion single source of truth (AURI fix3 lesson):
               the stored "studio-motion" override wins ("on" -> reduce,
               "off" -> no reduce); otherwise the OS query decides. The
               3D hero reads ONLY documentElement.dataset.reduceMotion —
               no second, disagreeing matchMedia read anywhere. */
            __html: `try { var m = null; try { m = localStorage.getItem("studio-motion"); } catch (e) {} document.documentElement.dataset.reduceMotion = m === "on" ? "true" : m === "off" ? "false" : (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "true" : "false"); } catch (e) {}`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `if ('serviceWorker' in navigator) { window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); }); }`,
          }}
        />
      </body>
    </html>
  );
}
