"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";

const NAV_LINKS = [
    { href: "/", label: "Home" },
    { href: "/dashboard", label: "Feed" },
    { href: "/explore", label: "Explore" },
    { href: "/about", label: "About" },
] as const;

function DesktopNavLinks() {
    const pathname = usePathname();

    return (
        <div className="hidden items-center gap-6 text-sm md:flex">
            {NAV_LINKS.map((item) => {
                const active =
                    item.href === "/"
                        ? pathname === "/"
                        : pathname?.startsWith(item.href);
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={`transition-colors ${
                            active
                                ? "font-semibold text-green-800"
                                : "text-gray-600 hover:text-green-800"
                        }`}
                    >
                        {item.label}
                    </Link>
                );
            })}
        </div>
    );
}

function DesktopNavFallback() {
    return (
        <div className="hidden items-center gap-6 text-sm md:flex">
            {NAV_LINKS.map((item) => (
                <Link
                    key={item.href}
                    href={item.href}
                    className="text-gray-600 transition-colors hover:text-green-800"
                >
                    {item.label}
                </Link>
            ))}
        </div>
    );
}

function MobileNavLinks({ onNavigate }: { onNavigate: () => void }) {
    const pathname = usePathname();

    return (
        <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((item) => {
                const active =
                    item.href === "/"
                        ? pathname === "/"
                        : pathname?.startsWith(item.href);
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        onClick={onNavigate}
                        className={`rounded-lg px-3 py-2 text-sm ${
                            active
                                ? "bg-green-50 font-semibold text-green-900"
                                : "text-gray-700 hover:bg-gray-50"
                        }`}
                    >
                        {item.label}
                    </Link>
                );
            })}
        </div>
    );
}

export default function Navbar() {
    const [menuOpen, setMenuOpen] = useState(false);

    return (
        <header className="sticky top-0 z-40 w-full border-b border-gray-200 bg-white/95 backdrop-blur-xs">
            <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
                {/* Logo */}
                <Link
                    href="/"
                    className="flex items-center gap-1.5"
                    onClick={() => setMenuOpen(false)}
                >
                    <span className="text-xl font-bold text-green-800 sm:text-2xl">
                        Voice Box
                    </span>
                    <span className="text-xl font-light text-gray-700 sm:text-2xl">
                        of India
                    </span>
                </Link>

                {/* Desktop Navigation Links */}
                <Suspense fallback={<DesktopNavFallback />}>
                    <DesktopNavLinks />
                </Suspense>

                {/* Desktop CTA + Mobile Controls */}
                <div className="flex items-center gap-2">
                    <Link
                        href="/submit"
                        className="rounded-lg bg-green-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-green-900 sm:px-5 sm:py-2.5 sm:text-sm"
                    >
                        Raise an Issue
                    </Link>

                    <button
                        type="button"
                        aria-label="Toggle navigation menu"
                        aria-expanded={menuOpen}
                        onClick={() => setMenuOpen((prev) => !prev)}
                        className="inline-flex items-center justify-center rounded-lg border border-gray-200 p-2 text-gray-700 hover:bg-gray-100 md:hidden"
                    >
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            className="h-5 w-5"
                        >
                            {menuOpen ? (
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M6 18L18 6M6 6l12 12"
                                />
                            ) : (
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    d="M4 6h16M4 12h16M4 18h16"
                                />
                            )}
                        </svg>
                    </button>
                </div>
            </nav>

            {/* Mobile Menu */}
            {menuOpen && (
                <div className="border-t border-gray-100 bg-white px-4 py-3 md:hidden">
                    <Suspense fallback={null}>
                        <MobileNavLinks onNavigate={() => setMenuOpen(false)} />
                    </Suspense>
                </div>
            )}
        </header>
    );
}
