import { NextResponse } from 'next/server';
import os from 'os';

export async function GET() {
    const interfaces = os.networkInterfaces();
    let localIp = 'localhost';

    for (const name of Object.keys(interfaces)) {
        if (!interfaces[name]) continue;
        for (const iface of interfaces[name]!) {
            if (iface.family === 'IPv4' && !iface.internal) {
                if (iface.address.startsWith('192.168.') || iface.address.startsWith('10.') || iface.address.startsWith('172.')) {
                    localIp = iface.address;
                    break;
                }
            }
        }
        if (localIp !== 'localhost') break;
    }

    return NextResponse.json({ ip: localIp });
}
