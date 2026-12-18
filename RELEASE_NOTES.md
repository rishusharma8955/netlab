**What is new in 1.9.0: a new look and Ctrl+K search**

- **New look**: deeper, cleaner colours in dark and light theme, softer cards with a small lift on hover, clear focus outlines for keyboard users and short fade-in animations. If animation effects are turned off in Windows (Settings > Accessibility > Visual effects), PacketShala leaves them out too.
- **Sidebar in groups**: Practice (Simulator, Devices, Labs, Troubleshooting, Office), Learn (Learning, Quiz, Subnetting, Commands) and Track (Notes, Progress). The page you are on has a blue bar next to it, and Settings sits at the bottom. The main pages now show their icon next to the title.
- **Search everything with Ctrl+K** (or the search button at the top of the sidebar), from any page, also from the simulator:
  - pages, lessons, labs, troubleshooting tickets, office labs and commands from the Command Reference (Enter opens that command's card);
  - quick actions: switch dark/light theme, open or close the AI assistant;
  - use the arrow keys and Enter, Esc closes it; when the box is empty it lists the last things you opened.
- **New Dashboard**:
  - a **CCNA ready** ring (40% lessons + 40% labs + 20% quiz average) with the three parts next to it;
  - your **exam countdown** (set the exam date in Settings > Profile), a **practice streak** (days in a row with practice) and today's practice minutes;
  - **Continue where you left off**: your next lesson, next lab and next troubleshooting ticket, each one click away;
  - progress per CCNA module, practice minutes of the last 14 days, weak quiz topics, a timeline of recent activity and quick links to the tools.
- **CCNA Learning**: every module has a progress ring and shows its exam weight.
- **Fix**: the Dashboard and Progress pages said "practice time (last 30 days)" but showed the total of all time. They now show the last 30 days, with the all-time total underneath.
- **Fix**: the level tabs on the Labs page showed old lab numbers; they now show how many labs each level has.

**Also in 1.8.3: new lessons for RIP, EIGRP, redistribution and virtualization**

- **CCNA Learning > Module 3** has three new lessons, each in English and Hinglish with commands, common mistakes and a quiz:
  - **RIP**: hop count, v1 vs v2, classful network statements, auto-summary, split horizon, passive interfaces.
  - **EIGRP**: DUAL, AS number, metric, successor and feasible successor (FD and RD), variance.
  - **Route redistribution (concept)**: what it is, seed metrics, E2 and D EX routes. PacketShala does not simulate redistribution; the lesson says so and shows what to use instead.
- **CCNA Learning > Module 1** has a new lesson **Virtualization: VMs, containers and VRFs** (CCNA 200-301 topic 1.12): Type 1 and Type 2 hypervisors, virtual switches, containers, VRFs.
- New **Lab 36: RIPv2 between three routers**, checked automatically like the other labs. The EIGRP lab is now linked to the new EIGRP lesson.
- RIP, EIGRP and redistribution are not in the current CCNA 200-301 exam topics; the lessons say so. They are there because many classes still teach them.
- Note: there are now more lessons in total, so the "topics studied" part of your CCNA progress percentage can drop a little until you read the new ones.

**Also in 1.8.2: devices and cables at the bottom, adjustable overview map**

- **Devices and cables can sit at the bottom of the simulator**, like in Packet Tracer, so the canvas gets the full width. Pick a category on the left of the bar (Connections, Network, Wireless, End devices, WAN, Models) and its devices or cables appear next to it; the line under them names what you point at.
  - In a narrow window (less than 1000 pixels wide, for example half the screen next to Google Meet) the bar moves to the bottom by itself.
  - The small button in the palette moves it to the bottom or back to the left whenever you want; PacketShala remembers your choice.
- **The overview map** (bottom right of the canvas) can be resized: drag the small handle at its top-left corner. It is never wider than about a third of the canvas, and the map button under the zoom buttons hides or shows it. Size and on/off are remembered.

**Also in 1.8.1: smaller window for side-by-side practice**

- The PacketShala window can now be made much smaller (down to 560 x 480 instead of 1000 x 640), so it fits next to Google Meet, a video or class notes. On Windows press **Win + Left arrow** in PacketShala and **Win + Right arrow** in the other window to split the screen in half.

**Also in 1.8.0: RIP, PPP and Packet Tracer configs that paste cleanly**

- **RIP is now simulated** (it used to be "not simulated"): `router rip`, `version 1|2`, `network`, `passive-interface` (also `passive-interface default`), `no auto-summary`, `default-information originate`. Routers swap routes, the routes show up as **R** in `show ip route` (`[120/hops]`), and `show ip route rip`, `show ip rip database` and `show ip protocols` show what RIP is doing.
  - It behaves like the real protocol in the cases a CCNA lab runs into: classful `network` statements, a router with `version 2` ignoring the version 1 updates of a neighbour that has no `version` command, auto-summary breaking a discontiguous network, split horizon, a 15-hop limit and up to 4 equal paths.
  - OSPF (110) and EIGRP (90) still win over RIP (120) for the same network, as on a real router.
- **PPP on serial links**: `encapsulation ppp`, `ppp authentication chap` or `pap`, `ppp pap sent-username`. Both ends must use the same encapsulation, otherwise the link stays up/down; the port status in the Physical tab says why (for example that the two CHAP passwords are different). With CHAP each router needs `username <other router's hostname> password <same password>`; a wrong password keeps the link down. `encapsulation hdlc` goes back to the default.
- **Paste a whole config into the CLI**: paste many lines at once (for example a running-config copied from Packet Tracer) and every line runs one after another, like in a real terminal. A last line without Enter stays on the prompt.
- **Packet Tracer running-configs are accepted without errors.** Lines that PT puts in every config (`version 15.1`, `license udi ...`, `no ip cef`, `no ipv6 cef`, `spanning-tree mode pvst` on a router, `spanning-tree extend system-id`, `ip classless`, `ip flow-export version 9`, `service timestamps ...`) no longer give "% Invalid input". `interface Vlan1` on a router gets a short note instead of an error.
- **`no ip classless`** works: the router then does not use its default route for an unknown subnet of a major network it knows, the classic CCNA trick question.
- **Router security**: `security passwords min-length`, `login block-for <sec> attempts <n> within <sec>` (Telnet/SSH logins are refused for a while after too many wrong passwords) and `show login`.
- **New show commands**: `show ip interface` and `show ip interface <port>`, `show interfaces description`, `show protocols`, `show ip ospf database`, `show spanning-tree summary`, `show errdisable recovery`.
- **More switch commands are accepted**: `errdisable recovery cause/interval`, `mac address-table static ...`, `port-channel load-balance`, `vtp password`, `vtp version`, `mls qos trust`, and `history size` on lines.
- Command Reference: new **RIP**, **EIGRP** and **IPv6** categories and entries for the new commands.
- What is still not simulated, and PacketShala says so when you type it: BGP, redistribution between routing protocols, QoS (`mls qos` is accepted and does nothing), automatic errdisable recovery (the timer is stored, ports do not come back by themselves; use `shutdown` / `no shutdown`). `show ip ospf database` lists router and network LSAs, not the summary LSAs of an area border router.

**Also in 1.7.2: serial links come up like in Packet Tracer**

- **Fix: serial ports stayed "up/down".** A serial link only came up after typing `clock rate` on the DCE end, and the DCE end was always the first device you clicked, so a lab built like a Packet Tracer file (with `clock rate` typed on the other router, or not at all) never came up. Now the DCE end uses the default clock of **2000000 bps** when no `clock rate` is set, as Packet Tracer and ISR routers with IOS 15 do, so the link comes up. `clock rate 64000` still sets your own speed.
- `show controllers serial ...` shows which end is DCE and the clock it uses (your value, or "2000000 (default)"). On the DTE end it says that a `clock rate` typed there is not used.
- **New NM slot on the 2811 and 2621XM** with the **NM-4A/S** and **NM-8A/S** serial modules: an NM-8A/S gives **Serial1/0 - Serial1/7**, the same names as many Packet Tracer labs. Power the router off, pick the NM slot in the Physical tab, add the module, power on.
- Reminder: interfaces up/up does not mean every PC can ping every PC. Networks behind different routers still need routes (static routes, RIP, OSPF ...), in PacketShala and in Packet Tracer alike.

**Also in 1.7.1: more room for your network**

- **Device window floats over the canvas** (like Packet Tracer): clicking a router, switch or PC opens its CLI / Config window on top of the network instead of a wide panel on the right, so the topology stays visible behind it.
  - Drag it by its title bar, resize it from any edge or corner, and minimise it to the title bar with the arrow button. Its place and size are remembered.
  - It stays open while you click around the canvas; close it with X. Click another device to show that device in it.
  - Prefer the old side panel? The **dock** button puts it back on the right (and the window button floats it again).
- **Sidebar shows only icons** until you need it: move the mouse onto it and it opens; move away and it closes. The **pin** button at the top keeps it open all the time.
- Long CLI lines now wrap to the next line instead of running off the right edge.

**Also in 1.7.0: NetLab is now PacketShala**

- New name: the app is called **PacketShala** (a "pathshala" for packets). The program is now **PacketShala.exe** and the download **PacketShala-Windows.zip**. Everything else works as before.
- Your data comes along: on the first start PacketShala renames the NetLab-data folder next to the EXE to **PacketShala-data** (and netlab.db to packetshala.db). Progress, quiz history, notes, saved networks, the AI assistant key and the browser workspace are kept. Backups made with NetLab can still be imported.
- Updating from NetLab 1.6.3: Settings > App & updates > Check for updates > Update now. NetLab.exe is replaced by PacketShala.exe in the same folder. If you had a desktop or taskbar shortcut to NetLab.exe, delete it and make a new one to PacketShala.exe.
- Updating from NetLab 1.6.2 or older (their updater does not know the new name): download PacketShala-Windows.zip below, extract PacketShala.exe **into the same folder as NetLab.exe**, start it (your NetLab-data folder is picked up), then delete NetLab.exe.

**Also in 1.6.2**

- Fix: new Gemini API keys from Google AI Studio start with **AQ.** (older ones with AIza). PacketShala refused them with "That does not look like a Gemini API key"; both kinds are accepted now.

**Also in 1.6.1: free Google Gemini option for the AI assistant**

- The AI assistant can now use **Google Gemini** as well as Claude. Gemini has a **free tier**: get a key at aistudio.google.com > Get API key (no card; it starts with AQ. or AIza), then paste it in the assistant panel or in Settings > AI assistant.
- PacketShala chooses the newest Gemini Flash model by itself (or pick one in Settings) and switches automatically when Google retires a model, so the assistant keeps working without a PacketShala update.
- Free-tier limits: Google allows only a limited number of questions per minute and per day. When the limit is reached, PacketShala says so; wait a minute or try the next day. On the free tier Google may use what you send to improve its products.
- Switch between Gemini and Claude any time in Settings > AI assistant; both keys stay saved on your computer.

**Also in 1.6.x: AI assistant**

- **AI Assistant** button at the bottom of the sidebar, and **Ask AI** in the simulator toolbar. Ask CCNA and how-to questions in Hinglish, Hindi or English: how to connect a router and a PC, which cable to use, why a ping fails, VLAN / OSPF / NAT commands, subnetting.
- With **Include my network** ticked, the assistant reads a snapshot of your current network (devices, IPs, cables, link state, routing tables, running-configs) and answers with your real device and port names. The *network snapshot sent* link under a question shows exactly what was sent.
- In labs and troubleshooting tickets it gives a hint first and the full solution only when you ask. It is switched off during practical exams.
- Commands in answers have a Copy button. Chats are kept after a restart; **New** starts a fresh one.
- **Setup (one time):** the assistant uses Claude by Anthropic over the internet with your own API key. Create a key at platform.claude.com > API keys (separate account from claude.ai, paid per use), then paste it in the assistant panel or in Settings > AI assistant. The key stays on your computer (PacketShala-data\ai.json) and is not included in backups. Settings also lets you pick the model (Opus 5.5 / Sonnet 5.5 / Haiku 5.5) and the answer depth, and test the connection.
- Honest limits: answers can be wrong; check them with show commands and ping. The assistant cannot change your network.

**Install:** download PacketShala-Windows.zip below, extract it, run PacketShala.exe.
**Update:** in PacketShala, Settings > App & updates > Check for updates > Update now.
