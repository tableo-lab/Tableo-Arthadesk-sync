// ─── TABLEO Order Types ───────────────────────────────────────────────────────

export type OrderStatus = 'active' | 'completed' | 'billed';

export interface OrderItem {
  item_id: string;
  name: string;
  qty: number;
  price: number;
}

export interface Order {
  id: string;
  table_id: string;
  items: OrderItem[];
  status: OrderStatus;
  created_at: string;
}

export interface TableOrders {
  table_id: string;
  orders: Order[];
  total_items: number;
  total_amount: number;
  last_updated: string;
}

// ─── API Response Shapes ──────────────────────────────────────────────────────

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  success: boolean;
}

export interface ActiveOrdersResponse {
  tables: TableOrders[];
  total_tables: number;
  fetched_at: string;
}

export interface TableOrdersResponse {
  table_id: string;
  orders: Order[];
  summary: {
    total_items: number;
    total_qty: number;
    subtotal: number;
    gst_rate: number;
    gst_amount: number;
    grand_total: number;
  };
}

export interface MarkBilledRequest {
  order_ids: string[];
  idempotency_key: string;
}

export interface MarkBilledResponse {
  billed_count: number;
  order_ids: string[];
  billed_at: string;
}

// ─── Billing Types ────────────────────────────────────────────────────────────

export interface BillLineItem {
  item_id: string;
  name: string;
  qty: number;
  unit_price: number;
  total_price: number;
  // Allow cashier to edit qty before billing
  edited_qty?: number;
  edited_price?: number;
}

export interface BillDraft {
  table_id: string;
  order_ids: string[];
  items: BillLineItem[];
  subtotal: number;
  gst_rate: number;
  gst_amount: number;
  grand_total: number;
  idempotency_key: string;
  created_at: string;
}

// ─── UI State Types ───────────────────────────────────────────────────────────

export type LoadingState = 'idle' | 'loading' | 'success' | 'error';

export interface AppError {
  code: string;
  message: string;
  retryable: boolean;
  timestamp: string;
}

// ─── Supabase DB Types ────────────────────────────────────────────────────────

export interface DbOrder {
  id: string;
  table_id: string;
  items: OrderItem[];
  status: OrderStatus;
  created_at: string;
  billed_at: string | null;
  idempotency_key: string | null;
}
