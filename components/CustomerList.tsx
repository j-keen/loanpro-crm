import React, { useState, useMemo, useEffect } from 'react';
import { Customer, CustomerCategory, CustomerStatus, DateFilterType, Team } from '../types';
import { CATEGORY_COLORS, STATUS_COLORS } from '../constants';
import { Search, Filter, Settings, ChevronLeft, ChevronRight, Maximize2, X, Trash2, CheckSquare, ArrowUp, ArrowDown, MoveUp, MoveDown } from 'lucide-react';
import CustomerDetail from './CustomerDetail';

interface CustomerListProps {
  customers: Customer[];
  teams: Team[];
  onUpdate: (c: Customer) => Promise<void>;
  onBulkDelete: (ids: string[]) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  onBulkUpdateStatus: (ids: string[], status: CustomerStatus) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  onBulkUpdateAssignee: (ids: string[], teamId: string | null, memberId?: string | null) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
}

const AVAILABLE_COLUMNS = [
  { id: 'source', label: '접수처' },
  { id: 'category', label: '분류' },
  { id: 'status', label: '상태' },
  { id: 'name', label: '이름' },
  { id: 'createdAt', label: '접수일시' },
  { id: 'updatedAt', label: '최근변경' },
  { id: 'birthDate', label: '생년월일' },
  { id: 'phone', label: '휴대폰번호' },
  { id: 'existingLoanAmount', label: '보유대출' },
  { id: 'creditScore', label: '신용점수' },
  { id: 'neededAmount', label: '필요자금' },
  { id: 'assignedMemberId', label: '담당자' },
];

// 날짜 필터 레이블 상수
const DATE_FILTER_LABELS: Record<DateFilterType, string> = {
  today: '오늘',
  week: '1주일',
  month: '당월',
  prevMonth: '전월',
  all: '전체',
  custom: '직접',
};

const CustomerList: React.FC<CustomerListProps> = ({
  customers,
  teams,
  onUpdate,
  onBulkDelete,
  onBulkUpdateStatus,
  onBulkUpdateAssignee
}) => {
  // UI State
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [isColModalOpen, setIsColModalOpen] = useState(false);

  // Column Management State
  const [columnOrder, setColumnOrder] = useState(AVAILABLE_COLUMNS.map(c => c.id));
  const [visibleColumns, setVisibleColumns] = useState(AVAILABLE_COLUMNS.map(c => c.id));
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  
  // Color Customization State
  // Initial values from constants.ts are Tailwind classes but we need hex/rgb for full customization.
  // For now, I will keep using the class-based logic as a fallback if not in this map, 
  // or I'll implement a simple mapping. To properly support "Color Change", 
  // we might want to default to empty and fallback to constants, then override if set.
  const [customCategoryColors, setCustomCategoryColors] = useState<Record<string, { bg: string, text: string }>>({});
  const [customStatusColors, setCustomStatusColors] = useState<Record<string, { bg: string, text: string }>>({});

  // Sorting State
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>({ key: 'createdAt', direction: 'desc' });

  // Filters State
  const [searchText, setSearchText] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilterType>('all');
  const [statusFilter, setStatusFilter] = useState<CustomerStatus[]>([]);
  const [customDateRange, setCustomDateRange] = useState({ start: '', end: '' });

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkActionOpen, setBulkActionOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

  // Reset selection when page or filters change
  useEffect(() => {
    setSelectedIds(new Set());
  }, [page, dateFilter, statusFilter, searchText]);

  // -------------------------
  // Filtering & Sorting Logic
  // -------------------------
  const filteredCustomers = useMemo(() => {
    let result = customers;

    // 1. Text Search
    if (searchText) {
      result = result.filter(c => 
        c.name.includes(searchText) || 
        c.phone.includes(searchText) || 
        c.source.includes(searchText)
      );
    }

    // 2. Date Filter
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    
    result = result.filter(c => {
      const d = new Date(c.createdAt);
      switch(dateFilter) {
        case 'today': return d >= todayStart;
        case 'week': 
          const weekAgo = new Date(now);
          weekAgo.setDate(now.getDate() - 7);
          return d >= weekAgo;
        case 'month':
          const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
          return d >= monthStart;
        case 'prevMonth':
          const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
          const prevEnd = new Date(now.getFullYear(), now.getMonth(), 0);
          return d >= prevStart && d <= prevEnd;
        case 'custom':
           if (!customDateRange.start || !customDateRange.end) return true;
           const endDate = new Date(customDateRange.end);
           endDate.setHours(23, 59, 59, 999); // 종료일 당일 끝까지 포함
           return d >= new Date(customDateRange.start) && d <= endDate;
        case 'all': return true;
        default: return true;
      }
    });

    // 3. Status Filter (Multi-select)
    if (statusFilter.length > 0) {
      result = result.filter(c => statusFilter.includes(c.status));
    }

    // 4. Sorting
    if (sortConfig) {
      result = [...result].sort((a, b) => { // Create a copy to sort
        const directionMultiplier = sortConfig.direction === 'asc' ? 1 : -1;
        
        switch (sortConfig.key) {
          case 'createdAt':
          case 'updatedAt':
            return (new Date(a[sortConfig.key]).getTime() - new Date(b[sortConfig.key]).getTime()) * directionMultiplier;
          case 'existingLoanAmount':
          case 'creditScore':
          case 'neededAmount':
            return (a[sortConfig.key] - b[sortConfig.key]) * directionMultiplier;
          default:
             // Default string comparison for other potentially sorted columns later
            return String(a[sortConfig.key as keyof Customer] || '').localeCompare(String(b[sortConfig.key as keyof Customer] || '')) * directionMultiplier;
        }
      });
    }

    return result;
  }, [customers, searchText, dateFilter, statusFilter, customDateRange, sortConfig]);

  // Pagination Logic
  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const currentData = filteredCustomers.slice((page - 1) * pageSize, page * pageSize);

  const handlePageChange = (newPage: number) => {
    if (newPage > 0 && newPage <= totalPages) setPage(newPage);
  };

  // Member ID -> Name 매핑 (성능 최적화)
  const memberMap = useMemo(() => {
    const map = new Map<string, string>();
    teams.forEach(team => {
      team.members.forEach(member => {
        map.set(member.id, member.name);
      });
    });
    return map;
  }, [teams]);

  // Helper to get Member Name
  const getMemberName = (id?: string) => {
    if (!id) return '-';
    return memberMap.get(id) || 'Unknown';
  };

  // Bulk selection handlers
  const handleSelectAll = () => {
    const currentPageIds = currentData.map(c => c.id);
    const allSelected = currentPageIds.every(id => selectedIds.has(id));

    if (allSelected) {
      // Deselect all on current page
      const newSelected = new Set(selectedIds);
      currentPageIds.forEach(id => newSelected.delete(id));
      setSelectedIds(newSelected);
    } else {
      // Select all on current page
      const newSelected = new Set(selectedIds);
      currentPageIds.forEach(id => newSelected.add(id));
      setSelectedIds(newSelected);
    }
  };

  const handleRowSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent row click
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  // Check if all current page items are selected
  const allCurrentPageSelected = currentData.length > 0 && currentData.every(c => selectedIds.has(c.id));
  const someCurrentPageSelected = currentData.some(c => selectedIds.has(c.id));

  // 공통 bulk action 실행 함수
  const executeBulkAction = async <T,>(
    action: () => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>,
    successLabel: string,
    requireConfirm?: boolean,
    confirmMessage?: string
  ) => {
    if (bulkLoading) return;

    if (requireConfirm) {
      const confirmed = confirm(confirmMessage || `${selectedIds.size}건을 처리하시겠습니까?`);
      if (!confirmed) return;
    }

    setBulkLoading(true);
    try {
      const result = await action();

      if (result.failed.length > 0) {
        alert(`${result.success.length}건 ${successLabel} 완료\n${result.failed.length}건 실패:\n${result.failed.map(f => `- ${f.id}: ${f.error}`).join('\n')}`);
      } else {
        alert(`${result.success.length}건 ${successLabel} 완료`);
      }

      setSelectedIds(new Set());
      setBulkActionOpen(false);
    } catch (err) {
      alert(`${successLabel} 중 오류가 발생했습니다.`);
    } finally {
      setBulkLoading(false);
    }
  };

  // -------------------------
  // Render
  // -------------------------

  if (selectedCustomerId) {
    const customer = customers.find(c => c.id === selectedCustomerId);
    if (customer) {
      return <CustomerDetail 
        customer={customer} 
        customers={customers}
        teams={teams}
        onBack={() => setSelectedCustomerId(null)} 
        onUpdate={onUpdate}
      />;
    }
  }

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Top Controls: Filter & Search */}
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          
          {/* Active Filter Indicators */}
          <div className="flex items-center gap-2 flex-1 overflow-x-auto">
             <div className="flex items-center gap-2 bg-white px-3 py-2 border rounded-md shadow-sm">
                <Search size={16} className="text-gray-400" />
                <input 
                  type="text" 
                  placeholder="이름, 번호, 접수처 검색" 
                  className="outline-none text-sm w-48"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
             </div>

             {/* Date Filter Buttons */}
             <div className="flex bg-white rounded-md shadow-sm border p-0.5">
                {(['today', 'week', 'month', 'prevMonth', 'custom', 'all'] as const).map(f => (
                  <button
                    key={f}
                    onClick={() => {
                      setDateFilter(f);
                      // Reset custom date range when switching to other filters
                      if (f !== 'custom') {
                        setCustomDateRange({ start: '', end: '' });
                      }
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded ${dateFilter === f ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:bg-gray-100'}`}
                  >
                     {DATE_FILTER_LABELS[f]}
                  </button>
                ))}
             </div>

             {/* Custom Date Range Inputs - Show only when 'custom' is selected */}
             {dateFilter === 'custom' && (
               <div className="flex items-center gap-2 bg-white rounded-md shadow-sm border p-2">
                 <label className="text-xs text-gray-600">시작일:</label>
                 <input
                   type="date"
                   value={customDateRange.start}
                   onChange={(e) => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))}
                   className="border rounded px-2 py-1 text-xs"
                 />
                 <label className="text-xs text-gray-600">종료일:</label>
                 <input
                   type="date"
                   value={customDateRange.end}
                   onChange={(e) => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))}
                   className="border rounded px-2 py-1 text-xs"
                 />
               </div>
             )}
             
             {/* Status Multi-Select (Simple Mock) */}
             <div className="flex gap-1">
                {Object.values(CustomerStatus).map(status => (
                  <button
                    key={status}
                    onClick={() => {
                      setStatusFilter(prev => prev.includes(status) ? prev.filter(s => s !== status) : [...prev, status])
                    }}
                    className={`px-2 py-1 text-xs rounded border transition-colors ${
                      statusFilter.includes(status) 
                      ? 'bg-slate-800 text-white border-slate-800' 
                      : 'bg-white text-slate-600 border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    {status}
                  </button>
                ))}
             </div>
          </div>

          <div className="flex items-center gap-2">
            <button 
              onClick={() => setIsColModalOpen(true)}
              className="p-2 text-gray-600 hover:bg-gray-200 rounded-md" 
              title="컬럼 설정"
            >
              <Settings size={20} />
            </button>
          </div>
        </div>

        {/* Current Active Filters Display */}
        <div className="text-xs text-gray-500 flex gap-2 items-center">
          <Filter size={12} />
          <span>현재 필터:</span>
          {searchText && <span className="bg-blue-50 text-blue-700 px-1.5 rounded">검색어: {searchText}</span>}
          <span className="bg-green-50 text-green-700 px-1.5 rounded">
            기간: {dateFilter === 'custom' && customDateRange.start && customDateRange.end
              ? `${customDateRange.start} ~ ${customDateRange.end}`
              : DATE_FILTER_LABELS[dateFilter]}
          </span>
          {statusFilter.length > 0 && <span className="bg-purple-50 text-purple-700 px-1.5 rounded">상태: {statusFilter.join(', ')}</span>}
          <span className="ml-auto font-bold text-slate-700">총 {filteredCustomers.length}건</span>
        </div>
      </div>

      {/* Bulk Action Toolbar */}
      {selectedIds.size > 0 && (
        <div className="bg-blue-50 border-t border-b border-blue-200 p-3 flex items-center justify-between relative">
          <div className="flex items-center gap-2">
            <CheckSquare size={18} className="text-blue-600" />
            <span className="text-sm font-medium text-blue-800">
              {selectedIds.size}건 선택됨
            </span>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="text-xs text-blue-600 hover:underline ml-2"
            >
              선택 해제
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setBulkActionOpen(!bulkActionOpen)}
              className="px-3 py-1.5 bg-white border rounded text-sm hover:bg-gray-50"
            >
              일괄 작업
            </button>
          </div>

          {/* Bulk Action Dropdown */}
          {bulkActionOpen && (
            <div className="absolute top-full right-4 mt-2 bg-white shadow-xl rounded-lg border border-gray-200 p-4 z-40 w-80">
              <div className="space-y-3">
                {/* Delete Action */}
                <div className="border-b pb-3">
                  <button
                    onClick={() => executeBulkAction(
                      () => onBulkDelete(Array.from(selectedIds)),
                      '삭제',
                      true,
                      `선택한 ${selectedIds.size}명의 고객을 삭제하시겠습니까?\n\n⚠️ 이 작업은 되돌릴 수 없으며, 관련된 모든 데이터가 삭제됩니다.`
                    )}
                    disabled={bulkLoading}
                    className="w-full flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 rounded disabled:opacity-50"
                  >
                    <Trash2 size={16} />
                    <span className="text-sm font-medium">삭제</span>
                  </button>
                </div>

                {/* Status Update */}
                <div className="border-b pb-3">
                  <p className="text-xs text-gray-500 mb-2">상태 변경</p>
                  <div className="flex flex-wrap gap-1">
                    {Object.values(CustomerStatus).map(status => (
                      <button
                        key={status}
                        onClick={() => executeBulkAction(
                          () => onBulkUpdateStatus(Array.from(selectedIds), status),
                          '상태 변경'
                        )}
                        disabled={bulkLoading}
                        className="px-2 py-1 text-xs border rounded hover:bg-gray-50 disabled:opacity-50"
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Assignee Update */}
                <div>
                  <p className="text-xs text-gray-500 mb-2">담당자 변경</p>
                  <select
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const [teamId, memberId] = e.target.value.split('|');
                      executeBulkAction(
                        () => onBulkUpdateAssignee(Array.from(selectedIds), teamId, memberId || null),
                        '담당자 변경'
                      );
                    }}
                    disabled={bulkLoading}
                    className="w-full border rounded px-2 py-1.5 text-sm disabled:opacity-50"
                  >
                    <option value="">선택하세요</option>
                    {teams.map(team => (
                      <optgroup key={team.id} label={team.name}>
                        <option value={`${team.id}|`}>{team.name} (팀 전체)</option>
                        {team.members.map(member => (
                          <option key={member.id} value={`${team.id}|${member.id}`}>
                            └ {member.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>

                {bulkLoading && (
                  <div className="text-center text-sm text-gray-500">처리 중...</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Table Area */}
      <div className="flex-1 overflow-auto custom-scrollbar relative">
        <table className="w-full text-sm text-left border-collapse">
          <thead className="bg-gray-100 text-gray-600 font-medium sticky top-0 z-10 shadow-sm">
            <tr>
              {/* Checkbox column */}
              <th className="px-4 py-3 border-b border-gray-200 w-12">
                <input
                  type="checkbox"
                  checked={allCurrentPageSelected}
                  ref={(input) => {
                    if (input) {
                      input.indeterminate = someCurrentPageSelected && !allCurrentPageSelected;
                    }
                  }}
                  onChange={handleSelectAll}
                  className="w-4 h-4 text-blue-600 cursor-pointer"
                  title="전체 선택/해제"
                />
              </th>
              {AVAILABLE_COLUMNS.filter(col => visibleColumns.includes(col.id)).map(col => (
                <th key={col.id} className="px-4 py-3 border-b border-gray-200 whitespace-nowrap">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {currentData.map((customer) => (
              <tr
                key={customer.id}
                onClick={() => setSelectedCustomerId(customer.id)}
                className={`hover:bg-blue-50 cursor-pointer transition-colors ${customer.isDuplicate ? 'bg-red-50' : ''}`}
              >
                {/* Checkbox column */}
                <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(customer.id)}
                    onChange={(e) => handleRowSelect(customer.id, e as any)}
                    className="w-4 h-4 text-blue-600 cursor-pointer"
                  />
                </td>
                {visibleColumns.includes('source') && <td className="px-4 py-2.5">{customer.source}</td>}
                {visibleColumns.includes('category') && (
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded text-xs border ${CATEGORY_COLORS[customer.category]}`}>
                      {customer.category}
                    </span>
                  </td>
                )}
                {visibleColumns.includes('status') && (
                  <td className="px-4 py-2.5">
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold ${STATUS_COLORS[customer.status]}`}>
                      {customer.status}
                    </span>
                  </td>
                )}
                {visibleColumns.includes('name') && (
                  <td className="px-4 py-2.5 font-medium text-slate-900 flex items-center gap-1">
                    {customer.name}
                    {customer.isDuplicate && <span className="text-[10px] bg-red-600 text-white px-1 rounded ml-1">중복</span>}
                  </td>
                )}
                {visibleColumns.includes('createdAt') && <td className="px-4 py-2.5 text-gray-500">{new Date(customer.createdAt).toLocaleString()}</td>}
                {visibleColumns.includes('updatedAt') && <td className="px-4 py-2.5 text-gray-500">{new Date(customer.updatedAt).toLocaleDateString()}</td>}
                {visibleColumns.includes('birthDate') && <td className="px-4 py-2.5">{customer.birthDate}</td>}
                {visibleColumns.includes('phone') && <td className="px-4 py-2.5">{customer.phone}</td>}
                {visibleColumns.includes('existingLoanAmount') && <td className="px-4 py-2.5 text-right">{customer.existingLoanAmount.toLocaleString()}원</td>}
                {visibleColumns.includes('creditScore') && <td className="px-4 py-2.5 text-right">{customer.creditScore}점</td>}
                {visibleColumns.includes('neededAmount') && <td className="px-4 py-2.5 text-right font-medium text-blue-600">{customer.neededAmount.toLocaleString()}원</td>}
                {visibleColumns.includes('assignedMemberId') && <td className="px-4 py-2.5">{getMemberName(customer.assignedMemberId)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3 border-t border-gray-200 bg-white flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-gray-600">
          <span>보기:</span>
          <select 
            value={pageSize} 
            onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
            className="border rounded p-1"
          >
            <option value={25}>25개</option>
            <option value={50}>50개</option>
            <option value={100}>100개</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={() => handlePageChange(page - 1)} 
            disabled={page === 1}
            className="p-1 rounded hover:bg-gray-100 disabled:opacity-30"
          >
            <ChevronLeft size={20} />
          </button>
          <span className="text-sm font-medium">{page} / {totalPages}</span>
          <button 
             onClick={() => handlePageChange(page + 1)} 
             disabled={page === totalPages}
             className="p-1 rounded hover:bg-gray-100 disabled:opacity-30"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      </div>

      {/* Column Config Modal */}
      {isColModalOpen && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center" onClick={() => setIsColModalOpen(false)}>
          <div className="bg-white rounded-lg shadow-xl w-80 p-4" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-lg">컬럼 설정</h3>
              <button onClick={() => setIsColModalOpen(false)}><X size={20} /></button>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {AVAILABLE_COLUMNS.map(col => (
                <label key={col.id} className="flex items-center gap-2 p-2 hover:bg-gray-50 rounded cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={visibleColumns.includes(col.id)}
                    onChange={() => {
                      setVisibleColumns(prev => 
                        prev.includes(col.id) 
                          ? prev.filter(id => id !== col.id) 
                          : [...prev, col.id]
                      );
                    }}
                    className="w-4 h-4 text-blue-600"
                  />
                  <span className="text-sm">{col.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerList;
