import { useState } from 'react';

export default function Header({
  sidebarOpen = false,
  onMenuToggle,
  adminLabel = 'Super Admin',
  onLogout,
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between">
      <div className="flex items-center gap-3">
        {onMenuToggle && (
          <button
            type="button"
            onClick={onMenuToggle}
            aria-label="Toggle navigation menu"
            aria-expanded={sidebarOpen}
            aria-controls="admin-sidebar"
            className="lg:hidden inline-flex items-center justify-center p-2 rounded-lg text-slate-600 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
        )}
        <h1 className="text-sm sm:text-base font-semibold text-slate-800">
          Digital Ethiopian Iqub — Admin Operations
        </h1>
      </div>

      <div className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-500"
        >
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" aria-hidden="true" />
          <span>{adminLabel}</span>
        </button>

        {menuOpen && (
          <div
            role="menu"
            aria-label="Admin account menu"
            className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-20"
          >
            <div className="px-3 py-2 text-xs text-slate-500 border-b border-slate-100">
              Role: SUPER_ADMIN
            </div>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                if (onLogout) onLogout();
              }}
              className="w-full text-left px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 focus:outline-none focus:bg-rose-50"
            >
              Sign out
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
