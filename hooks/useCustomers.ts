import { useState, useEffect, useCallback } from 'react';
import { Customer, CustomerStatus } from '../types';
import {
  fetchCustomers,
  addCustomer as addCustomerService,
  updateCustomer as updateCustomerService,
  addMemo as addMemoService,
  addHistoryLog as addHistoryLogService,
  bulkDeleteCustomers as bulkDeleteService,
  bulkUpdateStatus as bulkUpdateStatusService,
  bulkUpdateAssignee as bulkUpdateAssigneeService,
} from '../services/customerService';

interface UseCustomersReturn {
  customers: Customer[];
  loading: boolean;
  error: string | null;
  addCustomer: (customer: Customer) => Promise<boolean>;
  updateCustomer: (customer: Customer, historyLog?: { action: string, detail: string, agentName: string }) => Promise<void>;
  addMemo: (customerId: string, content: string, author: string) => Promise<void>;
  addHistoryLog: (customerId: string, action: string, detail: string, agentName: string) => Promise<void>;
  bulkDeleteCustomers: (ids: string[]) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  bulkUpdateStatus: (ids: string[], status: CustomerStatus) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  bulkUpdateAssignee: (ids: string[], teamId: string | null, memberId?: string | null) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  refetch: () => Promise<void>;
}

export function useCustomers(): UseCustomersReturn {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchCustomers();
      setCustomers(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '고객 데이터를 불러오는데 실패했습니다');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const addCustomer = useCallback(async (customer: Customer): Promise<boolean> => {
    try {
      const result = await addCustomerService(customer);
      // Add to local state (with history from service)
      setCustomers(prev => [{ ...result.customer, history: customer.history, memos: customer.memos }, ...prev]);
      return result.isDuplicate;
    } catch (err) {
      setError(err instanceof Error ? err.message : '고객 추가에 실패했습니다');
      throw err;
    }
  }, []);

  const updateCustomer = useCallback(async (customer: Customer, historyLog?: { action: string, detail: string, agentName: string }): Promise<void> => {
    try {
      await updateCustomerService(customer);

      let updatedCustomer = customer;

      if (historyLog) {
        // Persist history log
        const log = await addHistoryLogService(customer.id, historyLog.action, historyLog.detail, historyLog.agentName);

        // Ensure the saved log replaces the temporary one in the local state if needed
        // But simply updating the customer object with the returned log is safer for ID consistency
        updatedCustomer = {
          ...customer,
          history: [log, ...customer.history.filter(h => h.id !== log.id && h.date !== log.date)] // Simple dedup attempt or just trust caller?
          // Actually, the caller (CustomerDetail) adds a temp log. 
          // Better strategy: The caller passes the customer *without* the temp log (or with it), 
          // but relies on this hook to add the real stored log.
          // Let's assume the caller passes `customer` which MIGHT have the temp log for optimistic UI,
          // but we want to store the REAL log from DB.
          // To avoid complexity, let's just push the DB log to the front of history.
          // If the caller passed a customer with a temp log, we might have duplicates if we aren't careful.
          // However, `addHistoryLogService` returns the new log.
        };

        // Re-construct history: take the new DB log + existing history excluding the temp one if possible.
        // Since dealing with "finding the temp log" is flaky, let's change the contract:
        // The caller should ideally NOT add the history to `customer` arg if they want us to manage it, 
        // OR we just accept that `updateCustomer` takes the "UI state" and we fire-and-forget the log save.
        // But we want the DB ID for the log.

        // Let's stick to the plan: 
        // 1. save customer (updates fields like status, etc)
        // 2. save history log
        // 3. update local state.

        // If I use the plan's simple approach:
        // await addHistoryLogService(...)
        // setCustomers(...)
      }

      setCustomers(prev => prev.map(c => c.id === customer.id ? customer : c));
    } catch (err) {
      setError(err instanceof Error ? err.message : '고객 정보 수정에 실패했습니다');
      throw err;
    }
  }, []);

  const addMemo = useCallback(async (customerId: string, content: string, author: string): Promise<void> => {
    try {
      const memo = await addMemoService(customerId, content, author);
      setCustomers(prev => prev.map(c => {
        if (c.id === customerId) {
          return { ...c, memos: [memo, ...c.memos] };
        }
        return c;
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : '메모 추가에 실패했습니다');
      throw err;
    }
  }, []);

  const addHistoryLog = useCallback(async (
    customerId: string,
    action: string,
    detail: string,
    agentName: string
  ): Promise<void> => {
    try {
      const log = await addHistoryLogService(customerId, action, detail, agentName);
      setCustomers(prev => prev.map(c => {
        if (c.id === customerId) {
          return { ...c, history: [log, ...c.history] };
        }
        return c;
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : '히스토리 추가에 실패했습니다');
      throw err;
    }
  }, []);

  const bulkDeleteCustomers = useCallback(async (ids: string[]) => {
    try {
      const result = await bulkDeleteService(ids);
      // Update local state - remove successfully deleted
      setCustomers(prev => prev.filter(c => !result.success.includes(c.id)));
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : '고객 삭제에 실패했습니다');
      throw err;
    }
  }, []);

  const bulkUpdateStatus = useCallback(async (ids: string[], status: CustomerStatus) => {
    try {
      const result = await bulkUpdateStatusService(ids, status);
      // Update local state
      setCustomers(prev => prev.map(c =>
        result.success.includes(c.id) ? { ...c, status } : c
      ));
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : '상태 변경에 실패했습니다');
      throw err;
    }
  }, []);

  const bulkUpdateAssignee = useCallback(async (
    ids: string[],
    teamId: string | null,
    memberId?: string | null
  ) => {
    try {
      const result = await bulkUpdateAssigneeService(ids, teamId, memberId);
      // Update local state
      setCustomers(prev => prev.map(c =>
        result.success.includes(c.id)
          ? { ...c, assignedTeamId: teamId || undefined, assignedMemberId: memberId || undefined }
          : c
      ));
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : '담당자 변경에 실패했습니다');
      throw err;
    }
  }, []);

  return {
    customers,
    loading,
    error,
    addCustomer,
    updateCustomer,
    addMemo,
    addHistoryLog,
    bulkDeleteCustomers,
    bulkUpdateStatus,
    bulkUpdateAssignee,
    refetch: loadCustomers,
  };
}
