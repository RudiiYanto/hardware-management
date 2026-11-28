'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Monitor, Package, FolderPlus, Wrench, Calendar, ChevronRight, ChevronLeft, Menu, X, Search, LogOut, Book, Building, ClipboardList, History, BarChart3, Bell, Tag } from 'lucide-react';
import DynamicIcon from './DynamicIcon';
import { Category, HardwareItem } from '@/lib/types';

export default function Sidebar() {
    const pathname = usePathname();
    const [categories, setCategories] = useState<Category[]>([]);
    const [collapsed, setCollapsed] = useState(false);
    const [mobileOpen, setMobileOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [overdueCount, setOverdueCount] = useState(0);
    const [unreadNotifications, setUnreadNotifications] = useState(0);

    useEffect(() => {
        fetchCategories();
        fetchOverdue();
        fetchNotificationCount();
    }, []);

    useEffect(() => {
        setMobileOpen(false);
        fetchOverdue(); // Refresh counter on every route change
    }, [pathname]);

    useEffect(() => {
        const interval = setInterval(() => {
            fetchOverdue();
            fetchNotificationCount();
        }, 30000);
        return () => clearInterval(interval);
    }, []);
    useEffect(() => {
        const h = () => { if (window.innerWidth >= 1024) setMobileOpen(false); };
        window.addEventListener('resize', h); return () => window.removeEventListener('resize', h);
    }, []);

    const fetchCategories = async () => {
        try { const r = await fetch('/api/categories'); if (r.ok) setCategories(await r.json()); }
        catch (e) { console.error(e); }
    };

    const fetchOverdue = async () => {
        try {
            const res = await fetch('/api/hardware?status=maintenance&limit=500');
            if (res.ok) {
                const data = await res.json();
                const itemsData: HardwareItem[] = data.items || [];
                const now = new Date();
                const overdue = itemsData.filter(item => {
                    const updated = new Date(item.data?.maintenance_start_date || item.updated_at);
                    const dayNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
                    const dayUpdated = new Date(updated.getFullYear(), updated.getMonth(), updated.getDate());
                    const diffDays = Math.floor((dayNow.getTime() - dayUpdated.getTime()) / (1000 * 60 * 60 * 24));
                    return diffDays >= 1;
                });
                setOverdueCount(overdue.length);
            }
        } catch (e) { console.error(e); }
    };

    useEffect(() => {
        const hc = () => fetchCategories();
        const hm = () => fetchOverdue();
        const hn = () => fetchNotificationCount();
        window.addEventListener('categories-updated', hc);
        window.addEventListener('maintenance-updated', hm);
        window.addEventListener('notifications-updated', hn);
        window.addEventListener('focus', hm);
        return () => {
            window.removeEventListener('categories-updated', hc);
            window.removeEventListener('maintenance-updated', hm);
            window.removeEventListener('notifications-updated', hn);
            window.removeEventListener('focus', hm);
        };
    }, []);

    const fetchNotificationCount = async () => {
        try {
            const res = await fetch('/api/notifications?limit=1');
            if (res.ok) {
                const data = await res.json();
                setUnreadNotifications(data.unreadCount || 0);
            }
        } catch (e) { console.error(e); }
    };

    const filteredCategories = categories.filter(c => c.name.toLowerCase().includes(search.toLowerCase()));
    const navItems = [
        { href: '/', label: 'Dashboard', icon: LayoutDashboard },
        { href: '/hardware', label: 'All Hardware', icon: Package },
        { href: '/request', label: 'Request Equipment', icon: ClipboardList },
        { href: '/maintenance', label: 'Hardware Repair', icon: Wrench, badge: overdueCount > 0 ? overdueCount : undefined },
        { href: '/schedules', label: 'Maintenance Schedules', icon: Calendar },
        { href: '/ribbon-consumption', label: 'Ribbon Consumption', icon: Tag },
        { href: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
        { href: '/activity', label: 'Activity Log', icon: History },
        { href: '/categories/manage', label: 'Manage Categories', icon: FolderPlus },
        { href: '/departments/manage', label: 'Manage Departments', icon: Building },
        { href: '/guide', label: 'User Guide', icon: Book },
    ];
    const isActive = (href: string) => href === '/' ? pathname === '/' : pathname.startsWith(href);

    const sidebarContent = (
        <div className="flex flex-col h-full">
            {/* Logo */}
            <div className="flex items-center gap-3 px-4 h-16 border-b border-surface-700/50 shrink-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-600 to-primary-500 flex items-center justify-center shadow-lg shadow-primary-900/40 shrink-0">
                    <Package className="w-[18px] h-[18px] text-white" />
                </div>
                {!collapsed && (
                    <div className="min-w-0 flex-1">
                        <h1 className="text-sm font-bold text-surface-100 tracking-tight truncate">IT PCBA</h1>
                        <p className="text-[10px] text-surface-500 truncate">Asset Inventory</p>
                    </div>
                )}
                {!collapsed && (
                    <Link href="/notifications" className="relative p-1.5 rounded-lg hover:bg-surface-700/50 text-surface-400 hover:text-primary-400 transition-colors">
                        <Bell className="w-4 h-4" />
                        {unreadNotifications > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-red-500 text-[9px] text-white font-bold flex items-center justify-center">
                                {unreadNotifications > 9 ? '9+' : unreadNotifications}
                            </span>
                        )}
                    </Link>
                )}
            </div>

            {/* Search */}
            {!collapsed && (
                <div className="px-3 pt-3 pb-1 shrink-0">
                    <div className="relative">
                        <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-500" />
                        <input type="text" placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)}
                            className="w-full pl-11 pr-3 py-1.5 bg-surface-950/80 border border-surface-700/60 rounded-lg text-xs text-surface-200 placeholder-surface-500 focus:outline-none focus:border-primary-500/40 focus:ring-2 focus:ring-primary-500/10 transition-all" />
                    </div>
                </div>
            )}

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto px-2 py-2 space-y-0.5">
                <div className="mb-2">
                    {!collapsed && <p className="px-3 py-1.5 text-[10px] font-semibold text-surface-500 uppercase tracking-[0.1em]">Menu</p>}
                    {navItems.map((item) => (
                        <Link key={item.href} href={item.href} className={`${isActive(item.href) ? 'sidebar-link-active' : 'sidebar-link'} relative`} title={collapsed ? item.label : undefined}>
                            <item.icon className="w-4 h-4 shrink-0" />
                            {!collapsed && <span className="truncate flex-1">{item.label}</span>}
                            {item.badge && !collapsed && (
                                <span className="ml-auto bg-red-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[1.25rem] text-center shrink-0">
                                    {item.badge}
                                </span>
                            )}
                            {item.badge && collapsed && (
                                <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border border-surface-900" />
                            )}
                        </Link>
                    ))}
                </div>
                <div className="border-t border-surface-700/40 pt-2">
                    {!collapsed && <p className="px-3 py-1.5 text-[10px] font-semibold text-surface-500 uppercase tracking-[0.1em]">Categories</p>}
                    <div className="space-y-0.5">
                        {filteredCategories.map((cat) => {
                            const href = `/categories/${cat.slug}`;
                            return (
                                <Link key={cat.id} href={href} className={isActive(href) ? 'sidebar-link-active' : 'sidebar-link'} title={collapsed ? cat.name : undefined}>
                                    <DynamicIcon name={cat.icon} className="w-4 h-4 shrink-0" />
                                    {!collapsed && <span className="truncate">{cat.name}</span>}
                                </Link>
                            );
                        })}
                    </div>
                </div>
            </nav>

            {/* Collapse */}
            <div className="hidden lg:block border-t border-surface-700/40 p-2 shrink-0">
                <button onClick={() => setCollapsed(!collapsed)} className="w-full flex items-center justify-center gap-2 py-1.5 rounded-lg text-surface-500 hover:text-primary-400 hover:bg-primary-500/8 transition-all text-xs">
                    {collapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <><ChevronLeft className="w-3.5 h-3.5" /><span>Collapse</span></>}
                </button>
            </div>
        </div>
    );

    return (
        <>
            <button onClick={() => setMobileOpen(true)} className="lg:hidden fixed top-3 left-3 z-50 p-2.5 rounded-xl bg-surface-800/80 backdrop-blur-xl border border-surface-700/50 text-surface-300 hover:text-primary-400 hover:border-primary-500/30 transition-all shadow-lg no-print" aria-label="Open menu">
                <Menu className="w-5 h-5" />
            </button>

            {mobileOpen && <div className="lg:hidden fixed inset-0 bg-surface-950/60 backdrop-blur-sm z-40 no-print" onClick={() => setMobileOpen(false)} />}

            <aside className={`lg:hidden fixed inset-y-0 left-0 z-50 w-64 bg-surface-900 backdrop-blur-2xl border-r border-surface-700/40 shadow-2xl shadow-black/40 transition-transform duration-300 ease-out no-print ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                <button onClick={() => setMobileOpen(false)} className="absolute top-3 right-3 p-1.5 rounded-lg text-surface-500 hover:text-surface-200 hover:bg-surface-700/50 transition-all z-10">
                    <X className="w-4 h-4" />
                </button>
                {sidebarContent}
            </aside>

            <aside className={`hidden lg:block fixed inset-y-0 left-0 z-30 bg-surface-900 border-r border-surface-700/40 shadow-xl shadow-black/30 transition-all duration-300 ease-out no-print ${collapsed ? 'w-[60px]' : 'w-56'}`}>
                {sidebarContent}
            </aside>

            <div className={`hidden lg:block shrink-0 transition-all duration-300 no-print ${collapsed ? 'w-[60px]' : 'w-56'}`} />
        </>
    );
}
