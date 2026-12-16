import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
    title: "Voice Box of India | Every Voice Matters",
    description:
        "A platform where citizens can share concerns, suggestions and ideas to improve India.",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en">
            <body>{children}</body>
        </html>
    );
}
