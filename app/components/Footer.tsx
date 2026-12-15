import Link from "next/link";

export default function Footer() {
    return (
        <footer className="border-t border-gray-200 bg-white">
            <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-8 text-sm text-gray-600 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="font-semibold text-gray-900">Awaaz India</p>
                    <p className="mt-1 text-xs text-gray-500">
                        Independent citizen feedback platform. Not an official
                        government website.
                    </p>
                </div>

                <nav className="flex flex-wrap gap-6 text-xs font-medium">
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
                    <Link href="/submit" className="hover:text-green-800">
                        Raise an Issue
                    </Link>
                    <Link href="/about" className="hover:text-green-800">
                        About
                    </Link>
                    <Link href="/privacy" className="hover:text-green-800">
                        Privacy Policy
                    </Link>
                    <Link href="/terms" className="hover:text-green-800">
                        Terms of Use
                    </Link>
                </nav>
            </div>
        </footer>
    );
}
