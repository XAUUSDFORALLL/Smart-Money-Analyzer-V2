import { Link, useLocation } from 'wouter';
import { TrendingUp, LayoutDashboard, ScanLine, History, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/analyze', label: 'Analyzer', icon: ScanLine },
  { href: '/history', label: 'History', icon: History },
];

interface SidebarProps {
  onClose?: () => void;
  mobile?: boolean;
}

export function Sidebar({ onClose, mobile }: SidebarProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [location] = useLocation();

  const isActive = (href: string) => {
    if (href === '/') return location === '/';
    return location.startsWith(href);
  };

  if (mobile) {
    return (
      <div className="flex flex-col h-full bg-sidebar border-r border-sidebar-border w-64">
        <div className="flex items-center gap-2.5 px-4 py-5 border-b border-sidebar-border">
          <div className="flex items-center justify-center w-8 h-8 rounded-md bg-primary/10 border border-primary/20">
            <TrendingUp className="w-4 h-4 text-primary" />
          </div>
          <div>
            <span className="font-semibold text-sm text-foreground tracking-wide">SMC Analyzer</span>
            <div className="text-[10px] text-muted-foreground font-mono">v1.0</div>
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}>
              <button
                onClick={onClose}
                data-testid={`nav-${label.toLowerCase()}`}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-150',
                  isActive(href)
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground'
                )}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span>{label}</span>
              </button>
            </Link>
          ))}
        </nav>
        <div className="px-4 py-4 border-t border-sidebar-border">
          <div className="text-[10px] text-muted-foreground font-mono text-center">
            Smart Money Concept Analyzer
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col h-full bg-sidebar border-r border-sidebar-border transition-all duration-300 ease-in-out relative',
        collapsed ? 'w-16' : 'w-60'
      )}
    >
      <div className={cn(
        'flex items-center border-b border-sidebar-border overflow-hidden',
        collapsed ? 'justify-center px-0 py-5' : 'gap-2.5 px-4 py-5'
      )}>
        <div className="flex items-center justify-center w-8 h-8 rounded-md bg-primary/10 border border-primary/20 flex-shrink-0">
          <TrendingUp className="w-4 h-4 text-primary" />
        </div>
        {!collapsed && (
          <div>
            <span className="font-semibold text-sm text-foreground tracking-wide whitespace-nowrap">SMC Analyzer</span>
            <div className="text-[10px] text-muted-foreground font-mono">v1.0</div>
          </div>
        )}
      </div>

      <nav className="flex-1 px-2 py-4 space-y-1">
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href}>
            <button
              data-testid={`nav-${label.toLowerCase()}`}
              title={collapsed ? label : undefined}
              className={cn(
                'w-full flex items-center rounded-md text-sm font-medium transition-all duration-150',
                collapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3 py-2.5',
                isActive(href)
                  ? 'bg-primary/10 text-primary border border-primary/20'
                  : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-foreground'
              )}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              {!collapsed && <span>{label}</span>}
            </button>
          </Link>
        ))}
      </nav>

      <div className="px-2 py-4 border-t border-sidebar-border">
        {!collapsed && (
          <div className="text-[10px] text-muted-foreground font-mono text-center mb-2 px-2">
            Smart Money Concept
          </div>
        )}
        <button
          onClick={() => setCollapsed(c => !c)}
          data-testid="sidebar-collapse-toggle"
          className={cn(
            'w-full flex items-center justify-center rounded-md py-2 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-all duration-150',
            collapsed ? '' : 'gap-2'
          )}
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <><ChevronLeft className="w-4 h-4" /><span className="text-xs">Collapse</span></>}
        </button>
      </div>
    </div>
  );
}
