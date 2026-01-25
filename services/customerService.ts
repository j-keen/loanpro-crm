import { supabase } from '../lib/supabase';
import { Customer, HistoryLog, Memo, CustomerCategory } from '../types';
import {
  DbCustomer,
  DbHistoryLog,
  DbMemo,
  dbToCustomer,
  customerToDb,
} from './transformers';
import { notifyCustomerNew } from './notificationService';
import { logLandingSubmission } from './activityLogService';
import { RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';

export interface CustomerRealtimePayload {
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  new: DbCustomer | null;
  old: { id: string } | null;
}

// Subscribe to customer table changes
export function subscribeCustomerUpdates(
  callback: (payload: CustomerRealtimePayload) => void
): RealtimeChannel {
  return supabase
    .channel('public:customers')
    .on(
      'postgres_changes' as never,
      { event: '*', schema: 'public', table: 'customers' },
      (payload: RealtimePostgresChangesPayload<DbCustomer>) => {
        callback({
          eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
          new: payload.new as DbCustomer | null,
          old: payload.old as { id: string } | null,
        });
      }
    )
    .subscribe();
}

// Fetch all customers with their history and memos
export async function fetchCustomers(): Promise<Customer[]> {
  const { data: customers, error: customerError } = await supabase
    .from('customers')
    .select('*')
    .order('created_at', { ascending: false });

  if (customerError) throw customerError;
  if (!customers) return [];

  // Fetch all history and memos in parallel
  const [{ data: history }, { data: memos }] = await Promise.all([
    supabase.from('customer_history').select('*').order('created_at', { ascending: false }),
    supabase.from('customer_memos').select('*').order('created_at', { ascending: false }),
  ]);

  // Group by customer_id
  const historyByCustomer = (history || []).reduce((acc, h) => {
    if (!acc[h.customer_id]) acc[h.customer_id] = [];
    acc[h.customer_id].push(h);
    return acc;
  }, {} as Record<string, DbHistoryLog[]>);

  const memosByCustomer = (memos || []).reduce((acc, m) => {
    if (!acc[m.customer_id]) acc[m.customer_id] = [];
    acc[m.customer_id].push(m);
    return acc;
  }, {} as Record<string, DbMemo[]>);

  return customers.map((c: DbCustomer) =>
    dbToCustomer(c, historyByCustomer[c.id] || [], memosByCustomer[c.id] || [])
  );
}

// Find customer by phone (for duplicate detection)
export async function findCustomerByPhone(phone: string): Promise<Customer | null> {
  const { data, error } = await supabase
    .from('customers')
    .select('*')
    .eq('phone', phone)
    .limit(1)
    .single();

  if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows found
  if (!data) return null;

  return dbToCustomer(data, [], []);
}

// Add a new customer
export async function addCustomer(customer: Customer): Promise<{ customer: Customer; isDuplicate: boolean }> {
  // Check for duplicates
  const existing = await findCustomerByPhone(customer.phone);

  const customerData = customerToDb(customer);

  if (existing) {
    customerData.is_duplicate = true;
    customerData.original_id = existing.id;
    customerData.category = CustomerCategory.Existing;
  }

  const { data, error } = await supabase
    .from('customers')
    .insert(customerData)
    .select()
    .single();

  if (error) throw error;

  // Add initial history log
  await addHistoryLog(data.id, '접수', '시스템을 통해 접수됨', 'System');

  // 신규 고객 접수 알림 (Admin/Manager에게)
  notifyCustomerNew(data.id, customer.name);

  // 랜딩페이지 접수 활동 로그 (대시보드 실시간 활동에 표시)
  logLandingSubmission({ ...customer, id: data.id }, !!existing);

  return {
    customer: dbToCustomer(data, [], []),
    isDuplicate: !!existing,
  };
}

// Update a customer
export async function updateCustomer(customer: Customer): Promise<Customer> {
  const { data, error } = await supabase
    .from('customers')
    .update(customerToDb(customer))
    .eq('id', customer.id)
    .select()
    .single();

  if (error) throw error;

  return dbToCustomer(data, [], []);
}

// Add history log
export async function addHistoryLog(
  customerId: string,
  action: string,
  detail: string,
  agentName: string
): Promise<HistoryLog> {
  const { data, error } = await supabase
    .from('customer_history')
    .insert({
      customer_id: customerId,
      action,
      detail,
      agent_name: agentName,
    })
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    date: data.created_at,
    action: data.action,
    detail: data.detail || '',
    agentName: data.agent_name,
  };
}

// Add memo
export async function addMemo(
  customerId: string,
  content: string,
  author: string
): Promise<Memo> {
  const { data, error } = await supabase
    .from('customer_memos')
    .insert({
      customer_id: customerId,
      content,
      author,
    })
    .select()
    .single();

  if (error) throw error;

  return {
    id: data.id,
    date: data.created_at,
    content: data.content,
    author: data.author,
  };
}

// Bulk operations
export async function bulkDeleteCustomers(customerIds: string[]): Promise<{
  success: string[];
  failed: Array<{ id: string; error: string }>;
}> {
  const success: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  // 병렬 처리로 성능 개선
  const results = await Promise.allSettled(
    customerIds.map(async (id) => {
      // Delete related records first
      await supabase.from('customer_history').delete().eq('customer_id', id);
      await supabase.from('customer_memos').delete().eq('customer_id', id);

      const { error } = await supabase
        .from('customers')
        .delete()
        .eq('id', id);

      if (error) throw error;
      return id;
    })
  );

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      success.push(result.value);
    } else {
      failed.push({
        id: customerIds[index],
        error: result.reason instanceof Error ? result.reason.message : 'Unknown error'
      });
    }
  });

  return { success, failed };
}

export async function bulkUpdateStatus(
  customerIds: string[],
  status: string
): Promise<{
  success: string[];
  failed: Array<{ id: string; error: string }>;
}> {
  const success: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  // 병렬 처리로 성능 개선
  const results = await Promise.allSettled(
    customerIds.map(async (id) => {
      const { error } = await supabase
        .from('customers')
        .update({ status })
        .eq('id', id);

      if (error) throw error;
      return id;
    })
  );

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      success.push(result.value);
    } else {
      failed.push({
        id: customerIds[index],
        error: result.reason instanceof Error ? result.reason.message : 'Unknown error'
      });
    }
  });

  return { success, failed };
}

export async function bulkUpdateAssignee(
  customerIds: string[],
  teamId: string | null,
  memberId?: string | null
): Promise<{
  success: string[];
  failed: Array<{ id: string; error: string }>;
}> {
  const success: string[] = [];
  const failed: Array<{ id: string; error: string }> = [];

  // 병렬 처리로 성능 개선
  const results = await Promise.allSettled(
    customerIds.map(async (id) => {
      const { error } = await supabase
        .from('customers')
        .update({
          assigned_team_id: teamId,
          assigned_member_id: memberId || null
        })
        .eq('id', id);

      if (error) throw error;
      return id;
    })
  );

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      success.push(result.value);
    } else {
      failed.push({
        id: customerIds[index],
        error: result.reason instanceof Error ? result.reason.message : 'Unknown error'
      });
    }
  });

  return { success, failed };
}
