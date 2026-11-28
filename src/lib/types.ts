export interface CategoryField {
    key: string;
    label: string;
    type: 'text' | 'number' | 'date' | 'select' | 'textarea';
    required: boolean;
    options?: string[];
}

export interface Category {
    id: number;
    name: string;
    slug: string;
    icon: string;
    description: string;
    fields: CategoryField[];
    created_at: string;
    updated_at: string;
}

export interface CategoryRow {
    id: number;
    name: string;
    slug: string;
    icon: string;
    description: string;
    fields: string;
    created_at: string;
    updated_at: string;
}

export interface HardwareItem {
    id: number;
    category_id: number;
    asset_number: string;
    data: Record<string, any>;
    status: 'active' | 'inactive' | 'maintenance' | 'disposed' | 'lost';
    condition: 'excellent' | 'good' | 'fair' | 'poor' | 'broken';
    created_at: string;
    updated_at: string;
    category_name?: string;
    category_slug?: string;
    category_icon?: string;
    next_maintenance_date?: string;
    last_maintenance_date?: string;
    latest_maintenance_status?: 'pending' | 'completed';
    repair_count?: number;
}

export interface HardwareItemRow {
    id: number;
    category_id: number;
    asset_number: string;
    data: string;
    status: string;
    condition: string;
    created_at: string;
    updated_at: string;
    category_name?: string;
    category_slug?: string;
    category_icon?: string;
}

export interface MaintenanceSchedule {
    id: number;
    hardware_id: number;
    task_name: string;
    scheduled_date: string;
    status: 'pending' | 'completed';
    notes?: string;
    created_at: string;
    updated_at: string;
    asset_number?: string;
    category_name?: string;
    category_id?: number;
    condition?: string;
    department?: string;
    repair_count?: number;
}

export interface DashboardStats {
    totalHardware: number;
    totalCategories: number;
    activeItems: number;
    maintenanceItems: number;
    disposedItems: number;
    categoryCounts: { name: string; slug: string; icon: string; count: number }[];
    recentItems: HardwareItem[];
    statusDistribution: { status: string; count: number }[];
    conditionDistribution: { condition: string; count: number }[];
}

export interface EquipmentRequest {
    id: number;
    request_number: string;
    category_id: number;
    requester_name: string;
    department: string;
    priority: 'low' | 'normal' | 'high' | 'urgent';
    reason: string;
    status: 'pending' | 'approved' | 'rejected' | 'fulfilled';
    data: Record<string, string | number>;
    admin_notes: string;
    quantity: number;
    created_at: string;
    updated_at: string;
    category_name?: string;
    category_icon?: string;
}

export interface ActivityLog {
    id: number;
    action: string;
    entity_type: string;
    entity_id: number | null;
    entity_name: string;
    details: Record<string, unknown>;
    user_name: string;
    created_at: string;
}

export interface Notification {
    id: number;
    type: string;
    title: string;
    message: string;
    entity_type: string | null;
    entity_id: number | null;
    is_read: boolean;
    priority: 'low' | 'normal' | 'high' | 'urgent';
    created_at: string;
}

export interface Ribbon {
    id: number;
    name: string;
    ribbon_type: 'Wax' | 'Resin' | 'Wax-Resin';
    transfer_type: string;
    width_mm: number;
    length_m: number;
    is_scratch_resistant: boolean;
    compatible_printers: string[];
    stock_quantity: number;
    min_stock: number;
    unit_price: number;
    supplier: string;
    notes: string;
    created_at: string;
    updated_at: string;
}

export interface RibbonConsumption {
    id: number;
    ribbon_id: number;
    action_type: 'issue' | 'consumption' | 'return' | 'adjustment';
    quantity: number;
    printer_name: string;
    production_line: string;
    department: string;
    operator_name: string;
    notes: string;
    created_at: string;
    ribbon_name?: string;
    ribbon_type?: string;
}
