import { redirect } from "next/navigation";
import { Suspense } from "react";
import Navbar from "../components/Navbar";
import AdminDashboard from "../components/AdminDashboard";
import { getAdminSession } from "../lib/admin-auth";

async function ProtectedAdminContent() {
    const session = await getAdminSession();
    if (!session) {
        redirect("/admin/login");
    }

    return <AdminDashboard />;
}

export default function AdminPage() {
    return (
        <main className="min-h-screen bg-[#f8f9f6]">
            <Navbar />

            <div className="mx-auto max-w-6xl px-5 py-10">
                <Suspense
                    fallback={
                        <div className="h-64 animate-pulse rounded-2xl border border-gray-200 bg-white p-6" />
                    }
                >
                    <ProtectedAdminContent />
                </Suspense>
            </div>
        </main>
    );
}
