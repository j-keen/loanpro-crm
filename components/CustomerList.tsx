import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Customer, CustomerCategory, CustomerStatus, DateFilterType, Team, ColorValue, TeamMember } from '../types';
import { CATEGORY_COLORS, STATUS_COLORS } from '../constants';
import { Search, Filter, Settings, ChevronLeft, ChevronRight, Maximize2, X, Trash2, CheckSquare, ArrowUp, ArrowDown, MoveUp, MoveDown, Columns, Eye, EyeOff, Palette, RotateCcw, Loader2 } from 'lucide-react';
import CustomerDetail from './CustomerDetail';
import { useAuthContext } from '../context/AuthContext';
import { useUserColorSettings } from '../hooks/useUserColorSettings';
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
import { arrayMove, SortableContext, sortableKeyboardCoordinates, horizontalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface CustomerListProps {
  customers: Customer[];
  teams: Team[];
  profile: TeamMember | null;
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

// Default Hex Colors for Reset Functionality
const DEFAULT_CATEGORY_COLORS: Record<CustomerCategory, { bg: string, text: string }> = {
  [CustomerCategory.New]: { bg: '#dbeafe', text: '#1e40af' },       // bg-blue-100 text-blue-800
  [CustomerCategory.Existing]: { bg: '#f3e8ff', text: '#6b21a8' },  // bg-purple-100 text-purple-800
  [CustomerCategory.Blacklist]: { bg: '#1f2937', text: '#ffffff' }, // bg-gray-800 text-white
  [CustomerCategory.VIP]: { bg: '#fef9c3', text: '#854d0e' },       // bg-yellow-100 text-yellow-800
};

const DEFAULT_STATUS_COLORS: Record<CustomerStatus, { bg: string, text: string }> = {
  [CustomerStatus.Potential]: { bg: '#eef2ff', text: '#4f46e5' },   // bg-indigo-50 text-indigo-600
  [CustomerStatus.InProgress]: { bg: '#fef9c3', text: '#854d0e' },  // bg-yellow-100 text-yellow-800
  [CustomerStatus.Completed]: { bg: '#dcfce7', text: '#166534' },   // bg-green-100 text-green-800
  [CustomerStatus.Redial]: { bg: '#ffedd5', text: '#9a3412' },      // bg-orange-100 text-orange-800
  [CustomerStatus.Missed]: { bg: '#fed7aa', text: '#7c2d12' },      // bg-orange-200 text-orange-900
  [CustomerStatus.Cancelled]: { bg: '#dc2626', text: '#ffffff' },   // bg-red-600 text-white
};
// Helper Component for Sortable Header
interface SortableColumnHeaderProps {
  id: string;
  label: string;
  width: number | string;
  onResizeStart: (e: React.MouseEvent) => void;
}

const SortableColumnHeader: React.FC<SortableColumnHeaderProps> = ({ id, label, width, onResizeStart }) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    width: width,
    zIndex: isDragging ? 20 : 'auto',
  };

  return (

    <th
      ref={setNodeRef}
      style={style}
      className="px-4 py-3 border-b border-blue-200 bg-blue-50 relative group select-none text-center border-r border-blue-100 last:border-r-0"
    >
      <div
        {...attributes}
        {...listeners}
        className="flex items-center justify-center w-full h-full cursor-grab active:cursor-grabbing hover:bg-blue-100/50 rounded py-1"
      >
        <span className="font-bold text-blue-800">{label}</span>
      </div>

      {/* Resize Handle - Improved Visibility */}
      <div
        className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize bg-blue-200 hover:bg-blue-500 transition-colors z-10"
        onMouseDown={onResizeStart}
        title="드래그하여 너비 조절"
      />
    </th>
  );
};

const CustomerList: React.FC<CustomerListProps> = ({
  customers,
  teams,
  profile,
  onUpdate,
  onBulkDelete,
  onBulkUpdateStatus,
  onBulkUpdateAssignee
}) => {
  // Auth & Color Settings (DB 저장)
  const { user } = useAuthContext();

  // 역할 기반 권한 계산
  const canDelete = profile?.role === 'Admin' || profile?.role === 'Manager';
  const canChangeAssignee = profile?.role === 'Admin' || profile?.role === 'Manager';
  const {
    categoryColors: customCategoryColors,
    statusColors: customStatusColors,
    loading: colorSettingsLoading,
    saving: colorSettingsSaving,
    setCategoryColor,
    setStatusColor,
    saveColors,
  } = useUserColorSettings(user?.id ?? null);

  // UI State
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [isColorModalOpen, setIsColorModalOpen] = useState(false);
  const [isVisibilityMenuOpen, setIsVisibilityMenuOpen] = useState(false);

  // Column Management State
  const [columnOrder, setColumnOrder] = useState(AVAILABLE_COLUMNS.map(c => c.id));
  const [visibleColumns, setVisibleColumns] = useState(AVAILABLE_COLUMNS.map(c => c.id));
  const [columnWidths, setColumnWidths] = useState<Record<string, number>>({});
  const [isColumnEditMode, setIsColumnEditMode] = useState(false);
  const [resizingColumn, setResizingColumn] = useState<string | null>(null);
  const resizeStartX = useRef(0);
  const resizeStartWidth = useRef(0);

  // DnD Sensors for column reordering
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setColumnOrder((items) => {
        const oldIndex = items.indexOf(active.id as string);
        const newIndex = items.indexOf(over.id as string);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  // Column resize handlers
  const handleResizeStart = (colId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setResizingColumn(colId);
    resizeStartX.current = e.clientX;
    resizeStartWidth.current = columnWidths[colId] || 120;
  };

  useEffect(() => {
    if (!resizingColumn) return;

    const handleMouseMove = (e: MouseEvent) => {
      const diff = e.clientX - resizeStartX.current;
      const newWidth = Math.max(60, resizeStartWidth.current + diff);
      setColumnWidths(prev => ({ ...prev, [resizingColumn]: newWidth }));
    };

    const handleMouseUp = () => {
      setResizingColumn(null);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [resizingColumn]);

  // Color Customization: now using useUserColorSettings hook (DB 저장)
  // customCategoryColors, customStatusColors, setCategoryColor, setStatusColor는 위에서 hook으로 제공됨

  // Sorting State
  const [sortConfig, setSortConfig] = useState<{ key: string, direction: 'asc' | 'desc' } | null>({ key: 'createdAt', direction: 'desc' });

  // Filters State
  const [searchText, setSearchText] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilterType>('all');
  const [statusFilter, setStatusFilter] = useState<CustomerStatus[]>([]);
  const [customDateRange, setCustomDateRange] = useState({ start: '', end: '' });
  const [isCustomDateOpen, setIsCustomDateOpen] = useState(false);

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
      switch (dateFilter) {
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

  // Keyboard Navigation for Modal
  useEffect(() => {
    if (!selectedCustomerId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedCustomerId(null);
      } else if (e.key === 'ArrowLeft') {
        const index = filteredCustomers.findIndex(c => c.id === selectedCustomerId);
        if (index > 0) {
          setSelectedCustomerId(filteredCustomers[index - 1].id);
        }
      } else if (e.key === 'ArrowRight') {
        const index = filteredCustomers.findIndex(c => c.id === selectedCustomerId);
        if (index !== -1 && index < filteredCustomers.length - 1) {
          setSelectedCustomerId(filteredCustomers[index + 1].id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedCustomerId, filteredCustomers]);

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

  const handleColumnSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'desc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'desc') {
      direction = 'asc';
    }
    setSortConfig({ key, direction });
  };

  const moveColumn = (index: number, direction: 'up' | 'down') => {
    const newOrder = [...columnOrder];
    if (direction === 'up' && index > 0) {
      [newOrder[index], newOrder[index - 1]] = [newOrder[index - 1], newOrder[index]];
    } else if (direction === 'down' && index < newOrder.length - 1) {
      [newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]];
    }
    setColumnOrder(newOrder);
  };

  // 신규 미처리 고객 판별 (랜딩페이지에서 막 접수된 상태)
  const isUnprocessedCustomer = (customer: Customer): boolean => {
    // 조건: 필요자금, 신용점수, 보유대출이 모두 0이고, 이름이 기본값인 경우
    return (
      customer.neededAmount === 0 &&
      customer.creditScore === 0 &&
      customer.existingLoanAmount === 0 &&
      (customer.name === '고객' || customer.name === '-' || customer.name === '')
    );
  };

  // Helper for rendering cells based on column order
  const renderCell = (customer: Customer, colId: string) => {
    switch (colId) {
      case 'source': return customer.source;
      case 'category':
        const catStyle = customCategoryColors[customer.category]
          ? { backgroundColor: customCategoryColors[customer.category].bg, color: customCategoryColors[customer.category].text, borderColor: 'transparent' }
          : undefined;
        return (
          <span
            className={`px-2 py-0.5 rounded text-xs border ${!catStyle ? CATEGORY_COLORS[customer.category] : ''}`}
            style={catStyle}
          >
            {customer.category}
          </span>
        );
      case 'status':
        // 신규 미처리 고객은 [-] 표시
        if (isUnprocessedCustomer(customer)) {
          return <span className="text-gray-400">[-]</span>;
        }
        const statusStyle = customStatusColors[customer.status]
          ? { backgroundColor: customStatusColors[customer.status].bg, color: customStatusColors[customer.status].text }
          : undefined;
        return (
          <span
            className={`px-2 py-0.5 rounded text-xs font-semibold ${!statusStyle ? STATUS_COLORS[customer.status] : ''}`}
            style={statusStyle}
          >
            {customer.status}
          </span>
        );
      case 'name':
        // 신규 미처리 고객은 [-] 표시 (중복 뱃지는 유지)
        const displayName = isUnprocessedCustomer(customer) ? '[-]' : customer.name;
        return (
          <div className="flex items-center justify-center gap-1">
            <span className={isUnprocessedCustomer(customer) ? 'text-gray-400' : ''}>{displayName}</span>
            {customer.isDuplicate && <span className="text-[10px] bg-red-600 text-white px-1 rounded ml-1">중복</span>}
          </div>
        );
      case 'createdAt':
        const d = new Date(customer.createdAt);
        return `${d.getFullYear().toString().slice(2)}. ${d.getMonth() + 1}. ${d.getDate()}. ${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
      case 'updatedAt':
        if (isUnprocessedCustomer(customer)) return <span className="text-gray-400">[-]</span>;
        const u = new Date(customer.updatedAt);
        return `${u.getFullYear().toString().slice(2)}. ${u.getMonth() + 1}. ${u.getDate()}. ${u.getHours().toString().padStart(2, '0')}:${u.getMinutes().toString().padStart(2, '0')}`;
      case 'birthDate': return customer.birthDate.length === 8 ? customer.birthDate.slice(2) : customer.birthDate;
      case 'phone': return customer.phone;
      case 'existingLoanAmount':
        if (isUnprocessedCustomer(customer) || customer.existingLoanAmount === 0) return <span className="text-gray-400">[-]</span>;
        return `${customer.existingLoanAmount.toLocaleString()}원`;
      case 'creditScore':
        if (isUnprocessedCustomer(customer) || customer.creditScore === 0) return <span className="text-gray-400">[-]</span>;
        return `${customer.creditScore}점`;
      case 'neededAmount':
        if (isUnprocessedCustomer(customer) || customer.neededAmount === 0) return <span className="text-gray-400">[-]</span>;
        return <span className="font-medium text-blue-600">{customer.neededAmount.toLocaleString()}원</span>;
      case 'assignedMemberId': return getMemberName(customer.assignedMemberId);
      default: return null;
    }
  };



  return (
    <div className="h-full flex flex-col bg-white">
      {/* Top Controls: Filter & Search */}
      <div className="p-4 border-b border-gray-200 bg-gray-50">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">

          {/* Active Filter Indicators */}
          <div className="flex items-center gap-2 flex-1 flex-wrap">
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
              {(['today', 'week', 'month', 'prevMonth', 'custom', 'all'] as const).map(f => {
                if (f === 'custom') {
                  return (
                    <div key={f} className="relative">
                      <button
                        onClick={() => {
                          if (dateFilter === 'custom') {
                            setIsCustomDateOpen(!isCustomDateOpen);
                          } else {
                            setDateFilter('custom');
                            setIsCustomDateOpen(true);
                          }
                        }}
                        className={`px-3 py-1.5 text-xs font-medium rounded ${dateFilter === 'custom' ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:bg-gray-100'}`}
                      >
                        {DATE_FILTER_LABELS[f]}
                      </button>
                      {isCustomDateOpen && (
                        <>
                          <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setIsCustomDateOpen(false)} />
                          <div className="absolute top-full left-0 mt-2 bg-white border border-gray-200 shadow-xl rounded-lg p-3 z-50 w-64 flex flex-col gap-3 animate-in fade-in zoom-in-95 duration-100">
                            <div className="flex flex-col gap-1">
                              <label className="text-xs font-semibold text-gray-700">시작일</label>
                              <input
                                type="date"
                                value={customDateRange.start}
                                onChange={(e) => setCustomDateRange(prev => ({ ...prev, start: e.target.value }))}
                                className="border rounded px-2 py-1.5 text-xs w-full focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none transition-all"
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className="text-xs font-semibold text-gray-700">종료일</label>
                              <input
                                type="date"
                                value={customDateRange.end}
                                onChange={(e) => setCustomDateRange(prev => ({ ...prev, end: e.target.value }))}
                                className="border rounded px-2 py-1.5 text-xs w-full focus:ring-2 focus:ring-blue-100 focus:border-blue-400 outline-none transition-all"
                              />
                            </div>
                            <div className="flex justify-end pt-2 border-t border-gray-100">
                              <button
                                onClick={() => setIsCustomDateOpen(false)}
                                className="px-3 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors shadow-sm"
                              >
                                닫기
                              </button>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  );
                }
                return (
                  <button
                    key={f}
                    onClick={() => {
                      setDateFilter(f);
                      setIsCustomDateOpen(false);
                      // Reset custom date range when switching to other filters
                      setCustomDateRange({ start: '', end: '' });
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded ${dateFilter === f ? 'bg-blue-50 text-blue-600' : 'text-gray-600 hover:bg-gray-100'}`}
                  >
                    {DATE_FILTER_LABELS[f]}
                  </button>
                );
              })}
            </div>



            {/* Status Multi-Select */}
            <div className="flex gap-1">
              {Object.values(CustomerStatus).map(status => (
                <button
                  key={status}
                  onClick={() => {
                    setStatusFilter(prev => prev.includes(status) ? [] : [status])
                  }}
                  className={`px-2 py-1 text-xs rounded border transition-colors ${statusFilter.includes(status)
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
              onClick={() => setIsColumnEditMode(!isColumnEditMode)}
              className={`p-2 rounded-md transition-colors ${isColumnEditMode ? 'bg-blue-100 text-blue-600' : 'text-gray-600 hover:bg-gray-200'}`}
              title={isColumnEditMode ? "편집 종료" : "컬럼 순서/너비 편집"}
            >
              {isColumnEditMode ? <CheckSquare size={20} /> : <Columns size={20} />}
            </button>

            <div className="relative">
              <button
                onClick={() => setIsVisibilityMenuOpen(!isVisibilityMenuOpen)}
                className={`p-2 rounded-md transition-colors ${isVisibilityMenuOpen ? 'bg-gray-200' : 'text-gray-600 hover:bg-gray-200'}`}
                title="컬럼 표시/숨김"
              >
                <Eye size={20} />
              </button>
              {/* Column Visibility Popover */}
              {isVisibilityMenuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setIsVisibilityMenuOpen(false)} />
                  <div className="absolute right-0 top-full mt-2 bg-white border border-gray-200 shadow-xl rounded-lg p-3 z-40 w-48 animate-in fade-in zoom-in-95 duration-100">
                    <h4 className="text-xs font-semibold text-gray-500 mb-2 px-1">컬럼 표시 설정</h4>
                    <div className="space-y-1 max-h-60 overflow-y-auto custom-scrollbar">
                      {columnOrder.map(colId => {
                        const col = AVAILABLE_COLUMNS.find(c => c.id === colId);
                        if (!col) return null;
                        return (
                          <label key={colId} className="flex items-center gap-2 p-1.5 hover:bg-gray-50 rounded cursor-pointer">
                            <input
                              type="checkbox"
                              checked={visibleColumns.includes(colId)}
                              onChange={() => {
                                setVisibleColumns(prev =>
                                  prev.includes(colId)
                                    ? prev.filter(id => id !== colId)
                                    : [...prev, colId]
                                );
                              }}
                              className="w-3.5 h-3.5 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
                            />
                            <span className="text-sm text-gray-700">{col.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => setIsColorModalOpen(true)}
              className="p-2 text-gray-600 hover:bg-gray-200 rounded-md transition-colors"
              title="색상 설정"
            >
              <Palette size={20} />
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
        <div className="bg-blue-100 border-t border-b border-blue-200 p-3 flex items-center justify-between relative shadow-sm z-20">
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
              className="px-3 py-1.5 bg-white border border-blue-300 rounded text-sm hover:bg-blue-50 text-blue-700 font-medium"
            >
              일괄 작업
            </button>
          </div>

          {/* Bulk Action Dropdown */}
          {bulkActionOpen && (
            <div className="absolute top-full right-4 mt-2 bg-white shadow-xl rounded-lg border border-gray-200 p-4 z-40 w-80">
              <div className="space-y-3">
                {/* Delete Action - Admin/Manager only */}
                {canDelete && (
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
                )}

                {/* Status Update - All roles can change status */}
                <div className={canChangeAssignee ? "border-b pb-3" : ""}>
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

                {/* Assignee Update - Admin/Manager only */}
                {canChangeAssignee && (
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
                )}

                {bulkLoading && (
                  <div className="text-center text-sm text-gray-500">처리 중...</div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Edit Mode Active Banner */}
      {isColumnEditMode && (
        <div className="bg-blue-50 border-b border-blue-200 p-2 flex items-center justify-center gap-2 animate-in fade-in slide-in-from-top-2">
          <CheckSquare size={16} className="text-blue-600" />
          <span className="text-sm font-bold text-blue-700">
            테이블 편집 모드 중입니다
          </span>
          <span className="text-xs text-blue-600">
            (컬럼 이름을 드래그하여 순서 변경, 구분선으로 너비 조정)
          </span>
          <button
            onClick={() => setIsColumnEditMode(false)}
            className="ml-4 text-xs bg-white border border-blue-300 px-2 py-0.5 rounded hover:bg-blue-100 text-blue-700 font-medium shadow-sm"
          >
            편집 완료
          </button>
        </div>
      )}

      {/* Table Area */}
      <div className="flex-1 overflow-auto custom-scrollbar relative">
        <table className="w-full text-sm text-left border-collapse table-fixed">
          <thead className="bg-gray-100 text-gray-600 font-medium sticky top-0 z-10 shadow-sm">
            {isColumnEditMode ? (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={columnOrder.filter(id => visibleColumns.includes(id))}
                  strategy={horizontalListSortingStrategy}
                >
                  <tr>
                    <th className="px-4 py-3 border-b border-gray-200 w-12 text-center bg-gray-100">
                      <div className="w-4 h-4 bg-gray-300 rounded mx-auto" />
                    </th>
                    {columnOrder.filter(id => visibleColumns.includes(id)).map(colId => {
                      const col = AVAILABLE_COLUMNS.find(c => c.id === colId);
                      if (!col) return null;
                      return (
                        <SortableColumnHeader
                          key={colId}
                          id={colId}
                          label={col.label}
                          width={columnWidths[colId] || (colId === 'name' || colId === 'category' ? 120 : 'auto')}
                          onResizeStart={(e) => handleResizeStart(colId, e)}
                        />
                      );
                    })}
                  </tr>
                </SortableContext>
              </DndContext>
            ) : (
              <tr>
                {/* Checkbox column */}
                <th className="px-4 py-3 border-b border-gray-200 w-12 text-center">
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
                {columnOrder.filter(id => visibleColumns.includes(id)).map(colId => {
                  const col = AVAILABLE_COLUMNS.find(c => c.id === colId);
                  if (!col) return null;
                  return (
                    <th
                      key={colId}
                      className="px-4 py-3 border-b border-gray-200 whitespace-nowrap text-center cursor-pointer hover:bg-gray-200 transition-colors"
                      style={{ width: columnWidths[colId] || (colId === 'name' || colId === 'category' ? 120 : 'auto') }}
                      onClick={() => handleColumnSort(colId)}
                    >
                      <div className="flex items-center justify-center gap-1">
                        {col.label}
                        {sortConfig?.key === colId && (
                          sortConfig.direction === 'asc' ? <ArrowUp size={14} /> : <ArrowDown size={14} />
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            )}
          </thead>
          <tbody className="divide-y divide-gray-100">
            {currentData.map((customer) => (
              <tr
                key={customer.id}
                onClick={() => setSelectedCustomerId(customer.id)}
                className={`hover:bg-blue-50 cursor-pointer transition-colors ${customer.isDuplicate ? 'bg-red-50' : ''}`}
              >
                {/* Checkbox column */}
                <td className="px-4 py-2.5 text-center" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    checked={selectedIds.has(customer.id)}
                    onChange={(e) => handleRowSelect(customer.id, e as any)}
                    className="w-4 h-4 text-blue-600 cursor-pointer"
                  />
                </td>
                {columnOrder.filter(id => visibleColumns.includes(id)).map(colId => (
                  <td key={colId} className="px-4 py-2.5 text-center truncate">
                    {renderCell(customer, colId)}
                  </td>
                ))}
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

      {/* Color Settings Modal */}
      {isColorModalOpen && (
        <div className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center p-4 animate-in fade-in duration-200" onClick={() => setIsColorModalOpen(false)}>
          <div className="bg-white rounded-lg shadow-xl w-[450px] max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center p-4 border-b">
              <div className="flex items-center gap-2">
                <Palette className="text-blue-600" size={20} />
                <h3 className="text-lg font-bold text-gray-900">색상 설정</h3>
              </div>
              <button onClick={() => setIsColorModalOpen(false)} className="text-gray-500 hover:text-gray-700 transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold text-sm text-gray-700">분류 (Category) 색상</h4>
                  <span className="text-xs text-gray-400">색상을 클릭하여 변경하세요</span>
                </div>
                <div className="space-y-2">
                  {Object.values(CustomerCategory).map(cat => {
                    const isDefault =
                      (!customCategoryColors[cat] ||
                        (customCategoryColors[cat].bg === DEFAULT_CATEGORY_COLORS[cat].bg &&
                          customCategoryColors[cat].text === DEFAULT_CATEGORY_COLORS[cat].text));

                    return (
                      <div key={cat} className="flex items-center justify-between p-3 border rounded-lg bg-gray-50 hover:bg-white hover:shadow-sm transition-all">
                        <span className="text-sm font-medium text-gray-700">{cat}</span>
                        <div className="flex items-center gap-3">
                          {/* Preview / Reset */}
                          {!isDefault && (
                            <button
                              onClick={() => {
                                setCategoryColor(cat, DEFAULT_CATEGORY_COLORS[cat]);
                              }}
                              className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                              title="기본값으로 초기화"
                            >
                              <RotateCcw size={14} />
                            </button>
                          )}

                          <div className="flex gap-2 items-center bg-white p-1 rounded border">
                            <div className="flex flex-col items-center group relative">
                              <input
                                type="color"
                                value={customCategoryColors[cat]?.bg || DEFAULT_CATEGORY_COLORS[cat].bg}
                                onChange={(e) => setCategoryColor(cat, {
                                  bg: e.target.value,
                                  text: customCategoryColors[cat]?.text || DEFAULT_CATEGORY_COLORS[cat].text
                                })}
                                className="w-6 h-6 border-none cursor-pointer rounded overflow-hidden"
                                title="배경색"
                              />
                            </div>
                            <div className="w-px h-4 bg-gray-200"></div>
                            <div className="flex flex-col items-center group relative">
                              <input
                                type="color"
                                value={customCategoryColors[cat]?.text || DEFAULT_CATEGORY_COLORS[cat].text}
                                onChange={(e) => setCategoryColor(cat, {
                                  text: e.target.value,
                                  bg: customCategoryColors[cat]?.bg || DEFAULT_CATEGORY_COLORS[cat].bg
                                })}
                                className="w-6 h-6 border-none cursor-pointer rounded overflow-hidden"
                                title="글자색"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="border-t pt-6">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-semibold text-sm text-gray-700">상태 (Status) 색상</h4>
                </div>
                <div className="space-y-2">
                  {Object.values(CustomerStatus).map(status => {
                    const isDefault =
                      (!customStatusColors[status] ||
                        (customStatusColors[status].bg === DEFAULT_STATUS_COLORS[status].bg &&
                          customStatusColors[status].text === DEFAULT_STATUS_COLORS[status].text));

                    return (
                      <div key={status} className="flex items-center justify-between p-3 border rounded-lg bg-gray-50 hover:bg-white hover:shadow-sm transition-all">
                        <span className="text-sm font-medium text-gray-700">{status}</span>
                        <div className="flex items-center gap-3">
                          {/* Preview / Reset */}
                          {!isDefault && (
                            <button
                              onClick={() => {
                                setStatusColor(status, DEFAULT_STATUS_COLORS[status]);
                              }}
                              className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors"
                              title="기본값으로 초기화"
                            >
                              <RotateCcw size={14} />
                            </button>
                          )}

                          <div className="flex gap-2 items-center bg-white p-1 rounded border">
                            <div className="flex flex-col items-center">
                              <input
                                type="color"
                                value={customStatusColors[status]?.bg || DEFAULT_STATUS_COLORS[status].bg}
                                onChange={(e) => setStatusColor(status, {
                                  bg: e.target.value,
                                  text: customStatusColors[status]?.text || DEFAULT_STATUS_COLORS[status].text
                                })}
                                className="w-6 h-6 border-none cursor-pointer rounded overflow-hidden"
                                title="배경색"
                              />
                            </div>
                            <div className="w-px h-4 bg-gray-200"></div>
                            <div className="flex flex-col items-center">
                              <input
                                type="color"
                                value={customStatusColors[status]?.text || DEFAULT_STATUS_COLORS[status].text}
                                onChange={(e) => setStatusColor(status, {
                                  text: e.target.value,
                                  bg: customStatusColors[status]?.bg || DEFAULT_STATUS_COLORS[status].bg
                                })}
                                className="w-6 h-6 border-none cursor-pointer rounded overflow-hidden"
                                title="글자색"
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="p-4 border-t bg-gray-50 rounded-b-lg flex justify-end gap-2">
              {colorSettingsSaving && (
                <span className="flex items-center gap-1 text-sm text-blue-600">
                  <Loader2 size={14} className="animate-spin" />
                  저장 중...
                </span>
              )}
              <button
                onClick={() => setIsColorModalOpen(false)}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 font-medium transition-colors shadow-sm"
              >
                완료
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Detail Modal */}
      {selectedCustomerId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setSelectedCustomerId(null)}>
          <div
            className="bg-white rounded-xl shadow-2xl w-full max-w-5xl h-[90%] overflow-hidden flex flex-col relative animate-in fade-in zoom-in duration-200"
            onClick={e => e.stopPropagation()}
          >
            {(() => {
              const customer = customers.find(c => c.id === selectedCustomerId);
              if (!customer) return null;

              const currentIndex = filteredCustomers.findIndex(c => c.id === selectedCustomerId);
              const prevCustomerId = currentIndex > 0 ? filteredCustomers[currentIndex - 1].id : undefined;
              const nextCustomerId = currentIndex >= 0 && currentIndex < filteredCustomers.length - 1 ? filteredCustomers[currentIndex + 1].id : undefined;

              return (
                <div className="flex-1 overflow-hidden">
                  <CustomerDetail
                    customer={customer}
                    customers={customers}
                    teams={teams}
                    onBack={() => setSelectedCustomerId(null)}
                    onUpdate={onUpdate}
                    isModal={true}
                    prevCustomerId={prevCustomerId}
                    nextCustomerId={nextCustomerId}
                    onNavigate={setSelectedCustomerId}
                  />
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerList;
