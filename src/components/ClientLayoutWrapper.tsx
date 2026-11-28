'use client';

import { usePathname } from 'next/navigation';
import Sidebar from './Sidebar';

export default function ClientLayoutWrapper({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const isScanRoute = pathname?.startsWith('/asset/');

    if (isScanRoute) {
        return <main className="flex-1 min-h-screen min-w-0">{children}</main>;
    }

    return (
        <>
            <Sidebar />
            <main className="flex-1 min-h-screen min-w-0">
                <div className="w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pt-16 lg:pt-8 pb-12">
                    {children}
                </div>
            </main>
        </>
    );
}
