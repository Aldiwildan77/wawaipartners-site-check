import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../../components/admin/Sidebar';
import { startTokenRefresh } from '../../utils/auth';

export function AdminLayout() {
  const [isCollapsed, setIsCollapsed] = useState(
    () => localStorage.getItem('sidebar-collapsed') === 'true',
  );

  useEffect(() => {
    // Start automatic token refresh when admin layout mounts
    const cleanup = startTokenRefresh();

    // Cleanup interval when component unmounts
    return cleanup;
  }, []);

  const handleToggle = () => {
    const next = !isCollapsed;
    setIsCollapsed(next);
    localStorage.setItem('sidebar-collapsed', String(next));
  };

  return (
    <div className="flex min-h-screen bg-background">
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
