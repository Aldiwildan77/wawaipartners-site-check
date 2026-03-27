import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { adminPath } from '../../config/domains';

interface SidebarItem {
  name: string;
  rel: string;
  icon: string;
}

interface SidebarProps {
  isCollapsed: boolean;
  onToggle: () => void;
}

const sidebarItems: SidebarItem[] = [
  { name: 'Submissions', rel: '/', icon: '📋' },
  { name: 'Emails', rel: '/emails', icon: '📧' },
  // { name: 'AI Usage', rel: '/ai-usage', icon: '🤖' },
  { name: 'Queues', rel: '/queues', icon: '⚙️' },
  { name: 'URL Lists', rel: '/url-lists', icon: '🔒' },
  { name: 'Authenticator', rel: '/totp-setup', icon: '🔑' },
];

export function Sidebar({ isCollapsed, onToggle }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isActive = (rel: string) => {
    const full = adminPath(rel);
    if (rel === '/')
      return location.pathname === full || location.pathname === full + '/';
    return location.pathname.startsWith(full);
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch (err) {
      console.error('Logout error:', err);
    }
    navigate(adminPath('/login'));
  };

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  return (
    <>
      {/* Mobile top bar */}
      <div className='lg:hidden fixed top-0 left-0 right-0 z-40 bg-background border-b border-border px-4 h-14 flex items-center justify-between'>
        <div className='flex items-center gap-2.5'>
          {/* <div className='w-7 h-7 rounded-lg bg-primary flex items-center justify-center'>
            <svg className='w-4 h-4 text-white' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
              <path strokeLinecap='round' strokeLinejoin='round' strokeWidth={2} d='M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' />
            </svg>
          </div> */}
          <span className='text-sm font-semibold text-text-primary'>Admin</span>
        </div>
        <button
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className='p-2 rounded-lg hover:bg-background transition-colors text-text-primary'
          aria-label='Toggle menu'
        >
          <svg
            className='w-5 h-5'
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

      {/* Mobile overlay */}
      {isMobileMenuOpen && (
        <div
          className='lg:hidden fixed inset-0 bg-black/40 z-40 backdrop-blur-sm'
          onClick={closeMobileMenu}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`
          fixed lg:sticky lg:top-0 inset-y-0 left-0 z-50
          w-64 ${isCollapsed ? 'lg:w-16' : 'lg:w-64'}
          h-screen
          bg-background border-r border-border
          flex flex-col
          transition-all duration-300 ease-in-out
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        {/* Header */}
        <div
          className={`h-14 flex items-center px-4 border-b border-border shrink-0 ${isCollapsed ? 'lg:justify-center' : 'justify-between'}`}
        >
          {!isCollapsed && (
            <div className='flex items-center gap-2.5 overflow-hidden'>
              <div className='w-7 h-7 rounded-lg bg-primary flex items-center justify-center shrink-0'>
                <svg
                  className='w-4 h-4 text-white'
                  fill='none'
                  stroke='currentColor'
                  viewBox='0 0 24 24'
                >
                  <path
                    strokeLinecap='round'
                    strokeLinejoin='round'
                    strokeWidth={2}
                    d='M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z'
                  />
                </svg>
              </div>
              <span className='text-sm font-semibold text-text-primary truncate'>
                Admin
              </span>
            </div>
          )}

          {/* Desktop toggle — only visible on lg+ */}
          <button
            onClick={onToggle}
            className='hidden lg:flex items-center justify-center w-7 h-7 rounded-lg text-text-primary hover:bg-background hover:text-text-primary transition-colors shrink-0'
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg
              className='w-4 h-4'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              {isCollapsed ? (
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M9 5l7 7-7 7'
                />
              ) : (
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M15 19l-7-7 7-7'
                />
              )}
            </svg>
          </button>
        </div>

        {/* Nav */}
        <nav className='flex-1 px-3 py-4 space-y-0.5'>
          {sidebarItems.map((item) => {
            const active = isActive(item.rel);
            return (
              <div key={item.rel} className='relative group'>
                <Link
                  to={adminPath(item.rel)}
                  onClick={closeMobileMenu}
                  className={`
                    flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                    transition-all duration-150
                    ${
                      active
                        ? 'bg-primary text-white shadow-sm'
                        : 'text-text-primary hover:bg-background hover:text-text-primary'
                    }
                    ${isCollapsed ? 'lg:justify-center lg:px-2' : ''}
                  `}
                >
                  <span
                    className={`text-base shrink-0 transition-transform duration-150 ${!active ? 'group-hover:scale-110' : ''}`}
                  >
                    {item.icon}
                  </span>
                  <span
                    className={`truncate ${isCollapsed ? 'lg:hidden' : ''}`}
                  >
                    {item.name}
                  </span>
                </Link>

                {/* Tooltip — only in collapsed desktop mode */}
                <div
                  className={`
                  pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50
                  px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap
                  bg-gray-900 text-white
                  opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0
                  transition-all duration-150
                  ${isCollapsed ? 'hidden lg:block' : 'hidden'}
                `}
                >
                  {item.name}
                  <div className='absolute right-full top-1/2 -translate-y-1/2 w-0 h-0 border-[5px] border-transparent border-r-gray-900' />
                </div>
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        <div className='px-3 py-3 border-t border-border shrink-0 space-y-0.5'>
          <div className='relative group'>
            <button
              onClick={handleLogout}
              className={`
                w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium
                text-text-primary hover:bg-background hover:text-red-500
                transition-all duration-150
                ${isCollapsed ? 'lg:justify-center lg:px-2' : ''}
              `}
            >
              <svg
                className='w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1'
                />
              </svg>
              <span className={`${isCollapsed ? 'lg:hidden' : ''}`}>
                Logout
              </span>
            </button>

            {/* Tooltip — only in collapsed desktop mode */}
            <div
              className={`
              pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-3 z-50
              px-2.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap
              bg-gray-900 text-white
              opacity-0 group-hover:opacity-100 translate-x-1 group-hover:translate-x-0
              transition-all duration-150
              ${isCollapsed ? 'hidden lg:block' : 'hidden'}
            `}
            >
              Logout
              <div className='absolute right-full top-1/2 -translate-y-1/2 w-0 h-0 border-[5px] border-transparent border-r-gray-900' />
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
