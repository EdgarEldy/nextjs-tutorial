'use client'

/**
 * Shell layout: dark indigo sidebar + white toolbar + scrollable content area.
 *
 * WHY a Shell component?
 * The Shell is the persistent outer frame for all non-auth pages. The sidebar
 * and toolbar are shared across every route; only the {children} content area
 * changes on navigation. In Next.js App Router, children are passed down from
 * the (dashboard) layout.tsx instead of using React Router's <Outlet />.
 *
 * @returns {React.JSX.Element} Full-height shell wrapping the matched child route
 */

import {
  Bell,
  ChevronDown,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Moon,
  Package,
  Shield,
  ShoppingCart,
  Sun,
  Tag,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { HasRole } from '@/components/auth/HasRole'
import { useAuth } from '@/hooks/useAuth'
import { cn } from '@/lib/utils'

/** Maps the current URL pathname to a toolbar-visible page title. */
function getPageTitle(pathname: string): string {
  if (pathname === '/') return 'Dashboard'
  if (pathname.startsWith('/categories')) return 'Categories'
  if (pathname.startsWith('/products')) return 'Products'
  if (pathname.startsWith('/customers')) return 'Customers'
  if (pathname.startsWith('/orders')) return 'Orders'
  if (pathname.startsWith('/users')) return 'Users'
  if (pathname.startsWith('/roles')) return 'Roles'
  if (pathname.startsWith('/permissions')) return 'Permissions'
  if (pathname.startsWith('/profile')) return 'Profile'
  return 'ShopAdmin'
}

/** Props for Shell: receives the current route's content as children. */
interface ShellProps {
  /** The active page's content, passed from (dashboard)/layout.tsx. */
  children: ReactNode
}

/**
 * Persistent application shell with dark sidebar and sticky toolbar.
 *
 * @param props.children - The active page content from the dashboard layout
 * @returns {React.JSX.Element} Full-height shell with sidebar, toolbar and content
 */
export function Shell({ children }: ShellProps): React.JSX.Element {
  const { isAuthenticated, currentUser, roles, clearToken } = useAuth()
  const router = useRouter()
  // usePathname is the Next.js equivalent of React Router's useLocation().pathname
  const pathname = usePathname()

  // Dark mode: persisted in localStorage so the preference survives a page refresh.
  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('theme') === 'dark'
    } catch {
      return false
    }
  })

  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const userMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // The 'dark' class on <html> activates the .dark CSS variables in globals.css.
    document.documentElement.classList.toggle('dark', isDark)
    try {
      localStorage.setItem('theme', isDark ? 'dark' : 'light')
    } catch {
      // localStorage unavailable in some privacy contexts
    }
  }, [isDark])

  // Close the user dropdown when a click lands outside the trigger and panel.
  useEffect(() => {
    function handleOutsideClick(e: MouseEvent): void {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  /**
   * Clear the local session and redirect to login.
   *
   * WHY no service call here?
   * The real POST /auth/logout (JWT blacklisting) will be wired up in
   * feature/auth via authService.logout(). At this scaffold stage only the
   * client-side session teardown is needed: clear the Zustand store and
   * redirect so the user cannot navigate back to protected pages.
   */
  const handleLogout = (): void => {
    clearToken()
    router.replace('/login')
  }

  // Initials: prefer first+last initials, fall back to first letter of username.
  const initials: string =
    currentUser?.first_name && currentUser?.last_name
      ? `${currentUser.first_name.charAt(0)}${currentUser.last_name.charAt(0)}`.toUpperCase()
      : currentUser?.username?.charAt(0).toUpperCase() ?? '?'

  // Display name: full name when available, username otherwise.
  const displayName: string =
    currentUser?.first_name && currentUser?.last_name
      ? `${currentUser.first_name} ${currentUser.last_name}`
      : currentUser?.username ?? '...'

  // Primary role label shown under the user's name in the toolbar dropdown.
  const primaryRole: string = roles[0] ?? ''

  const pageTitle = getPageTitle(pathname)

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {mobileMenuOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          className="fixed inset-0 z-40 bg-slate-950/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* ================================================================== */}
      {/* Sidebar                                                              */}
      {/* ================================================================== */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 h-full w-[248px] shrink-0 flex-col bg-sidebar-background transition-transform lg:relative lg:z-auto lg:flex lg:translate-x-0',
          mobileMenuOpen ? 'flex translate-x-0' : 'hidden -translate-x-full lg:flex',
        )}
      >

        {/* Brand */}
        <div
          className="flex items-center gap-2.5 px-5 pb-4 pt-5"
          style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}
        >
          <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] bg-sidebar-primary text-[17px]">
            🛒
          </div>
          <div>
            <div className="text-[15px] font-bold leading-tight text-white">ShopAdmin</div>
            <div className="text-[11px] text-sidebar-foreground">Next.js Tutorial</div>
          </div>
          <button
            type="button"
            aria-label="Close navigation"
            className="ml-auto flex h-8 w-8 items-center justify-center rounded-md text-white lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex flex-1 flex-col gap-px overflow-y-auto px-2.5 py-3">
          <SectionTitle label="Main" />
          <NavItem href="/" exact icon={<LayoutDashboard className="h-[17px] w-[17px]" />} label="Dashboard" currentPath={pathname} onNavigate={() => setMobileMenuOpen(false)} />
          <NavItem href="/categories" icon={<Tag className="h-[17px] w-[17px]" />} label="Categories" currentPath={pathname} onNavigate={() => setMobileMenuOpen(false)} />
          <NavItem href="/products" icon={<Package className="h-[17px] w-[17px]" />} label="Products" currentPath={pathname} onNavigate={() => setMobileMenuOpen(false)} />
          <NavItem href="/customers" icon={<Users className="h-[17px] w-[17px]" />} label="Customers" currentPath={pathname} onNavigate={() => setMobileMenuOpen(false)} />
          <NavItem href="/orders" icon={<ShoppingCart className="h-[17px] w-[17px]" />} label="Orders" currentPath={pathname} onNavigate={() => setMobileMenuOpen(false)} />

          {/* Administration: visible only to users with the ADMIN role */}
          <HasRole role="ADMIN">
            <SectionTitle label="Admin" />
            <NavItem href="/users" icon={<UserRound className="h-[17px] w-[17px]" />} label="Users" currentPath={pathname} onNavigate={() => setMobileMenuOpen(false)} />
            <NavItem href="/roles" icon={<Shield className="h-[17px] w-[17px]" />} label="Roles" currentPath={pathname} onNavigate={() => setMobileMenuOpen(false)} />
            <NavItem href="/permissions" icon={<Lock className="h-[17px] w-[17px]" />} label="Permissions" currentPath={pathname} onNavigate={() => setMobileMenuOpen(false)} />
          </HasRole>
        </nav>

        {/* Footer: sign-out (authenticated only) */}
        {isAuthenticated && (
          <div style={{ borderTop: '1px solid rgba(255,255,255,0.07)', padding: '12px 10px' }}>
            <button
              onClick={handleLogout}
              className="flex w-full items-center gap-[10px] rounded-[7px] px-[10px] py-[9px] text-[13.5px] font-medium text-red-400 transition-colors hover:bg-red-500/[12%] hover:text-[#fca5a5]"
            >
              <LogOut className="h-[17px] w-[17px] shrink-0 opacity-85" />
              Sign out
            </button>
          </div>
        )}
      </aside>

      {/* ================================================================== */}
      {/* Main area: toolbar + scrollable content                             */}
      {/* ================================================================== */}
      <div className="flex flex-1 flex-col overflow-hidden">

        {/* Sticky toolbar */}
        <header className="flex h-16 shrink-0 items-center gap-2 border-b bg-card px-3 sm:px-6">
          <button
            type="button"
            aria-label="Open navigation"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border lg:hidden"
            onClick={() => setMobileMenuOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="flex-1 text-base font-bold">{pageTitle}</span>

          <div className="flex items-center gap-2.5">

            {/* Theme toggle */}
            <button
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-border bg-card text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications (cosmetic placeholder, no feature yet) */}
            <button
              aria-label="Notifications"
              className="flex h-9 w-9 items-center justify-center rounded-[9px] border border-border bg-card text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary"
            >
              <Bell className="h-4 w-4" />
            </button>

            {/* User dropdown: shown only when authenticated */}
            {isAuthenticated && (
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen((o) => !o)}
                  className="flex items-center gap-[9px] rounded-[8px] border border-border bg-transparent pl-[5px] pr-[10px] py-[5px] transition-colors hover:bg-primary/10"
                >
                  <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-primary text-[13px] font-bold text-white">
                    {initials}
                  </div>
                  <div className="hidden text-left leading-tight sm:block">
                    <span className="block text-[13px] font-semibold">{displayName}</span>
                    <span className="block text-[11px] text-muted-foreground">{primaryRole}</span>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" />
                </button>

                {/* Dropdown panel */}
                {userMenuOpen && (
                  <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-[220px] overflow-hidden rounded-[12px] border border-border bg-card shadow-lg">
                    <div className="flex items-center gap-3 px-3.5 py-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-[17px] font-bold text-white">
                        {initials}
                      </div>
                      <div>
                        <div className="text-[13.5px] font-bold">{displayName}</div>
                        <div className="text-[12px] text-muted-foreground">
                          {currentUser?.username ?? ''}
                        </div>
                      </div>
                    </div>
                    <div className="h-px bg-border" />
                    {/* Next.js Link replaces React Router's <Link to="/profile"> */}
                    <Link
                      href="/profile"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2.5 text-[13.5px] font-medium transition-colors hover:bg-primary/10 hover:text-primary"
                    >
                      <UserRound className="h-[15px] w-[15px]" />
                      View profile
                    </Link>
                    <div className="h-px bg-border" />
                    <button
                      onClick={() => { setUserMenuOpen(false); handleLogout() }}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-[13.5px] font-medium text-red-500 transition-colors hover:bg-red-500/8 hover:text-red-600"
                    >
                      <LogOut className="h-[15px] w-[15px]" />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Scrollable content area: children from the dashboard layout */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Private sub-components
// ---------------------------------------------------------------------------

interface NavItemProps {
  href: string
  icon: React.ReactNode
  label: string
  /** When true, only matches the exact path (used for the Dashboard '/' route). */
  exact?: boolean
  /** Current pathname from usePathname(), compared to determine active state. */
  currentPath: string
  onNavigate: () => void
}

/**
 * Sidebar navigation link with active-state highlight.
 *
 * WHY receive currentPath as a prop instead of calling usePathname() inside?
 * Calling usePathname() inside each NavItem would subscribe every item to path
 * changes independently. Passing it from the parent means only one subscription
 * is needed and all items re-render together when the path changes.
 *
 * @param props - href, icon, label, optional exact, and currentPath
 * @returns {React.JSX.Element} Styled anchor element with active highlight
 */
function NavItem({ href, icon, label, exact, currentPath, onNavigate }: NavItemProps): React.JSX.Element {
  // Determine active state: exact match for '/', prefix match for all others.
  const isActive = exact ? currentPath === href : currentPath.startsWith(href)

  return (
    <Link href={href} onClick={onNavigate}>
      <span
        className={cn(
          'flex items-center gap-[10px] rounded-[7px] px-[10px] py-[9px] text-[13.5px] font-medium transition-colors',
          isActive
            ? // Active: indigo fill matching the mockup --sidebar-active colour.
              'bg-sidebar-primary text-white'
            : 'text-sidebar-foreground/70 hover:bg-primary/[18%] hover:text-[#c4b5fd]',
        )}
      >
        {/* Icon opacity drops to 0.85 on inactive items, restored to 1 when active. */}
        <span className={cn('shrink-0', isActive ? 'opacity-100' : 'opacity-85')}>{icon}</span>
        {label}
      </span>
    </Link>
  )
}

/**
 * Sidebar section header label.
 *
 * WHY a separate component?
 * Keeps section-title rendering identical in both the Main and Admin sections
 * without duplicating the className string.
 *
 * @param props - label text to display
 * @returns {React.JSX.Element} Styled uppercase section header
 */
function SectionTitle({ label }: { label: string }): React.JSX.Element {
  return (
    <p
      className="px-[10px] pb-[4px] pt-[10px] text-[10px] font-bold uppercase tracking-[.08em]"
      style={{ color: 'rgba(165,180,252,0.45)' }}
    >
      {label}
    </p>
  )
}
