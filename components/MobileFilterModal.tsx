import React, { useState, useEffect } from 'react';
import { X, Filter, Check, RotateCcw } from 'lucide-react';
import {
  CustomerStatus,
  CustomerCategory,
  DateFilterType,
  Team
} from '../types';
import { useModalBackButton } from '../hooks/useModalBackButton';

// 날짜 필터 옵션
const DATE_FILTER_OPTIONS: { value: DateFilterType; label: string }[] = [
  { value: 'today', label: '오늘' },
  { value: 'week', label: '1주일' },
  { value: 'month', label: '당월' },
  { value: 'prevMonth', label: '전월' },
  { value: 'custom', label: '직접 선택' },
  { value: 'all', label: '전체' },
];

interface MobileFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  // 현재 필터 값
  dateFilter: DateFilterType;
  statusFilter: CustomerStatus[];
  customDateRange: { start: string; end: string };
  categoryFilter: CustomerCategory[];
  assignedTeamFilter: string | null;
  assignedMemberFilter: string | null;
  amountRange: { min: number | null; max: number | null };
  // 설정 함수
  onApplyFilters: (filters: {
    dateFilter: DateFilterType;
    statusFilter: CustomerStatus[];
    customDateRange: { start: string; end: string };
    categoryFilter: CustomerCategory[];
    assignedTeamFilter: string | null;
    assignedMemberFilter: string | null;
    amountRange: { min: number | null; max: number | null };
  }) => void;
  // 데이터
  teams: Team[];
  // 활성 필터 개수
  activeFilterCount: number;
}

const MobileFilterModal: React.FC<MobileFilterModalProps> = ({
  isOpen,
  onClose,
  dateFilter,
  statusFilter,
  customDateRange,
  categoryFilter,
  assignedTeamFilter,
  assignedMemberFilter,
  amountRange,
  onApplyFilters,
  teams,
  activeFilterCount,
}) => {
  // 모바일 뒤로가기 버튼으로 모달 닫기
  useModalBackButton({
    isOpen,
    onClose,
    modalId: 'mobile-filter',
  });

  // 모달 열릴 때 body 스크롤 방지
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // 로컬 상태 (적용 전 임시 값)
  const [tempDateFilter, setTempDateFilter] = useState(dateFilter);
  const [tempStatusFilter, setTempStatusFilter] = useState<CustomerStatus[]>(statusFilter);
  const [tempCustomDateRange, setTempCustomDateRange] = useState(customDateRange);
  const [tempCategoryFilter, setTempCategoryFilter] = useState<CustomerCategory[]>(categoryFilter);
  const [tempTeamFilter, setTempTeamFilter] = useState<string | null>(assignedTeamFilter);
  const [tempMemberFilter, setTempMemberFilter] = useState<string | null>(assignedMemberFilter);
  const [tempAmountRange, setTempAmountRange] = useState(amountRange);

  // 모달 열릴 때 현재 값으로 동기화
  useEffect(() => {
    if (isOpen) {
      setTempDateFilter(dateFilter);
      setTempStatusFilter(statusFilter);
      setTempCustomDateRange(customDateRange);
      setTempCategoryFilter(categoryFilter);
      setTempTeamFilter(assignedTeamFilter);
      setTempMemberFilter(assignedMemberFilter);
      setTempAmountRange(amountRange);
    }
  }, [isOpen, dateFilter, statusFilter, customDateRange, categoryFilter, assignedTeamFilter, assignedMemberFilter, amountRange]);

  const handleApply = () => {
    onApplyFilters({
      dateFilter: tempDateFilter,
      statusFilter: tempStatusFilter,
      customDateRange: tempCustomDateRange,
      categoryFilter: tempCategoryFilter,
      assignedTeamFilter: tempTeamFilter,
      assignedMemberFilter: tempMemberFilter,
      amountRange: tempAmountRange,
    });
    onClose();
  };

  const handleReset = () => {
    setTempDateFilter('all');
    setTempStatusFilter([]);
    setTempCustomDateRange({ start: '', end: '' });
    setTempCategoryFilter([]);
    setTempTeamFilter(null);
    setTempMemberFilter(null);
    setTempAmountRange({ min: null, max: null });
  };

  const toggleStatus = (status: CustomerStatus) => {
    setTempStatusFilter(prev =>
      prev.includes(status)
        ? prev.filter(s => s !== status)
        : [...prev, status]
    );
  };

  const toggleCategory = (category: CustomerCategory) => {
    setTempCategoryFilter(prev =>
      prev.includes(category)
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  // 선택된 팀의 멤버 목록
  const selectedTeamMembers = tempTeamFilter
    ? teams.find(t => t.id === tempTeamFilter)?.members || []
    : [];

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-white flex flex-col animate-in slide-in-from-bottom duration-200">
      {/* 헤더 */}
      <div className="flex items-center justify-between px-4 py-3 border-b bg-gray-50 pt-safe">
        <div className="flex items-center gap-2">
          <Filter size={18} className="text-gray-600" />
          <h2 className="font-bold text-lg">상세 필터</h2>
          {activeFilterCount > 0 && (
            <span className="bg-blue-600 text-white text-xs px-2 py-0.5 rounded-full">
              {activeFilterCount}
            </span>
          )}
        </div>
        <button
          onClick={onClose}
          className="p-2 text-gray-500 hover:bg-gray-100 rounded-full"
        >
          <X size={20} />
        </button>
      </div>

      {/* 콘텐츠 - 스크롤 영역 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 touch-scroll">
        {/* 기간 필터 */}
        <FilterSection title="기간">
          <div className="flex flex-wrap gap-2">
            {DATE_FILTER_OPTIONS.map(option => (
              <button
                key={option.value}
                onClick={() => setTempDateFilter(option.value)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  tempDateFilter === option.value
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          {tempDateFilter === 'custom' && (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">시작일</label>
                <input
                  type="date"
                  value={tempCustomDateRange.start}
                  onChange={(e) => setTempCustomDateRange(prev => ({ ...prev, start: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">종료일</label>
                <input
                  type="date"
                  value={tempCustomDateRange.end}
                  onChange={(e) => setTempCustomDateRange(prev => ({ ...prev, end: e.target.value }))}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}
        </FilterSection>

        {/* 상태 필터 - 복수 선택 */}
        <FilterSection title="상태" subtitle="복수 선택 가능">
          <div className="flex flex-wrap gap-2">
            {Object.values(CustomerStatus).map(status => (
              <button
                key={status}
                onClick={() => toggleStatus(status)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                  tempStatusFilter.includes(status)
                    ? 'bg-slate-800 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {tempStatusFilter.includes(status) && <Check size={14} />}
                {status}
              </button>
            ))}
          </div>
        </FilterSection>

        {/* 분류 필터 - 복수 선택 */}
        <FilterSection title="분류" subtitle="복수 선택 가능">
          <div className="flex flex-wrap gap-2">
            {Object.values(CustomerCategory).map(category => (
              <button
                key={category}
                onClick={() => toggleCategory(category)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all flex items-center gap-1.5 ${
                  tempCategoryFilter.includes(category)
                    ? 'bg-slate-800 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {tempCategoryFilter.includes(category) && <Check size={14} />}
                {category}
              </button>
            ))}
          </div>
        </FilterSection>

        {/* 담당자 필터 */}
        <FilterSection title="담당">
          <div className="space-y-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">팀</label>
              <select
                value={tempTeamFilter || ''}
                onChange={(e) => {
                  setTempTeamFilter(e.target.value || null);
                  setTempMemberFilter(null); // 팀 변경 시 멤버 초기화
                }}
                className="w-full border rounded-lg px-3 py-2.5 text-sm bg-white"
              >
                <option value="">전체 팀</option>
                {teams.map(team => (
                  <option key={team.id} value={team.id}>{team.name}</option>
                ))}
              </select>
            </div>
            {tempTeamFilter && selectedTeamMembers.length > 0 && (
              <div>
                <label className="text-xs text-gray-500 mb-1 block">담당자</label>
                <select
                  value={tempMemberFilter || ''}
                  onChange={(e) => setTempMemberFilter(e.target.value || null)}
                  className="w-full border rounded-lg px-3 py-2.5 text-sm bg-white"
                >
                  <option value="">전체 담당자</option>
                  {selectedTeamMembers.map(member => (
                    <option key={member.id} value={member.id}>{member.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </FilterSection>

        {/* 필요자금 범위 필터 */}
        <FilterSection title="필요자금 범위">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-gray-500 mb-1 block">최소 (만원)</label>
              <input
                type="number"
                value={tempAmountRange.min !== null ? tempAmountRange.min / 10000 : ''}
                onChange={(e) => setTempAmountRange(prev => ({
                  ...prev,
                  min: e.target.value ? Number(e.target.value) * 10000 : null
                }))}
                placeholder="0"
                className="w-full border rounded-lg px-3 py-2 text-sm text-right"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 mb-1 block">최대 (만원)</label>
              <input
                type="number"
                value={tempAmountRange.max !== null ? tempAmountRange.max / 10000 : ''}
                onChange={(e) => setTempAmountRange(prev => ({
                  ...prev,
                  max: e.target.value ? Number(e.target.value) * 10000 : null
                }))}
                placeholder="무제한"
                className="w-full border rounded-lg px-3 py-2 text-sm text-right"
              />
            </div>
          </div>
        </FilterSection>
      </div>

      {/* 푸터 - 고정 */}
      <div className="border-t bg-white p-4 pb-safe flex gap-3">
        <button
          onClick={handleReset}
          className="flex-1 py-3 px-4 border border-gray-300 rounded-lg text-gray-700 font-medium flex items-center justify-center gap-2"
        >
          <RotateCcw size={16} />
          초기화
        </button>
        <button
          onClick={handleApply}
          className="flex-[2] py-3 px-4 bg-blue-600 text-white rounded-lg font-medium"
        >
          필터 적용
        </button>
      </div>
    </div>
  );
};

// 필터 섹션 헬퍼 컴포넌트
const FilterSection: React.FC<{
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}> = ({ title, subtitle, children }) => (
  <div>
    <div className="flex items-baseline gap-2 mb-2">
      <h3 className="font-semibold text-gray-800">{title}</h3>
      {subtitle && <span className="text-xs text-gray-400">{subtitle}</span>}
    </div>
    {children}
  </div>
);

export default MobileFilterModal;
