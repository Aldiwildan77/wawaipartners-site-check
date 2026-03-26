import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../../components/admin/Sidebar';
import { refreshAdminToken, startTokenRefresh } from '../../utils/auth';
import { adminPath } from '../../config/domains';

export function AdminLayout() {
  const [authChecked, setAuthChecked] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(
    () => localStorage.getItem('sidebar-collapsed') === 'true',
  );

  useEffect(() => {
    let cleanup: (() => void) | undefined;

    refreshAdminToken().then((ok) => {
      if (!ok) {
        window.location.href = adminPath('/login');
        return;
      }
      setAuthChecked(true);
      cleanup = startTokenRefresh();
    });

    return () => cleanup?.();
  }, []);

  const handleToggle = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    localStorage.setItem('sidebar-collapsed', String(next));
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <span className="w-8 h-8 border-2 border-border border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-background" style={{ fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <Sidebar isCollapsed={isCollapsed} onToggle={handleToggle} />
      <main className="flex-1 w-full lg:w-auto overflow-x-hidden">
        {/* Add top padding on mobile to account for fixed header */}
        <div className="p-4 lg:p-8 pt-20 lg:pt-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
