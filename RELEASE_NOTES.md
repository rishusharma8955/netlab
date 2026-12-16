**What is new in 1.6.3**

- Preparation for the new name: NetLab is being renamed to **PacketShala**. This update teaches the updater to accept the PacketShala release, so the next update arrives with one click. When it is installed, NetLab.exe is replaced by PacketShala.exe in the same folder and your data moves along automatically. If you made a desktop shortcut to NetLab.exe, make a new one to PacketShala.exe after that update.

**Also in 1.6.2**

- Fix: new Gemini API keys from Google AI Studio start with **AQ.** (older ones with AIza). NetLab refused them with "That does not look like a Gemini API key"; both kinds are accepted now.

**Also in 1.6.1: free Google Gemini option for the AI assistant**

- The AI assistant can now use **Google Gemini** as well as Claude. Gemini has a **free tier**: get a key at aistudio.google.com > Get API key (no card; it starts with AQ. or AIza), then paste it in the assistant panel or in Settings > AI assistant.
- NetLab chooses the newest Gemini Flash model by itself (or pick one in Settings) and switches automatically when Google retires a model, so the assistant keeps working without a NetLab update.
- Free-tier limits: Google allows only a limited number of questions per minute and per day. When the limit is reached, NetLab says so; wait a minute or try the next day. On the free tier Google may use what you send to improve its products.
- Switch between Gemini and Claude any time in Settings > AI assistant; both keys stay saved on your computer.

**Also in 1.6.x: AI assistant**

- **AI Assistant** button at the bottom of the sidebar, and **Ask AI** in the simulator toolbar. Ask CCNA and how-to questions in Hinglish, Hindi or English: how to connect a router and a PC, which cable to use, why a ping fails, VLAN / OSPF / NAT commands, subnetting.
- With **Include my network** ticked, the assistant reads a snapshot of your current network (devices, IPs, cables, link state, routing tables, running-configs) and answers with your real device and port names. The *network snapshot sent* link under a question shows exactly what was sent.
- In labs and troubleshooting tickets it gives a hint first and the full solution only when you ask. It is switched off during practical exams.
- Commands in answers have a Copy button. Chats are kept after a restart; **New** starts a fresh one.
- **Setup (one time):** the assistant uses Claude by Anthropic over the internet with your own API key. Create a key at platform.claude.com > API keys (separate account from claude.ai, paid per use), then paste it in the assistant panel or in Settings > AI assistant. The key stays on your computer (NetLab-data\ai.json) and is not included in backups. Settings also lets you pick the model (Opus 5.5 / Sonnet 5.5 / Haiku 5.5) and the answer depth, and test the connection.
- Honest limits: answers can be wrong; check them with show commands and ping. The assistant cannot change your network.

**Install:** download NetLab-Windows.zip below, extract it, run NetLab.exe.
**Update:** in NetLab, Settings > App & updates > Check for updates > Update now.
