import React, { useState, useCallback } from 'react';
import { Team, TeamMember } from '../types';
import { Shield, Users, Plus, Trash2, X, Key, Copy, Check, RefreshCw, AlertTriangle, User, Pencil } from 'lucide-react';
import { createMemberCredentials } from '../services/teamService';
import { logTeamCreate, logMemberCreate, logMemberDelete } from '../services/activityLogService';
import { useModalBackButton } from '../hooks/useModalBackButton';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  useSensor,
  useSensors,
  PointerSensor,
  closestCorners,
  useDroppable,
  useDraggable,
} from '@dnd-kit/core';

interface TeamManagementProps {
  teams: Team[];
  profile: TeamMember | null;
  moveMember: (memberId: string, targetTeamId: string) => Promise<void>;
  addTeam: (name: string) => Promise<void>;
  addMember: (member: Omit<TeamMember, 'id'>) => Promise<TeamMember>;
  updateMember: (member: TeamMember) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;
  refreshTeams: () => Promise<void>;
}

const TeamManagement: React.FC<TeamManagementProps> = ({
  teams,
  profile,
  moveMember,
  addTeam,
  addMember,
  updateMember,
  deleteMember,
  deleteTeam,
  refreshTeams,
}) => {
  // 역할 기반 권한 계산
  const isAdmin = profile?.role === 'Admin';
  const isManager = profile?.role === 'Manager';
  const canAddTeam = isAdmin;
  const canAddMember = isAdmin || (isManager && !!profile?.teamId);  // Manager도 본인 팀에 추가 가능
  const canEditMember = (teamId: string) => isAdmin || (isManager && profile?.teamId === teamId);
  const canDeleteMember = (teamId: string) => isAdmin || (isManager && profile?.teamId === teamId);
  const canDeleteTeam = isAdmin;
  const canMoveMember = isAdmin;
  const [draggedMember, setDraggedMember] = useState<TeamMember | null>(null);
  const [isAddTeamModalOpen, setIsAddTeamModalOpen] = useState(false);
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [selectedTeamForMember, setSelectedTeamForMember] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Form state
  const [teamName, setTeamName] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<'Admin' | 'Manager' | 'Staff'>('Staff');

  // 팀원 추가 시 계정 정보 (필수)
  const [newMemberLoginId, setNewMemberLoginId] = useState('');
  const [newMemberPassword, setNewMemberPassword] = useState('');
  const [newMemberPasswordConfirm, setNewMemberPasswordConfirm] = useState('');

  // Credential modal state
  const [isCredentialModalOpen, setIsCredentialModalOpen] = useState(false);
  const [selectedMemberForCredentials, setSelectedMemberForCredentials] = useState<TeamMember | null>(null);
  const [generatedCredentials, setGeneratedCredentials] = useState<{
    loginId: string;
    password: string;
  } | null>(null);
  const [credentialLoginId, setCredentialLoginId] = useState('');
  const [credentialPassword, setCredentialPassword] = useState('');
  const [credentialLoading, setCredentialLoading] = useState(false);

  // Edit member modal state
  const [isEditMemberModalOpen, setIsEditMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [editMemberName, setEditMemberName] = useState('');
  const [editMemberRole, setEditMemberRole] = useState<'Admin' | 'Manager' | 'Staff'>('Staff');
  const [editMemberTeamId, setEditMemberTeamId] = useState<string>('');
  const [editLoading, setEditLoading] = useState(false);

  // 모바일 뒤로가기 버튼으로 모달 닫기 (간단한 닫기 - 상세 정리는 기존 핸들러에서)
  const closeAddTeamModal = useCallback(() => setIsAddTeamModalOpen(false), []);
  const closeAddMemberModal = useCallback(() => setIsAddMemberModalOpen(false), []);
  const closeCredentialModal = useCallback(() => setIsCredentialModalOpen(false), []);
  const closeEditMemberModal = useCallback(() => setIsEditMemberModalOpen(false), []);

  useModalBackButton({
    isOpen: isAddTeamModalOpen,
    onClose: closeAddTeamModal,
    modalId: 'add-team-modal',
  });

  useModalBackButton({
    isOpen: isAddMemberModalOpen,
    onClose: closeAddMemberModal,
    modalId: 'add-member-modal',
  });

  useModalBackButton({
    isOpen: isCredentialModalOpen,
    onClose: closeCredentialModal,
    modalId: 'credential-modal',
  });

  useModalBackButton({
    isOpen: isEditMemberModalOpen,
    onClose: closeEditMemberModal,
    modalId: 'edit-member-modal',
  });

  // DnD sensors
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const { active } = event;
    const member = teams
      .flatMap(t => t.members)
      .find(m => m.id === active.id);
    setDraggedMember(member || null);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setDraggedMember(null);

    if (!over || active.id === over.id) return;

    // Extract teamId from droppable id (format: "team-{teamId}")
    const targetTeamId = over.id.toString().replace('team-', '');
    const memberId = active.id.toString();

    if (!canMoveMember) {
      alert('관리자만 팀 이동이 가능합니다.');
      return;
    }

    try {
      await moveMember(memberId, targetTeamId);
    } catch (err) {
      alert('팀 이동 중 오류가 발생했습니다.');
      console.error(err);
    }
  };

  const handleAddTeam = async () => {
    if (!teamName.trim()) {
      alert('팀 이름을 입력해주세요.');
      return;
    }

    setLoading(true);
    try {
      const newTeam = await addTeam(teamName.trim());

      // 활동 로그 기록
      if (profile) {
        try {
          await logTeamCreate(profile, newTeam.name, newTeam.id);
        } catch (logErr) {
          console.error('Failed to log team creation:', logErr);
        }
      }

      setTeamName('');
      setIsAddTeamModalOpen(false);
    } catch (err) {
      alert('팀 추가 중 오류가 발생했습니다.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // 비밀번호 일치 여부 확인
  const passwordsMatch = newMemberPassword === newMemberPasswordConfirm;
  const isFormValid = memberName.trim() &&
    selectedTeamForMember &&
    newMemberLoginId.trim() &&
    /^[a-zA-Z0-9]{2,20}$/.test(newMemberLoginId.trim()) &&
    newMemberPassword.length >= 4 &&
    passwordsMatch;

  const handleAddMember = async () => {
    if (!memberName.trim()) {
      alert('이름을 입력해주세요.');
      return;
    }

    if (!selectedTeamForMember) {
      alert('팀을 선택해주세요.');
      return;
    }

    // 계정 정보 필수 검증
    if (!newMemberLoginId.trim()) {
      alert('로그인 ID를 입력해주세요.');
      return;
    }
    if (!newMemberPassword.trim()) {
      alert('비밀번호를 입력해주세요.');
      return;
    }
    // ID 형식 검증 (영문/숫자 2-20자)
    if (!/^[a-zA-Z0-9]{2,20}$/.test(newMemberLoginId.trim())) {
      alert('ID는 영문/숫자 2-20자여야 합니다.');
      return;
    }
    // 비밀번호 검증 (최소 4자)
    if (newMemberPassword.length < 4) {
      alert('비밀번호는 최소 4자 이상이어야 합니다.');
      return;
    }
    // 비밀번호 확인 일치 검증
    if (!passwordsMatch) {
      alert('비밀번호가 일치하지 않습니다.');
      return;
    }

    // Manager 권한 검증: 본인 팀에 Staff만 추가 가능
    if (isManager && !isAdmin) {
      if (selectedTeamForMember !== profile?.teamId) {
        alert('본인 팀에만 팀원을 추가할 수 있습니다.');
        return;
      }
      if (memberRole !== 'Staff') {
        alert('팀원(Staff) 역할만 추가할 수 있습니다.');
        return;
      }
    }

    setLoading(true);
    try {
      // 1. 팀원 추가
      const newMember = await addMember({
        name: memberName.trim(),
        role: memberRole,
        teamId: selectedTeamForMember,
      });

      // 2. 활동 로그 기록
      const teamNameForLog = teams.find(t => t.id === selectedTeamForMember)?.name || '';
      if (profile) {
        try {
          await logMemberCreate(profile, newMember, teamNameForLog);
        } catch (logErr) {
          console.error('Failed to log member creation:', logErr);
        }
      }

      // 3. 계정 생성 (필수)
      try {
        const credentials = await createMemberCredentials(
          newMember.id,
          newMemberLoginId.trim(),
          newMemberPassword.trim()
        );

        // 계정 생성 성공 - 비밀번호 모달 표시
        await refreshTeams(); // 팀 목록 새로고침

        // 새로 생성된 멤버 정보로 모달 열기
        setSelectedMemberForCredentials({
          ...newMember,
          email: `${credentials.loginId}@loan.local`,
        });
        setGeneratedCredentials(credentials);
        setIsCredentialModalOpen(true);
      } catch (credError: any) {
        // 팀원은 추가되었지만 계정 생성 실패
        alert(`팀원은 추가되었지만 계정 생성에 실패했습니다: ${credError.message || '알 수 없는 오류'}\n\n나중에 계정 생성 버튼으로 다시 시도해주세요.`);
        console.error(credError);
      }

      // 폼 초기화
      setMemberName('');
      setMemberRole('Staff');
      setNewMemberLoginId('');
      setNewMemberPassword('');
      setNewMemberPasswordConfirm('');
      setIsAddMemberModalOpen(false);
      setSelectedTeamForMember(null);
    } catch (err) {
      alert('팀원 추가 중 오류가 발생했습니다.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMember = async (memberId: string, memberName: string, hasAccount: boolean, teamId: string) => {
    if (!canDeleteMember(teamId)) {
      alert('삭제 권한이 없습니다.');
      return;
    }

    const confirmMessage = hasAccount
      ? `${memberName} 팀원과 로그인 계정을 삭제하시겠습니까?\n\n⚠️ 이 작업은 되돌릴 수 없습니다.`
      : `${memberName} 팀원을 삭제하시겠습니까?`;

    const confirmed = confirm(confirmMessage);
    if (!confirmed) return;

    // 삭제 전에 멤버 정보 저장 (로깅용)
    const team = teams.find(t => t.id === teamId);
    const member = team?.members.find(m => m.id === memberId);
    const memberRole = member?.role || 'Staff';
    const teamNameForLog = team?.name || '';

    try {
      await deleteMember(memberId);

      // 활동 로그 기록
      if (profile) {
        try {
          await logMemberDelete(profile, memberName, memberRole, teamNameForLog, teamId);
        } catch (logErr) {
          console.error('Failed to log member deletion:', logErr);
        }
      }
    } catch (err) {
      alert('팀원 삭제 중 오류가 발생했습니다.');
      console.error(err);
    }
  };

  const handleDeleteTeam = async (teamId: string, teamName: string) => {
    if (!canDeleteTeam) {
      alert('관리자만 팀을 삭제할 수 있습니다.');
      return;
    }

    const team = teams.find(t => t.id === teamId);
    if (team && team.members.length > 0) {
      alert('팀원이 있는 팀은 삭제할 수 없습니다. 먼저 팀원을 다른 팀으로 이동시켜주세요.');
      return;
    }

    const confirmed = confirm(`${teamName} 팀을 삭제하시겠습니까?`);
    if (!confirmed) return;

    try {
      await deleteTeam(teamId);
    } catch (err) {
      alert('팀 삭제 중 오류가 발생했습니다.');
      console.error(err);
    }
  };

  // 팀원 수정 모달 열기
  const handleOpenEditModal = (member: TeamMember) => {
    setEditingMember(member);
    setEditMemberName(member.name);
    setEditMemberRole(member.role);
    setEditMemberTeamId(member.teamId);
    setIsEditMemberModalOpen(true);
  };

  // 팀원 수정
  const handleUpdateMember = async () => {
    if (!editingMember) return;

    if (!editMemberName.trim()) {
      alert('이름을 입력해주세요.');
      return;
    }

    if (!editMemberTeamId) {
      alert('팀을 선택해주세요.');
      return;
    }

    setEditLoading(true);
    try {
      await updateMember({
        ...editingMember,
        name: editMemberName.trim(),
        role: editMemberRole,
        teamId: editMemberTeamId,
      });
      await refreshTeams();
      setIsEditMemberModalOpen(false);
      setEditingMember(null);
    } catch (err) {
      alert('팀원 정보 수정 중 오류가 발생했습니다.');
      console.error(err);
    } finally {
      setEditLoading(false);
    }
  };

  // 계정 생성 모달 열기
  const handleOpenCredentialModal = (member: TeamMember) => {
    setSelectedMemberForCredentials(member);
    // 기존 이메일에서 @loan.local 제거하여 ID로 표시
    const existingId = member.email?.replace(/@loan\.local$/, '') || '';
    setCredentialLoginId(existingId);
    setCredentialPassword('');
    setGeneratedCredentials(null);
    setIsCredentialModalOpen(true);
  };

  // 계정 생성
  const handleCreateCredentials = async () => {
    if (!selectedMemberForCredentials) return;

    if (!credentialLoginId.trim()) {
      alert('로그인 ID를 입력해주세요.');
      return;
    }
    if (!credentialPassword.trim()) {
      alert('비밀번호를 입력해주세요.');
      return;
    }

    // ID 형식 검증 (영문/숫자 2-20자)
    if (!/^[a-zA-Z0-9]{2,20}$/.test(credentialLoginId.trim())) {
      alert('ID는 영문/숫자 2-20자여야 합니다.');
      return;
    }

    // 비밀번호 검증 (최소 4자)
    if (credentialPassword.length < 4) {
      alert('비밀번호는 최소 4자 이상이어야 합니다.');
      return;
    }

    setCredentialLoading(true);
    try {
      const credentials = await createMemberCredentials(
        selectedMemberForCredentials.id,
        credentialLoginId.trim(),
        credentialPassword.trim()
      );
      setGeneratedCredentials(credentials);
      await refreshTeams(); // 팀 목록 새로고침하여 email 필드 반영
    } catch (err: any) {
      alert(`계정 생성 실패: ${err.message || '알 수 없는 오류'}`);
      console.error(err);
    } finally {
      setCredentialLoading(false);
    }
  };

  // 모달 닫기
  const handleCloseCredentialModal = () => {
    setIsCredentialModalOpen(false);
    setSelectedMemberForCredentials(null);
    setGeneratedCredentials(null);
    setCredentialLoginId('');
    setCredentialPassword('');
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8 flex items-center justify-between md:justify-between justify-end">
        {/* 데스크톱에서만 제목 표시 */}
        <div className="hidden md:block">
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Users className="text-primary" /> 팀원 관리
          </h2>
          <p className="text-gray-500 mt-2">
            드래그 앤 드롭으로 팀원을 이동하세요
          </p>
          {!isAdmin && !isManager && (
            <p className="text-red-500 text-sm mt-1 font-bold">
              ※ 팀원관리 권한이 없습니다.
            </p>
          )}
          {isManager && !isAdmin && (
            <p className="text-blue-600 text-sm mt-1">
              ※ 본인 팀 팀원만 추가/편집/삭제할 수 있습니다. (팀원 역할만 추가 가능)
            </p>
          )}
        </div>

        {canAddMember && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                // Manager는 본인 팀으로 자동 선택
                const defaultTeam = isManager && profile?.teamId
                  ? profile.teamId
                  : (teams.length > 0 ? teams[0].id : null);
                setSelectedTeamForMember(defaultTeam);
                setMemberRole('Staff');  // 기본값 Staff로 설정
                setIsAddMemberModalOpen(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
            >
              <Plus size={18} />
              팀원 추가
            </button>
            {canAddTeam && (
              <button
                onClick={() => setIsAddTeamModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                <Plus size={18} />
                팀 추가
              </button>
            )}
          </div>
        )}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {teams.map(team => (
            <TeamCard
              key={team.id}
              team={team}
              canAddMember={canAddMember}
              canEditMember={canEditMember(team.id)}
              canDeleteMember={canDeleteMember(team.id)}
              canDeleteTeam={canDeleteTeam}
              canMoveMember={canMoveMember}
              onAddMember={() => {
                setSelectedTeamForMember(team.id);
                setMemberRole('Staff');  // 기본값 Staff로 설정
                setIsAddMemberModalOpen(true);
              }}
              onDeleteMember={(memberId: string, memberName: string, hasAccount: boolean) => handleDeleteMember(memberId, memberName, hasAccount, team.id)}
              onDeleteTeam={() => handleDeleteTeam(team.id, team.name)}
              onEditMember={handleOpenEditModal}
              onCreateCredentials={handleOpenCredentialModal}
            />
          ))}
        </div>

        <DragOverlay>
          {draggedMember && (
            <div className={`flex items-center gap-3 p-3 border-2 border-blue-500 rounded-md shadow-lg opacity-90 ${
              draggedMember.role === 'Admin' ? 'bg-gradient-to-r from-amber-50 to-yellow-50' :
              draggedMember.role === 'Manager' ? 'bg-gradient-to-r from-indigo-50 to-purple-50' : 'bg-white'
            }`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold ${
                draggedMember.role === 'Admin' ? 'bg-gradient-to-br from-amber-400 to-red-500' :
                draggedMember.role === 'Manager' ? 'bg-gradient-to-br from-indigo-500 to-purple-500' : 'bg-slate-400'
              }`}>
                {draggedMember.name[0]}
              </div>
              <div>
                <p className="font-semibold text-sm text-slate-800">{draggedMember.name}</p>
                {draggedMember.role === 'Admin' ? (
                  <span className="px-2 py-0.5 bg-gradient-to-r from-amber-400 to-red-400 text-white text-xs font-bold rounded-full shadow-sm">
                    👑 관리자
                  </span>
                ) : draggedMember.role === 'Manager' ? (
                  <span className="px-2 py-0.5 bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-xs font-bold rounded-full shadow-sm">
                    ⭐ 실장/팀장
                  </span>
                ) : (
                  <span className="px-2 py-0.5 bg-gray-200 text-gray-600 text-xs font-medium rounded-full">
                    팀원
                  </span>
                )}
              </div>
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {/* Add Team Modal */}
      {isAddTeamModalOpen && (
        <Modal onClose={() => setIsAddTeamModalOpen(false)}>
          <h3 className="text-lg font-bold mb-4">팀 추가</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                팀 이름
              </label>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="w-full border rounded-md px-3 py-2 text-sm"
                placeholder="예: 영업1팀"
                disabled={loading}
              />
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => setIsAddTeamModalOpen(false)}
                className="px-4 py-2 text-sm border rounded-md hover:bg-gray-50"
                disabled={loading}
              >
                취소
              </button>
              <button
                onClick={handleAddTeam}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                disabled={loading}
              >
                {loading ? '추가 중...' : '추가'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Add Member Modal */}
      {isAddMemberModalOpen && (
        <Modal onClose={() => setIsAddMemberModalOpen(false)}>
          <h3 className="text-lg font-bold mb-4">팀원 추가</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                소속 팀
              </label>
              <select
                value={selectedTeamForMember || ''}
                onChange={(e) => setSelectedTeamForMember(e.target.value)}
                className="w-full border rounded-md px-3 py-2 text-sm"
                disabled={loading}
              >
                {teams.length === 0 ? (
                  <option value="">팀이 없습니다. 먼저 팀을 추가해주세요.</option>
                ) : (
                  teams.map(team => (
                    <option key={team.id} value={team.id}>{team.name}</option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                이름
              </label>
              <input
                type="text"
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                className="w-full border rounded-md px-3 py-2 text-sm"
                placeholder="예: 홍길동"
                disabled={loading}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                역할
              </label>
              <select
                value={memberRole}
                onChange={(e) => setMemberRole(e.target.value as any)}
                className="w-full border rounded-md px-3 py-2 text-sm"
                disabled={loading}
              >
                <option value="Staff">팀원</option>
                {isAdmin && <option value="Manager">실장/팀장</option>}
                {isAdmin && <option value="Admin">관리자</option>}
              </select>
              {/* 역할별 권한 설명 */}
              <div className="mt-2 p-2 bg-gray-50 rounded-md text-xs text-gray-600">
                {memberRole === 'Admin' && (
                  <p><span className="font-semibold text-red-600">관리자:</span> 모든 기능 사용 가능</p>
                )}
                {memberRole === 'Manager' && (
                  <p><span className="font-semibold text-indigo-600">실장/팀장:</span> 본인 팀 관리, 고객 전체 조회</p>
                )}
                {memberRole === 'Staff' && (
                  <p><span className="font-semibold text-gray-600">팀원:</span> 본인 담당 고객만 조회</p>
                )}
              </div>
            </div>

            {/* 로그인 계정 정보 (필수) */}
            <div className="border-t pt-4 mt-2">
              <div className="flex items-center gap-2 mb-3">
                <Key size={16} className="text-blue-500" />
                <span className="text-sm font-semibold text-gray-700">로그인 계정 정보</span>
                <span className="text-xs text-red-500">(필수)</span>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-md p-3 space-y-3">
                <div>
                  <label className="block text-sm font-medium text-blue-800 mb-1 flex items-center gap-1">
                    <User size={14} />
                    로그인 ID
                  </label>
                  <input
                    type="text"
                    value={newMemberLoginId}
                    onChange={(e) => setNewMemberLoginId(e.target.value)}
                    className="w-full border border-blue-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="예: admin, hong, manager1"
                    disabled={loading}
                  />
                  <p className="text-xs text-blue-600 mt-1">영문/숫자 2-20자</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-blue-800 mb-1 flex items-center gap-1">
                    <Key size={14} />
                    비밀번호
                  </label>
                  <input
                    type="password"
                    value={newMemberPassword}
                    onChange={(e) => setNewMemberPassword(e.target.value)}
                    className="w-full border border-blue-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="비밀번호 입력"
                    disabled={loading}
                  />
                  <p className="text-xs text-blue-600 mt-1">최소 4자 이상</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-blue-800 mb-1 flex items-center gap-1">
                    <Key size={14} />
                    비밀번호 확인
                  </label>
                  <input
                    type="password"
                    value={newMemberPasswordConfirm}
                    onChange={(e) => setNewMemberPasswordConfirm(e.target.value)}
                    className={`w-full border rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                      newMemberPasswordConfirm && !passwordsMatch
                        ? 'border-red-400 bg-red-50'
                        : 'border-blue-300'
                    }`}
                    placeholder="비밀번호 다시 입력"
                    disabled={loading}
                  />
                  {newMemberPasswordConfirm && !passwordsMatch && (
                    <p className="text-xs text-red-500 mt-1">비밀번호가 일치하지 않습니다</p>
                  )}
                  {newMemberPasswordConfirm && passwordsMatch && (
                    <p className="text-xs text-green-600 mt-1">비밀번호가 일치합니다</p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button
                onClick={() => {
                  setIsAddMemberModalOpen(false);
                  setSelectedTeamForMember(null);
                  setMemberName('');
                  setMemberRole('Staff');
                  setNewMemberLoginId('');
                  setNewMemberPassword('');
                  setNewMemberPasswordConfirm('');
                }}
                className="px-4 py-2 text-sm border rounded-md hover:bg-gray-50"
                disabled={loading}
              >
                취소
              </button>
              <button
                onClick={handleAddMember}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                disabled={loading || !isFormValid}
              >
                {loading ? '추가 중...' : '추가'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Credential Modal */}
      {isCredentialModalOpen && selectedMemberForCredentials && (
        <CredentialModal
          member={selectedMemberForCredentials}
          credentials={generatedCredentials}
          loginId={credentialLoginId}
          password={credentialPassword}
          onLoginIdChange={setCredentialLoginId}
          onPasswordChange={setCredentialPassword}
          onCreateCredentials={handleCreateCredentials}
          onClose={handleCloseCredentialModal}
          loading={credentialLoading}
        />
      )}

      {/* Edit Member Modal */}
      {isEditMemberModalOpen && editingMember && (
        <Modal onClose={() => {
          setIsEditMemberModalOpen(false);
          setEditingMember(null);
        }}>
          <h3 className="text-lg font-bold mb-4">팀원 수정</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                소속 팀
              </label>
              <select
                value={editMemberTeamId}
                onChange={(e) => setEditMemberTeamId(e.target.value)}
                className="w-full border rounded-md px-3 py-2 text-sm"
                disabled={editLoading}
              >
                {teams.map(team => (
                  <option key={team.id} value={team.id}>{team.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                이름
              </label>
              <input
                type="text"
                value={editMemberName}
                onChange={(e) => setEditMemberName(e.target.value)}
                className="w-full border rounded-md px-3 py-2 text-sm"
                placeholder="예: 홍길동"
                disabled={editLoading}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                역할
              </label>
              <select
                value={editMemberRole}
                onChange={(e) => setEditMemberRole(e.target.value as any)}
                className="w-full border rounded-md px-3 py-2 text-sm"
                disabled={editLoading}
              >
                <option value="Staff">팀원</option>
                <option value="Manager">실장/팀장</option>
                <option value="Admin">관리자</option>
              </select>
              {/* 역할별 권한 설명 */}
              <div className="mt-2 p-2 bg-gray-50 rounded-md text-xs text-gray-600">
                {editMemberRole === 'Admin' && (
                  <p><span className="font-semibold text-red-600">관리자:</span> 모든 기능 사용 가능</p>
                )}
                {editMemberRole === 'Manager' && (
                  <p><span className="font-semibold text-indigo-600">실장/팀장:</span> 본인 팀 관리, 고객 전체 조회</p>
                )}
                {editMemberRole === 'Staff' && (
                  <p><span className="font-semibold text-gray-600">팀원:</span> 본인 담당 고객만 조회</p>
                )}
              </div>
            </div>

            {/* 로그인 ID (읽기 전용) */}
            {editingMember.email && (
              <div>
                <label className="block text-sm font-medium text-gray-500 mb-1">
                  로그인 ID (변경 불가)
                </label>
                <input
                  type="text"
                  value={editingMember.email.replace(/@loan\.local$/, '')}
                  className="w-full border rounded-md px-3 py-2 text-sm bg-gray-100 text-gray-500"
                  disabled
                />
              </div>
            )}

            <div className="flex gap-2 justify-end pt-2">
              <button
                onClick={() => {
                  setIsEditMemberModalOpen(false);
                  setEditingMember(null);
                }}
                className="px-4 py-2 text-sm border rounded-md hover:bg-gray-50"
                disabled={editLoading}
              >
                취소
              </button>
              <button
                onClick={handleUpdateMember}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                disabled={editLoading || !editMemberName.trim() || !editMemberTeamId}
              >
                {editLoading ? '저장 중...' : '저장'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

// TeamCard Component
interface TeamCardProps {
  team: Team;
  canAddMember: boolean;
  canEditMember: boolean;
  canDeleteMember: boolean;
  canDeleteTeam: boolean;
  canMoveMember: boolean;
  onAddMember: () => void;
  onDeleteMember: (memberId: string, memberName: string, hasAccount: boolean) => void;
  onDeleteTeam: () => void;
  onEditMember: (member: TeamMember) => void;
  onCreateCredentials: (member: TeamMember) => void;
}

const TeamCard: React.FC<TeamCardProps> = ({
  team,
  canAddMember,
  canEditMember,
  canDeleteMember,
  canDeleteTeam,
  canMoveMember,
  onAddMember,
  onDeleteMember,
  onDeleteTeam,
  onEditMember,
  onCreateCredentials,
}) => {
  const { setNodeRef } = useDroppable({ id: `team-${team.id}` });

  // 팀장급 (Admin, Manager)과 팀원 (Staff) 분리
  const managers = team.members.filter(m => m.role === 'Manager' || m.role === 'Admin');
  const staff = team.members.filter(m => m.role === 'Staff');

  return (
    <div
      ref={setNodeRef}
      className="bg-white rounded-lg shadow-md border border-gray-200 overflow-hidden"
    >
      <div className="bg-gray-100 p-4 border-b border-gray-200 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <h3 className="font-bold text-lg text-slate-700">{team.name}</h3>
          <span className="bg-white px-2 py-0.5 rounded text-xs text-gray-500 border">
            {team.members.length}명
          </span>
        </div>
        <div className="flex items-center gap-1">
          {canAddMember && (
            <button
              onClick={onAddMember}
              className="p-1.5 hover:bg-gray-200 rounded text-blue-600"
              title="팀원 추가"
            >
              <Plus size={16} />
            </button>
          )}
          {canDeleteTeam && (
            <button
              onClick={onDeleteTeam}
              className="p-1.5 hover:bg-red-100 rounded text-red-600"
              title="팀 삭제"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>

      {/* 팀장급 섹션 */}
      {managers.length > 0 && (
        <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border-b border-indigo-100">
          <div className="px-4 py-2 flex items-center gap-2">
            <Shield size={12} className="text-indigo-500" />
            <span className="text-xs font-semibold text-indigo-700">팀장급</span>
            <span className="text-xs text-indigo-400">({managers.length}명)</span>
          </div>
          <div className="px-4 pb-3 space-y-2">
            {managers.map(member => (
              <DraggableMemberCard
                key={member.id}
                member={member}
                canEdit={canEditMember}
                canDelete={canDeleteMember}
                canMove={canMoveMember}
                onDelete={() => onDeleteMember(member.id, member.name, !!member.authUserId)}
                onEdit={() => onEditMember(member)}
                onCreateCredentials={() => onCreateCredentials(member)}
                />
            ))}
          </div>
        </div>
      )}

      {/* 팀원 섹션 */}
      <div className="p-4 space-y-3 min-h-[120px]">
        {staff.length > 0 && (
          <div className="text-xs text-gray-500 mb-2 flex items-center gap-1">
            <Users size={12} />
            팀원 ({staff.length}명)
          </div>
        )}
        {staff.map(member => (
          <DraggableMemberCard
            key={member.id}
            member={member}
            canEdit={canEditMember}
            canDelete={canDeleteMember}
            canMove={canMoveMember}
            onDelete={() => onDeleteMember(member.id, member.name, !!member.authUserId)}
            onEdit={() => onEditMember(member)}
            onCreateCredentials={() => onCreateCredentials(member)}
          />
        ))}
        {team.members.length === 0 && (
          <div className="h-full flex items-center justify-center text-gray-300 text-sm">
            팀원 없음
          </div>
        )}
      </div>
    </div>
  );
};

// Draggable Member Card
interface DraggableMemberCardProps {
  member: TeamMember;
  canEdit: boolean;
  canDelete: boolean;
  canMove: boolean;
  onDelete: () => void;
  onEdit: () => void;
  onCreateCredentials: () => void;
}

const DraggableMemberCard: React.FC<DraggableMemberCardProps> = ({
  member,
  canEdit,
  canDelete,
  canMove,
  onDelete,
  onEdit,
  onCreateCredentials,
}) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: member.id,
      disabled: !canMove,
    });

  const style = transform
    ? {
      transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      opacity: isDragging ? 0.5 : 1,
    }
    : undefined;

  const hasAccount = !!member.authUserId;

  const showActions = canEdit || canDelete;

  // 역할별 카드 배경 스타일
  const getCardStyle = () => {
    if (member.role === 'Admin') return 'bg-gradient-to-r from-amber-50 to-yellow-50 border-l-4 border-amber-400';
    if (member.role === 'Manager') return 'bg-gradient-to-r from-indigo-50 to-purple-50 border-l-4 border-indigo-400';
    return 'bg-white border-l-4 border-gray-300';
  };

  // 역할별 아바타 스타일
  const getAvatarStyle = () => {
    if (member.role === 'Admin') return 'bg-gradient-to-br from-amber-400 to-red-500';
    if (member.role === 'Manager') return 'bg-gradient-to-br from-indigo-500 to-purple-500';
    return 'bg-slate-400';
  };

  // 역할별 뱃지
  const getRoleBadge = () => {
    if (member.role === 'Admin') {
      return (
        <span className="px-2 py-0.5 bg-gradient-to-r from-amber-400 to-red-400 text-white text-xs font-bold rounded-full shadow-sm">
          👑 관리자
        </span>
      );
    }
    if (member.role === 'Manager') {
      return (
        <span className="px-2 py-0.5 bg-gradient-to-r from-indigo-500 to-purple-500 text-white text-xs font-bold rounded-full shadow-sm">
          ⭐ 실장/팀장
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 bg-gray-200 text-gray-600 text-xs font-medium rounded-full">
        팀원
      </span>
    );
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      onClick={() => canEdit && onEdit()}
      className={`flex items-center justify-between p-3 border border-gray-100 rounded-md shadow-sm hover:shadow-md transition-shadow group ${getCardStyle()} ${canMove ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
    >
      <div className="flex items-center gap-3">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold ${getAvatarStyle()}`}>
          {member.name[0]}
        </div>
        <div>
          <p className="font-semibold text-sm text-slate-800">{member.name}</p>
          <div className="flex items-center gap-2">
            {getRoleBadge()}
            {member.email && (
              <span className="text-xs text-gray-400 truncate max-w-[120px]" title={member.email}>
                {member.email.replace(/@loan\.local$/, '')}
              </span>
            )}
          </div>
        </div>
      </div>

      {showActions && (
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {canEdit && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
                className="p-1.5 hover:bg-blue-100 rounded text-blue-600"
                title="수정"
              >
                <Pencil size={14} />
              </button>
              {!hasAccount && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreateCredentials();
                  }}
                  className="p-1.5 hover:bg-green-100 rounded text-green-600"
                  title="계정 생성"
                >
                  <Key size={14} />
                </button>
              )}
            </>
          )}
          {canDelete && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="p-1.5 hover:bg-red-100 rounded text-red-600"
              title="삭제"
            >
              <Trash2 size={14} />
            </button>
          )}
        </div>
      )}
    </div>
  );
};

// Modal Component
interface ModalProps {
  children: React.ReactNode;
  onClose: () => void;
}

const Modal: React.FC<ModalProps> = ({ children, onClose }) => {
  return (
    <div
      className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl w-96 p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative">
          <button
            onClick={onClose}
            className="absolute -top-2 -right-2 p-1 hover:bg-gray-100 rounded"
          >
            <X size={18} />
          </button>
          {children}
        </div>
      </div>
    </div>
  );
};

// Credential Modal Component
interface CredentialModalProps {
  member: TeamMember;
  credentials: { loginId: string; password: string } | null;
  loginId: string;
  password: string;
  onLoginIdChange: (loginId: string) => void;
  onPasswordChange: (password: string) => void;
  onCreateCredentials: () => void;
  onClose: () => void;
  loading: boolean;
}

const CredentialModal: React.FC<CredentialModalProps> = ({
  member,
  credentials,
  loginId,
  password,
  onLoginIdChange,
  onPasswordChange,
  onCreateCredentials,
  onClose,
  loading,
}) => {
  const [copiedField, setCopiedField] = useState<'loginId' | 'password' | null>(null);

  const copyToClipboard = async (text: string, field: 'loginId' | 'password') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2000);
    } catch (err) {
      console.error('복사 실패:', err);
    }
  };

  // 계정이 이미 있고 credentials가 있으면 비밀번호 초기화 완료 화면
  // credentials가 있으면 생성 완료 화면
  // 그 외에는 생성 화면
  const isCompleteScreen = !!credentials;
  const isResetScreen = member.authUserId && credentials;

  return (
    <div
      className="fixed inset-0 bg-black/30 z-50 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-lg shadow-xl w-[420px] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className={`px-6 py-4 flex items-center justify-between ${isCompleteScreen ? 'bg-green-50' : 'bg-gray-50'}`}>
          <div className="flex items-center gap-2">
            {isCompleteScreen ? (
              <>
                <Check size={18} className="text-green-600" />
                <h3 className="font-bold text-green-800">
                  {isResetScreen ? '비밀번호 초기화 완료' : '계정 생성 완료'}
                </h3>
              </>
            ) : (
              <>
                <Key size={18} className="text-blue-600" />
                <h3 className="font-bold text-slate-800">계정 생성 - {member.name}</h3>
              </>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-200 rounded transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* 본문 */}
        <div className="p-6">
          {isCompleteScreen ? (
            // 생성/초기화 완료 화면
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  로그인 ID
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-gray-100 px-3 py-2 rounded-md text-sm font-mono">
                    {credentials.loginId}
                  </div>
                  <button
                    onClick={() => copyToClipboard(credentials.loginId, 'loginId')}
                    className="p-2 hover:bg-gray-100 rounded-md transition-colors"
                    title="복사"
                  >
                    {copiedField === 'loginId' ? (
                      <Check size={16} className="text-green-600" />
                    ) : (
                      <Copy size={16} className="text-gray-500" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-600 mb-1">
                  비밀번호
                </label>
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-amber-50 border border-amber-200 px-3 py-2 rounded-md text-sm font-mono font-bold text-amber-800">
                    {credentials.password}
                  </div>
                  <button
                    onClick={() => copyToClipboard(credentials.password, 'password')}
                    className="p-2 hover:bg-gray-100 rounded-md transition-colors"
                    title="복사"
                  >
                    {copiedField === 'password' ? (
                      <Check size={16} className="text-green-600" />
                    ) : (
                      <Copy size={16} className="text-gray-500" />
                    )}
                  </button>
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-md p-3 flex items-start gap-2">
                <AlertTriangle size={16} className="text-blue-600 mt-0.5 flex-shrink-0" />
                <p className="text-xs text-blue-800">
                  이 정보를 팀원에게 전달해주세요.
                </p>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={onClose}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                >
                  확인
                </button>
              </div>
            </div>
          ) : (
            // 계정 생성 화면
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  로그인 ID
                </label>
                <input
                  type="text"
                  value={loginId}
                  onChange={(e) => onLoginIdChange(e.target.value)}
                  className="w-full border rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="예: admin, hong, manager1"
                  pattern="^[a-zA-Z0-9]{2,20}$"
                  disabled={loading}
                />
                <p className="text-xs text-gray-500 mt-1">
                  영문/숫자 2-20자
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  비밀번호
                </label>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => onPasswordChange(e.target.value)}
                  className="w-full border rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="예: 1234"
                  minLength={4}
                  disabled={loading}
                />
                <p className="text-xs text-gray-500 mt-1">
                  최소 4자 이상
                </p>
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-sm border rounded-md hover:bg-gray-50 transition-colors"
                  disabled={loading}
                >
                  취소
                </button>
                <button
                  onClick={onCreateCredentials}
                  className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 transition-colors flex items-center gap-2"
                  disabled={loading || !loginId.trim() || !password.trim()}
                >
                  {loading ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      생성 중...
                    </>
                  ) : (
                    '생성'
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TeamManagement;
