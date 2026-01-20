import React, { useState } from 'react';
import { Team, TeamMember } from '../types';
import { Shield, Users, Plus, Trash2, X } from 'lucide-react';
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
  moveMember: (memberId: string, targetTeamId: string) => Promise<void>;
  addTeam: (name: string) => Promise<void>;
  addMember: (member: Omit<TeamMember, 'id'>) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;
  isAdmin: boolean;
}

const TeamManagement: React.FC<TeamManagementProps> = ({
  teams,
  moveMember,
  addTeam,
  addMember,
  deleteMember,
  deleteTeam,
  isAdmin
}) => {
  const [draggedMember, setDraggedMember] = useState<TeamMember | null>(null);
  const [isAddTeamModalOpen, setIsAddTeamModalOpen] = useState(false);
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [selectedTeamForMember, setSelectedTeamForMember] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Form state
  const [teamName, setTeamName] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberRole, setMemberRole] = useState<'Admin' | 'Manager' | 'Staff'>('Staff');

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

    if (!isAdmin) {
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
      await addTeam(teamName.trim());
      setTeamName('');
      setIsAddTeamModalOpen(false);
    } catch (err) {
      alert('팀 추가 중 오류가 발생했습니다.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddMember = async () => {
    if (!memberName.trim()) {
      alert('이름을 입력해주세요.');
      return;
    }

    if (!selectedTeamForMember) {
      alert('팀을 선택해주세요.');
      return;
    }

    setLoading(true);
    try {
      await addMember({
        name: memberName.trim(),
        role: memberRole,
        teamId: selectedTeamForMember,
      });
      setMemberName('');
      setMemberRole('Staff');
      setIsAddMemberModalOpen(false);
      setSelectedTeamForMember(null);
    } catch (err) {
      alert('팀원 추가 중 오류가 발생했습니다.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteMember = async (memberId: string, memberName: string) => {
    if (!isAdmin) {
      alert('관리자만 삭제할 수 있습니다.');
      return;
    }

    const confirmed = confirm(`${memberName} 팀원을 삭제하시겠습니까?`);
    if (!confirmed) return;

    try {
      await deleteMember(memberId);
    } catch (err) {
      alert('팀원 삭제 중 오류가 발생했습니다.');
      console.error(err);
    }
  };

  const handleDeleteTeam = async (teamId: string, teamName: string) => {
    if (!isAdmin) {
      alert('관리자만 삭제할 수 있습니다.');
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

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Users className="text-primary" /> 팀원 관리
          </h2>
          <p className="text-gray-500 mt-2">
            드래그 앤 드롭으로 팀원을 이동하세요
          </p>
          {!isAdmin && (
            <p className="text-red-500 text-sm mt-1 font-bold">
              ※ 현재 보기 전용 모드입니다. 관리자 모드를 켜주세요.
            </p>
          )}
        </div>

        {isAdmin && (
          <button
            onClick={() => setIsAddTeamModalOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            <Plus size={18} />
            팀 추가
          </button>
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
              isAdmin={isAdmin}
              onAddMember={() => {
                setSelectedTeamForMember(team.id);
                setIsAddMemberModalOpen(true);
              }}
              onDeleteMember={handleDeleteMember}
              onDeleteTeam={() => handleDeleteTeam(team.id, team.name)}
            />
          ))}
        </div>

        <DragOverlay>
          {draggedMember && (
            <div className="flex items-center gap-3 p-3 bg-white border-2 border-blue-500 rounded-md shadow-lg opacity-90">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold ${
                  draggedMember.role === 'Manager' ? 'bg-indigo-500' : 'bg-slate-400'
                }`}
              >
                {draggedMember.name[0]}
              </div>
              <div>
                <p className="font-semibold text-sm text-slate-800">
                  {draggedMember.name}
                </p>
                <p className="text-xs text-gray-500 flex items-center gap-1">
                  {draggedMember.role === 'Manager' && (
                    <Shield size={10} className="text-indigo-500" />
                  )}
                  {draggedMember.role === 'Manager' ? '실장/팀장' : '팀원'}
                </p>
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
                <option value="Manager">실장/팀장</option>
                <option value="Admin">관리자</option>
              </select>
            </div>
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => {
                  setIsAddMemberModalOpen(false);
                  setSelectedTeamForMember(null);
                }}
                className="px-4 py-2 text-sm border rounded-md hover:bg-gray-50"
                disabled={loading}
              >
                취소
              </button>
              <button
                onClick={handleAddMember}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                disabled={loading}
              >
                {loading ? '추가 중...' : '추가'}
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
  isAdmin: boolean;
  onAddMember: () => void;
  onDeleteMember: (memberId: string, memberName: string) => void;
  onDeleteTeam: () => void;
}

const TeamCard: React.FC<TeamCardProps> = ({
  team,
  isAdmin,
  onAddMember,
  onDeleteMember,
  onDeleteTeam,
}) => {
  const { setNodeRef } = useDroppable({ id: `team-${team.id}` });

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
          {isAdmin && (
            <>
              <button
                onClick={onAddMember}
                className="p-1.5 hover:bg-gray-200 rounded text-blue-600"
                title="팀원 추가"
              >
                <Plus size={16} />
              </button>
              <button
                onClick={onDeleteTeam}
                className="p-1.5 hover:bg-red-100 rounded text-red-600"
                title="팀 삭제"
              >
                <Trash2 size={16} />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="p-4 space-y-3 min-h-[200px]">
        {team.members.length === 0 && (
          <div className="h-full flex items-center justify-center text-gray-300 text-sm">
            팀원 없음
          </div>
        )}
        {team.members.map(member => (
          <DraggableMemberCard
            key={member.id}
            member={member}
            isAdmin={isAdmin}
            onDelete={() => onDeleteMember(member.id, member.name)}
          />
        ))}
      </div>
    </div>
  );
};

// Draggable Member Card
interface DraggableMemberCardProps {
  member: TeamMember;
  isAdmin: boolean;
  onDelete: () => void;
}

const DraggableMemberCard: React.FC<DraggableMemberCardProps> = ({
  member,
  isAdmin,
  onDelete,
}) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: member.id,
      disabled: !isAdmin,
    });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
        opacity: isDragging ? 0.5 : 1,
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={`flex items-center justify-between p-3 bg-white border border-gray-100 rounded-md shadow-sm hover:shadow-md transition-shadow group ${
        isAdmin ? 'cursor-grab active:cursor-grabbing' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold ${
            member.role === 'Manager' ? 'bg-indigo-500' : 'bg-slate-400'
          }`}
        >
          {member.name[0]}
        </div>
        <div>
          <p className="font-semibold text-sm text-slate-800">{member.name}</p>
          <p className="text-xs text-gray-500 flex items-center gap-1">
            {member.role === 'Manager' && (
              <Shield size={10} className="text-indigo-500" />
            )}
            {member.role === 'Manager' ? '실장/팀장' : member.role === 'Admin' ? '관리자' : '팀원'}
          </p>
        </div>
      </div>

      {isAdmin && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onDelete();
          }}
          className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-100 rounded text-red-600 transition-opacity"
          title="삭제"
        >
          <Trash2 size={14} />
        </button>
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

export default TeamManagement;
