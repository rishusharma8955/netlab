import { useEffect } from 'react';
import { NavLink, Route, Routes, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Network, Settings2, FlaskConical, GraduationCap, Calculator, Wrench, ListChecks, Building2, BarChart3, Settings, BookText, NotebookPen, AlertTriangle, CheckCircle2, Info, XCircle,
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

export const VERSION = '1.7.0';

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

function Sidebar() {
  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-line bg-panel">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden>
          <rect width="32" height="32" rx="6" className="fill-accent" />
          <circle cx="9" cy="10" r="3" fill="white" /><circle cx="23" cy="10" r="3" fill="white" /><circle cx="16" cy="23" r="3" fill="white" />
          <path d="M9 10 L23 10 L16 23 Z" stroke="white" strokeWidth="1.8" fill="none" />
        </svg>
        <div>
          <div className="text-sm leading-tight font-bold tracking-wide">PacketShala</div>
          <div className="text-[10px] leading-tight text-muted">CCNA practice &amp; simulation</div>
        </div>
      </div>
      <nav className="flex-1 overflow-y-auto py-2">
        {NAV.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              cx('mx-2 flex items-center gap-2.5 rounded-md px-3 py-2 text-sm', isActive ? 'bg-accent/15 font-medium text-accent' : 'text-muted hover:bg-panel2 hover:text-fg')
            }
          >
            <Icon size={17} />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line px-2 pt-2">
        <AssistantButton className="w-full justify-center" />
      </div>
      <div className="px-4 py-2 text-[11px] text-muted">v{VERSION} · logical simulator, not Cisco IOS</div>
    </aside>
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
