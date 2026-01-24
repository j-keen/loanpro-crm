import React, { useState, useEffect } from 'react';
import { Customer, CustomerCategory, CustomerStatus, Team, Memo, ColorValue, TeamMember } from '../types';
import { CATEGORY_COLORS, STATUS_COLORS } from '../constants';
import { ArrowLeft, Save, Clock, StickyNote, AlertTriangle, ExternalLink, Loader2, ChevronLeft, ChevronRight, Edit2, X, Trash2 } from 'lucide-react';
import { logCustomerUpdate, logStatusChange, logAssignmentChange, logMemoAdd, calculateChanges } from '../services/activityLogService';
import { useModalBackButton } from '../hooks/useModalBackButton';

interface CustomerDetailProps {
  customer: Customer;
  customers: Customer[];
  teams: Team[];
  onBack: () => void;
  onUpdate: (c: Customer, historyLog?: { action: string, detail: string, agentName: string }) => Promise<void>;
  isModal?: boolean;
  prevCustomerId?: string;
  nextCustomerId?: string;
  onNavigate?: (id: string) => void;
  categoryColors?: Record<string, ColorValue>;
  statusColors?: Record<string, ColorValue>;
  profile?: TeamMember | null;
}

const formatNumber = (num: number) => num.toLocaleString();

const formatBirthDate = (date: string) => {
  if (!date) return '';
  const digits = date.replace(/\D/g, '');
  if (digits.length !== 8) return date;
  return `${digits.slice(0, 4)}.${digits.slice(4, 6)}.${digits.slice(6, 8)}`;
};

const CustomerDetail: React.FC<CustomerDetailProps> = ({
  customer,
  customers,
  teams,
  onBack,
  onUpdate,
  isModal = false,
  prevCustomerId,
  nextCustomerId,
  onNavigate,
  categoryColors,
  statusColors,
  profile
}) => {
  const [formData, setFormData] = useState<Customer>(customer);
  const [memoInput, setMemoInput] = useState('');
  const [showOriginalModal, setShowOriginalModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addingMemo, setAddingMemo] = useState(false);
  const [selectedDuplicate, setSelectedDuplicate] = useState<Customer | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editingMemoId, setEditingMemoId] = useState<string | null>(null);
  const [editingMemoContent, setEditingMemoContent] = useState('');

  // 모바일 뒤로가기 버튼으로 모달 닫기 (모달 모드일 때만)
  useModalBackButton({
    isOpen: isModal,
    onClose: onBack,
    modalId: `customer-detail-${customer.id}`,
    disabled: !isModal,
  });

  // 모바일 감지
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // 모달 열릴 때 body 스크롤 방지 (MobileDrawer 패턴 적용)
  useEffect(() => {
    if (isModal) {
      const scrollY = window.scrollY;
      document.body.style.overflow = 'hidden';
      document.body.style.position = 'fixed';
      document.body.style.top = `-${scrollY}px`;
      document.body.style.width = '100%';

      return () => {
        document.body.style.overflow = '';
        document.body.style.position = '';
        document.body.style.top = '';
        document.body.style.width = '';
        window.scrollTo(0, scrollY);
      };
    }
  }, [isModal]);

  // 권한 체크
  const isAdmin = profile?.role === 'Admin';
  const isManager = profile?.role === 'Manager';
  const canChangeTeam = isAdmin;
  // Manager는 자기 팀 고객만 담당자 변경 가능
  const canChangeAssignee = isAdmin || (isManager && formData.assignedTeamId === profile?.teamId);

  useEffect(() => {
    setFormData(customer);
    setIsEditing(false);
    setSelectedDuplicate(null);
  }, [customer]);

  // 신규 미처리 고객 판별 (랜딩페이지에서 막 접수된 상태)
  const isUnprocessedCustomer = (c: Customer): boolean => {
    return (
      c.neededAmount === 0 &&
      c.creditScore === 0 &&
      c.existingLoanAmount === 0 &&
      (c.name === '고객' || c.name === '-' || c.name === '')
    );
  };

  const handleOpenDuplicate = (dup: Customer) => {
    setSelectedDuplicate(dup);
    setShowOriginalModal(true);
  };

  const handleChange = (field: keyof Customer, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const describeChange = (label: string, oldVal: boolean, newVal: boolean) => {
    if (oldVal === newVal) return null;
    const from = oldVal ? '있음' : '없음';
    const to = newVal ? '있음' : '없음';
    return `${label} 상태 변경: ${from} ➔ ${to}`;
  };

  const getChangeDetail = (oldData: Customer, newData: Customer) => {
    const changes: string[] = [];
    if (oldData.category !== newData.category) changes.push(`분류: ${oldData.category} ➔ ${newData.category}`);
    if (oldData.status !== newData.status) changes.push(`상태: ${oldData.status} ➔ ${newData.status}`);
    if (oldData.assignedTeamId !== newData.assignedTeamId) changes.push(`팀 변경`);
    if (oldData.assignedMemberId !== newData.assignedMemberId) changes.push(`담당자 변경`);
    if (oldData.name !== newData.name) changes.push(`이름: ${oldData.name} ➔ ${newData.name}`);
    if (oldData.phone !== newData.phone) changes.push(`연락처 변경`);

    if (oldData.salary !== newData.salary)
      changes.push(`급여: ${formatNumber(oldData.salary)} ➔ ${formatNumber(newData.salary)}`);
    if (oldData.existingLoanAmount !== newData.existingLoanAmount)
      changes.push(`기대출액: ${formatNumber(oldData.existingLoanAmount)} ➔ ${formatNumber(newData.existingLoanAmount)}`);
    if (oldData.neededAmount !== newData.neededAmount)
      changes.push(`필요자금: ${formatNumber(oldData.neededAmount)} ➔ ${formatNumber(newData.neededAmount)}`);

    const overdue = describeChange('연체', oldData.hasOverdue, newData.hasOverdue);
    if (overdue) changes.push(overdue);
    const license = describeChange('면허', oldData.hasLicense, newData.hasLicense);
    if (license) changes.push(license);
    const insurance = describeChange('4대보험', oldData.hasInsurance, newData.hasInsurance);
    if (insurance) changes.push(insurance);
    const card = describeChange('신용카드', oldData.hasCreditCard, newData.hasCreditCard);
    if (card) changes.push(card);

    return changes.length > 0 ? changes.join(', ') : '정보 수정됨';
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const changeDetail = getChangeDetail(customer, formData);
      const historyLog = {
        action: '수정',
        detail: changeDetail,
        agentName: profile?.name || '시스템'
      };
      const updated = {
        ...formData,
        updatedAt: new Date().toISOString(),
        history: [
          {
            id: Date.now().toString(),
            date: new Date().toISOString(),
            ...historyLog
          },
          ...formData.history
        ]
      };
      await onUpdate(updated, historyLog);

      // 활동 로그 기록
      if (profile) {
        try {
          const changes = calculateChanges(customer, formData);

          // 상태 변경 기록
          if (customer.status !== formData.status) {
            await logStatusChange(profile, formData, customer.status, formData.status);
          }
          // 담당자 변경 기록
          else if (customer.assignedMemberId !== formData.assignedMemberId) {
            const allMembers = teams.flatMap(t => t.members);
            const oldName = allMembers.find(m => m.id === customer.assignedMemberId)?.name || null;
            const newName = allMembers.find(m => m.id === formData.assignedMemberId)?.name || null;
            await logAssignmentChange(profile, formData, oldName, newName, formData.assignedMemberId);
          }
          // 기타 변경 기록
          else if (changes.length > 0) {
            await logCustomerUpdate(profile, formData, changes);
          }
        } catch (logErr) {
          console.error('[ActivityLog] Failed to log customer update:', logErr);
        }
      }

      setFormData(updated);
      setIsEditing(false);
      // onBack(); // Keep modal open after save
    } catch (err) {
      alert('저장 중 오류가 발생했습니다.');
      console.error('Save error:', err);
    } finally {
      setSaving(false);
    }
  };

  const addMemo = async () => {
    if (!memoInput.trim()) return;
    setAddingMemo(true);
    try {
      const newMemo: Memo = {
        id: Date.now().toString(),
        date: new Date().toISOString(),
        content: memoInput,
        author: '나'
      };
      const updatedFormData = { ...formData, memos: [newMemo, ...formData.memos] };
      await onUpdate(updatedFormData);

      // 활동 로그 기록
      if (profile) {
        try {
          await logMemoAdd(profile, formData, memoInput);
        } catch (logErr) {
          console.error('[ActivityLog] Failed to log memo add:', logErr);
        }
      }

      setFormData(updatedFormData);
      setMemoInput('');
    } catch (err) {
      alert('메모 추가 중 오류가 발생했습니다.');
      console.error('Add memo error:', err);
    } finally {
      setAddingMemo(false);
    }
  };

  // 메모 수정 시작
  const startEditMemo = (memo: Memo) => {
    setEditingMemoId(memo.id);
    setEditingMemoContent(memo.content);
  };

  // 메모 수정 취소
  const cancelEditMemo = () => {
    setEditingMemoId(null);
    setEditingMemoContent('');
  };

  // 메모 저장
  const saveEditMemo = async () => {
    if (!editingMemoId || !editingMemoContent.trim()) return;

    try {
      const updatedMemos = formData.memos.map(m =>
        m.id === editingMemoId
          ? { ...m, content: editingMemoContent }
          : m
      );
      const updatedFormData = { ...formData, memos: updatedMemos };
      await onUpdate(updatedFormData);
      setFormData(updatedFormData);
      cancelEditMemo();
    } catch (err) {
      alert('메모 수정 중 오류가 발생했습니다.');
      console.error('Edit memo error:', err);
    }
  };

  // 메모 삭제
  const deleteMemo = async (memoId: string) => {
    if (!confirm('메모를 삭제하시겠습니까?')) return;

    try {
      const updatedMemos = formData.memos.filter(m => m.id !== memoId);
      const updatedFormData = { ...formData, memos: updatedMemos };
      await onUpdate(updatedFormData);
      setFormData(updatedFormData);
    } catch (err) {
      alert('메모 삭제 중 오류가 발생했습니다.');
      console.error('Delete memo error:', err);
    }
  };

  const originalCustomer = customer.isDuplicate && customer.originalId
    ? customers.find(c => c.id === customer.originalId)
    : null;

  const handlePhoneChange = (v: string) => {
    const numbers = v.replace(/[^0-9]/g, '');
    let formatted = numbers;
    if (numbers.length > 3 && numbers.length <= 7) {
      formatted = `${numbers.slice(0, 3)}-${numbers.slice(3)}`;
    } else if (numbers.length > 7) {
      formatted = `${numbers.slice(0, 3)}-${numbers.slice(3, 7)}-${numbers.slice(7, 11)}`;
    }
    handleChange('phone', formatted);
  };


  return (
    <div className="flex flex-col h-full bg-white relative pb-safe">
      {/* Header - Responsive */}
      <div className="flex items-center justify-between px-3 md:px-6 py-3 md:py-4 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center gap-2 md:gap-4 flex-1 min-w-0">
          {!isModal && (
            <button onClick={onBack} className="p-1.5 md:p-2 hover:bg-gray-200 rounded-full flex-shrink-0">
              <ArrowLeft size={18} className="md:w-5 md:h-5" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 md:gap-3 flex-wrap">
              {isModal && onNavigate && prevCustomerId && (
                <button onClick={() => onNavigate(prevCustomerId)} className="p-1 hover:bg-gray-200 rounded text-gray-500 flex-shrink-0" title="이전 고객">
                  <ChevronLeft size={18} className="md:w-5 md:h-5" />
                </button>
              )}
              <h1 className="text-lg md:text-2xl font-bold text-slate-900 truncate">{formData.name}</h1>
              {isModal && onNavigate && nextCustomerId && (
                <button onClick={() => onNavigate(nextCustomerId)} className="p-1 hover:bg-gray-200 rounded text-gray-500 flex-shrink-0" title="다음 고객">
                  <ChevronRight size={18} className="md:w-5 md:h-5" />
                </button>
              )}
              <div className="flex gap-1.5 md:gap-2 md:ml-2">
                <span className={`text-[10px] md:text-xs px-1.5 md:px-2 py-0.5 rounded border ${CATEGORY_COLORS[formData.category]}`}>{formData.category}</span>
                <span className={`text-[10px] md:text-xs px-1.5 md:px-2 py-0.5 rounded font-semibold ${STATUS_COLORS[formData.status]}`}>{formData.status}</span>
              </div>
            </div>
            <div className="text-[10px] md:text-xs text-gray-500 mt-1 ml-1 hidden sm:block">
              접수: {new Date(formData.createdAt).toLocaleString()}
            </div>
          </div>
        </div>
        <div className="flex gap-1.5 md:gap-2 flex-shrink-0">
          {!isEditing ? (
            <button onClick={() => setIsEditing(true)} className="flex items-center gap-1 md:gap-2 bg-white border border-gray-300 text-gray-700 px-2.5 md:px-4 py-1.5 md:py-2 rounded hover:bg-gray-50 font-medium transition-colors text-sm">
              <Edit2 size={14} className="md:w-4 md:h-4" /> <span className="hidden sm:inline">수정</span>
            </button>
          ) : (
            <>
              <button onClick={() => { setFormData(customer); setIsEditing(false); }} className="px-2 md:px-4 py-1.5 md:py-2 text-gray-600 hover:bg-gray-100 rounded text-sm">취소</button>
              <button onClick={handleSave} disabled={saving} className="flex items-center gap-1 md:gap-2 bg-primary text-white px-2.5 md:px-4 py-1.5 md:py-2 rounded hover:bg-blue-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed text-sm">
                {saving ? <Loader2 size={14} className="animate-spin md:w-[18px] md:h-[18px]" /> : <Save size={14} className="md:w-[18px] md:h-[18px]" />} <span className="hidden sm:inline">{saving ? '저장 중...' : '저장'}</span>
              </button>
            </>
          )}
          {isModal && (
            <button onClick={onBack} className="ml-1 md:ml-2 p-1.5 md:p-2 text-gray-400 hover:bg-gray-200 rounded-full"><X size={20} className="md:w-6 md:h-6" /></button>
          )}
        </div>
      </div>
      {/* Duplicate Warning Section - Responsive */}
      {customers.filter(c => c.phone === formData.phone && c.id !== formData.id).length > 0 && (
        <div className="bg-red-50 border-b border-red-200 px-3 md:px-6 py-2 md:py-3 flex flex-col gap-2">
          <div className="flex items-center gap-2 text-red-700 flex-wrap">
            <AlertTriangle size={16} className="md:w-[18px] md:h-[18px] flex-shrink-0" />
            <span className="font-bold text-xs md:text-sm">중복 접수된 고객입니다!</span>
            <span className="text-[10px] md:text-xs text-red-500">
              (총 {customers.filter(c => c.phone === formData.phone && c.id !== formData.id).length}건)
            </span>
          </div>
          <div className="flex flex-col gap-1.5 md:gap-1 md:pl-6">
            {customers
              .filter(c => c.phone === formData.phone && c.id !== formData.id)
              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
              .map(dup => (
                <div key={dup.id} className="flex flex-col md:flex-row md:items-center justify-between w-full md:w-2/3 lg:w-1/2 bg-white/50 px-2 md:px-3 py-2 md:py-1.5 rounded text-xs text-gray-700 border border-red-100/50 hover:bg-white transition-colors gap-1 md:gap-0">
                  <div className="flex items-center justify-between md:justify-start gap-2 md:gap-3">
                    <span className="font-mono text-gray-500 text-[10px] md:text-xs">{new Date(dup.createdAt).toLocaleDateString()}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] ${STATUS_COLORS[dup.status]}`}>{dup.status}</span>
                    <span className="font-semibold text-[10px] md:text-xs">{teams.flatMap(t => t.members).find(m => m.id === dup.assignedMemberId)?.name || '미배정'}</span>
                  </div>
                  <div className="flex items-center justify-between md:justify-end gap-2">
                    <span className="text-gray-600 truncate max-w-[150px] md:max-w-[200px] text-[10px] md:text-xs">
                      {dup.memos?.[0]?.content || '메모 없음'}
                    </span>
                    <button
                      onClick={() => onNavigate?.(dup.id)}
                      className="flex items-center gap-0.5 text-blue-600 hover:text-blue-800 font-medium text-[10px] md:text-xs flex-shrink-0"
                    >
                      <span className="hidden sm:inline">이전 상담</span> 보기 <ChevronRight size={10} className="md:w-3 md:h-3" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
      {/* Main Content - Responsive: stack on mobile, side-by-side on desktop */}
      <div className="flex-1 p-3 md:p-4 flex flex-col md:grid md:grid-cols-12 gap-3 md:gap-4 overflow-y-auto custom-scrollbar touch-scroll">
        <div className="md:col-span-8 space-y-3 md:space-y-4">
          <div className="bg-white border rounded-lg p-3 shadow-sm">
            <h3 className="text-xs md:text-sm font-bold text-gray-400 uppercase tracking-wider mb-2 border-b pb-2">기본 분류 및 담당</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              <SelectField label="분류" value={formData.category} onChange={(v) => handleChange('category', v)} options={Object.values(CustomerCategory)} isEditing={isEditing} colorMap={categoryColors} />
              <SelectField label="상태" value={formData.status || ''} onChange={(v) => handleChange('status', v as CustomerStatus)} options={Object.values(CustomerStatus)} isEditing={isEditing} allowEmpty={!formData.status} emptyLabel="-" colorMap={statusColors} />
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-gray-500">팀 배정</label>
                {isEditing && canChangeTeam ? (
                  <select value={formData.assignedTeamId || ''} onChange={(e) => handleChange('assignedTeamId', e.target.value)} className="border border-gray-300 rounded p-2 text-sm focus:ring-2 focus:ring-blue-200 outline-none">
                    <option value="">미배정</option>
                    {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                ) : (
                  <div className="bg-gray-50 rounded px-3 py-2 text-sm text-gray-700">{teams.find(t => t.id === formData.assignedTeamId)?.name || '미배정'}</div>
                )}
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-gray-500">담당자</label>
                {isEditing && canChangeAssignee ? (
                  <select value={formData.assignedMemberId || ''} onChange={(e) => handleChange('assignedMemberId', e.target.value)} className="border border-gray-300 rounded p-2 text-sm focus:ring-2 focus:ring-blue-200 outline-none">
                    <option value="">미배정</option>
                    {(isAdmin
                      ? teams.find(t => t.id === formData.assignedTeamId)?.members
                      : teams.find(t => t.id === profile?.teamId)?.members
                    )?.map(m => (<option key={m.id} value={m.id}>{m.name} ({m.role})</option>))}
                  </select>
                ) : (
                  <div className="bg-gray-50 rounded px-3 py-2 text-sm text-gray-700">{teams.flatMap(t => t.members).find(m => m.id === formData.assignedMemberId)?.name || '미배정'}</div>
                )}
              </div>
            </div>
          </div>
          <div className="bg-white border rounded-lg p-3 shadow-sm">
            <h3 className="text-xs md:text-sm font-bold text-gray-400 uppercase tracking-wider mb-2 border-b pb-2">인적 사항</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              <TextField label="이름" value={formData.name} onChange={(v) => handleChange('name', v)} isEditing={isEditing} />
              <TextField label="생년월일" value={formData.birthDate} onChange={(v) => handleChange('birthDate', v)} placeholder="YYYYMMDD" isEditing={isEditing} displayValue={formatBirthDate(formData.birthDate)} />
              <TextField label="휴대폰" value={formData.phone} onChange={handlePhoneChange} isEditing={isEditing} />
              <TextField label="직업" value={formData.jobTitle} onChange={(v) => handleChange('jobTitle', v)} isEditing={isEditing} />
              <div className="col-span-2 md:col-span-2"><TextField label="주소" value={formData.address} onChange={(v) => handleChange('address', v)} isEditing={isEditing} /></div>
              <CurrencyTextField label="급여" value={formData.salary} onChange={(v: number) => handleChange('salary', v)} isEditing={isEditing} />
              <TextField label="재직기간" value={formData.employmentTenure} onChange={(v) => handleChange('employmentTenure', v)} isEditing={isEditing} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 md:gap-x-6 gap-y-2 md:gap-y-3 mt-3 md:mt-4 bg-gray-50 p-2 md:p-3 rounded">
              <ToggleSwitch label="연체" checked={formData.hasOverdue} onChange={(v: boolean) => handleChange('hasOverdue', v)} isEditing={isEditing} textOn="연체 중" textOff="연체 없음" />
              <ToggleSwitch label="면허증" checked={formData.hasLicense} onChange={(v: boolean) => handleChange('hasLicense', v)} isEditing={isEditing} textOn="면허 소지" textOff="면허 미소지" />
              <ToggleSwitch label="4대보험" checked={formData.hasInsurance} onChange={(v: boolean) => handleChange('hasInsurance', v)} isEditing={isEditing} textOn="4대보험 가입" textOff="4대보험 미가입" />
              <ToggleSwitch label="신용카드" checked={formData.hasCreditCard} onChange={(v: boolean) => handleChange('hasCreditCard', v)} isEditing={isEditing} textOn="신용카드 보유" textOff="신용카드 미보유" />
            </div>
          </div>
          <div className="bg-white border rounded-lg p-3 shadow-sm">
            <h3 className="text-xs md:text-sm font-bold text-gray-400 uppercase tracking-wider mb-2 border-b pb-2">대출 요청 정보</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              <CurrencyTextField label="기대출액" value={formData.existingLoanAmount} onChange={(v: number) => handleChange('existingLoanAmount', v)} isEditing={isEditing} />
              <TextField label="신용점수" value={formData.creditScore} onChange={(v) => handleChange('creditScore', Number(v))} type="number" isEditing={isEditing} alignRight suffix="점" />
              <CurrencyTextField label="필요자금" value={formData.neededAmount} onChange={(v: number) => handleChange('neededAmount', v)} isEditing={isEditing} className="text-blue-600 font-bold" />
              <TextField label="자금용도" value={formData.loanPurpose} onChange={(v) => handleChange('loanPurpose', v)} isEditing={isEditing} />
            </div>
          </div>
        </div>
        {/* Sidebar - Memo & History: stacks below on mobile */}
        <div className="md:col-span-4 flex flex-col gap-3 md:gap-4 md:h-full">
          <div className="bg-white border rounded-lg shadow-sm flex flex-col md:flex-1 md:max-h-[50%]">
            <div className="p-2.5 md:p-3 border-b bg-gray-50 flex items-center justify-between flex-shrink-0"><h3 className="font-bold text-gray-700 flex items-center gap-2 text-sm md:text-base"><StickyNote size={14} className="md:w-4 md:h-4" /> 메모</h3></div>
            <div className="flex-1 md:overflow-y-auto p-2 md:p-3 space-y-2 custom-scrollbar md:min-h-0">
              {formData.memos.map(memo => (
                <div key={memo.id} className="group relative bg-yellow-50 p-2.5 md:p-3 rounded border border-yellow-100 text-xs md:text-sm">
                  {editingMemoId === memo.id ? (
                    // 수정 모드
                    <div>
                      <textarea
                        value={editingMemoContent}
                        onChange={(e) => setEditingMemoContent(e.target.value)}
                        className="w-full border border-yellow-300 rounded p-2 text-sm resize-none focus:outline-yellow-500 bg-white"
                        rows={3}
                        autoFocus
                      />
                      <div className="flex justify-end gap-2 mt-2">
                        <button onClick={cancelEditMemo} className="px-2 py-1 text-xs text-gray-600 hover:bg-gray-100 rounded">취소</button>
                        <button onClick={saveEditMemo} className="px-2 py-1 text-xs bg-yellow-500 text-white hover:bg-yellow-600 rounded">저장</button>
                      </div>
                    </div>
                  ) : (
                    // 읽기 모드
                    <>
                      <p className="whitespace-pre-wrap text-slate-700">{memo.content}</p>
                      <div className="flex justify-between mt-2 text-xs text-yellow-600"><span>{memo.author}</span><span>{new Date(memo.date).toLocaleString()}</span></div>
                      {/* 본인 메모일 때만 호버 시 버튼 표시 */}
                      {memo.author === '나' && (
                        <div className="absolute top-2 right-2 hidden group-hover:flex gap-1">
                          <button
                            onClick={() => startEditMemo(memo)}
                            className="p-1 text-yellow-600 hover:bg-yellow-100 rounded"
                            title="수정"
                          >
                            <Edit2 size={12} />
                          </button>
                          <button
                            onClick={() => deleteMemo(memo.id)}
                            className="p-1 text-red-500 hover:bg-red-50 rounded"
                            title="삭제"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))}
              {formData.memos.length === 0 && <p className="text-gray-400 text-center text-xs md:text-sm py-3 md:py-4">등록된 메모가 없습니다.</p>}
            </div>
            <div className="p-2 md:p-3 border-t">
              <textarea className="w-full border rounded p-2 text-xs md:text-sm resize-none focus:outline-blue-500" rows={2} placeholder="메모 입력..." value={memoInput} onChange={(e) => setMemoInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addMemo(); } }} disabled={addingMemo} />
              <button onClick={addMemo} disabled={addingMemo || !memoInput.trim()} className="w-full mt-1.5 md:mt-2 bg-slate-700 text-white text-xs md:text-sm py-1.5 md:py-1 rounded hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2">
                {addingMemo && <Loader2 size={12} className="animate-spin md:w-[14px] md:h-[14px]" />} {addingMemo ? '등록 중...' : '등록'}
              </button>
            </div>
          </div>
          <div className="bg-white border rounded-lg shadow-sm flex flex-col md:flex-1 md:max-h-[50%]">
            <div className="p-2.5 md:p-3 border-b bg-gray-50 flex-shrink-0"><h3 className="font-bold text-gray-700 flex items-center gap-2 text-sm md:text-base"><Clock size={14} className="md:w-4 md:h-4" /> 변경 이력</h3></div>
            <div className="flex-1 md:overflow-y-auto p-2 md:p-3 space-y-2 md:space-y-3 custom-scrollbar md:min-h-0">
              {formData.history.map(log => (
                <div key={log.id} className="flex gap-2 md:gap-3 text-xs md:text-sm">
                  <div className="flex flex-col items-center min-w-[2rem] md:min-w-[3rem]">
                    <div className="w-1.5 md:w-2 h-1.5 md:h-2 rounded-full bg-gray-300 mt-1.5"></div><div className="w-px h-full bg-gray-200 my-1"></div>
                  </div>
                  <div className="pb-1.5 md:pb-2">
                    <p className="font-bold text-slate-700 text-[10px] md:text-xs mb-0.5">{log.action}</p>
                    <p className="text-slate-600 text-[10px] md:text-xs leading-relaxed">{log.detail}</p>
                    <div className="text-[9px] md:text-[10px] text-gray-400 mt-0.5 md:mt-1">{new Date(log.date).toLocaleString()} by {log.agentName}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      {showOriginalModal && selectedDuplicate && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-end md:items-center justify-center backdrop-blur-sm">
          <div className="bg-white w-full md:w-[800px] max-h-[90vh] md:h-[700px] rounded-t-2xl md:rounded-lg shadow-2xl overflow-hidden flex flex-col">
            {/* Mobile drag handle */}
            <div className="md:hidden w-12 h-1.5 bg-gray-300 rounded-full mx-auto my-2 flex-shrink-0" />
            <div className="bg-slate-800 text-white p-3 md:p-4 flex justify-between items-center">
              <div className="min-w-0 flex-1">
                <h3 className="font-bold text-base md:text-lg">이전 상담 내역 상세</h3>
                <p className="text-[10px] md:text-xs text-slate-400 truncate">접수일: {new Date(selectedDuplicate.createdAt).toLocaleString()} | 담당: {teams.flatMap(t => t.members).find(m => m.id === selectedDuplicate.assignedMemberId)?.name || '미배정'}</p>
              </div>
              <button onClick={() => setShowOriginalModal(false)} className="hover:bg-white/10 p-1.5 md:p-1 rounded transition-colors flex-shrink-0"><X size={18} className="md:w-5 md:h-5" /></button>
            </div>

            <div className="flex-1 overflow-y-auto bg-gray-50 p-3 md:p-6 custom-scrollbar touch-scroll">
              {/* Status Banner */}
              <div className="bg-white p-3 md:p-5 rounded-lg border shadow-sm mb-4 md:mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-0">
                <div>
                  <h4 className="text-xs md:text-sm font-bold text-gray-500 uppercase tracking-wider mb-1">상담 당시 상태</h4>
                  <span className={`text-sm md:text-lg font-bold px-2 md:px-3 py-0.5 md:py-1 rounded ${STATUS_COLORS[selectedDuplicate.status]}`}>{selectedDuplicate.status}</span>
                </div>
                <div className="sm:text-right">
                  <h4 className="text-xs md:text-sm font-bold text-gray-500 uppercase tracking-wider mb-1">상담 결과 분류</h4>
                  <span className={`text-sm md:text-lg font-bold px-2 md:px-3 py-0.5 md:py-1 rounded border ${CATEGORY_COLORS[selectedDuplicate.category]}`}>{selectedDuplicate.category}</span>
                </div>
              </div>

              {/* Memo History */}
              <div className="space-y-3 md:space-y-4">
                <h4 className="font-bold text-gray-800 flex items-center gap-2 text-xs md:text-sm uppercase tracking-wide">
                  <StickyNote size={14} className="md:w-4 md:h-4" /> 상담 메모 기록
                </h4>
                {selectedDuplicate.memos.length > 0 ? (
                  <div className="space-y-2 md:space-y-3">
                    {selectedDuplicate.memos.map(m => (
                      <div key={m.id} className="bg-yellow-50 p-3 md:p-4 rounded-lg border border-yellow-100 shadow-sm relative">
                        <div className="text-[10px] md:text-xs text-gray-400 mb-1 md:absolute md:top-4 md:right-4">{new Date(m.date).toLocaleString()}</div>
                        <p className="font-bold text-xs md:text-sm text-yellow-800 mb-1">{m.author}</p>
                        <p className="text-slate-700 text-xs md:text-sm whitespace-pre-wrap leading-relaxed">{m.content}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 md:py-8 bg-white rounded border border-dashed text-gray-400 text-xs md:text-sm">기록된 상담 메모가 없습니다.</div>
                )}
              </div>

              {/* Action History */}
              <div className="space-y-3 md:space-y-4 mt-6 md:mt-8">
                <h4 className="font-bold text-gray-800 flex items-center gap-2 text-xs md:text-sm uppercase tracking-wide">
                  <Clock size={14} className="md:w-4 md:h-4" /> 변경 이력
                </h4>
                <div className="bg-white rounded-lg border p-3 md:p-4 shadow-sm">
                  {selectedDuplicate.history.length > 0 ? (
                    <div className="space-y-3 md:space-y-4">
                      {selectedDuplicate.history.map((log, idx) => (
                        <div key={log.id} className="flex gap-2 md:gap-4 text-xs md:text-sm">
                          <div className="flex flex-col items-center">
                            <div className={`w-1.5 md:w-2 h-1.5 md:h-2 rounded-full ${idx === 0 ? 'bg-blue-500' : 'bg-gray-300'} mt-1.5`}></div>
                            {idx !== selectedDuplicate.history.length - 1 && <div className="w-px h-full bg-gray-100 my-1"></div>}
                          </div>
                          <div>
                            <p className="font-bold text-slate-700 text-xs md:text-sm">{log.action}</p>
                            <p className="text-slate-600 mt-0.5 text-[10px] md:text-xs">{log.detail}</p>
                            <div className="text-[10px] md:text-xs text-gray-400 mt-1">{new Date(log.date).toLocaleString()} - {log.agentName}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-3 md:py-4 text-gray-400 text-xs md:text-sm">변경 이력이 없습니다.</div>
                  )}
                </div>
              </div>
            </div>

            <div className="p-3 md:p-4 border-t bg-white flex justify-end gap-2 pb-safe">
              <button onClick={() => setShowOriginalModal(false)} className="px-4 md:px-5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors text-sm">닫기</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const TextField = ({ label, value, onChange, placeholder, className, isEditing, type = 'text', alignRight = false, suffix, displayValue }: any) => (
  <div className="flex flex-col gap-1">
    <label className="text-xs font-semibold text-gray-500">{label}</label>
    {isEditing ? (
      <div className="relative">
        <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`w-full border border-gray-300 rounded p-2 text-sm focus:ring-2 focus:ring-blue-200 outline-none transition-all ${alignRight ? 'text-right pr-8' : ''} ${className}`} />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 select-none pointer-events-none">{suffix}</span>}
      </div>
    ) : (
      <div className={`bg-gray-100/80 rounded px-3 py-2 text-sm text-gray-700 min-h-[38px] flex items-center ${alignRight ? 'justify-end' : ''} ${className}`}>
        {displayValue !== undefined ? displayValue : (type === 'number' || (!isNaN(Number(value)) && suffix) ? formatNumber(Number(value)) : value)}
        {suffix && <span className="text-gray-500 ml-1">{suffix}</span>}
      </div>
    )}
  </div>
);

const SelectField = ({ label, value, onChange, options, isEditing, allowEmpty = false, emptyLabel = '-', colorMap }: any) => (
  <div className="flex flex-col gap-1">
    <label className="text-xs font-semibold text-gray-500">{label}</label>
    {isEditing ? (
      <select
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="border border-gray-300 rounded p-2 text-sm focus:ring-2 focus:ring-blue-200 outline-none"
        style={value && colorMap?.[value] ? {
          backgroundColor: colorMap[value].bg,
          color: colorMap[value].text
        } : undefined}
      >
        {allowEmpty && <option value="">{emptyLabel}</option>}
        {options.map((opt: string) => (
          <option
            key={opt}
            value={opt}
            style={colorMap?.[opt] ? {
              backgroundColor: colorMap[opt].bg,
              color: colorMap[opt].text
            } : undefined}
          >
            {opt}
          </option>
        ))}
      </select>
    ) : (
      <div
        className="rounded px-3 py-2 text-sm"
        style={value && colorMap?.[value] ? {
          backgroundColor: colorMap[value].bg,
          color: colorMap[value].text
        } : { backgroundColor: '#f3f4f6', color: '#374151' }}
      >
        {value || emptyLabel}
      </div>
    )}
  </div>
);

const CurrencyTextField = ({ label, value, onChange, isEditing, className }: any) => {
  // value is expected to be in Won (e.g. 10,000,000)
  // Display value should be in Man-won (e.g. 1,000)
  const displayValue = value ? Math.floor(value / 10000) : 0;

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.replace(/[^0-9]/g, '');
    const numVal = Number(rawVal);
    // Convert Man-won input back to Won for storage
    const realVal = numVal * 10000;
    onChange(realVal);
  };

  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold text-gray-500">{label}</label>
      {isEditing ? (
        <div className="relative">
          <input
            type="text"
            value={displayValue > 0 ? displayValue.toLocaleString() : ''}
            onChange={handleInputChange}
            className={`w-full border border-gray-300 rounded p-2 text-sm focus:ring-2 focus:ring-blue-200 outline-none transition-all text-right pr-12 ${className}`}
            placeholder="0"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-500 select-none pointer-events-none">만원</span>
        </div>
      ) : (
        <div className={`bg-gray-100/80 rounded px-3 py-2 text-sm text-gray-700 min-h-[38px] flex items-center justify-end ${className}`}>
          {displayValue.toLocaleString()}
          <span className="text-gray-500 ml-1">만원</span>
        </div>
      )}
    </div>
  );
};

const ToggleSwitch = ({ label, checked, onChange, isEditing, textOn, textOff }: any) => {
  const handleToggle = (newVal: boolean) => {
    if (!isEditing) {
      alert('수정 모드에서만 변경할 수 있습니다.');
      return;
    }
    onChange(newVal);
  };

  return (
    <div className="flex items-center gap-3 h-[42px] w-full">
      <div className="flex items-center justify-between w-full bg-gray-50 border border-gray-200 rounded p-1 px-3">
        <label className="text-xs font-semibold text-gray-500 shrink-0 mr-2">{label}</label>
        <div className="flex bg-gray-200 rounded p-0.5 h-[26px] w-[120px]">
          <button
            type="button"
            onClick={() => handleToggle(true)}
            className={`flex-1 flex items-center justify-center text-[10px] font-bold rounded transition-all ${checked ? 'bg-white text-blue-600 shadow-sm' : 'text-gray-400'}`}
          >
            있음
          </button>
          <div className="w-px bg-gray-300 my-0.5 mx-0.5"></div>
          <button
            type="button"
            onClick={() => handleToggle(false)}
            className={`flex-1 flex items-center justify-center text-[10px] font-bold rounded transition-all ${!checked ? 'bg-white text-gray-700 shadow-sm' : 'text-gray-400'}`}
          >
            없음
          </button>
        </div>
      </div>
    </div>
  );
};

export default CustomerDetail;
