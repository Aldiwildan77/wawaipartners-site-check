import { Outlet } from 'react-router-dom';
import { Sidebar } from '../../components/admin/Sidebar';

export function AdminLayout() {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 w-full lg:w-auto overflow-x-hidden">
        {/* Add top padding on mobile to account for fixed header */}
        <div className="p-4 lg:p-8 pt-20 lg:pt-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
