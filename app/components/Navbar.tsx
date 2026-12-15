
import Link from "next/link";

export default function Navbar() {
    return (
        <header className="w-full bg-white border-b border-gray-200">
            <nav className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">

                {/* Logo */}
                <Link href="/" className="flex items-center gap-2">
                    <span className="text-2xl font-bold text-green-800">
                        Awaaz
                    </span>
                    <span className="text-2xl font-light text-gray-700">
                        India
                    </span>
                </Link>

                {/* Navigation Links */}
                <div className="hidden md:flex items-center gap-6 text-sm text-gray-600">
                    <Link href="/" className="hover:text-green-800">
                        Home
                    </Link>

                    <Link href="/explore" className="hover:text-green-800">
                        Explore
                    </Link>

                    <Link href="/map" className="hover:text-green-800">
                        Map
                    </Link>

                    <Link href="/dashboard" className="hover:text-green-800">
                        Dashboard
                    </Link>

                    <Link href="/ask" className="hover:text-green-800">
                        Ask Your City
                    </Link>

                    <Link href="/about" className="hover:text-green-800">
                        About
                    </Link>
                </div>

                {/* Main Action */}
                <Link
                    href="/submit"
                    className="rounded-lg bg-green-800 px-5 py-3 text-sm font-medium text-white hover:bg-green-900 transition"
                >
                    Raise an Issue
                </Link>

            </nav>
        </header>
    );
}
