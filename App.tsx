import React, { useState } from 'react';
import { HashRouter as Router, Routes, Route, Link, useLocation, Navigate } from 'react-router-dom';
import { LayoutDashboard, Users, Settings, Database, LogOut } from 'lucide-react';
import Dashboard from './components/Dashboard';
import CustomerList from './components/CustomerList';
import TeamManagement from './components/TeamManagement';
import AdminTools from './components/AdminTools';
import LandingPage from './components/LandingPage';
import Login from './components/Login';
import LoadingSpinner from './components/ui/LoadingSpinner';
import ErrorMessage from './components/ui/ErrorMessage';
import { AuthProvider, useAuthContext } from './context/AuthContext';
import { useCustomers } from './hooks/useCustomers';
import { useTeams } from './hooks/useTeams';
import { Customer, Team, TeamMember, CustomerStatus } from './types';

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
  const { user, loading: authLoading, signIn, signOut } = useAuthContext();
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
  return <AuthenticatedApp userEmail={user.email || ''} onSignOut={signOut} />;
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

  if (loading) {
    return <LoadingSpinner fullScreen message="접수 처리 중..." />;
  }

  return <LandingPage onSubmit={handleSubmit} />;
};

interface AuthenticatedAppProps {
  userEmail: string;
  onSignOut: () => Promise<void>;
}

const AuthenticatedApp: React.FC<AuthenticatedAppProps> = ({ userEmail, onSignOut }) => {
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
    deleteMember,
    deleteTeam,
    refetch: refetchTeams
  } = useTeams();
  const [isAdmin, setIsAdmin] = useState(true);

  const loading = customersLoading || teamsLoading;
  const error = customersError || teamsError;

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
      isAdmin={isAdmin}
      toggleAdmin={() => setIsAdmin(!isAdmin)}
      updateCustomer={updateCustomer}
      moveMember={moveMember}
      addTeam={addTeam}
      addMember={addMember}
      deleteMember={deleteMember}
      deleteTeam={deleteTeam}
      bulkDeleteCustomers={bulkDeleteCustomers}
      bulkUpdateStatus={bulkUpdateStatus}
      bulkUpdateAssignee={bulkUpdateAssignee}
      userEmail={userEmail}
      onSignOut={onSignOut}
    />
  );
};

interface AppLayoutProps {
  customers: Customer[];
  teams: Team[];
  isAdmin: boolean;
  toggleAdmin: () => void;
  updateCustomer: (c: Customer) => Promise<void>;
  moveMember: (memberId: string, targetTeamId: string) => Promise<void>;
  addTeam: (name: string) => Promise<void>;
  addMember: (member: Omit<TeamMember, 'id'>) => Promise<void>;
  deleteMember: (memberId: string) => Promise<void>;
  deleteTeam: (teamId: string) => Promise<void>;
  bulkDeleteCustomers: (ids: string[]) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  bulkUpdateStatus: (ids: string[], status: CustomerStatus) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  bulkUpdateAssignee: (ids: string[], teamId: string | null, memberId?: string | null) => Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }>;
  userEmail: string;
  onSignOut: () => Promise<void>;
}

const AppLayout: React.FC<AppLayoutProps> = ({
  customers, teams, isAdmin, toggleAdmin, updateCustomer, moveMember, addTeam, addMember, deleteMember, deleteTeam, bulkDeleteCustomers, bulkUpdateStatus, bulkUpdateAssignee, userEmail, onSignOut
}) => {
  const location = useLocation();

  const handleSignOut = async () => {
    try {
      await onSignOut();
    } catch (err) {
      console.error('Sign out error:', err);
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
            <NavLink to="/team" icon={<Settings size={18} />} label="팀원관리" active={location.pathname === '/team'} />
            {isAdmin && (
              <NavLink to="/admin" icon={<Database size={18} />} label="관리자" active={location.pathname === '/admin'} />
            )}
          </nav>
        </div>

        <div className="flex items-center gap-4">
          <Link to="/landing" target="_blank" className="text-sm text-blue-600 hover:underline">
            랜딩페이지(테스트)
          </Link>
          <button
            onClick={toggleAdmin}
            className={`px-3 py-1 rounded text-xs font-semibold border ${isAdmin ? 'bg-red-50 border-red-200 text-red-700' : 'bg-gray-100 border-gray-300 text-gray-600'}`}
          >
            {isAdmin ? 'ADMIN MODE' : 'USER MODE'}
          </button>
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
      <main className="flex-1 overflow-hidden p-0 relative">
        <Routes>
          <Route path="/" element={<Dashboard customers={customers} />} />
          <Route path="/customers" element={
            <CustomerList
              customers={customers}
              teams={teams}
              onUpdate={updateCustomer}
              onBulkDelete={bulkDeleteCustomers}
              onBulkUpdateStatus={bulkUpdateStatus}
              onBulkUpdateAssignee={bulkUpdateAssignee}
            />
          } />
          <Route path="/team" element={
            <TeamManagement
              teams={teams}
              moveMember={moveMember}
              addTeam={addTeam}
              addMember={addMember}
              deleteMember={deleteMember}
              deleteTeam={deleteTeam}
              isAdmin={isAdmin}
            />
          } />
          <Route path="/admin" element={isAdmin ? <AdminTools customers={customers} /> : <Navigate to="/" />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
};

const NavLink = ({ to, icon, label, active }: { to: string; icon: React.ReactNode; label: string; active: boolean }) => (
  <Link
    to={to}
    className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors text-sm font-medium ${
      active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-100'
    }`}
  >
    {icon}
    {label}
  </Link>
);

export default App;
