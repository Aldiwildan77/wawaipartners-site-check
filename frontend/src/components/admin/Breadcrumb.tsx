import { Link } from 'react-router-dom';
import { adminPath } from '../../config/domains';

export interface BreadcrumbCrumb {
  label: string;
  href?: string;
  mono?: boolean;
  /** Truncate to first 8 chars with ellipsis; full value shown on hover */
  truncate?: boolean;
}

interface BreadcrumbProps {
  crumbs: BreadcrumbCrumb[];
}

function HomeIcon() {
  return (
    <svg
      className='w-3.5 h-3.5 shrink-0'
      fill='none'
      stroke='currentColor'
      strokeWidth={2}
      strokeLinecap='round'
      strokeLinejoin='round'
      viewBox='0 0 24 24'
    >
      <path d='M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' />
      <polyline points='9 22 9 12 15 12 15 22' />
    </svg>
  );
}

function display(crumb: BreadcrumbCrumb) {
  return crumb.truncate && crumb.label.length > 8
    ? crumb.label.slice(0, 8) + '…'
    : crumb.label;
}

export function Breadcrumb({ crumbs }: BreadcrumbProps) {
  return (
    <div className='flex items-center gap-2 text-sm text-text-secondary flex-wrap'>
      <Link to={adminPath('/')} className='hover:text-text-primary transition-colors' aria-label='Home'>
        <HomeIcon />
      </Link>
      {crumbs.map((crumb, i) => (
        <span key={i} className='contents'>
          <span>/</span>
          {crumb.href ? (
            <Link to={crumb.href} className='hover:text-text-primary transition-colors' title={crumb.truncate ? crumb.label : undefined}>
              <span className={crumb.mono ? 'font-mono' : ''}>{display(crumb)}</span>
            </Link>
          ) : (
            <span className={`text-text-primary${crumb.mono ? ' font-mono' : ''}`} title={crumb.truncate ? crumb.label : undefined}>
              {display(crumb)}
            </span>
          )}
        </span>
      ))}
    </div>
  );
}
