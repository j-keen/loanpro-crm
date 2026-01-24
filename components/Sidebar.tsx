import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Users, Settings, Database, LogOut, Link2, ChevronRight } from 'lucide-react';
import { TeamMember, SiteBranding } from '../types';

interface SidebarProps {
  branding: SiteBranding;
  profile: TeamMember | null;
  onSignOut: () => Promise<void>;
  canAccessLandingManagement: boolean;
  canAccessTeamManagement: boolean;
  canAccessAdminTools: boolean;
  previewBranding?: SiteBranding; // 프리뷰용 (우선순위 높음)
}

const Sidebar: React.FC<SidebarProps> = ({
  branding: propBranding,
  profile,
  onSignOut,
  canAccessLandingManagement,
  canAccessTeamManagement,
  canAccessAdminTools,
  previewBranding
}) => {
  const location = useLocation();
  const branding = previewBranding || propBranding;

  const getRoleLabel = () => {
    switch (profile?.role) {
      case 'Admin': return '관리자';
      case 'Manager': return '매니저';
      case 'Staff': return '팀원';
      default: return '게스트';
    }
  };

  return (
    <aside className="w-64 bg-surface border-r border-slate-200 h-screen flex flex-col fixed left-0 top-0 z-50 shadow-sm transition-all duration-300">
      {/* Logo Area */}
      <div className="h-20 flex items-center px-6 border-b border-slate-100">
        <Link to="/" className="flex items-center gap-3 text-primary-dark font-bold text-xl hover:opacity-80 transition-opacity">
          {branding.logoUrl ? (
            <img src={branding.logoUrl} alt="Logo" className="h-8 w-8 object-contain" />
          ) : (
            <div className="bg-primary/10 p-2 rounded-lg text-primary">
              <Database size={20} />
            </div>
          )}
          <span className="tracking-tight">{branding.siteName || 'LoanPro'}</span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-6 px-3 space-y-1 custom-scrollbar">
        <div className="px-3 mb-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
          Menu
        </div>

        <NavItem
          to="/"
          icon={<LayoutDashboard size={20} />}
          label="대시보드"
          active={location.pathname === '/'}
        />
        <NavItem
          to="/customers"
          icon={<Users size={20} />}
          label="고객관리"
          active={location.pathname === '/customers'}
        />

        {(canAccessLandingManagement || canAccessTeamManagement || canAccessAdminTools) && (
          <div className="px-3 mt-8 mb-2 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Admin
          </div>
        )}

        {canAccessLandingManagement && (
          <NavItem
            to="/landing-mgmt"
            icon={<Link2 size={20} />}
            label="랜딩관리"
            active={location.pathname === '/landing-mgmt'}
          />
        )}
        {canAccessTeamManagement && (
          <NavItem
            to="/team"
            icon={<Settings size={20} />}
            label="팀원관리"
            active={location.pathname === '/team'}
          />
        )}
        {canAccessAdminTools && (
          <NavItem
            to="/admin"
            icon={<Database size={20} />}
            label="관리자"
            active={location.pathname === '/admin'}
          />
        )}
      </nav>

      {/* Profile Section */}
      <div className="p-4 border-t border-slate-100">
        <div className="bg-slate-50 rounded-xl p-3 flex items-center justify-between border border-slate-200/50">
          <div className="flex items-center gap-3 overflow-hidden">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shadow-sm ${profile?.role === 'Admin' ? 'bg-danger' :
              profile?.role === 'Manager' ? 'bg-primary' : 'bg-secondary'
              }`}>
              {profile?.name?.charAt(0) || 'U'}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-bold text-slate-800 truncate">{profile?.name}</span>
              <span className="text-xs text-slate-500 truncate">{getRoleLabel()}</span>
            </div>
          </div>
          <button
            onClick={onSignOut}
            className="p-2 text-slate-400 hover:text-danger hover:bg-red-50 rounded-lg transition-colors"
            title="로그아웃"
          >
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </aside>
  );
};

const NavItem = ({ to, icon, label, active }: { to: string; icon: React.ReactNode; label: string; active: boolean }) => (
  <Link
    to={to}
    className={`group flex items-center justify-between px-3 py-3 rounded-xl transition-all duration-200 ${active
      ? 'bg-primary text-white shadow-lg shadow-primary/30'
      : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
      }`}
  >
    <div className="flex items-center gap-3">
      <span className={active ? 'text-white' : 'text-slate-400 group-hover:text-slate-600'}>
        {icon}
      </span>
      <span className="font-medium text-[15px]">{label}</span>
    </div>
    {active && <ChevronRight size={16} className="text-white/80" />}
  </Link>
);

export default Sidebar;
