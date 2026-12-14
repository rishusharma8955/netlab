import { describe, expect, it, vi } from 'vitest';

// the store keeps the workspace in localStorage; give node a tiny one
const mem = new Map<string, string>();
vi.stubGlobal('localStorage', {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k),
});
vi.stubGlobal('document', { documentElement: { classList: { toggle: () => {} } } });

const { edgeLayout, exitDistance } = await import('../Canvas');
const { useSim } = await import('../../../lib/store');
const { emptyTopology } = await import('../../../engine/devices');

type FakeNode = Parameters<typeof exitDistance>[0];
const node = (x: number, y: number, w: number, h: number) => ({ internals: { positionAbsolute: { x, y } }, measured: { width: w, height: h } }) as unknown as FakeNode;

describe('link labels stay clear of device labels', () => {
  it('a cable going down leaves below the name and IP lines, not just the icon', () => {
    // router with a name and an IP line: icon is 54 high, the whole node 92 high
    const n = node(0, 0, 140, 92);
    const c = { x: 70, y: 27 };
    expect(exitDistance(n, c, { x: 0, y: 1 })).toBeCloseTo(92 - 27);
    // sideways the cable only has to clear the icon
    expect(exitDistance(n, c, { x: 1, y: 0 })).toBeCloseTo(27);
    // going up: top of the icon
    expect(exitDistance(n, c, { x: 0, y: -1 })).toBeCloseTo(27);
  });

  it('port labels sit after the link light and never cross each other', () => {
    const L = edgeLayout(300, 65, 27, 'Fa0/0', 'Fa0', 0, 1);
    expect(L.dotA).toBeGreaterThan(65);
    expect(L.la - 7.5).toBeGreaterThan(L.dotA); // label edge after the light
    expect(L.la + 7.5).toBeLessThan(300 - L.lb - 7.5);
    expect(L.sideA).toBe(0);
  });

  it('on a short cable the labels move beside the cable, on opposite sides', () => {
    const L = edgeLayout(110, 65, 27, 'Fa0/0', 'Fa0', 0, 1);
    expect(L.sideA).toBeGreaterThan(0);
    expect(L.sideB).toBeLessThan(0);
  });
});

describe('canvas editing: undo, copy / paste, delete, notes', () => {
  it('undo and redo device placement, cables and deletes', () => {
    const s = useSim.getState();
    s.load(emptyTopology(), { projectId: null, projectName: 't', mission: null });
    const r = useSim.getState().addDevice('router', 0, 0);
    const p = useSim.getState().addDevice('pc', 0, 200);
    const t = useSim.getState().topo;
    const ri = t.devices[r].interfaces[0].name;
    const pi = t.devices[p].interfaces[0].name;
    expect(useSim.getState().connect(r, ri, p, pi, 'copper-cross')).toBeNull();
    expect(useSim.getState().topo.links).toHaveLength(1);

    useSim.getState().removeMany([p], []);
    expect(Object.keys(useSim.getState().topo.devices)).toHaveLength(1);
    expect(useSim.getState().topo.links).toHaveLength(0);

    expect(useSim.getState().undo()).toBe(true); // delete undone, cable is back
    expect(Object.keys(useSim.getState().topo.devices)).toHaveLength(2);
    expect(useSim.getState().topo.links).toHaveLength(1);
    expect(useSim.getState().undo()).toBe(true); // cable undone
    expect(useSim.getState().topo.links).toHaveLength(0);
    expect(useSim.getState().redo()).toBe(true);
    expect(useSim.getState().topo.links).toHaveLength(1);
  });

  it('copy / paste keeps cables between copied devices, gives new names and clears IPs', () => {
    const st = useSim.getState();
    st.load(emptyTopology(), { projectId: null, projectName: 't', mission: null });
    const r = useSim.getState().addDevice('router', 0, 0);
    const p = useSim.getState().addDevice('pc', 0, 200);
    const t = useSim.getState().topo;
    t.devices[r].interfaces[0].ip = '192.168.1.1';
    t.devices[r].interfaces[0].mask = '255.255.255.0';
    useSim.getState().connect(r, t.devices[r].interfaces[0].name, p, t.devices[p].interfaces[0].name, 'copper-cross');

    expect(useSim.getState().copyDevices([r, p])).toBe(2);
    const ids = useSim.getState().pasteDevices();
    expect(ids).toHaveLength(2);
    const t2 = useSim.getState().topo;
    expect(Object.keys(t2.devices)).toHaveLength(4);
    expect(t2.links).toHaveLength(2);
    const names = Object.values(t2.devices).map((d) => d.name);
    expect(new Set(names).size).toBe(4);
    const pastedRouter = ids.map((i) => t2.devices[i]).find((d) => d.type === 'router')!;
    expect(pastedRouter.interfaces[0].ip).toBeUndefined();
    expect(pastedRouter.x).not.toBe(t2.devices[r].x);
    const nl = t2.links[1];
    expect(ids).toContain(nl.a.device);
    expect(ids).toContain(nl.b.device);
  });

  it('notes and renames are undoable; bad names are refused', () => {
    useSim.getState().load(emptyTopology(), { projectId: null, projectName: 't', mission: null });
    const r = useSim.getState().addDevice('router', 0, 0);
    useSim.getState().addNote(10, 10, 'hello');
    expect(useSim.getState().topo.notes).toHaveLength(1);
    expect(useSim.getState().renameDevice(r, 'Core-1')).toBeNull();
    expect(useSim.getState().topo.devices[r].name).toBe('Core-1');
    expect(useSim.getState().renameDevice(r, '1bad')).toMatch(/start with a letter/);
    useSim.getState().undo();
    expect(useSim.getState().topo.devices[r].name).not.toBe('Core-1');
    useSim.getState().undo();
    expect(useSim.getState().topo.notes).toHaveLength(0);
  });
});
