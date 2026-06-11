import { useEffect, useState } from "react";

type HealthStatus = "checking" | "online" | "offline";

const ENDPOINTS = [
  { method: "GET",  path: "/api/",        desc: "Информация о сервисе" },
  { method: "GET",  path: "/api/healthz", desc: "Проверка состояния" },
  { method: "POST", path: "/api/send",    desc: "Типизированные сообщения (text, photo, document…)" },
  { method: "POST", path: "/api/telegram", desc: "Универсальный прокси Telegram Bot API" },
];

function StatusDot({ status }: { status: HealthStatus }) {
  const color =
    status === "online"   ? "#22c55e" :
    status === "offline"  ? "#ef4444" :
    "#f59e0b";
  const pulse = status === "online";
  return (
    <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
      {pulse && (
        <span style={{
          position: "absolute", inset: 0, borderRadius: "50%",
          background: color, opacity: 0.4,
          animation: "ping 1.5s cubic-bezier(0,0,0.2,1) infinite",
        }} />
      )}
      <span style={{
        width: 12, height: 12, borderRadius: "50%",
        background: color, display: "inline-block",
        position: "relative",
      }} />
    </span>
  );
}

export default function App() {
  const [status, setStatus] = useState<HealthStatus>("checking");
  const [checkedAt, setCheckedAt] = useState<string>("");
  const [uptime, setUptime] = useState<number>(0);
  const startRef = useState<number>(() => Date.now())[0];

  const check = async () => {
    try {
      const res = await fetch("/api/healthz");
      setStatus(res.ok ? "online" : "offline");
    } catch {
      setStatus("offline");
    }
    setCheckedAt(new Date().toLocaleTimeString("ru-RU"));
  };

  useEffect(() => {
    check();
    const healthInterval = setInterval(check, 30_000);
    const uptimeInterval = setInterval(() => {
      setUptime(Math.floor((Date.now() - startRef) / 1000));
    }, 1000);
    return () => { clearInterval(healthInterval); clearInterval(uptimeInterval); };
  }, []);

  const fmt = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return [h, m, sec].map(n => String(n).padStart(2, "0")).join(":");
  };

  return (
    <div style={{ minHeight: "100vh", background: "#0f172a", color: "#e2e8f0", fontFamily: "Inter, system-ui, sans-serif", padding: "2rem 1rem" }}>
      <style>{`
        @keyframes ping {
          75%, 100% { transform: scale(2); opacity: 0; }
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
      `}</style>

      <div style={{ maxWidth: 680, margin: "0 auto" }}>

        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "2rem" }}>
          <svg width="36" height="36" viewBox="0 0 240 240" fill="none">
            <circle cx="120" cy="120" r="120" fill="#2AABEE"/>
            <path d="M180 60L50 113l45 13 12 43 20-25 42 31 11-115z" fill="white"/>
          </svg>
          <div>
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700, color: "#f8fafc" }}>Telegram Gateway</h1>
            <p style={{ fontSize: "0.8rem", color: "#94a3b8" }}>Replit · Secure API Proxy</p>
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "1rem", marginBottom: "1.5rem" }}>
          <Card>
            <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: "0.5rem" }}>СТАТУС</div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "1.1rem", fontWeight: 600 }}>
              <StatusDot status={status} />
              {status === "online" ? "Работает" : status === "offline" ? "Недоступен" : "Проверка…"}
            </div>
            {checkedAt && <div style={{ fontSize: "0.7rem", color: "#64748b", marginTop: "0.4rem" }}>обновлено в {checkedAt}</div>}
          </Card>

          <Card>
            <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: "0.5rem" }}>АПТАЙМ СЕССИИ</div>
            <div style={{ fontSize: "1.4rem", fontWeight: 700, fontVariantNumeric: "tabular-nums", color: "#38bdf8" }}>
              {fmt(uptime)}
            </div>
          </Card>

          <Card>
            <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: "0.5rem" }}>ВЕРСИЯ</div>
            <div style={{ fontWeight: 600 }}>FastAPI 0.136</div>
            <div style={{ fontSize: "0.75rem", color: "#64748b" }}>Python 3.11 · uvicorn</div>
          </Card>
        </div>

        <Card style={{ marginBottom: "1.5rem" }}>
          <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: "1rem" }}>ENDPOINTS</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
            {ENDPOINTS.map(ep => (
              <div key={ep.path} style={{ display: "flex", alignItems: "flex-start", gap: "0.75rem" }}>
                <span style={{
                  fontSize: "0.65rem", fontWeight: 700, padding: "2px 7px",
                  borderRadius: 4, background: ep.method === "POST" ? "#1d4ed8" : "#065f46",
                  color: "white", flexShrink: 0, marginTop: 1,
                }}>
                  {ep.method}
                </span>
                <span style={{ fontFamily: "monospace", fontSize: "0.85rem", color: "#7dd3fc", flexShrink: 0 }}>{ep.path}</span>
                <span style={{ fontSize: "0.8rem", color: "#94a3b8" }}>{ep.desc}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div style={{ fontSize: "0.75rem", color: "#94a3b8", marginBottom: "0.75rem" }}>ПОДКЛЮЧЕНИЕ ИЗ CREATIO</div>
          <div style={{ background: "#0f172a", borderRadius: 8, padding: "1rem", fontFamily: "monospace", fontSize: "0.8rem", color: "#94a3b8", lineHeight: 1.7, overflowX: "auto" }}>
            <div><span style={{color:"#64748b"}}>// Заменить в Creatio:</span></div>
            <div><span style={{color:"#f8fafc"}}>URL</span> <span style={{color:"#64748b"}}>=</span> <span style={{color:"#86efac"}}>"{window.location.origin}/api/telegram"</span></div>
            <div style={{marginTop:"0.5rem"}}><span style={{color:"#64748b"}}>// Добавить заголовок:</span></div>
            <div><span style={{color:"#f8fafc"}}>X-API-Key</span><span style={{color:"#64748b"}}>:</span> <span style={{color:"#fda4af"}}>{"<ваш API ключ>"}</span></div>
            <div style={{marginTop:"0.5rem"}}><span style={{color:"#64748b"}}>// Формат тела запроса:</span></div>
            <div><span style={{color:"#93c5fd"}}>{"{"} "method"</span><span style={{color:"#64748b"}}>:</span> <span style={{color:"#86efac"}}>"sendMessage"</span><span style={{color:"#64748b"}}>,</span></div>
            <div><span style={{color:"#93c5fd"}}>&nbsp;&nbsp;"payload"</span><span style={{color:"#64748b"}}>: {"{"}</span> <span style={{color:"#93c5fd"}}>"text"</span><span style={{color:"#64748b"}}>:</span> <span style={{color:"#86efac"}}>"Уведомление"</span> <span style={{color:"#64748b"}}>{"}"} {"}"}</span></div>
          </div>
        </Card>

        <div style={{ textAlign: "center", marginTop: "1.5rem", fontSize: "0.75rem", color: "#334155" }}>
          Запросы раз в 30 сек · Автообновление
        </div>
      </div>
    </div>
  );
}

function Card({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{
      background: "#1e293b", borderRadius: 12,
      padding: "1rem 1.25rem", border: "1px solid #334155",
      ...style,
    }}>
      {children}
    </div>
  );
}
