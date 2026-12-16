import type { Module } from '../types';

export const m3: Module = {
  id: 'm3',
  num: 3,
  title: 'IP Connectivity',
  weight: '25%',
  intro: 'How routers decide where to send packets: the routing table, static and default routes, floating statics, OSPFv2 single-area, first-hop redundancy and longest-prefix match.',
  topics: [
    {
      id: 'm3-rtable',
      title: 'The routing table',
      en: `\`show ip route\` lists every network the router knows. Each line contains:

\`O    10.1.3.0/24 [110/2] via 10.0.12.2, 00:01:12, GigabitEthernet0/1\`

- **Code**: C connected, L local (/32 of the interface), S static, S* default static, O OSPF, O IA inter-area, O*E2 external default, D EIGRP, R RIP.
- **Prefix/length**: destination network.
- **[AD/metric]**: Administrative Distance (trust of the source) / metric (cost within the protocol).
- **via** next-hop IP, and the **exit interface**.
- **Gateway of last resort**: the default route, if any.

**Administrative distance** (lower is preferred): connected 0, static 1, eBGP 20, EIGRP 90, OSPF 110, RIP 120, external EIGRP 170, iBGP 200, unusable 255.

Route selection order: 1) **longest prefix match**, 2) lowest **AD** between sources for the same prefix, 3) lowest **metric** within a protocol (equal metrics -> ECMP load sharing).`,
      hi: `\`show ip route\` router ki "map" hai. Har line mein: **code** (C, L, S, O), **network/prefix**, **[AD/metric]**, **next hop** aur **exit interface**.

**AD (Administrative Distance)** = route source par kitna bharosa: connected 0, static 1, OSPF 110, RIP 120. Kam AD better.

Route chunne ka order: 1) **longest prefix match**, 2) kam AD, 3) kam metric.`,
      example: 'R1 learns 10.1.3.0/24 from OSPF [110/3] and has a static route to the same prefix [1/0]: only the static route is installed (lower AD).',
      commands: [
        ['show ip route', 'Full routing table'],
        ['show ip route static', 'Only static routes'],
        ['show ip route ospf', 'Only OSPF-learned routes'],
      ],
      mistakes: ['Confusing AD (between protocols) with metric (inside a protocol).', 'Thinking "L" routes are separate networks - they are the router\'s own /32 addresses.', 'Forgetting that a route whose exit interface is down is removed.'],
      quiz: [
        { q: 'What is the default administrative distance of OSPF?', o: ['90', '100', '110', '120'], a: 2, e: 'OSPF = 110.' },
        { q: 'Which route code identifies a directly connected network?', o: ['S', 'L', 'C', 'O'], a: 2, e: 'C = connected; L = local host route.' },
        { q: 'In "[110/20]", what is 20?', o: ['Administrative distance', 'Metric (cost)', 'Hop count', 'Age'], a: 1, e: 'The second number is the metric.' },
      ],
      exercise: 'Open any lab with routers, run "show ip route" and explain every line (code, prefix, AD/metric, next hop).',
    },
    {
      id: 'm3-static',
      title: 'Static routing',
      en: `A **static route** is typed manually:
\`\`\`
ip route <network> <mask> <next-hop-ip | exit-interface> [AD]
ip route 192.168.3.0 255.255.255.0 10.0.23.3
\`\`\`
- **Next-hop** form: recursive lookup; most common on Ethernet.
- **Directly attached (exit interface)**: good for point-to-point serial; on Ethernet the router must ARP for every destination (proxy ARP).
- **Fully specified**: \`ip route 192.168.3.0 255.255.255.0 g0/1 10.0.23.3\`.

Pros: no CPU/bandwidth overhead, predictable, secure. Cons: does not adapt to failures, hard to scale.

**Remember the return path!** Every router on the path needs a route to the destination *and* the source network must be reachable back.`,
      hi: `**Static route** manually likha jaata hai: \`ip route <network> <mask> <next-hop>\`.

Fayde: simple, secure, CPU kam. Nuksaan: link fail hone par apne aap change nahi hota, bade network mein mushkil.

**Return path bhoolna mat!** Ping ke liye dono taraf routes chahiye.`,
      example: 'PC1 (LAN1 192.168.1.0/24) - R1 - R2 - PC2 (LAN2 192.168.2.0/24). R1 needs "ip route 192.168.2.0 255.255.255.0 10.0.12.2"; R2 needs "ip route 192.168.1.0 255.255.255.0 10.0.12.1".',
      diagram: `LAN1 --[R1] .1  10.0.12.0/30  .2 [R2]-- LAN2
ip route LAN2 via .2        ip route LAN1 via .1`,
      commands: [
        ['ip route 192.168.2.0 255.255.255.0 10.0.12.2', 'Static route via next hop'],
        ['no ip route 192.168.2.0 255.255.255.0 10.0.12.2', 'Remove it'],
        ['show ip route static', 'Verify'],
      ],
      mistakes: ['Configuring only one direction.', 'Using a host address instead of the network address.', 'Wrong mask (e.g. 255.255.0.0 instead of 255.255.255.0).', 'Next hop that is not on a connected subnet (route not installed / recursive failure).'],
      quiz: [
        { q: 'R1 has a static route to LAN2, but pings from LAN1 to LAN2 fail. R2 has no routes configured. What is missing?', o: ['A default route on R1', 'A return route on R2 to LAN1', 'OSPF', 'NAT'], a: 1, e: 'Replies need a route back.' },
        { q: 'What is the default AD of a static route?', o: ['0', '1', '5', '110'], a: 1, e: 'Static routes have AD 1.' },
      ],
      exercise: 'Do Lab 17. Then remove the static route on R2 only and use traceroute to see where packets stop.',
      labs: ['lab-17'],
    },
    {
      id: 'm3-default',
      title: 'Default routing',
      en: `A **default route** matches **any destination** (\`0.0.0.0/0\`). It is used when no more specific route exists - typically pointing to the ISP.

\`\`\`
ip route 0.0.0.0 0.0.0.0 203.0.113.1
\`\`\`
It appears as **S\\*** and sets the **Gateway of last resort**.

- On hosts the equivalent is the **default gateway**. On a Layer 2 switch (no routing) use \`ip default-gateway\` for management traffic.
- In OSPF, the edge router can advertise its default route to others with \`default-information originate\`.
- **Stub networks** (one way out) are ideal for default routes.`,
      hi: `**Default route** (\`0.0.0.0 0.0.0.0\`) har destination se match karta hai - jab koi aur specific route na ho. Aam taur par ISP ki taraf.

Routing table mein **S\\*** aur "Gateway of last resort" dikhta hai. L2 switch par \`ip default-gateway\` use hota hai. OSPF mein \`default-information originate\` se baaki routers ko default route milta hai.`,
      example: 'Branch router with one link to HQ: instead of 20 static routes, one "ip route 0.0.0.0 0.0.0.0 s0/1/0".',
      commands: [
        ['ip route 0.0.0.0 0.0.0.0 203.0.113.1', 'Default static route'],
        ['ip default-gateway 192.168.1.1', 'L2 switch management gateway'],
        ['default-information originate', 'Advertise the default into OSPF'],
      ],
      mistakes: ['Using "ip default-gateway" on a router with ip routing enabled (ignored).', 'Two routers pointing default routes at each other (routing loop).', 'Forgetting the ISP side needs a route back (or NAT).'],
      quiz: [
        { q: 'Which route is a default route?', o: ['0.0.0.0/0', '255.255.255.255/32', '127.0.0.0/8', '0.0.0.0/32'], a: 0, e: 'Prefix length 0 matches everything.' },
        { q: 'Which command lets a Layer 2 switch reach remote management stations?', o: ['ip route 0.0.0.0 0.0.0.0', 'ip default-gateway', 'ip routing', 'default-information originate'], a: 1, e: 'L2 switches use ip default-gateway.' },
      ],
      exercise: 'Do Lab 18 and look at the "Gateway of last resort" line before and after adding the default route.',
      labs: ['lab-18'],
    },
    {
      id: 'm3-floating',
      title: 'Floating static routes',
      en: `A **floating static route** is a **backup** static route with a **higher AD** than the primary route, so it stays out of the routing table until the primary disappears.

\`\`\`
ip route 0.0.0.0 0.0.0.0 203.0.113.1          ! primary ISP (AD 1)
ip route 0.0.0.0 0.0.0.0 198.51.100.1 5       ! backup ISP (AD 5) - floats
\`\`\`
If the primary next hop's interface goes **down**, the primary is removed and the floating route is installed. To back up an **OSPF** route (AD 110) the floating static needs AD > 110, e.g. 115.

Note: a static route only disappears if its **exit interface goes down** (or the next hop becomes unresolvable). Failures further away need IP SLA tracking (not simulated in PacketShala).`,
      hi: `**Floating static route** ek **backup** route hai jiska **AD zyada** hota hai (jaise 5), isliye primary ke rehte table mein nahi aata. Primary ka interface down hote hi backup aa jaata hai.

OSPF route (110) ka backup banana ho to AD 110 se zyada rakho (jaise 115).`,
      example: 'Office with two ISPs: shut the primary ISP interface and "show ip route" shows the default via the backup ISP with [5/0].',
      commands: [
        ['ip route 0.0.0.0 0.0.0.0 198.51.100.1 5', 'Backup default route with AD 5'],
        ['show ip route', 'Only the best route is installed'],
      ],
      mistakes: ['Giving the backup the same AD (ECMP instead of backup).', 'Backup AD lower than the dynamic protocol it should back up.', 'Expecting failover when the failure is beyond the directly connected link.'],
      quiz: [
        { q: 'A router learns 10.0.0.0/8 via OSPF. Which static route acts as a floating backup?', o: ['ip route 10.0.0.0 255.0.0.0 192.0.2.1', 'ip route 10.0.0.0 255.0.0.0 192.0.2.1 100', 'ip route 10.0.0.0 255.0.0.0 192.0.2.1 120', 'ip route 10.0.0.0 255.0.0.0 192.0.2.1 1'], a: 2, e: 'AD must be greater than 110.' },
      ],
      exercise: 'Open Office Network Labs > Multiple ISP Failover. Shut the primary WAN interface and verify the backup route takes over.',
    },
    {
      id: 'm3-ospf',
      title: 'OSPF fundamentals',
      en: `**OSPF (Open Shortest Path First)** is an open-standard **link-state** routing protocol.

- Every router floods **LSAs** describing its links; all routers in an area build the same **LSDB** and run **Dijkstra SPF** to compute the shortest paths.
- **Metric = cost** = reference bandwidth / interface bandwidth (default reference 100 Mbps: FastEthernet 1, GigabitEthernet 1, Serial T1 64). Use \`auto-cost reference-bandwidth 10000\` in modern networks.
- AD **110**. Uses **IP protocol 89** and multicast **224.0.0.5** (all OSPF routers) / **224.0.0.6** (DR/BDR).
- Hierarchical **areas**; area 0 is the **backbone**. ABRs connect areas; ASBRs inject external routes.
- **Router ID**: manual \`router-id\` > highest loopback IP > highest active interface IP.

Basic configuration:
\`\`\`
router ospf 1
 router-id 1.1.1.1
 network 10.0.12.0 0.0.0.3 area 0
 network 192.168.1.0 0.0.0.255 area 0
 passive-interface g0/0
\`\`\`
The \`network\` command uses a **wildcard mask** and enables OSPF on matching interfaces (it does not advertise a "network" by itself). Interface alternative: \`ip ospf 1 area 0\`.`,
      hi: `**OSPF** open-standard **link-state** routing protocol hai. Har router apne links ki jaankari (LSA) bhejta hai, sab ek jaisa database banate hain aur **Dijkstra SPF** se shortest path nikaalte hain.

- Metric = **cost** (100 Mbps / bandwidth). AD = **110**.
- Area 0 = backbone.
- Router ID: manual > loopback > highest interface IP.

\`network\` command mein **wildcard mask** lagta hai, aur woh matching interfaces par OSPF chalu karta hai. LAN ports par \`passive-interface\` lagao (hello nahi jaayenge, network phir bhi advertise hoga).`,
      example: 'Three routers in a triangle all run "router ospf 1" with their links in area 0. Each learns the other LANs as "O" routes. When a link fails, SPF recalculates and traffic uses the remaining path.',
      diagram: `      [R1]
  .1 /    \\ .1
    /      \\
 [R2]------[R3]
   LAN2     LAN3`,
      commands: [
        ['router ospf 1', 'Start OSPF process 1'],
        ['network 10.0.0.0 0.255.255.255 area 0', 'Enable OSPF on interfaces in 10.0.0.0/8'],
        ['passive-interface g0/0', 'No hellos on the LAN'],
        ['show ip ospf neighbor', 'Neighbours and their state (FULL)'],
        ['show ip route ospf', 'Only OSPF routes'],
        ['show ip protocols', 'Router ID, networks, passive interfaces'],
      ],
      mistakes: ['Using a subnet mask instead of a wildcard in "network".', 'Making the LAN interface passive but forgetting to include its network statement.', 'Different areas on each side of a link.', 'Duplicate router IDs.'],
      quiz: [
        { q: 'What type of routing protocol is OSPF?', o: ['Distance vector', 'Link state', 'Path vector', 'Hybrid'], a: 1, e: 'OSPF is link-state using SPF.' },
        { q: 'Which wildcard mask matches exactly the /30 network 10.0.12.0?', o: ['255.255.255.252', '0.0.0.3', '0.0.0.4', '0.0.0.255'], a: 1, e: '/30 = 255.255.255.252 -> wildcard 0.0.0.3.' },
        { q: 'How is the OSPF router ID chosen if no router-id is configured and no loopbacks exist?', o: ['Lowest physical IP', 'Highest active physical interface IP', 'Random', 'MAC address'], a: 1, e: 'Highest IP of an active interface.' },
      ],
      exercise: 'Do Lab 19, then add a loopback to R1 and run "clear ip ospf process" to see the router ID change.',
      labs: ['lab-19', 'lab-27'],
    },
    {
      id: 'm3-ospf-single',
      title: 'Single-area OSPF: neighbours, DR/BDR',
      en: `**Neighbour adjacency requirements** (must match): same **subnet and mask**, same **area**, same **hello/dead timers** (default 10/40 s on Ethernet), same authentication, same MTU, unique router IDs, interface not passive, and the stub flags must match.

Neighbour states: Down -> Init -> **2-Way** -> ExStart -> Exchange -> Loading -> **Full**.

On **broadcast (Ethernet) networks** OSPF elects a **DR** and **BDR** to reduce flooding:
- Highest **OSPF priority** wins (default 1, 0 = never DR), then highest router ID.
- The election is **non-preemptive**: a better router joining later does not take over until the DR fails or the process is reset.
- DROthers become Full with the DR/BDR and stay 2-Way with each other (normal!).

Point-to-point links (serial, or \`ip ospf network point-to-point\`) have no DR/BDR.`,
      hi: `OSPF neighbour banne ke liye match hona chahiye: **same subnet/mask, same area, same hello/dead timers**, unique router ID, interface passive na ho.

States: Down -> Init -> 2-Way -> ExStart -> Exchange -> Loading -> **Full**.

Ethernet par **DR/BDR** election hota hai: sabse zyada **priority** (default 1, 0 = kabhi DR nahi), phir sabse zyada router ID. Election **preemptive nahi** hai. DROther-DROther ke beech 2-Way normal hai.`,
      example: 'R2 shows no neighbour to R3. "show ip ospf interface" reveals hello 5 on R3 vs 10 on R2 -> fix the timer.',
      commands: [
        ['ip ospf priority 100', 'Influence DR election (interface)'],
        ['ip ospf hello-interval 10', 'Hello timer (must match)'],
        ['show ip ospf neighbor', 'State and role (DR/BDR/DROTHER)'],
        ['show ip ospf interface brief', 'Area, cost, state per interface'],
        ['clear ip ospf process', 'Restart OSPF (new RID / DR election)'],
      ],
      mistakes: ['Expecting a new higher-priority router to become DR immediately.', 'Mismatched hello/dead intervals.', 'Making a transit interface passive (no neighbours).'],
      quiz: [
        { q: 'Which parameters must match for two OSPF routers to become neighbours? (Choose two)', o: ['Router ID', 'Area ID', 'Hello and dead intervals', 'Process ID', 'OSPF priority'], a: [1, 2], e: 'Area and timers must match; process IDs are local; RIDs must differ.' },
        { q: 'An interface has OSPF priority 0. What does this mean?', o: ['It will always be DR', 'It can never be DR or BDR', 'OSPF is disabled', 'It is passive'], a: 1, e: 'Priority 0 = ineligible.' },
        { q: 'What is the normal final state between two DROTHER routers on the same LAN?', o: ['Full', '2-Way', 'ExStart', 'Init'], a: 1, e: 'DROthers only form full adjacencies with the DR/BDR.' },
      ],
      exercise: 'Open Troubleshooting > "OSPF neighbours missing" and find the mismatch.',
      labs: ['lab-27', 'lab-30'],
    },
    {
      id: 'm3-fhrp',
      title: 'First Hop Redundancy (HSRP, VRRP, GLBP)',
      en: `Hosts have one default gateway. If that router fails, they lose connectivity. **FHRPs** let two or more routers share a **virtual IP (VIP) and virtual MAC** that hosts use as their gateway.

| Protocol | Standard | Roles | Load balancing |
|---|---|---|---|
| **HSRP** | Cisco | Active / Standby | per group |
| **VRRP** | IEEE (RFC 5798) | Master / Backup | per group |
| **GLBP** | Cisco | AVG / AVF | yes, per host (multiple vMACs) |

HSRP details: version 1 vMAC **0000.0c07.acXX** (XX = group), version 2 0000.0c9f.fXXX; default priority **100** (highest wins, then highest IP); **preemption is off by default** (\`standby 1 preempt\`); hellos every 3 s, hold 10 s.
\`\`\`
interface g0/0
 ip address 192.168.1.2 255.255.255.0
 standby 1 ip 192.168.1.1
 standby 1 priority 110
 standby 1 preempt
\`\`\``,
      hi: `PC ka ek hi gateway hota hai - woh router fail ho jaaye to sab ruk jaata hai. **FHRP** (HSRP, VRRP, GLBP) do routers ko ek **virtual IP + virtual MAC** share karne deta hai.

HSRP: Active/Standby, default priority **100**, zyada priority Active banta hai. **Preempt default off** hai. vMAC 0000.0c07.acXX.

PCs ka gateway = **virtual IP**, kisi router ka real IP nahi.`,
      example: 'R1 (priority 110) is Active for VIP 192.168.1.1, R2 is Standby. Shut R1 G0/0: R2 becomes Active within the hold time and PCs keep pinging the Internet.',
      commands: [
        ['standby 1 ip 192.168.1.1', 'Join HSRP group 1 with this VIP'],
        ['standby 1 priority 110', 'Prefer this router'],
        ['standby 1 preempt', 'Take back the Active role when recovered'],
        ['show standby brief', 'Group, priority, state, active/standby routers'],
      ],
      mistakes: ['Setting the PC gateway to a router real IP instead of the VIP.', 'Forgetting preempt and wondering why the primary does not take over again.', 'Different VIPs or group numbers on the two routers.'],
      quiz: [
        { q: 'Which FHRP is an open standard?', o: ['HSRP', 'GLBP', 'VRRP', 'CDP'], a: 2, e: 'VRRP is IETF standard.' },
        { q: 'What is the default HSRP priority?', o: ['0', '1', '100', '255'], a: 2, e: 'Default 100; higher wins.' },
        { q: 'What should hosts use as their default gateway in an HSRP group?', o: ['The Active router physical IP', 'The virtual IP', 'The Standby router IP', 'The HSRP multicast address'], a: 1, e: 'Hosts use the VIP.' },
      ],
      exercise: 'Do Lab 29 (Redundant Network Design): configure HSRP, then shut the Active router interface and keep a ping running from a PC.',
      labs: ['lab-29'],
    },
    {
      id: 'm3-lpm',
      title: 'Longest prefix match',
      en: `When several routes match a destination, the router uses the one with the **longest prefix (most specific mask)** - **before** looking at AD or metric.

Example routing table:
| Route | Next hop |
|---|---|
| 10.0.0.0/8 | A |
| 10.1.0.0/16 | B |
| 10.1.1.0/24 | C |
| 0.0.0.0/0 | D |

- 10.1.1.77 -> matches /8, /16, /24 and /0 -> **/24 wins -> C**
- 10.1.9.9 -> /16 -> **B**
- 10.200.1.1 -> /8 -> **A**
- 172.16.1.1 -> only the default -> **D**

How to match by hand: convert the destination and route to binary and compare the first *n* bits, or use the block size (e.g. /20 = blocks of 16 in the 3rd octet).`,
      hi: `Jab kai routes match karein, router **sabse lamba prefix (sabse specific)** wala route chunta hai - AD aur metric se bhi pehle.

Example: 10.1.1.77 ke liye /8, /16, /24 sab match - **/24 jeetega**. Koi match na ho to default route (/0).`,
      example: 'R1 has "S 10.1.0.0/16 via R2" and "O 10.1.1.0/24 via R3" (AD 110). Traffic to 10.1.1.5 goes to R3 even though the static route has a lower AD, because /24 is longer.',
      mistakes: ['Choosing the route with the lowest AD first.', 'Miscalculating which prefix a destination falls in.'],
      quiz: [
        { q: 'Routes: 172.16.0.0/16 via A, 172.16.32.0/20 via B, 172.16.40.0/24 via C. Where is 172.16.40.9 sent?', o: ['A', 'B', 'C', 'Dropped'], a: 2, e: '/24 is the longest matching prefix.' },
        { q: 'Same table: where is 172.16.47.200 sent?', o: ['A', 'B', 'C', 'Dropped'], a: 1, e: '172.16.32.0/20 covers 32.0-47.255; 40.0/24 does not contain .47.' },
      ],
      exercise: 'In a lab with OSPF, add a more specific static route and verify with traceroute which path is used.',
    },
  ],
};
