'use client';

import {
    Monitor,
    Laptop,
    Printer,
    ScanLine,
    Network,
    Wifi,
    Tv,
    Box,
    HardDrive,
    Server,
    Cpu,
    Smartphone,
    Tablet,
    Cable,
    type LucideProps,
} from 'lucide-react';

const iconMap: Record<string, React.ComponentType<LucideProps>> = {
    monitor: Monitor,
    laptop: Laptop,
    printer: Printer,
    'scan-line': ScanLine,
    network: Network,
    wifi: Wifi,
    tv: Tv,
    box: Box,
    'hard-drive': HardDrive,
    server: Server,
    cpu: Cpu,
    smartphone: Smartphone,
    tablet: Tablet,
    cable: Cable,
};

interface DynamicIconProps extends LucideProps {
    name: string;
}

export default function DynamicIcon({ name, ...props }: DynamicIconProps) {
    const IconComponent = iconMap[name] || Box;
    return <IconComponent {...props} />;
}

export const availableIcons = Object.keys(iconMap);
