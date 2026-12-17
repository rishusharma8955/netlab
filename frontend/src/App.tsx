import { useEffect, useRef, useState } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Network, Settings2, FlaskConical, GraduationCap, Calculator, Wrench, ListChecks, Building2, BarChart3, Settings, BookText, NotebookPen, AlertTriangle, CheckCircle2, Info, XCircle, Pin, PinOff,
} from 'lucide-react';
import { useApp } from './lib/store';
import { api } from './lib/api';
import { cx } from './components/ui';
import { SimulatorPage } from './pages/Simulator';
import { DashboardPage } from './pages/Dashboard';
import { DevicesPage } from './pages/Devices';
import { LabsPage, LabDetail } from './pages/Labs';
import { LearnPage, TopicPage } from './pages/Learn';
import { SubnettingPage } from './pages/Subnetting';
import { TroublePage } from './pages/Trouble';
import { QuizPage } from './pages/Quiz';
import { OfficePage, OfficeDetail } from './pages/Office';
import { CommandsPage } from './pages/Commands';
import { NotesPage } from './pages/Notes';
import { ProgressPage } from './pages/Progress';
import { SettingsPage } from './pages/Settings';
import { AssistantButton, AssistantPanel } from './components/Assistant';

export const VERSION = '1.7.2';

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/simulator', label: 'Network Simulator', icon: Network },
  { to: '/devices', label: 'Device Configuration', icon: Settings2 },
  { to: '/labs', label: 'Practical Labs', icon: FlaskConical },
  { to: '/learn', label: 'CCNA Learning', icon: GraduationCap },
  { to: '/subnetting', label: 'Subnetting Calculator', icon: Calculator },
  { to: '/troubleshooting', label: 'Troubleshooting', icon: Wrench },
  { to: '/quiz', label: 'Quiz & Mock Exams', icon: ListChecks },
  { to: '/office', label: 'Office Network Labs', icon: Building2 },
  { to: '/commands', label: 'Command Reference', icon: BookText },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/progress', label: 'Progress Reports', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const SIDEBAR_KEY = 'netlab.sidebar';

/**
 * Left navigation. By default it is a narrow strip of icons, so the simulator gets the room;
 * it opens over the page while the mouse is on it. The pin keeps it open all the time.
 */
function Sidebar() {
  const [pinned, setPinned] = useState(() => localStorage.getItem(SIDEBAR_KEY) === 'pinned');
  const [hover, setHover] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const open = pinned || hover;
  const togglePin = () => {
    const v = !pinned;
    setPinned(v);
    setHover(false);
    localStorage.setItem(SIDEBAR_KEY, v ? 'pinned' : 'auto');
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className={cx('relative shrink-0', pinned ? 'w-56' : 'w-14')} data-testid="sidebar">
      <aside
        className={cx(
          'absolute inset-y-0 left-0 z-40 flex flex-col overflow-hidden border-r border-line bg-panel transition-[width] duration-150',
          open ? 'w-56' : 'w-14',
          hover && !pinned && 'shadow-2xl',
        )}
        onMouseEnter={() => {
          clearTimeout(timer.current);
          // a short delay, so passing over the strip on the way to the palette does not open it
          timer.current = setTimeout(() => setHover(true), 250);
        }}
        onMouseLeave={() => {
          clearTimeout(timer.current);
          setHover(false);
        }}
        onFocus={() => setHover(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setHover(false);
        }}
      >
        <div className="flex h-[53px] shrink-0 items-center gap-2 border-b border-line px-[15px]">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden className="shrink-0">
            <rect width="32" height="32" rx="6" className="fill-accent" />
            <circle cx="9" cy="10" r="3" fill="white" /><circle cx="23" cy="10" r="3" fill="white" /><circle cx="16" cy="23" r="3" fill="white" />
            <path d="M9 10 L23 10 L16 23 Z" stroke="white" strokeWidth="1.8" fill="none" />
          </svg>
          <div className={cx('min-w-0 flex-1 whitespace-nowrap', !open && 'invisible')}>
            <div className="text-sm leading-tight font-bold tracking-wide">PacketShala</div>
            <div className="text-[10px] leading-tight text-muted">CCNA practice &amp; simulation</div>
          </div>
          <button
            onClick={togglePin}
            className={cx('cursor-pointer rounded p-1 text-muted hover:bg-panel2 hover:text-fg', !open && 'invisible')}
            title={pinned ? 'Unpin: show only icons until the mouse is on the menu' : 'Pin: keep the menu open'}
            aria-label={pinned ? 'Unpin menu' : 'Pin menu open'}
          >
            {pinned ? <PinOff size={15} /> : <Pin size={15} />}
          </button>
        </div>
        <nav className="flex-1 overflow-x-hidden overflow-y-auto py-2">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              title={open ? undefined : label}
              onClick={() => !pinned && setHover(false)}
              className={({ isActive }) =>
                cx('mx-2 flex items-center gap-2.5 rounded-md px-[11px] py-2 text-sm whitespace-nowrap', isActive ? 'bg-accent/15 font-medium text-accent' : 'text-muted hover:bg-panel2 hover:text-fg')
              }
            >
              <Icon size={17} className="shrink-0" />
              <span className={cx(!open && 'invisible')}>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line px-2 pt-2">
          <AssistantButton className={cx('w-full justify-center', !open && 'px-0')} iconOnly={!open} />
        </div>
        <div className={cx('px-4 py-2 text-[11px] whitespace-nowrap text-muted', !open && 'invisible')}>
          v{VERSION} · logical simulator, not Cisco IOS
        </div>
      </aside>
    </div>
  );
}

function Toasts() {
  const toasts = useApp((s) => s.toasts);
  return (
    <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2">
      {toasts.map((t) => (
        <div key={t.id} className="pointer-events-auto flex max-w-sm items-start gap-2 rounded-md border border-line bg-panel px-3 py-2 text-sm shadow-lg">
          {t.kind === 'ok' ? <CheckCircle2 size={16} className="mt-0.5 text-ok" /> : t.kind === 'error' ? <XCircle size={16} className="mt-0.5 text-bad" /> : <Info size={16} className="mt-0.5 text-accent" />}
          <span>{t.text}</span>
        </div>
      ))}
    </div>
  );
}

export default function App() {
  const init = useApp((s) => s.init);
  const backendOk = useApp((s) => s.backendOk);
  const loc = useLocation();
  useEffect(() => {
    init();
  }, [init]);
  // practice-time tracking: one heartbeat per active minute
  useEffect(() => {
    if (!backendOk) return;
    const t = setInterval(() => {
      if (document.visibilityState === 'visible') api.heartbeat(1).catch(() => undefined);
    }, 60000);
    return () => clearInterval(t);
  }, [backendOk]);
  const full = loc.pathname.startsWith('/simulator');
  return (
    <div className="flex h-screen bg-bg text-fg">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col">
        {backendOk === false && (
          <div className="flex items-center gap-2 border-b border-warn/40 bg-warn/15 px-4 py-1.5 text-sm">
            <AlertTriangle size={15} className="text-warn" />
            Backend not reachable - progress, projects and notes cannot be saved. Start PacketShala with START.bat. The simulator still works (workspace is kept in the browser).
          </div>
        )}
        <div className={cx('min-h-0 flex-1', full ? 'overflow-hidden' : 'overflow-y-auto')}>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/simulator" element={<SimulatorPage />} />
            <Route path="/devices" element={<DevicesPage />} />
            <Route path="/labs" element={<LabsPage />} />
            <Route path="/labs/:id" element={<LabDetail />} />
            <Route path="/learn" element={<LearnPage />} />
            <Route path="/learn/:id" element={<TopicPage />} />
            <Route path="/subnetting" element={<SubnettingPage />} />
            <Route path="/troubleshooting" element={<TroublePage />} />
            <Route path="/quiz" element={<QuizPage />} />
            <Route path="/office" element={<OfficePage />} />
            <Route path="/office/:id" element={<OfficeDetail />} />
            <Route path="/commands" element={<CommandsPage />} />
            <Route path="/notes" element={<NotesPage />} />
            <Route path="/progress" element={<ProgressPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<DashboardPage />} />
          </Routes>
        </div>
      </main>
      <AssistantPanel />
      <Toasts />
    </div>
  );
}
