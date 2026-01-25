import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X, LayoutDashboard, Users, Link2, Settings, Database, LogOut, ChevronRight, Monitor } from 'lucide-react';
import { TeamMember, SiteBranding } from '../types';
import { useModalBackButton } from '../hooks/useModalBackButton';

interface MobileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  profile: TeamMember | null;
  branding: SiteBranding;
  canAccessLandingManagement: boolean;
  canAccessTeamManagement: boolean;
  canAccessAdminTools: boolean;
  onSignOut: () => Promise<void>;
}

const MobileDrawer: React.FC<MobileDrawerProps> = ({
  isOpen,
  onClose,
  profile,
  branding,
  canAccessLandingManagement,
  canAccessTeamManagement,
  canAccessAdminTools,
  onSignOut,
}) => {
  const location = useLocation();

  // 모바일 뒤로가기 버튼으로 드로어 닫기
  useModalBackButton({
    isOpen,
    onClose,
    modalId: 'mobile-drawer',
  });

  // Close on route change
  useEffect(() => {
    if (isOpen) onClose();
  }, [location.pathname]);

  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  const getRoleLabel = () => {
    switch (profile?.role) {
      case 'Admin': return '관리자';
      case 'Manager': return '실장/팀장';
      case 'Staff': return '팀원';
      default: return '게스트';
    }
  };

  const getRoleBgColor = () => {
    switch (profile?.role) {
      case 'Admin': return 'bg-rose-500';
      case 'Manager': return 'bg-indigo-600';
      default: return 'bg-slate-500';
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className={`
          fixed inset-0 bg-black/50 z-[55] md:hidden
          transition-opacity duration-300
          ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}
        `}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-[60] w-72 max-w-[85vw] bg-white shadow-2xl
          transform transition-transform duration-300 ease-out md:hidden
          flex flex-col
          ${isOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
        aria-label="Mobile navigation"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-slate-100">
          <Link to="/" className="flex items-center gap-2" onClick={onClose}>
            {branding.logoUrl ? (
              <img src={branding.logoUrl} alt="Logo" className="h-7 w-auto" />
            ) : (
              <div className="bg-primary/10 p-1.5 rounded-lg text-primary">
                <Database size={18} />
              </div>
            )}
            <span className="text-lg font-bold text-slate-900">
              {branding.siteName || 'LoanPro'}
            </span>
          </Link>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg"
            aria-label="메뉴 닫기"
          >
            <X size={20} />
          </button>
        </div>

        {/* User Profile */}
        <div className="px-4 py-4 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${getRoleBgColor()}`}>
              {profile?.name?.charAt(0) || 'U'}
            </div>
            <div>
              <p className="font-semibold text-slate-800">{profile?.name || 'Unknown'}</p>
              <p className="text-xs text-slate-500">{getRoleLabel()}</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-4 px-3">
          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-2">
            메뉴
          </div>

          <DrawerNavItem
            to="/"
            icon={<LayoutDashboard size={20} />}
            label="대시보드"
            active={location.pathname === '/'}
            onClick={onClose}
          />
          <DrawerNavItem
            to="/customers"
            icon={<Users size={20} />}
            label="고객관리"
            active={location.pathname === '/customers'}
            onClick={onClose}
          />

          {(canAccessLandingManagement || canAccessTeamManagement || canAccessAdminTools) && (
            <>
              <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 mt-6 mb-2">
                관리
              </div>

              {canAccessLandingManagement && (
                <DrawerNavItem
                  to="/landing-mgmt"
                  icon={<Link2 size={20} />}
                  label="랜딩관리"
                  active={location.pathname === '/landing-mgmt'}
                  onClick={onClose}
                />
              )}
              {canAccessTeamManagement && (
                <DrawerNavItem
                  to="/team"
                  icon={<Settings size={20} />}
                  label="팀원관리"
                  active={location.pathname === '/team'}
                  badge="데스크톱 권장"
                  onClick={onClose}
                />
              )}
              {canAccessAdminTools && (
                <DrawerNavItem
                  to="/admin"
                  icon={<Database size={20} />}
                  label="관리자"
                  active={location.pathname === '/admin'}
                  badge="데스크톱 권장"
                  onClick={onClose}
                />
              )}
            </>
          )}
        </nav>

        {/* Footer - Logout */}
        <div className="p-4 border-t border-slate-100">
          <button
            onClick={async () => {
              onClose();
              await onSignOut();
            }}
            className="w-full flex items-center gap-3 px-4 py-3 text-slate-600 hover:bg-red-50 hover:text-red-600 rounded-lg transition-colors"
          >
            <LogOut size={20} />
            <span className="font-medium">로그아웃</span>
          </button>
        </div>
      </aside>
    </>
  );
};

interface DrawerNavItemProps {
  to: string;
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick?: () => void;
  badge?: string;
}

const DrawerNavItem: React.FC<DrawerNavItemProps> = ({
  to,
  icon,
  label,
  active,
  onClick,
  badge
}) => (
  <Link
    to={to}
    onClick={onClick}
    className={`
      flex items-center gap-3 px-4 py-3 rounded-xl mb-1
      transition-all duration-200
      ${active
        ? 'bg-primary text-white shadow-lg shadow-primary/30'
        : 'text-slate-600 hover:bg-slate-100 active:bg-slate-200'
      }
    `}
  >
    <span className={active ? 'text-white' : 'text-slate-400'}>{icon}</span>
    <span className="font-medium flex-1">{label}</span>
    {badge && (
      <span className={`text-[9px] px-1.5 py-0.5 rounded ${active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-400'}`}>
        {badge}
      </span>
    )}
    {active && <ChevronRight size={16} className="text-white/60" />}
  </Link>
);

export default MobileDrawer;
