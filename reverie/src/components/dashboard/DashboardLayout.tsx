import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  PenLine,
  UserCircle,
  Palette,
  MessageCircleHeart,
  BarChart3,
  Settings,
  ExternalLink,
  LogOut,
  Feather,
  Menu,
  X,
  Copy,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/context/AuthContext';
import { cn, getInitials, getPublicProfileUrl } from '@/lib/utils';
import { SetupNoticeBanner } from '@/components/SetupNoticeBanner';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/thoughts', label: 'My Thoughts', icon: BookOpen },
  { to: '/dashboard/write', label: 'Write Something', icon: PenLine },
  { to: '/dashboard/profile', label: 'Profile Customisation', icon: UserCircle },
  { to: '/dashboard/appearance', label: 'Appearance', icon: Palette },
  { to: '/dashboard/messages', label: 'Messages', icon: MessageCircleHeart },
  { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings },
];

export function DashboardLayout() {
  const { profile, signOut } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleCopyUrl = async () => {
    if (!profile?.username) return;
    await navigator.clipboard.writeText(getPublicProfileUrl(profile.username));
    toast.success('Your Reverie bio link was copied.');
  };

  const handleSignOut = async () => {
    await signOut();
    toast.success('Signed out.');
    navigate('/');
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex items-center justify-between px-5 py-5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-stone-50">
              <Feather className="h-4 w-4" />
            </span>
            <div>
              <span className="block font-serif text-xl font-semibold leading-none">Reverie</span>
              <span className="text-[11px] text-stone-400">Personal Studio</span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Profile quick card */}
        {profile && (
          <div className="mx-4 mb-4 rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3.5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-stone-200 bg-white">
                {profile.avatar_url ? (
                  <img
                    src={profile.avatar_url}
                    alt={profile.display_name}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-serif text-sm font-semibold text-stone-700">
                    {getInitials(profile.display_name)}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-stone-900">
                  {profile.display_name}
                </p>
                <p className="truncate text-xs text-stone-500">@{profile.username}</p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-1.5">
              <Link
                to={`/@${profile.username}`}
                target="_blank"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-100"
              >
                <ExternalLink className="h-3 w-3" /> View Page
              </Link>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="flex items-center justify-center rounded-lg border border-stone-200 bg-white p-1.5 text-stone-700 transition-colors hover:bg-stone-100"
                title="Copy Instagram bio link"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        <nav className="space-y-1 px-3">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-stone-900 text-stone-50'
                    : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-stone-200/80 p-4">
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-stone-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900">
      <SetupNoticeBanner />

      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white/90 px-4 py-3 backdrop-blur-md lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-lg p-1.5 text-stone-700 hover:bg-stone-100"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <span className="font-serif text-xl font-semibold">Reverie Studio</span>
        <Link
          to="/dashboard/write"
          className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-medium text-white"
        >
          Write
        </Link>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-stone-950/40 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[82vw] bg-white shadow-xl">
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="mx-auto flex max-w-7xl">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-stone-200/80 bg-white lg:block">
          <SidebarContent />
        </aside>

        {/* Main Workspace */}
        <main className="min-w-0 flex-1 px-5 py-8 sm:px-8 lg:px-10">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
