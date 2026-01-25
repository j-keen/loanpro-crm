import React, { useState, useMemo, useEffect } from 'react';
import { HashRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { LayoutDashboard, Users, Settings, Database, LogOut, Link2, Menu } from 'lucide-react';
import MobileDrawer from './components/MobileDrawer';
import Dashboard from './components/Dashboard';
import CustomerList from './components/CustomerList';
import TeamManagement from './components/TeamManagement';
import AdminTools from './components/AdminTools';
import LandingPage from './components/LandingPage';
import LandingManagement from './components/LandingManagement';
import Login from './components/Login';
import LoadingSpinner from './components/ui/LoadingSpinner';
import ErrorMessage from './components/ui/ErrorMessage';
import Sidebar from './components/Sidebar';
import NotificationCenter from './components/NotificationCenter';
import { AuthProvider, useAuthContext } from './context/AuthContext';
import { useCustomers } from './hooks/useCustomers';
import { useTeams } from './hooks/useTeams';
import { useLandingTemplates } from './hooks/useLandingTemplates';
import { usePermissions } from './hooks/usePermissions';
import { useGlobalSettings } from './hooks/useGlobalSettings';
import { Customer, Team, TeamMember, CustomerStatus, LandingTemplate, SiteBranding } from './types';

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
  const {
    branding,
    loading: brandingLoading,
  } = useGlobalSettings();

  const loading = customersLoading || teamsLoading || templatesLoading || brandingLoading;
  const error = customersError || teamsError || templatesError;

  // Backup polling every 15 minutes (Realtime이 주요 동기화 수단, 이건 백업용)
  useEffect(() => {
    const interval = setInterval(() => {
      console.log('[App] Backup polling triggered');
      refetchCustomers();
      refetchTeams();
    }, 15 * 60 * 1000);
    return () => clearInterval(interval);
  }, [refetchCustomers, refetchTeams]);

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
      refreshCustomers={refetchCustomers}
      bulkDeleteCustomers={bulkDeleteCustomers}
      bulkUpdateStatus={bulkUpdateStatus}
      bulkUpdateAssignee={bulkUpdateAssignee}
      templates={templates}
      addTemplate={addTemplate}
      updateTemplate={updateTemplate}
      deleteTemplate={deleteTemplate}
      userEmail={userEmail}
      onSignOut={onSignOut}
      branding={branding}
    />
  );
};

interface AppLayoutProps {
  customers: Customer[];
  teams: Team[];
  profile: TeamMember | null;
  updateCustomer: (c: Customer, historyLog?: { action: string, detail: string, agentName: string }) => Promise<void>;
  moveMember: (memberId: string, targetTeamId: string) => Promise<void>;
  addTeam: (name: string) => Promise<void>;
  addMember: (member: Omit<TeamMember, 'id'>) => Promise<TeamMember>;
  updateMember: (member: TeamMember) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;
  refreshTeams: () => Promise<void>;
  refreshCustomers: () => Promise<void>;
  bulkDeleteCustomers: (ids: string[]) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  bulkUpdateStatus: (ids: string[], status: CustomerStatus) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  bulkUpdateAssignee: (ids: string[], teamId: string | null, memberId?: string | null) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  templates: LandingTemplate[];
  addTemplate: (template: Omit<LandingTemplate, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateTemplate: (template: LandingTemplate) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  userEmail: string;
  onSignOut: () => Promise<void>;
  branding: SiteBranding;
}

const AppLayout: React.FC<AppLayoutProps> = ({
  customers, teams, profile, updateCustomer, moveMember, addTeam, addMember, updateMember, deleteMember, deleteTeam, refreshTeams, refreshCustomers, bulkDeleteCustomers, bulkUpdateStatus, bulkUpdateAssignee, templates, addTemplate, updateTemplate, deleteTemplate, userEmail, onSignOut, branding
}) => {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // 동적 브라우저 탭 제목 설정
  useEffect(() => {
    document.title = branding.pageTitle || 'LoanPro CRM';
  }, [branding.pageTitle]);

  // 동적 파비콘 설정
  useEffect(() => {
    if (branding.faviconUrl) {
      let link = document.querySelector("link[rel='icon']") as HTMLLinkElement;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = branding.faviconUrl;
    }
  }, [branding.faviconUrl]);

  // 역할 기반 권한 계산
  const isAdmin = profile?.role === 'Admin';
  const isManager = profile?.role === 'Manager';
  const isStaff = profile?.role === 'Staff';
  const canAccessTeamManagement = isAdmin || isManager;
  const canAccessLandingManagement = isAdmin || isManager;
  const canAccessAdminTools = isAdmin;

  // 역할별 고객 필터링: Staff는 본인 담당, Manager는 자기 팀, Admin은 전체
  const filteredCustomers = useMemo(() => {
    if (isStaff && profile) {
      return customers.filter(c => c.assignedMemberId === profile.id);
    }
    if (isManager && profile) {
      return customers.filter(c => c.assignedTeamId === profile.teamId);
    }
    return customers;  // Admin만 전체
  }, [customers, profile, isStaff, isManager]);

  // Manager는 본인 팀만 표시
  const filteredTeams = useMemo(() => {
    if (isManager && profile) {
      return teams.filter(t => t.id === profile.teamId);
    }
    return teams;
  }, [teams, profile, isManager]);

  // Manager는 본인 팀 랜딩 템플릿만 표시
  const filteredTemplates = useMemo(() => {
    if (isManager && profile) {
      return templates.filter(t => t.teamId === profile.teamId);
    }
    return templates;  // Admin만 전체
  }, [templates, profile, isManager]);

  // 전체 팀원 목록 (Dashboard의 직급 전환 드롭다운용)
  const allMembers = useMemo(() => {
    return teams.flatMap(t => t.members);
  }, [teams]);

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
    <div className="flex flex-col h-screen bg-slate-50 font-sans">
      {/* Modern Topbar */}
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/60 sticky top-0 z-40 h-14 md:h-16 shadow-[0_2px_4px_-1px_rgba(0,0,0,0.02)]">
        <div className="max-w-[1920px] mx-auto px-3 sm:px-4 md:px-6 lg:px-8 h-full flex items-center justify-between">
          <div className="flex items-center gap-2 md:gap-8">
            {/* Hamburger Menu - Mobile Only */}
            <button
              onClick={() => setIsMobileMenuOpen(true)}
              className="p-2 -ml-1 text-slate-600 hover:bg-slate-100 rounded-lg md:hidden"
              aria-label="메뉴 열기"
            >
              <Menu size={22} />
            </button>

            <Link to="/" className="flex items-center gap-2 group">
              {branding.logoUrl ? (
                <img src={branding.logoUrl} alt="Logo" className="h-7 md:h-8 w-auto object-contain transition-transform group-hover:scale-105" />
              ) : (
                <div className="bg-primary/10 p-1.5 md:p-2 rounded-lg text-primary transition-colors group-hover:bg-primary/20">
                  <Database size={18} className="md:hidden" />
                  <Database size={20} className="hidden md:block" />
                </div>
              )}
              <span className="text-lg md:text-xl font-bold text-slate-900 tracking-tight hidden sm:inline">{branding.siteName || 'LoanPro'}</span>
            </Link>

            <nav className="hidden md:flex items-center gap-1">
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

          <div className="flex items-center gap-2 md:gap-4">
            {/* 알림 센터 */}
            <NotificationCenter memberId={profile?.id || null} />

            <div className="hidden sm:flex items-center gap-2 md:gap-3 pl-2 md:pl-4 border-l border-slate-200">
              <div className={`w-7 h-7 md:w-8 md:h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-sm ring-2 ring-white ${profile?.role === 'Admin' ? 'bg-rose-500' :
                profile?.role === 'Manager' ? 'bg-indigo-600' : 'bg-slate-500'
                }`}>
                {profile?.name?.charAt(0) || 'U'}
              </div>
              <div className="hidden lg:flex flex-col">
                <span className="text-sm font-semibold text-slate-800 leading-none">{profile?.name}</span>
                <span className="text-[10px] text-slate-500 font-medium mt-0.5">{getRoleLabel()}</span>
              </div>
            </div>
            <button
              onClick={handleSignOut}
              className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-full transition-all duration-200"
              title="로그아웃"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      <MobileDrawer
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        profile={profile}
        branding={branding}
        canAccessLandingManagement={canAccessLandingManagement}
        canAccessTeamManagement={canAccessTeamManagement}
        canAccessAdminTools={canAccessAdminTools}
        onSignOut={handleSignOut}
      />

      {/* Main Content Area */}
      <main className="flex-1 overflow-auto relative">
        <div className="h-full max-w-[1920px] mx-auto">
          <Routes>
            <Route path="/" element={<Dashboard customers={filteredCustomers} profile={profile} teams={teams} members={allMembers} onRefetch={refreshCustomers} />} />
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
                  teams={filteredTeams}
                  customers={filteredCustomers}
                  templates={filteredTemplates}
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
            <Route path="/admin" element={canAccessAdminTools ? <AdminTools customers={customers} userId={profile?.id} /> : <Navigate to="/" />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </div>
      </main>
    </div>
  );
};

const NavLink = ({ to, icon, label, active }: { to: string; icon: React.ReactNode; label: string; active: boolean }) => (
  <Link
    to={to}
    className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-200 text-sm font-medium ${active
      ? 'bg-primary text-white shadow-md shadow-primary/20'
      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900 line-clamp-1'
      }`}
  >
    {icon}
    <span>{label}</span>
  </Link>
);

export default App;
