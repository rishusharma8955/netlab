import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FlaskConical, Clock, Trophy, Target, BookOpen, Wrench, ArrowRight, Network } from 'lucide-react';
import { useApp } from '../lib/store';
import { useStats } from '../lib/stats';
import { ALL_LABS } from '../data/labs';
import { ALL_TOPICS } from '../data/learning';
import { startMission } from '../lib/missions';
import { Badge, Button, Card, Empty, PageHeader, Progress } from '../components/ui';
import type { ReactNode } from 'react';

function Stat({ label, value, sub, icon }: { label: string; value: ReactNode; sub?: ReactNode; icon: ReactNode }) {
  return (
    <div className="rounded-lg border border-line bg-panel p-4">
      <div className="flex items-center justify-between text-xs font-medium tracking-wide text-muted uppercase">
        {label}
        <span className="text-accent">{icon}</span>
      </div>
      <div className="mt-1 text-2xl font-bold tabular-nums">{value}</div>
      {sub && <div className="mt-0.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export const fmtHours = (min: number) => (min < 60 ? `${min} min` : `${(min / 60).toFixed(1)} h`);

export function ChartTip({ active, payload, label, unit }: { active?: boolean; payload?: { value: number }[]; label?: string; unit: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-line bg-panel px-2.5 py-1.5 text-xs shadow">
      <div className="text-muted">{label}</div>
      <div className="font-semibold tabular-nums">
        {payload[0].value} {unit}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const s = useStats();
  const profile = useApp((x) => x.profile);
  const backendOk = useApp((x) => x.backendOk);
  const nav = useNavigate();
  const series = s.activity.series.slice(-14).map((d) => ({ day: d.day.slice(5), minutes: d.minutes }));
  const recent = s.events.slice(0, 8);

  const go = (kind: 'lab' | 'trouble', id: string) => {
    if (startMission(kind, id)) nav('/simulator');
  };

  return (
    <div className="mx-auto max-w-7xl p-6">
      <PageHeader title={`Welcome${profile.name ? ', ' + profile.name : ''}`} subtitle={profile.goal || 'CCNA 200-301 practice'} actions={<Button variant="primary" onClick={() => nav('/simulator')}><Network size={15} /> Open simulator</Button>} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Total labs" value={ALL_LABS.length} sub="Beginner → Advanced" icon={<FlaskConical size={16} />} />
        <Stat label="Completed" value={s.labsDone} sub={`${s.labsStarted} in progress`} icon={<Trophy size={16} />} />
        <Stat label="Pending" value={ALL_LABS.length - s.labsDone} sub="labs to do" icon={<Target size={16} />} />
        <Stat label="Practice time" value={fmtHours(s.activity.total_minutes)} sub="last 30 days" icon={<Clock size={16} />} />
        <Stat label="Quiz average" value={s.quizzes.length ? `${s.quizAvg}%` : '-'} sub={`${s.quizzes.length} quizzes taken`} icon={<BookOpen size={16} />} />
        <Stat label="Troubleshooting" value={`${s.troubleDone}/12`} sub="problems solved" icon={<Wrench size={16} />} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="CCNA progress" className="lg:col-span-1">
          <div className="text-4xl font-bold tabular-nums">{s.progress}%</div>
          <Progress value={s.progress} className="mt-2" />
          <p className="mt-2 text-xs text-muted">40% topics studied ({s.topicsDone}/{ALL_TOPICS.length}) + 40% labs completed ({s.labsDone}/{ALL_LABS.length}) + 20% average quiz score.</p>
          <div className="mt-4 border-t border-line pt-3">
            <div className="text-xs font-medium text-muted uppercase">Current module</div>
            <div className="mt-1 font-semibold">
              Module {s.currentModule.num}: {s.currentModule.title}
            </div>
            <Progress className="mt-2" value={(100 * s.currentModule.topics.filter((t) => useApp.getState().topics[t.id]?.completed).length) / s.currentModule.topics.length} />
            {s.nextTopic && (
              <Link className="mt-2 inline-flex items-center gap-1 text-sm text-accent hover:underline" to={`/learn/${s.nextTopic.id}`}>
                Continue: {s.nextTopic.title} <ArrowRight size={14} />
              </Link>
            )}
          </div>
        </Card>

        <Card title="Practice minutes - last 14 days" className="lg:col-span-2">
          {!backendOk ? (
            <Empty>Practice time is recorded by the backend (start PacketShala with START.bat).</Empty>
          ) : series.length === 0 ? (
            <Empty>No practice recorded yet. Time is counted while PacketShala is open.</Empty>
          ) : (
            <div className="h-52">
              <ResponsiveContainer>
                <BarChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--color-line)" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--color-muted)' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--color-muted)' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: 'var(--color-panel2)' }} content={<ChartTip unit="min" />} />
                  <Bar dataKey="minutes" fill="var(--color-accent)" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card title="Upcoming practice tasks">
          <ul className="space-y-2 text-sm">
            {s.nextLab && (
              <li className="flex items-center justify-between gap-2">
                <span>
                  <Badge tone="accent">Lab {s.nextLab.num}</Badge> {s.nextLab.title}
                </span>
                <Button size="sm" onClick={() => go('lab', s.nextLab!.id)}>Start</Button>
              </li>
            )}
            {s.nextTopic && (
              <li className="flex items-center justify-between gap-2">
                <span>
                  <Badge>Topic</Badge> {s.nextTopic.title}
                </span>
                <Button size="sm" onClick={() => nav(`/learn/${s.nextTopic!.id}`)}>Study</Button>
              </li>
            )}
            {s.nextTrouble && (
              <li className="flex items-center justify-between gap-2">
                <span>
                  <Badge tone="warn">Fix it</Badge> {s.nextTrouble.title}
                </span>
                <Button size="sm" onClick={() => go('trouble', s.nextTrouble!.id)}>Start</Button>
              </li>
            )}
            {s.weak[0] && (
              <li className="flex items-center justify-between gap-2">
                <span>
                  <Badge tone="bad">Review</Badge> {s.weak[0].title}
                </span>
                <Button size="sm" onClick={() => nav(`/learn/${s.weak[0].topic}`)}>Review</Button>
              </li>
            )}
            <li className="flex items-center justify-between gap-2">
              <span>
                <Badge>Quiz</Badge> 20-question mixed test
              </span>
              <Button size="sm" onClick={() => nav('/quiz')}>Take</Button>
            </li>
          </ul>
        </Card>
        <Card title="Weak topics">
          {s.weak.length === 0 ? (
            <Empty>No weak topics yet. Topics where your quiz accuracy is below 60% (2+ answers) appear here.</Empty>
          ) : (
            <ul className="space-y-2 text-sm">
              {s.weak.slice(0, 6).map((w) => (
                <li key={w.topic}>
                  <div className="flex justify-between">
                    <Link to={`/learn/${w.topic}`} className="hover:text-accent">{w.title}</Link>
                    <span className="text-muted tabular-nums">
                      {w.correct}/{w.total} ({w.pct}%)
                    </span>
                  </div>
                  <Progress value={w.pct} className="mt-1 h-1.5" />
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Recently practiced">
          {recent.length === 0 ? (
            <Empty>Your recent labs, topics and quizzes will be listed here.</Empty>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {recent.map((e) => (
                <li key={e.id} className="flex justify-between gap-2">
                  <span className="truncate">{e.label || e.ref}</span>
                  <span className="shrink-0 text-xs text-muted">{e.type.replace('_', ' ')}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
