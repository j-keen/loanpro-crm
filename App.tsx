import React, { useState, useMemo } from 'react';
import { HashRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { LayoutDashboard, Users, Settings, Database, LogOut, Link2 } from 'lucide-react';
import Dashboard from './components/Dashboard';
import CustomerList from './components/CustomerList';
import TeamManagement from './components/TeamManagement';
import AdminTools from './components/AdminTools';
import LandingPage from './components/LandingPage';
import LandingManagement from './components/LandingManagement';
import Login from './components/Login';
import LoadingSpinner from './components/ui/LoadingSpinner';
import ErrorMessage from './components/ui/ErrorMessage';
import { AuthProvider, useAuthContext } from './context/AuthContext';
import { useCustomers } from './hooks/useCustomers';
import { useTeams } from './hooks/useTeams';
import { useLandingTemplates } from './hooks/useLandingTemplates';
import { usePermissions } from './hooks/usePermissions';
import { Customer, Team, TeamMember, CustomerStatus, LandingTemplate } from './types';

const App: React.FC = () => {
  return (
    <AuthProvider>
      <Router>
        <AppContent />
      </Router>
    </AuthProvider>
  );
};

const AppContent: React.FC = () => {
  const { user, profile, loading: authLoading, signIn, signOut } = useAuthContext();
  const location = useLocation();
  const isLandingPage = location.pathname === '/landing';

  // Landing page is public - doesn't need auth
  if (isLandingPage) {
    return <LandingPageWrapper />;
  }

  // Show loading while checking auth
  if (authLoading) {
    return <LoadingSpinner fullScreen message="인증 확인 중..." />;
  }

  // Not logged in - show login page
  if (!user) {
    return <Login onLogin={signIn} />;
  }

  // Logged in - show main app
  return <AuthenticatedApp userEmail={user.email || ''} onSignOut={signOut} profile={profile} />;
};

// Wrapper for landing page to handle async operations
const LandingPageWrapper: React.FC = () => {
  const { addCustomer } = useCustomers();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (customer: Customer): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      return await addCustomer(customer);
    } catch (err) {
      setError(err instanceof Error ? err.message : '접수 중 오류가 발생했습니다.');
      throw err;
    } finally {
      setLoading(false);
    }
  };



  return <LandingPage onSubmit={handleSubmit} />;
};

interface AuthenticatedAppProps {
  userEmail: string;
  onSignOut: () => Promise<void>;
  profile: TeamMember | null;
}

const AuthenticatedApp: React.FC<AuthenticatedAppProps> = ({ userEmail, onSignOut, profile }) => {
  const {
    customers,
    loading: customersLoading,
    error: customersError,
    updateCustomer,
    bulkDeleteCustomers,
    bulkUpdateStatus,
    bulkUpdateAssignee,
    refetch: refetchCustomers
  } = useCustomers();
  const {
    teams,
    loading: teamsLoading,
    error: teamsError,
    moveMember,
    addTeam,
    addMember,
    updateMember,
    deleteMember,
    deleteTeam,
    refetch: refetchTeams
  } = useTeams();
  const {
    templates,
    loading: templatesLoading,
    error: templatesError,
    addTemplate,
    updateTemplate,
    deleteTemplate,
  } = useLandingTemplates();

  const loading = customersLoading || teamsLoading || templatesLoading;
  const error = customersError || teamsError || templatesError;

  if (loading) {
    return <LoadingSpinner fullScreen message="데이터 불러오는 중..." />;
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <ErrorMessage
          message={error}
          onRetry={() => {
            refetchCustomers();
            refetchTeams();
          }}
        />
      </div>
    );
  }

  return (
    <AppLayout
      customers={customers}
      teams={teams}
      profile={profile}
      updateCustomer={updateCustomer}
      moveMember={moveMember}
      addTeam={addTeam}
      addMember={addMember}
      updateMember={updateMember}
      deleteMember={deleteMember}
      deleteTeam={deleteTeam}
      refreshTeams={refetchTeams}
      bulkDeleteCustomers={bulkDeleteCustomers}
      bulkUpdateStatus={bulkUpdateStatus}
      bulkUpdateAssignee={bulkUpdateAssignee}
      templates={templates}
      addTemplate={addTemplate}
      updateTemplate={updateTemplate}
      deleteTemplate={deleteTemplate}
      userEmail={userEmail}
      onSignOut={onSignOut}
    />
  );
};

interface AppLayoutProps {
  customers: Customer[];
  teams: Team[];
  profile: TeamMember | null;
  updateCustomer: (c: Customer) => Promise<void>;
  moveMember: (memberId: string, targetTeamId: string) => Promise<void>;
  addTeam: (name: string) => Promise<void>;
  addMember: (member: Omit<TeamMember, 'id'>) => Promise<TeamMember>;
  updateMember: (member: TeamMember) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;
  refreshTeams: () => Promise<void>;
  bulkDeleteCustomers: (ids: string[]) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  bulkUpdateStatus: (ids: string[], status: CustomerStatus) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  bulkUpdateAssignee: (ids: string[], teamId: string | null, memberId?: string | null) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  templates: LandingTemplate[];
  addTemplate: (template: Omit<LandingTemplate, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTemplate: (template: LandingTemplate) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  userEmail: string;
  onSignOut: () => Promise<void>;
}

const AppLayout: React.FC<AppLayoutProps> = ({
  customers, teams, profile, updateCustomer, moveMember, addTeam, addMember, updateMember, deleteMember, deleteTeam, refreshTeams, bulkDeleteCustomers, bulkUpdateStatus, bulkUpdateAssignee, templates, addTemplate, updateTemplate, deleteTemplate, userEmail, onSignOut
}) => {
  const location = useLocation();

  // 역할 기반 권한 계산
  const isAdmin = profile?.role === 'Admin';
  const isManager = profile?.role === 'Manager';
  const isStaff = profile?.role === 'Staff';
  const canAccessTeamManagement = isAdmin || isManager;
  const canAccessLandingManagement = isAdmin || isManager;
  const canAccessAdminTools = isAdmin;

  // Staff는 본인 담당 고객만 표시
  const filteredCustomers = useMemo(() => {
    if (isStaff && profile) {
      return customers.filter(c => c.assignedMemberId === profile.id);
    }
    return customers;
  }, [customers, profile, isStaff]);

  // Manager는 본인 팀만 표시
  const filteredTeams = useMemo(() => {
    if (isManager && profile) {
      return teams.filter(t => t.id === profile.teamId);
    }
    return teams;
  }, [teams, profile, isManager]);

  const handleSignOut = async () => {
    try {
      await onSignOut();
    } catch (err) {
      console.error('Sign out error:', err);
    }
  };

  // 역할에 따른 배지 스타일
  const getRoleBadgeStyle = () => {
    switch (profile?.role) {
      case 'Admin':
        return 'bg-red-50 border-red-200 text-red-700';
      case 'Manager':
        return 'bg-indigo-50 border-indigo-200 text-indigo-700';
      case 'Staff':
        return 'bg-gray-100 border-gray-300 text-gray-600';
      default:
        return 'bg-gray-100 border-gray-300 text-gray-600';
    }
  };

  const getRoleLabel = () => {
    switch (profile?.role) {
      case 'Admin':
        return '관리자';
      case 'Manager':
        return '실장/팀장';
      case 'Staff':
        return '팀원';
      default:
        return '게스트';
    }
  };

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      {/* Header / Menu Bar */}
      <header className="bg-white border-b border-gray-200 h-16 flex items-center justify-between px-6 sticky top-0 z-50">
        <div className="flex items-center gap-8">
          <Link to="/" className="text-xl font-bold text-primary flex items-center gap-2">
            <Database className="w-6 h-6" />
            LoanPro CRM
          </Link>

          <nav className="flex items-center gap-1">
            <NavLink to="/" icon={<LayoutDashboard size={18} />} label="대시보드" active={location.pathname === '/'} />
            <NavLink to="/customers" icon={<Users size={18} />} label="고객관리" active={location.pathname === '/customers'} />
            {canAccessLandingManagement && (
              <NavLink to="/landing-mgmt" icon={<Link2 size={18} />} label="랜딩관리" active={location.pathname === '/landing-mgmt'} />
            )}
            {canAccessTeamManagement && (
              <NavLink to="/team" icon={<Settings size={18} />} label="팀원관리" active={location.pathname === '/team'} />
            )}
            {canAccessAdminTools && (
              <NavLink to="/admin" icon={<Database size={18} />} label="관리자" active={location.pathname === '/admin'} />
            )}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <span className={`px-3 py-1 rounded text-xs font-semibold border ${getRoleBadgeStyle()}`}>
            {getRoleLabel()}
            {profile?.name && ` - ${profile.name}`}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">{userEmail}</span>
            <button
              onClick={handleSignOut}
              className="p-2 hover:bg-gray-100 rounded-full text-gray-600 hover:text-red-600 transition-colors"
              title="로그아웃"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 overflow-hidden px-6 py-4 relative">
        <Routes>
          <Route path="/" element={<Dashboard customers={filteredCustomers} profile={profile} />} />
          <Route path="/customers" element={
            <CustomerList
              customers={filteredCustomers}
              teams={teams}
              profile={profile}
              onUpdate={updateCustomer}
              onBulkDelete={bulkDeleteCustomers}
              onBulkUpdateStatus={bulkUpdateStatus}
              onBulkUpdateAssignee={bulkUpdateAssignee}
            />
          } />
          <Route path="/landing-mgmt" element={
            canAccessLandingManagement ? (
              <LandingManagement
                teams={teams}
                customers={customers}
                templates={templates}
                onAddTemplate={addTemplate}
                onUpdateTemplate={updateTemplate}
                onDeleteTemplate={deleteTemplate}
              />
            ) : <Navigate to="/" />
          } />
          <Route path="/team" element={
            canAccessTeamManagement ? (
              <TeamManagement
                teams={filteredTeams}
                profile={profile}
                moveMember={moveMember}
                addTeam={addTeam}
                addMember={addMember}
                updateMember={updateMember}
                deleteMember={deleteMember}
                deleteTeam={deleteTeam}
                refreshTeams={refreshTeams}
              />
            ) : <Navigate to="/" />
          } />
          <Route path="/admin" element={canAccessAdminTools ? <AdminTools customers={customers} /> : <Navigate to="/" />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
};

const NavLink = ({ to, icon, label, active }: { to: string; icon: React.ReactNode; label: string; active: boolean }) => (
  <Link
    to={to}
    className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors text-sm font-medium ${active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
      }`}
  >
    {icon}
    {label}
  </Link>
);

export default App;
