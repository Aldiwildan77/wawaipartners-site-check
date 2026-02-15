import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

interface SidebarItem {
  name: string;
  path: string;
  icon: string;
}

const sidebarItems: SidebarItem[] = [
  {
    name: 'Submissions',
    path: '/admin',
    icon: '📋',
  },
  {
    name: 'Emails',
    path: '/admin/emails',
    icon: '📧',
  },
];

export function Sidebar() {
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isActive = (path: string) => {
    if (path === '/admin') {
      return location.pathname === '/admin' || location.pathname === '/admin/';
    }
    return location.pathname.startsWith(path);
  };

  const handleLogout = async () => {
    const token = localStorage.getItem('adminToken');
    if (token) {
      try {
        await fetch('/api/admin/logout', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
      } catch (err) {
        console.error('Logout error:', err);
      }
    }

    localStorage.removeItem('adminToken');
    navigate('/admin/login');
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      {/* Mobile Menu Button */}
      <div className='lg:hidden fixed top-0 left-0 right-0 z-40 bg-surface border-b border-border px-4 py-3 flex items-center justify-between'>
        <h1 className='text-lg font-bold text-text-primary'>Admin</h1>
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className='p-2 rounded-lg hover:bg-background transition-colors'
          aria-label='Toggle menu'
        >
          <svg
            className='w-6 h-6 text-text-primary'
            fill='none'
            stroke='currentColor'
            viewBox='0 0 24 24'
          >
            {isMobileMenuOpen ? (
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M6 18L18 6M6 6l12 12'
              />
            ) : (
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M4 6h16M4 12h16M4 18h16'
              />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div
          className='lg:hidden fixed inset-0 bg-black/50 z-40 backdrop-blur-sm'
          onClick={closeMobileMenu}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:static inset-y-0 left-0 z-50
          w-64 bg-surface border-r border-border
          flex flex-col
          transform transition-transform duration-300 ease-in-out
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
          lg:min-h-screen
        `}
      >
        {/* Scrollable Content */}
        <div className='flex-1 overflow-y-auto'>
          <div className='p-6'>
            <h1 className='text-xl font-bold text-text-primary mb-6'>
              Admin Dashboard
            </h1>
            <nav className='space-y-1'>
              {sidebarItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={closeMobileMenu}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg transition-colors text-sm ${
                    isActive(item.path)
                      ? 'bg-primary text-white'
                      : 'text-text-secondary hover:bg-primary-subtle hover:text-primary'
                  }`}
                >
                  <span className='text-base'>{item.icon}</span>
                  <span className='font-medium'>{item.name}</span>
                </Link>
              ))}
            </nav>
          </div>
        </div>

        {/* Logout Button - Always Visible at Bottom */}
        <div className='p-6 border-t border-border bg-surface'>
          <button
            onClick={handleLogout}
            className='w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-text-secondary transition-colors cursor-pointer hover:text-blue-300'
          >
            <span className='font-medium'>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}
