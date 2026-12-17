import { NavLink } from 'react-router-dom';

const NAV_ITEMS = [
  { to: '/', label: 'Overview', end: true },
  { to: '/kyc', label: 'KYC Queue' },
  { to: '/payments', label: 'Payments & Webhooks' },
  { to: '/disputes', label: 'Disputes' },
];

export default function Sidebar({ isOpen = false, onClose }) {
  return (
    <aside
      id="admin-sidebar"
      aria-label="Primary sidebar navigation"
      className={`${
        isOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'
      } fixed lg:static inset-y-0 left-0 z-30 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 ease-in-out`}
    >
      <div className="h-16 flex items-center justify-between px-6 border-b border-slate-800">
        <div>
          <span className="text-base font-semibold tracking-tight text-white">
            Iqub Admin
          </span>
          <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
            RB4
          </span>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="lg:hidden text-slate-400 hover:text-white p-1 rounded focus:outline-none focus:ring-2 focus:ring-emerald-400"
          >
            ✕
          </button>
        )}
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Admin sections">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={onClose}
            className={({ isActive }) =>
              `block px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-800 text-xs text-slate-400">
        Super-Admin Portal
      </div>
    </aside>
  );
}
