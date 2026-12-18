import { memo, useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  ControlButton,
  MiniMap,
  Handle,
  NodeToolbar,
  Position,
  ConnectionMode,
  EdgeLabelRenderer,
  useInternalNode,
  useReactFlow,
  type Node,
  type Edge,
  type NodeProps,
  type EdgeProps,
  type Connection,
  type NodeChangeset,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useSim, useApp } from '../../lib/store';
import { getState, type DerivedState } from '../../engine/compute';
import { key } from '../../engine/l2';
import { shortIfName, isIosDevice } from '../../engine/devices';
import type { CableType, CanvasNote, Device, DeviceType, Link, Topology } from '../../engine/types';
import { DeviceIcon } from '../DeviceIcon';
import { isConsoleCable, isSerialCable } from '../../engine/cables';
import { cx } from '../ui';
import { usePref } from '../../lib/prefs';
import { Map as MapIcon } from 'lucide-react';

const MAP_MIN = 100;
const MAP_MAX = 420;

export type DevNode = Node<{ dev: Device; ips: string[]; showIps: boolean; problem: boolean; connecting: boolean }, 'device'>;
export type NoteNode = Node<{ note: CanvasNote }, 'note'>;
type AnyNode = DevNode | NoteNode;
export type LinkEdge = Edge<{ link: Link; idx: number; total: number; aState: EndState; bState: EndState; showPorts: boolean; highlight: boolean; animated: boolean }, 'link'>;
type EndState = 'up' | 'down' | 'blocked' | 'err';

// ---------------------------------------------------------------------------
// Device node
// ---------------------------------------------------------------------------
const DeviceNode = memo(function DeviceNode({ id, data, selected }: NodeProps<DevNode>) {
  const { dev, ips, showIps, connecting } = data;
  const [hover, setHover] = useState(false);
  const [editing, setEditing] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const enter = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHover(true), 550);
  };
  const leave = () => {
    clearTimeout(timer.current);
    setHover(false);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div className={cx('group relative flex flex-col items-center', connecting && 'cursor-crosshair')} onMouseEnter={enter} onMouseLeave={leave} onMouseDown={leave}>
      <div
        className={cx(
          'rounded-lg p-1 transition-shadow',
          selected ? 'bg-accent/15 ring-2 ring-accent' : 'group-hover:bg-panel2',
        )}
      >
        <div className={dev.hw?.off ? 'opacity-35 grayscale' : undefined}>
          <DeviceIcon type={dev.type} size={46} />
        </div>
        {dev.hw?.off && <span className="absolute top-0 right-0 rounded bg-bad px-1 text-[9px] font-bold text-white">OFF</span>}
      </div>
      {editing ? (
        <RenameBox dev={dev} onDone={() => setEditing(false)} />
      ) : (
        <div
          className="mt-0.5 max-w-[160px] truncate rounded bg-panel px-1 text-[12px] font-semibold text-fg"
          data-rename=""
          title={`${dev.name} (double-click to rename)`}
          onDoubleClick={(e) => {
            e.stopPropagation();
            setEditing(true);
          }}
        >
          {dev.name}
        </div>
      )}
      {showIps && ips.length > 0 && (
        <div className="mt-px flex flex-col items-center rounded bg-panel px-1">
          {ips.slice(0, 3).map((ip) => (
            <div key={ip} className="font-mono text-[10.5px] leading-tight whitespace-nowrap text-muted">
              {ip}
            </div>
          ))}
          {ips.length > 3 && <div className="text-[10px] leading-tight text-muted">+{ips.length - 3} more</div>}
        </div>
      )}
      <NodeToolbar nodeId={id} isVisible={hover && !editing} position={Position.Right} offset={6} align="start">
        <DeviceInfo dev={dev} />
      </NodeToolbar>
      {/* one floating handle in the middle: links are drawn centre-to-centre */}
      <Handle type="source" position={Position.Top} id="c" className="!h-full !w-full !translate-x-0 !translate-y-0 !rounded-none !border-0 !bg-transparent !opacity-0" style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none' }} />
      <Handle
        type="source"
        position={Position.Bottom}
        id="plug"
        title="Drag to another device to connect a cable"
        className="!h-3 !w-3 !border-2 !border-panel !bg-accent opacity-0 group-hover:opacity-100"
        style={{ bottom: -4 }}
      />
    </div>
  );
});

function RenameBox({ dev, onDone }: { dev: Device; onDone: () => void }) {
  const rename = useSim((s) => s.renameDevice);
  const toast = useApp((s) => s.toast);
  const [v, setV] = useState(dev.name);
  const done = useRef(false);
  const box = useRef<HTMLInputElement>(null);
  const born = useRef(Date.now());
  // the device panel opens on the first click of the double-click and its CLI grabs focus: take it back
  useEffect(() => {
    const ts = [60, 200, 400].map((ms) => setTimeout(() => !done.current && box.current?.focus(), ms));
    return () => ts.forEach(clearTimeout);
  }, []);
  const commit = () => {
    if (done.current) return;
    done.current = true;
    const err = rename(dev.id, v);
    if (err) toast(err, 'error');
    onDone();
  };
  return (
    <input
      ref={box}
      autoFocus
      value={v}
      onChange={(e) => setV(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => Date.now() - born.current > 500 && commit()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Enter') commit();
        if (e.key === 'Escape') {
          done.current = true;
          onDone();
        }
      }}
      aria-label="Device name"
      className="nodrag mt-0.5 w-[120px] rounded border border-accent bg-panel px-1 text-center text-[12px] font-semibold text-fg outline-none"
    />
  );
}

/** Packet Tracer style mouse-over summary: ports, link state and addresses */
function DeviceInfo({ dev }: { dev: Device }) {
  const topo = useSim.getState().topo;
  const st = getState(topo);
  const peer = new Map<string, string>();
  for (const l of [...st.links, ...topo.links.filter((x) => isConsoleCable(x.cable))]) {
    if (l.a.device === dev.id) peer.set(l.a.iface, `${topo.devices[l.b.device]?.name ?? '?'} ${shortIfName(l.b.iface)}`);
    if (l.b.device === dev.id) peer.set(l.b.iface, `${topo.devices[l.a.device]?.name ?? '?'} ${shortIfName(l.a.iface)}`);
  }
  const rows = dev.interfaces
    .filter((i) => peer.has(i.name) || i.ip || (i.ipv6 && i.ipv6.length))
    .map((i) => {
      const s = endState(st, dev.id, i.name);
      const addr = i.switchport
        ? i.swMode === 'trunk'
          ? 'trunk'
          : `VLAN ${i.accessVlan ?? 1}`
        : i.ip
          ? `${i.ip}/${i.mask ? maskBits(i.mask) : 0}`
          : (i.ipv6?.[0]?.split(' ')[0] ?? '-');
      return { name: shortIfName(i.name), s, addr, peer: peer.get(i.name) ?? '' };
    });
  const shown = rows.slice(0, 10);
  const model = dev.hw?.model;
  return (
    <div className="pointer-events-none max-w-[420px] rounded-md border border-line bg-panel px-2 py-1.5 text-[11px] text-fg shadow-lg">
      <div className="mb-1 font-semibold">
        {dev.name} <span className="font-normal text-muted">{model ? `· ${model}` : ''}{dev.hw?.off ? ' · powered off' : ''}</span>
      </div>
      {shown.length === 0 ? (
        <div className="text-muted">No cables or addresses yet.</div>
      ) : (
        <table className="font-mono text-[10.5px]">
          <thead>
            <tr className="text-left text-muted">
              <th className="pr-2 font-normal">Port</th>
              <th className="pr-2 font-normal">Link</th>
              <th className="pr-2 font-normal">Address / VLAN</th>
              <th className="font-normal">Connected to</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.name}>
                <td className="pr-2">{r.name}</td>
                <td className="pr-2" style={{ color: DOT[r.s] }}>
                  {r.s === 'up' ? 'Up' : r.s === 'blocked' ? 'Block' : r.s === 'err' ? 'Err-dis' : 'Down'}
                </td>
                <td className="pr-2">{r.addr}</td>
                <td className="text-muted">{r.peer}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {rows.length > shown.length && <div className="text-muted">+{rows.length - shown.length} more ports</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Canvas note (Packet Tracer "Place Note")
// ---------------------------------------------------------------------------
const NoteNodeView = memo(function NoteNodeView({ data, selected }: NodeProps<NoteNode>) {
  const mutate = useSim((s) => s.mutate);
  const snapshot = useSim((s) => s.snapshot);
  const [editing, setEditing] = useState(data.note.text === '');
  const [v, setV] = useState(data.note.text);
  const area = useRef<HTMLTextAreaElement>(null);
  useEffect(() => setV(data.note.text), [data.note.text]);
  // a new node is hidden until React Flow has measured it, so autoFocus alone can miss
  useEffect(() => {
    if (!editing) return;
    const ts = [0, 60, 200].map((ms) => setTimeout(() => area.current?.focus(), ms));
    return () => ts.forEach(clearTimeout);
  }, [editing]);
  const save = () => {
    setEditing(false);
    if (v === data.note.text) return;
    snapshot();
    mutate(() => {
      data.note.text = v;
    });
  };
  return (
    <div
      className={cx('max-w-[260px] min-w-[60px] rounded border bg-[#fff6b3] px-2 py-1 text-[12px] whitespace-pre-wrap text-[#3b3200] shadow-sm', selected ? 'border-accent ring-2 ring-accent' : 'border-[#e3cf5a]')}
      onDoubleClick={(e) => {
        e.stopPropagation();
        setEditing(true);
      }}
      title="Note: double-click to edit, Delete to remove"
    >
      {editing ? (
        <textarea
          ref={area}
          autoFocus
          value={v}
          rows={Math.max(2, v.split('\n').length)}
          onChange={(e) => setV(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Escape') (setV(data.note.text), setEditing(false));
          }}
          aria-label="Note text"
          className="nodrag nowheel w-[220px] resize-none bg-transparent outline-none"
        />
      ) : (
        v || <span className="opacity-60">empty note</span>
      )}
    </div>
  );
});

// ---------------------------------------------------------------------------
// Link edge (floating, straight, parallel links offset)
// ---------------------------------------------------------------------------
const CABLE_STYLE: Record<CableType, { color: string; dash?: string; width: number; label: string }> = {
  'copper-straight': { color: 'var(--c-fg)', width: 1.8, label: 'Copper straight-through' },
  'copper-cross': { color: 'var(--c-fg)', dash: '7 4', width: 1.8, label: 'Copper crossover' },
  fiber: { color: '#e08a1e', width: 2.2, label: 'Fiber' },
  'fiber-sm': { color: '#e08a1e', width: 2.2, label: 'Fibre single-mode' },
  'fiber-mm': { color: '#e08a1e', dash: '10 3', width: 2.2, label: 'Fibre multi-mode' },
  serial: { color: '#d0453a', width: 2.2, label: 'Serial (DCE/DTE)' },
  'serial-dce': { color: '#d0453a', width: 2.2, label: 'Serial DCE/DTE' },
  'serial-dte': { color: '#d0453a', width: 2.2, label: 'Serial DCE/DTE' },
  console: { color: '#38bdf8', width: 1.8, label: 'Console (rollover)' },
  'usb-console': { color: '#a78bfa', width: 1.8, label: 'USB console' },
  wireless: { color: '#3a9e4f', dash: '3 5', width: 1.5, label: 'Wireless association' },
};
export const CABLES = CABLE_STYLE;

const DOT: Record<EndState, string> = { up: '#2fbf55', down: '#ef5350', blocked: '#e0a030', err: '#ef5350' };

type Internal = NonNullable<ReturnType<typeof useInternalNode>>;
const ICON_BOX = 54; // icon (46) + padding, see DeviceNode

function center(n: Internal) {
  const w = n.measured?.width ?? 60;
  // centre of the icon (top part of the node), not the labels below it
  return { x: n.internals.positionAbsolute.x + w / 2, y: n.internals.positionAbsolute.y + ICON_BOX / 2 };
}

/** slab test: where a ray from c along u is inside the box, as [tEnter, tExit], or null */
function rayBox(c: { x: number; y: number }, u: { x: number; y: number }, x0: number, y0: number, x1: number, y1: number): [number, number] | null {
  let lo = -Infinity;
  let hi = Infinity;
  for (const [p, d, a, b] of [
    [c.x, u.x, x0, x1],
    [c.y, u.y, y0, y1],
  ] as const) {
    if (Math.abs(d) < 1e-9) {
      if (p < a || p > b) return null;
      continue;
    }
    const t1 = (a - p) / d;
    const t2 = (b - p) / d;
    lo = Math.max(lo, Math.min(t1, t2));
    hi = Math.min(hi, Math.max(t1, t2));
  }
  return hi >= lo ? [lo, hi] : null;
}

/**
 * How far along the link the cable leaves the device: past the icon AND past the name / IP
 * labels underneath it, so link lights and port labels never sit on top of the device's text.
 */
export function exitDistance(n: Internal, c: { x: number; y: number }, u: { x: number; y: number }) {
  const { x, y } = n.internals.positionAbsolute;
  const w = n.measured?.width ?? 60;
  const h = n.measured?.height ?? 74;
  const icon = rayBox(c, u, x + w / 2 - ICON_BOX / 2, y, x + w / 2 + ICON_BOX / 2, y + ICON_BOX);
  let t = icon ? icon[1] : ICON_BOX / 2;
  if (h > ICON_BOX + 1) {
    // the cable crosses the name / IP block anywhere along its way out: leave past it
    const lab = rayBox(c, u, x, y + ICON_BOX, x + w, y + h);
    if (lab && lab[1] > t) t = lab[1];
  }
  return t;
}

const LABEL_H = 15;
const labelW = (text: string) => text.length * 6.3 + 10;
/** half the label's size measured along direction u (so the label's edge, not its centre, is placed) */
const extent = (w: number, u: { x: number; y: number }) => (Math.abs(u.x) * w) / 2 + (Math.abs(u.y) * LABEL_H) / 2;

export function edgeLayout(len: number, exitA: number, exitB: number, textA: string, textB: string, ux: number, uy: number, sideSignA = 1, sideSignB = -1) {
  const u = { x: ux, y: uy };
  const p = { x: -uy, y: ux };
  const wa = labelW(textA);
  const wb = labelW(textB);
  // link lights: just outside each device
  const gap = len - exitA - exitB; // free cable between the two devices
  let dotA = exitA + Math.min(7, Math.max(gap, 0) * 0.3);
  let dotB = exitB + Math.min(7, Math.max(gap, 0) * 0.3);
  if (gap <= 0) dotA = dotB = Math.max(len / 2 - 6, 0); // devices overlap: nowhere better
  // port labels: beyond the light, never past the middle of the cable
  const ea = extent(wa, u);
  const eb = extent(wb, u);
  let la = dotA + 9 + ea;
  let lb = dotB + 9 + eb;
  let sideA = 0;
  let sideB = 0;
  if (la + ea + 4 > len - (lb + eb)) {
    // short cable: no room in line, so put the labels beside the cable, just past each device
    la = exitA + extent(wa, u) + 2;
    lb = exitB + extent(wb, u) + 2;
    const pa = extent(wa, p) + 7;
    const pb = extent(wb, p) + 7;
    const overlapAlong = la + extent(wa, u) > len - lb - extent(wb, u);
    sideA = sideSignA * pa;
    // same side and they would cover each other: stack the second one one row further out
    sideB = sideSignB * (overlapAlong && sideSignA === sideSignB ? pa + extent(wb, p) * 2 + 3 : pb);
  }
  return { dotA, dotB, la, lb, sideA, sideB };
}

const LinkEdgeView = memo(function LinkEdgeView({ id, source, target, data, selected }: EdgeProps<LinkEdge>) {
  const sn = useInternalNode(source);
  const tn = useInternalNode(target);
  if (!sn || !tn || !data) return null;
  const a = center(sn);
  const b = center(tn);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // offset parallel links
  const off = (data.idx - (data.total - 1) / 2) * 12;
  const nx = -uy * off;
  const ny = ux * off;
  const x1 = a.x + nx;
  const y1 = a.y + ny;
  const x2 = b.x + nx;
  const y2 = b.y + ny;
  const st = CABLE_STYLE[data.link.cable];
  const textA = shortIfName(data.link.a.iface) + (data.link.dce === data.link.a.device ? ' DCE' : '');
  const textB = shortIfName(data.link.b.iface) + (data.link.dce === data.link.b.device ? ' DCE' : '');
  const exitA = exitDistance(sn, a, { x: ux, y: uy });
  const exitB = exitDistance(tn, b, { x: -ux, y: -uy });
  // on a short cable the labels go beside it: pick the side facing away from each device's own labels
  const awaySide = (n: Internal, from: { x: number; y: number }, dir: number, d: number) => {
    const w = n.measured?.width ?? 60;
    const h = n.measured?.height ?? 74;
    const bx = n.internals.positionAbsolute.x + w / 2;
    const by = n.internals.positionAbsolute.y + h / 2;
    const px = from.x + dir * ux * d - bx;
    const py = from.y + dir * uy * d - by;
    return -uy * px + ux * py >= 0 ? 1 : -1;
  };
  const L = edgeLayout(len, exitA, exitB, textA, textB, ux, uy, awaySide(sn, a, 1, exitA), awaySide(tn, b, -1, exitB));
  const fromA = (d: number, side = 0) => ({ x: x1 + ux * d - uy * side, y: y1 + uy * d + ux * side });
  const fromB = (d: number, side = 0) => ({ x: x2 - ux * d - uy * side, y: y2 - uy * d + ux * side });
  const pa = fromA(L.dotA);
  const pb = fromB(L.dotB);
  const la = fromA(L.la, L.sideA);
  const lb = fromB(L.lb, L.sideB);
  const path = `M${x1},${y1} L${x2},${y2}`;
  const hl = data.highlight;
  return (
    <>
      <path d={path} stroke="transparent" strokeWidth={14} fill="none" className="react-flow__edge-interaction" />
      {(selected || hl) && <path d={path} stroke={hl ? '#338ced' : 'var(--c-accent)'} strokeOpacity={0.35} strokeWidth={8} fill="none" />}
      <path
        id={id}
        d={path}
        stroke={st.color}
        strokeWidth={st.width}
        strokeDasharray={hl ? '6 4' : st.dash}
        fill="none"
        className={hl ? 'nl-flow' : undefined}
      />
      {isSerialCable(data.link.cable) && (
        <path d={`M${(x1 + x2) / 2 - 5},${(y1 + y2) / 2 - 6} l8,4 l-6,4 l8,4`} stroke={st.color} strokeWidth={2} fill="none" />
      )}
      {hl && (
        <circle r={5} fill="#338ced" stroke="#fff" strokeWidth={1.5}>
          <animateMotion dur="1.1s" repeatCount="indefinite" path={path} />
        </circle>
      )}
      {data.link.cable !== 'wireless' && (
        <>
          <circle cx={pa.x} cy={pa.y} r={4} fill={DOT[data.aState]} stroke="var(--c-bg)" strokeWidth={1.5}>
            <title>{endTitle(data.aState)}</title>
          </circle>
          <circle cx={pb.x} cy={pb.y} r={4} fill={DOT[data.bState]} stroke="var(--c-bg)" strokeWidth={1.5}>
            <title>{endTitle(data.bState)}</title>
          </circle>
        </>
      )}
      {data.showPorts && data.link.cable !== 'wireless' && (
        <EdgeLabelRenderer>
          <PortLabel x={la.x} y={la.y} text={textA} />
          <PortLabel x={lb.x} y={lb.y} text={textB} />
        </EdgeLabelRenderer>
      )}
    </>
  );
});

function endTitle(s: EndState) {
  return s === 'up' ? 'up/up (forwarding)' : s === 'blocked' ? 'STP blocking / inconsistent (amber)' : s === 'err' ? 'err-disabled' : 'down (shutdown, no cable partner up, or protocol down)';
}

function PortLabel({ x, y, text }: { x: number; y: number; text: string }) {
  return (
    <div
      className="nodrag nopan pointer-events-none absolute rounded border border-line bg-panel/90 px-1 font-mono text-[10px] leading-tight whitespace-nowrap text-muted"
      style={{ transform: `translate(-50%,-50%) translate(${x}px,${y}px)` }}
    >
      {text}
    </div>
  );
}

const nodeTypes = { device: DeviceNode, note: NoteNodeView };
const edgeTypes = { link: LinkEdgeView };

// ---------------------------------------------------------------------------
function endState(st: DerivedState, dev: string, iface: string): EndState {
  const s = st.up.get(key(dev, iface));
  if (!s) return 'down';
  if (s.err) return 'err';
  if (!s.proto) return 'down';
  const po = st.bundle.get(key(dev, iface));
  const port = po || iface;
  for (const b of st.blocked) if (b.startsWith(`${dev}|${port}|`)) return 'blocked';
  for (const b of st.inconsistent) if (b.startsWith(`${dev}|${port}|`)) return 'blocked';
  return 'up';
}

function deviceIps(d: Device): string[] {
  if (d.type === 'wrouter') return [d.wrouter?.lanIp || ''].filter(Boolean);
  if (d.type === 'internet') return [];
  const out: string[] = [];
  for (const i of d.interfaces) {
    if (!i.ip) continue;
    if (i.switchport) continue;
    const pfx = i.mask ? maskBits(i.mask) : 0;
    out.push(isIosDevice(d) ? `${shortIfName(i.name)} ${i.ip}/${pfx}` : `${i.ip}/${pfx}`);
  }
  return out;
}
function maskBits(m: string) {
  return m.split('.').reduce((n, o) => n + (Number(o) >>> 0).toString(2).replace(/0/g, '').length, 0);
}

export function buildFlow(topo: Topology, opts: { showIps: boolean; showPorts: boolean; selected: string | null; selectedLink: string | null; hlLink?: string; connecting: boolean }) {
  const st = getState(topo);
  const nodes: AnyNode[] = Object.values(topo.devices).map((d) => ({
    id: d.id,
    type: 'device',
    position: { x: d.x, y: d.y },
    selected: d.id === opts.selected,
    data: { dev: d, ips: deviceIps(d), showIps: opts.showIps, problem: false, connecting: opts.connecting },
  }));
  for (const n of topo.notes || []) nodes.push({ id: n.id, type: 'note', position: { x: n.x, y: n.y }, zIndex: -1, data: { note: n } });
  const groups = new Map<string, Link[]>();
  const consoles = topo.links.filter((l) => isConsoleCable(l.cable) && topo.devices[l.a.device] && topo.devices[l.b.device]);
  for (const l of [...st.links, ...consoles]) {
    const k = [l.a.device, l.b.device].sort().join('~');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(l);
  }
  const edges: LinkEdge[] = [];
  for (const list of groups.values()) {
    list.forEach((l, idx) => {
      edges.push({
        id: l.id,
        type: 'link',
        source: l.a.device,
        target: l.b.device,
        sourceHandle: 'c',
        targetHandle: 'c',
        selected: l.id === opts.selectedLink,
        selectable: !l.derived,
        deletable: !l.derived,
        data: {
          link: l,
          idx,
          total: list.length,
          aState: isConsoleCable(l.cable) ? (topo.devices[l.b.device].hw?.off ? 'down' : 'up') : endState(st, l.a.device, l.a.iface),
          bState: isConsoleCable(l.cable) ? (topo.devices[l.b.device].hw?.off ? 'down' : 'up') : endState(st, l.b.device, l.b.iface),
          showPorts: opts.showPorts,
          highlight: l.id === opts.hlLink,
          animated: false,
        },
      });
    });
  }
  return { nodes, edges };
}

// ---------------------------------------------------------------------------
export function TopologyCanvas({ readOnly = false, onRequestConnect }: { readOnly?: boolean; onRequestConnect: (a: string, b: string) => void }) {
  const topo = useSim((s) => s.topo);
  const version = useSim((s) => s.version);
  const selected = useSim((s) => s.selected);
  const selectedLink = useSim((s) => s.selectedLink);
  const showIps = useSim((s) => s.showIps);
  const showPorts = useSim((s) => s.showPorts);
  const sim = useSim((s) => s.sim);
  const simStep = useSim((s) => s.simStep);
  const cableMode = useSim((s) => s.pendingConnect);
  const placing = useSim((s) => s.placing);
  const set = useSim((s) => s.set);
  const select = useSim((s) => s.select);
  const selectLink = useSim((s) => s.selectLink);
  const addDevice = useSim((s) => s.addDevice);
  const addNote = useSim((s) => s.addNote);
  const removeMany = useSim((s) => s.removeMany);
  const snapshot = useSim((s) => s.snapshot);
  const touch = useSim((s) => s.touch);
  const rf = useReactFlow();
  const wrapper = useRef<HTMLDivElement>(null);
  const connecting = !!cableMode;
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);
  const labelClick = useRef<ReturnType<typeof setTimeout>>(undefined);

  const hlLink = (sim && sim.steps[simStep]?.linkId) || undefined;
  const flow = useMemo(
    () => buildFlow(topo, { showIps, showPorts, selected, selectedLink, hlLink, connecting }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [topo, version, showIps, showPorts, selected, selectedLink, hlLink, connecting],
  );
  const [nodes, setNodes] = useState<AnyNode[]>(flow.nodes);
  useEffect(() => setNodes(flow.nodes), [flow]);

  // fit view when a different topology is loaded (not after undo / redo)
  const loadedTopo = useRef<Topology | null>(null);
  const lastPast = useRef(0);
  useEffect(() => {
    const st = useSim.getState();
    const undoRedo = st.past.length !== lastPast.current || st.future.length > 0;
    lastPast.current = st.past.length;
    if (loadedTopo.current !== topo) {
      const first = loadedTopo.current === null;
      loadedTopo.current = topo;
      // (an empty canvas is not fitted: React Flow would queue the fit and jump on the first device placed)
      const empty = !Object.keys(topo.devices).length && !topo.notes?.length;
      if ((first || !undoRedo) && !empty) setTimeout(() => rf.fitView({ padding: 0.25, maxZoom: 1.2, duration: 200 }), 50);
    }
  }, [topo, rf]);

  const onNodesChange = useCallback((changes: NodeChangeset<AnyNode>) => {
    setNodes((ns) => changes.applyTo(ns));
  }, []);

  const onDragStop = useCallback(
    (_: unknown, node: AnyNode, dragged: AnyNode[]) => {
      for (const n of dragged?.length ? dragged : [node]) {
        const d = topo.devices[n.id];
        if (d) {
          d.x = Math.round(n.position.x);
          d.y = Math.round(n.position.y);
        }
        const note = topo.notes?.find((x) => x.id === n.id);
        if (note) {
          note.x = Math.round(n.position.x);
          note.y = Math.round(n.position.y);
        }
      }
      touch();
    },
    [topo, touch],
  );

  const onConnect = useCallback(
    (c: Connection) => {
      if (readOnly || !c.source || !c.target || c.source === c.target) return;
      if (!topo.devices[c.source] || !topo.devices[c.target]) return;
      onRequestConnect(c.source, c.target);
    },
    [onRequestConnect, readOnly, topo],
  );

  const placeAt = useCallback(
    (clientX: number, clientY: number) => {
      const pl = useSim.getState().placing;
      if (!pl || readOnly) return;
      const p = rf.screenToFlowPosition({ x: clientX, y: clientY });
      if (pl.type === 'note') addNote(p.x - 10, p.y - 10, '');
      else {
        addDevice(pl.type, Math.round(p.x - 30), Math.round(p.y - ICON_BOX / 2));
        // sticky mode (Ctrl+click in the palette): keep placing, don't open each new device
        if (pl.sticky) set({ selected: null });
      }
      if (!pl.sticky) {
        set({ placing: null });
        setGhost(null);
      }
    },
    [rf, addDevice, addNote, set, readOnly],
  );

  const onDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      const type = e.dataTransfer.getData('application/packetshala-device') as DeviceType;
      if (!type || readOnly) return;
      const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
      addDevice(type, Math.round(p.x - 30), Math.round(p.y - 25));
    },
    [rf, addDevice, readOnly],
  );

  const cancelTools = () => {
    set({ placing: null, pendingConnect: null });
    setGhost(null);
  };

  // overview map (bottom right): can be hidden, resized from its top-left corner, and never
  // takes more than about a third of a small canvas
  const [mapOn, setMapOn] = usePref('minimap.on', true);
  const [mapSize, setMapSize] = usePref('minimap.width', 200);
  const mapDrag = useRef<{ x: number; w: number } | null>(null);
  const [canvasW, setCanvasW] = useState(1200);
  useEffect(() => {
    const el = wrapper.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setCanvasW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const mapW = Math.max(MAP_MIN, Math.min(mapSize, Math.round(canvasW * 0.32)));
  const mapH = Math.round(mapW * 0.66);

  return (
    <div
      ref={wrapper}
      className={cx('relative h-full w-full', placing && 'nl-placing')}
      onDragOver={(e) => (e.preventDefault(), (e.dataTransfer.dropEffect = 'move'))}
      onDrop={onDrop}
      onMouseMove={(e) => {
        if (!placing || !wrapper.current) return;
        const r = wrapper.current.getBoundingClientRect();
        setGhost({ x: e.clientX - r.left, y: e.clientY - r.top });
      }}
      onMouseLeave={() => setGhost(null)}
    >
      <ReactFlow
        nodes={nodes}
        edges={flow.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={onNodesChange}
        onNodeDragStart={() => snapshot()}
        onNodeDragStop={onDragStop}
        onSelectionDragStart={() => snapshot()}
        onSelectionDragStop={(e, ns) => onDragStop(e, ns[0], ns)}
        onConnect={onConnect}
        connectionMode={ConnectionMode.Loose}
        nodesDraggable={!readOnly}
        nodesConnectable={!readOnly}
        selectionKeyCode="Shift"
        multiSelectionKeyCode={['Control', 'Meta']}
        deleteKeyCode={readOnly ? null : ['Delete', 'Backspace']}
        onDelete={({ nodes: ns, edges: es }) =>
          removeMany(
            ns.filter((n) => n.type === 'device').map((n) => n.id),
            es.map((e) => e.id),
            ns.filter((n) => n.type === 'note').map((n) => n.id),
          )
        }
        onNodeClick={(e, n) => {
          if (placing) return placeAt(e.clientX, e.clientY);
          if (n.type !== 'device') return;
          if (cableMode) {
            if (!cableMode.a) set({ pendingConnect: { a: n.id, b: '', sticky: cableMode.sticky } });
            else if (cableMode.a !== n.id) {
              // Ctrl+click on a cable keeps the cable tool for the next connection (like Packet Tracer)
              set({ pendingConnect: cableMode.sticky ? { a: '', b: '', sticky: true } : null });
              onRequestConnect(cableMode.a, n.id);
            }
            return;
          }
          if (e.ctrlKey || e.metaKey || e.shiftKey) return; // adding to a multi-selection
          clearTimeout(labelClick.current);
          if ((e.target as HTMLElement).closest?.('[data-rename]')) {
            // a click on the name waits a moment: a double-click renames instead of opening the panel
            if (e.detail < 2) labelClick.current = setTimeout(() => select(n.id), 280);
            return;
          }
          select(n.id);
        }}
        onEdgeClick={(_, e) => selectLink(e.id)}
        onPaneClick={(e) => {
          if (placing) return placeAt(e.clientX, e.clientY);
          if (cableMode && !cableMode.sticky) set({ pendingConnect: null });
          select(null);
        }}
        onPaneContextMenu={(e) => {
          if (placing || cableMode) {
            e.preventDefault();
            cancelTools();
          }
        }}
        minZoom={0.15}
        maxZoom={3}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={24} size={1} color="var(--c-line)" />
        <Controls showInteractive={false}>
          <ControlButton onClick={() => setMapOn(!mapOn)} title={mapOn ? 'Hide the overview map' : 'Show the overview map'} aria-label={mapOn ? 'Hide the overview map' : 'Show the overview map'} aria-pressed={mapOn}>
            <MapIcon size={14} />
          </ControlButton>
        </Controls>
        {mapOn && <MiniMap pannable zoomable nodeColor={(n) => (n.type === 'note' ? '#e3cf5a' : 'var(--c-accent)')} maskColor="rgba(0,0,0,.25)" style={{ background: 'var(--c-panel)', width: mapW, height: mapH }} />}
      </ReactFlow>
      {mapOn && (
        <div
          className="absolute z-[6] h-3 w-3 cursor-nwse-resize rounded-sm border border-line bg-panel2 hover:border-accent"
          style={{ right: 15 + mapW - 6, bottom: 15 + mapH - 6 }}
          title="Drag to make the overview map bigger or smaller"
          role="separator"
          aria-label="Resize the overview map"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            mapDrag.current = { x: e.clientX, w: mapW };
          }}
          onPointerMove={(e) => {
            if (!mapDrag.current) return;
            setMapSize(Math.round(Math.max(MAP_MIN, Math.min(MAP_MAX, mapDrag.current.w + mapDrag.current.x - e.clientX))));
          }}
          onPointerUp={() => (mapDrag.current = null)}
        />
      )}
      {placing && ghost && (
        <div className="pointer-events-none absolute z-10 opacity-60" style={{ left: ghost.x - 23, top: ghost.y - 23 }}>
          {placing.type === 'note' ? <div className="rounded border border-[#e3cf5a] bg-[#fff6b3] px-2 py-1 text-[11px] text-[#3b3200]">Note</div> : <DeviceIcon type={placing.type} size={46} />}
        </div>
      )}
    </div>
  );
}
