'use client';

import { BookOpen, LayoutDashboard, Database, QrCode, Wrench, Package, ChevronUp, ChevronDown, Monitor } from 'lucide-react';
import { Disclosure, Transition } from '@headlessui/react';
import Link from 'next/link';

const guideSections = [
    {
        title: "1. Dashboard Overview",
        icon: LayoutDashboard,
        color: "text-blue-400",
        bg: "bg-blue-500/10",
        content: (
            <div className="space-y-4">
                <p className="text-sm text-surface-300">The dashboard is designed as a control center to monitor real-time equipment statistics summaries.</p>
                <div className="grid sm:grid-cols-2 gap-4">
                    <div className="bg-surface-800/50 p-4 rounded-xl border border-surface-700/50">
                        <div className="font-semibold text-surface-200 text-sm mb-2 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>Quick Statistics</div>
                        <p className="text-xs text-surface-400">Displays the cumulative number of devices you own, total devices requiring maintenance schedules, as well as equipment status and condition.</p>
                    </div>
                    <div className="bg-surface-800/50 p-4 rounded-xl border border-surface-700/50">
                        <div className="font-semibold text-surface-200 text-sm mb-2 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>Visual Charts</div>
                        <p className="text-xs text-surface-400">Pie charts showing the percentage distribution of item conditions. A high ratio of 'Broken' status makes identifying issues easier.</p>
                    </div>
                    <div className="bg-surface-800/50 p-4 rounded-xl border border-surface-700/50 sm:col-span-2">
                        <div className="font-semibold text-surface-200 text-sm mb-2 flex items-center gap-2"><span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>Pending Maintenance Schedules</div>
                        <p className="text-xs text-surface-400">A brief table at the bottom summarizes all maintenance schedules with a 'Pending' status. You can click on each row to jump directly to the execution confirmation form.</p>
                    </div>
                </div>
            </div>
        )
    },
    {
        title: "2. Category Management (Custom Fields)",
        icon: Database,
        color: "text-sky-400",
        bg: "bg-sky-500/10",
        content: (
            <div className="space-y-4 text-surface-300 text-sm">
                <p>The strongest feature of this system is <strong>Dynamic Categories</strong>. You are not limited to recording just "Computers" or "Printers". You can create any item category with varying form fields (specification columns) without any coding.</p>

                <div className="bg-surface-900/50 p-4 rounded-xl border border-surface-700 mt-4 relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-1 h-full bg-sky-500"></div>
                    <h3 className="text-surface-200 font-semibold mb-3">Category Registration Steps:</h3>
                    <ol className="list-decimal pl-5 space-y-2 text-xs">
                        <li>Go to the <Link href="/categories/manage" className="text-primary-400 hover:underline">Manage Categories</Link> screen on the left panel.</li>
                        <li>Click the <strong>Add New Category</strong> button.</li>
                        <li>Enter basic information: <strong>Category Name</strong> (e.g., "Projector"), and select an appropriate <strong>Icon</strong>.</li>
                        <li>In the <strong>Custom Fields</strong> section, start adding what specifications to record whenever staff registers this item (example columns: <i>Brightness Lumens</i>, <i>Resolution</i>, <i>Purchase Year</i>).</li>
                        <li>Set input format constraints: <code>Text</code> for regular writing, <code>Select</code> for Limited Dropdown Choices, <code>Number</code> for prices, or <code>Date</code> for warranty calendars.</li>
                        <li>Finish & Save. The new category menu is instantly active in the Sidebar.</li>
                    </ol>
                </div>
            </div>
        )
    },
    {
        title: "3. Hardware (Asset) Addition",
        icon: Package,
        color: "text-emerald-400",
        bg: "bg-emerald-500/10",
        content: (
            <div className="space-y-4">
                <p className="text-sm text-surface-300">Once categories are prepared, you can plan the list of physical tools in the "All Hardware" table. There, these tools are uniquely distinguished by an automatic Asset Number System.</p>

                <div className="grid sm:grid-cols-2 gap-4 mt-2">
                    <div className="bg-surface-800/30 border border-surface-700/50 p-5 rounded-xl hover:border-emerald-500/30 transition-colors">
                        <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center mb-4">
                            <span className="text-emerald-400 font-bold text-lg">1</span>
                        </div>
                        <h3 className="font-semibold text-surface-200 mb-2">Add Individual / Manual</h3>
                        <p className="text-xs text-surface-400 leading-relaxed">Click the <strong>+ Add</strong> button. The system will ask for the item Category. After you select the category, all "Custom Fields" you configured will appear. Required and Optional columns are adjusted to keep data input clean.</p>
                    </div>

                    <div className="bg-surface-800/30 border border-surface-700/50 p-5 rounded-xl hover:border-emerald-500/30 transition-colors">
                        <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center mb-4">
                            <span className="text-emerald-400 font-bold text-lg">N</span>
                        </div>
                        <h3 className="font-semibold text-surface-200 mb-2">Import From Excel (CSV)</h3>
                        <p className="text-xs text-surface-400 leading-relaxed">If there are thousands of data points, click a specific Category on the sidebar, then select the <strong>Import</strong> button. The system will provide an empty <kbd>.csv</kbd> file as a table structure. Please complete the file using Microsoft Excel, save it, then *Upload*.</p>
                    </div>
                </div>
            </div>
        )
    },
    {
        title: "4. QR Code Scanner & Label Printing",
        icon: QrCode,
        color: "text-amber-400",
        bg: "bg-amber-500/10",
        content: (
            <div className="space-y-4">
                <p className="text-sm text-surface-300">The system is integrated with quick QR identification modules and physical label sticker printing.</p>
                <div className="flex flex-col gap-3">
                    <div className="bg-surface-800/40 p-4 rounded-xl flex gap-4">
                        <div className="bg-surface-700/50 p-3 rounded-lg flex-shrink-0 h-fit">
                            <QrCode className="w-5 h-5 text-surface-300" />
                        </div>
                        <div>
                            <h4 className="text-sm font-semibold text-surface-200 mb-1">Single Print</h4>
                            <p className="text-xs text-surface-400">Click an asset row on the screen to open its details, then click the <b>QR Code</b> button. From there, you can directly <i>Download</i> just the QR image, or press the green <b>Print Label</b> button to display a neat A4 format document specifically on the sticker preview page.</p>
                        </div>
                    </div>
                    <div className="bg-surface-800/40 p-4 rounded-xl flex gap-4">
                        <div className="bg-surface-700/50 p-3 rounded-lg flex-shrink-0 h-fit">
                            <Monitor className="w-5 h-5 text-surface-300" />
                        </div>
                        <div>
                            <h4 className="text-sm font-semibold text-surface-200 mb-1">Bulk Print Thousands of Labels</h4>
                            <p className="text-xs text-surface-400">Press the <b>🔲 Print QR</b> button in the top header. All item QR Codes currently in the table will load into a tight grid (can be printed continuously page after page). <i>Tips: Always print the PDF without displaying default browser Header & Footer configurations for neatness.</i></p>
                        </div>
                    </div>
                </div>
            </div>
        )
    },
    {
        title: "5. Maintenance Schedule Creation & PDF Reports",
        icon: Wrench,
        color: "text-rose-400",
        bg: "bg-rose-500/10",
        content: (
            <div className="space-y-5">
                <p className="text-sm text-surface-300">Every periodic maintenance of computers or office facilities is neatly summarized in the Maintenance Schedule module.</p>

                <div className="space-y-0 relative before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-surface-700/50">
                    <div className="relative pl-8 py-3">
                        <div className="absolute left-0 top-3.5 w-[24px] h-[24px] bg-surface-900 border-2 border-primary-500 rounded-full flex items-center justify-center text-[10px] font-bold text-surface-200">1</div>
                        <h4 className="text-sm font-semibold text-surface-200">Create New Schedule & Determine Target</h4>
                        <p className="text-xs text-surface-400 mt-1">On the <Link href="/schedules" className="text-primary-400 hover:underline">Schedules</Link> screen, add a new schedule row. If this is a single machine repair, disable <i>"Non-HW/General Maintenance"</i> and fill in the Asset Number. Conversely, if it's a full room inspection (cctv/cleaning), enable general mode and select the area.</p>
                    </div>

                    <div className="relative pl-8 py-3">
                        <div className="absolute left-0 top-3.5 w-[24px] h-[24px] bg-surface-900 border-2 border-primary-500 rounded-full flex items-center justify-center text-[10px] font-bold text-surface-200">2</div>
                        <h4 className="text-sm font-semibold text-surface-200">Perform Repairs & Enter Issues</h4>
                        <p className="text-xs text-surface-400 mt-1">When work is ongoing, the schedule status changes to "In Progress", then when done, changes to "Completed". Techs must describe the <b>Call Reason</b> and what the final <b>Repair Notes</b>/Solutions are.</p>
                    </div>

                    <div className="relative pl-8 py-3">
                        <div className="absolute left-0 top-3.5 w-[24px] h-[24px] bg-surface-900 border-2 border-primary-500 rounded-full flex items-center justify-center text-[10px] font-bold text-surface-200">3</div>
                        <h4 className="text-sm font-semibold text-surface-200">Export Official Digital Proof (PDF Task Letter)</h4>
                        <p className="text-xs text-surface-400 mt-1">Click on the Completed Maintenance data, then click the <b>Document Preview</b> tab. You'll be presented with a formal company logo letter containing a complete work recap and a <b>Signature Area</b> form for the inspector and technician, ready for conventional archiving (Print) into a folder.</p>
                    </div>
                </div>
            </div>
        )
    }
];

export default function GuidePage() {
    return (
        <div className="space-y-6 animate-fade-in max-w-4xl mx-auto pb-10">
            {/* Header Area */}
            <div className="bg-surface-900/40 p-6 sm:p-8 rounded-2xl border border-surface-700/50 backdrop-blur-xl relative overflow-hidden">
                <div className="absolute -right-20 -top-20 w-64 h-64 bg-primary-600/10 rounded-full blur-3xl pointer-events-none"></div>
                <div className="flex items-center gap-4 relative z-10">
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-600 to-primary-800 flex items-center justify-center shadow-lg shadow-primary-500/20 shrink-0">
                        <BookOpen className="w-7 h-7 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-1">Platform User Guide</h1>
                        <p className="text-surface-400 text-sm max-w-lg leading-relaxed">Understand each usage flow of your Hardware & Asset Management System control panel through this interactive summary.</p>
                    </div>
                </div>
            </div>

            {/* Accordion List */}
            <div className="space-y-4">
                {guideSections.map((section, idx) => (
                    <Disclosure as="div" key={idx} className="bg-surface-800/30 border border-surface-700/50 rounded-2xl overflow-hidden shadow-sm" defaultOpen={idx === 0}>
                        {({ open }) => (
                            <>
                                <Disclosure.Button className="flex w-full items-center justify-between px-6 py-5 text-left bg-surface-800/50 hover:bg-surface-700/50 transition-colors">
                                    <div className="flex items-center gap-4">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${section.bg}`}>
                                            <section.icon className={`w-5 h-5 ${section.color}`} />
                                        </div>
                                        <span className="font-semibold text-lg text-surface-100">{section.title}</span>
                                    </div>
                                    <ChevronDown
                                        className={`w-5 h-5 text-surface-500 transition-transform duration-200 ${open ? 'rotate-180 text-primary-400' : ''}`}
                                    />
                                </Disclosure.Button>
                                <Transition
                                    enter="transition duration-200 ease-out"
                                    enterFrom="transform scale-95 opacity-0"
                                    enterTo="transform scale-100 opacity-100"
                                    leave="transition duration-100 ease-out"
                                    leaveFrom="transform scale-100 opacity-100"
                                    leaveTo="transform scale-95 opacity-0"
                                >
                                    <Disclosure.Panel className="px-6 py-6 border-t border-surface-700/40 bg-surface-900/30">
                                        {section.content}
                                    </Disclosure.Panel>
                                </Transition>
                            </>
                        )}
                    </Disclosure>
                ))}
            </div>

            {/* Footer Notice */}
            <div className="pt-8 text-center text-xs text-surface-500 mt-4">
            </div>
        </div>
    );
}
