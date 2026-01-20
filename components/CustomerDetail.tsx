import React, { useState } from 'react';
import { Customer, CustomerCategory, CustomerStatus, Team, Memo } from '../types';
import { CATEGORY_COLORS, STATUS_COLORS } from '../constants';
import { ArrowLeft, Save, Clock, StickyNote, AlertTriangle, ExternalLink, Loader2 } from 'lucide-react';

interface CustomerDetailProps {
  customer: Customer;
  customers: Customer[];
  teams: Team[];
  onBack: () => void;
  onUpdate: (c: Customer) => Promise<void>;
}

const CustomerDetail: React.FC<CustomerDetailProps> = ({ customer, customers, teams, onBack, onUpdate }) => {
  const [formData, setFormData] = useState<Customer>(customer);
  const [memoInput, setMemoInput] = useState('');
  const [showOriginalModal, setShowOriginalModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [addingMemo, setAddingMemo] = useState(false);

  const handleChange = (field: keyof Customer, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = {
        ...formData,
        updatedAt: new Date().toISOString(),
        history: [
          {
            id: Date.now().toString(),
            date: new Date().toISOString(),
            action: '수정',
            detail: '정보 수정됨',
            agentName: 'Admin'
          },
          ...formData.history
        ]
      };
      await onUpdate(updated);
      setFormData(updated);
      alert('저장되었습니다.');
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
      const updatedFormData = {
        ...formData,
        memos: [newMemo, ...formData.memos]
      };
      await onUpdate(updatedFormData);
      setFormData(updatedFormData);
      setMemoInput('');
    } catch (err) {
      alert('메모 추가 중 오류가 발생했습니다.');
      console.error('Add memo error:', err);
    } finally {
      setAddingMemo(false);
    }
  };

  const originalCustomer = customer.isDuplicate && customer.originalId
    ? customers.find(c => c.id === customer.originalId)
    : null;

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* Detail Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 hover:bg-gray-200 rounded-full">
            <ArrowLeft size={20} />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">{formData.name}</h1>
              <span className={`text-xs px-2 py-0.5 rounded border ${CATEGORY_COLORS[formData.category]}`}>{formData.category}</span>
              <span className={`text-xs px-2 py-0.5 rounded font-semibold ${STATUS_COLORS[formData.status]}`}>{formData.status}</span>
            </div>
            <div className="text-xs text-gray-500 mt-1 flex gap-4">
               <span>ID: {formData.id}</span>
               <span>접수: {new Date(formData.createdAt).toLocaleString()}</span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 bg-primary text-white px-4 py-2 rounded hover:bg-blue-700 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
            {saving ? '저장 중...' : '저장'}
          </button>
        </div>
      </div>

      {/* Duplicate Alert */}
      {formData.isDuplicate && (
        <div className="bg-red-50 border-b border-red-200 px-6 py-2 flex items-center gap-3">
          <AlertTriangle className="text-red-600" size={18} />
          <span className="text-sm text-red-700 font-medium">중복 고객입니다! (원문 ID: {formData.originalId})</span>
          {originalCustomer && (
            <button
              onClick={() => setShowOriginalModal(true)}
              className="text-xs bg-white border border-red-300 text-red-600 px-2 py-1 rounded hover:bg-red-100 flex items-center gap-1"
            >
              <ExternalLink size={12} /> 이전 상담 내역 보기
            </button>
          )}
        </div>
      )}

      {/* Main Content Layout */}
      <div className="flex-1 p-6 grid grid-cols-12 gap-6 overflow-y-auto custom-scrollbar">

        {/* Left Column: Form Inputs (Col 8) */}
        <div className="col-span-8 space-y-6">

          {/* Section 1: Classification & Assignment */}
          <div className="bg-white border rounded-lg p-4 shadow-sm">
             <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 border-b pb-2">기본 분류 및 담당</h3>
             <div className="grid grid-cols-4 gap-4">
                <SelectField label="분류" value={formData.category} onChange={(v) => handleChange('category', v)} options={Object.values(CustomerCategory)} />
                <SelectField label="상태" value={formData.status} onChange={(v) => handleChange('status', v)} options={Object.values(CustomerStatus)} />
                <div className="flex flex-col gap-1">
                   <label className="text-xs font-semibold text-gray-500">팀 배정</label>
                   <select
                      value={formData.assignedTeamId || ''}
                      onChange={(e) => handleChange('assignedTeamId', e.target.value)}
                      className="border rounded p-2 text-sm focus:ring-2 focus:ring-blue-200 outline-none"
                   >
                     <option value="">미배정</option>
                     {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                   </select>
                </div>
                <div className="flex flex-col gap-1">
                   <label className="text-xs font-semibold text-gray-500">담당자</label>
                   <select
                      value={formData.assignedMemberId || ''}
                      onChange={(e) => handleChange('assignedMemberId', e.target.value)}
                      className="border rounded p-2 text-sm focus:ring-2 focus:ring-blue-200 outline-none"
                   >
                     <option value="">미배정</option>
                     {teams.find(t => t.id === formData.assignedTeamId)?.members.map(m => (
                       <option key={m.id} value={m.id}>{m.name} ({m.role})</option>
                     ))}
                   </select>
                </div>
             </div>
          </div>

          {/* Section 2: Personal Info */}
          <div className="bg-white border rounded-lg p-4 shadow-sm">
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 border-b pb-2">인적 사항</h3>
            <div className="grid grid-cols-4 gap-4">
              <TextField label="이름" value={formData.name} onChange={(v) => handleChange('name', v)} />
              <TextField label="생년월일" value={formData.birthDate} onChange={(v) => handleChange('birthDate', v)} placeholder="YYYYMMDD" />
              <TextField label="휴대폰" value={formData.phone} onChange={(v) => {
                  let val = v.replace(/[^0-9]/g, '');
                  if(val.length > 3 && val.length <= 7) val = val.slice(0,3)+'-'+val.slice(3);
                  else if(val.length > 7) val = val.slice(0,3)+'-'+val.slice(3,7)+'-'+val.slice(7,11);
                  handleChange('phone', val);
              }} />
              <TextField label="직업" value={formData.jobTitle} onChange={(v) => handleChange('jobTitle', v)} />
              <div className="col-span-2">
                 <TextField label="주소" value={formData.address} onChange={(v) => handleChange('address', v)} />
              </div>
              <TextField label="급여 (원)" value={formData.salary.toString()} onChange={(v) => handleChange('salary', Number(v) || 0)} />
              <TextField label="재직기간" value={formData.employmentTenure} onChange={(v) => handleChange('employmentTenure', v)} />
            </div>

            <div className="grid grid-cols-4 gap-4 mt-4 bg-gray-50 p-3 rounded">
                <CheckboxField label="연체 유무" checked={formData.hasOverdue} onChange={(v) => handleChange('hasOverdue', v)} />
                <CheckboxField label="면허증 유무" checked={formData.hasLicense} onChange={(v) => handleChange('hasLicense', v)} />
                <CheckboxField label="4대보험" checked={formData.hasInsurance} onChange={(v) => handleChange('hasInsurance', v)} />
                <CheckboxField label="신용카드" checked={formData.hasCreditCard} onChange={(v) => handleChange('hasCreditCard', v)} />
            </div>
          </div>

           {/* Section 3: Financial Info */}
           <div className="bg-white border rounded-lg p-4 shadow-sm">
            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-wider mb-4 border-b pb-2">대출 요청 정보</h3>
            <div className="grid grid-cols-4 gap-4">
               <TextField label="기대출액 (원)" value={formData.existingLoanAmount.toString()} onChange={(v) => handleChange('existingLoanAmount', Number(v))} />
               <TextField label="신용점수" value={formData.creditScore.toString()} onChange={(v) => handleChange('creditScore', Number(v))} />
               <TextField label="필요자금 (원)" value={formData.neededAmount.toString()} onChange={(v) => handleChange('neededAmount', Number(v))} className="text-blue-600 font-bold" />
               <TextField label="자금용도" value={formData.loanPurpose} onChange={(v) => handleChange('loanPurpose', v)} />
            </div>
           </div>
        </div>

        {/* Right Column: History & Memos (Col 4) */}
        <div className="col-span-4 flex flex-col gap-4 h-full">

            {/* Memo Section */}
            <div className="bg-white border rounded-lg shadow-sm flex flex-col flex-1 max-h-[50%]">
                <div className="p-3 border-b bg-gray-50 flex items-center justify-between">
                    <h3 className="font-bold text-gray-700 flex items-center gap-2"><StickyNote size={16}/> 메모</h3>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2 custom-scrollbar">
                    {formData.memos.length === 0 && <p className="text-gray-400 text-center text-sm py-4">등록된 메모가 없습니다.</p>}
                    {formData.memos.map(memo => (
                        <div key={memo.id} className="bg-yellow-50 p-3 rounded border border-yellow-100 text-sm">
                            <p className="whitespace-pre-wrap text-slate-700">{memo.content}</p>
                            <div className="flex justify-between mt-2 text-xs text-yellow-600">
                                <span>{memo.author}</span>
                                <span>{new Date(memo.date).toLocaleString()}</span>
                            </div>
                        </div>
                    ))}
                </div>
                <div className="p-3 border-t">
                    <textarea
                        className="w-full border rounded p-2 text-sm resize-none focus:outline-blue-500"
                        rows={3}
                        placeholder="메모 입력..."
                        value={memoInput}
                        onChange={(e) => setMemoInput(e.target.value)}
                        onKeyDown={(e) => { if(e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addMemo(); }}}
                        disabled={addingMemo}
                    />
                    <button
                      onClick={addMemo}
                      disabled={addingMemo || !memoInput.trim()}
                      className="w-full mt-2 bg-slate-700 text-white text-sm py-1 rounded hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {addingMemo && <Loader2 size={14} className="animate-spin" />}
                      {addingMemo ? '등록 중...' : '등록'}
                    </button>
                </div>
            </div>

            {/* History Section */}
            <div className="bg-white border rounded-lg shadow-sm flex flex-col flex-1 max-h-[50%]">
                <div className="p-3 border-b bg-gray-50">
                    <h3 className="font-bold text-gray-700 flex items-center gap-2"><Clock size={16}/> 변경 이력</h3>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-3 custom-scrollbar">
                    {formData.history.map(log => (
                        <div key={log.id} className="flex gap-3 text-sm">
                            <div className="flex flex-col items-center min-w-[3rem]">
                                <div className="w-2 h-2 rounded-full bg-gray-300 mt-1.5"></div>
                                <div className="w-px h-full bg-gray-200 my-1"></div>
                            </div>
                            <div className="pb-2">
                                <p className="font-medium text-slate-800">{log.action}</p>
                                <p className="text-slate-600 text-xs">{log.detail}</p>
                                <div className="text-xs text-gray-400 mt-1">
                                    {new Date(log.date).toLocaleString()} by {log.agentName}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
      </div>

      {/* Duplicate Original Modal */}
      {showOriginalModal && originalCustomer && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center">
            <div className="bg-white w-[800px] h-[600px] rounded-lg shadow-2xl overflow-hidden flex flex-col">
                <div className="bg-slate-800 text-white p-4 flex justify-between items-center">
                    <h3 className="font-bold text-lg">이전 상담 내역 (원본: {originalCustomer.name})</h3>
                    <button onClick={() => setShowOriginalModal(false)}><ExternalLink size={20} className="rotate-180"/></button>
                </div>
                <div className="p-6 overflow-y-auto flex-1 bg-gray-50">
                    <div className="bg-white p-4 rounded border shadow-sm mb-4">
                        <h4 className="font-bold mb-2">기본 정보</h4>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                            <p><span className="text-gray-500">전화번호:</span> {originalCustomer.phone}</p>
                            <p><span className="text-gray-500">상태:</span> {originalCustomer.status}</p>
                            <p><span className="text-gray-500">담당자:</span> {teams.flatMap(t=>t.members).find(m=>m.id===originalCustomer.assignedMemberId)?.name || '미배정'}</p>
                        </div>
                    </div>
                    <div className="space-y-2">
                        <h4 className="font-bold">메모 기록</h4>
                        {originalCustomer.memos.map(m => (
                             <div key={m.id} className="bg-white p-3 rounded border text-sm">
                                {m.content}
                                <div className="text-xs text-gray-400 mt-1">{m.date}</div>
                             </div>
                        ))}
                    </div>
                </div>
                <div className="p-4 border-t bg-white flex justify-end">
                    <button onClick={() => setShowOriginalModal(false)} className="px-4 py-2 bg-gray-200 rounded text-gray-700">닫기</button>
                </div>
            </div>
        </div>
      )}
    </div>
  );
};

// UI Components
const TextField = ({ label, value, onChange, placeholder, className }: any) => (
  <div className="flex flex-col gap-1">
    <label className="text-xs font-semibold text-gray-500">{label}</label>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`border rounded p-2 text-sm focus:ring-2 focus:ring-blue-200 outline-none transition-all ${className}`}
    />
  </div>
);

const SelectField = ({ label, value, onChange, options }: any) => (
  <div className="flex flex-col gap-1">
    <label className="text-xs font-semibold text-gray-500">{label}</label>
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="border rounded p-2 text-sm focus:ring-2 focus:ring-blue-200 outline-none"
    >
      {options.map((opt: string) => (
        <option key={opt} value={opt}>{opt}</option>
      ))}
    </select>
  </div>
);

const CheckboxField = ({ label, checked, onChange }: any) => (
  <label className="flex items-center gap-2 cursor-pointer hover:bg-white p-2 rounded transition-colors">
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.target.checked)}
      className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
    />
    <span className="text-sm font-medium text-slate-700">{label}</span>
  </label>
);

export default CustomerDetail;
