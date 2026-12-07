"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import {
  ArrowDown, ArrowUp, Check, Code2, ExternalLink, Eye, FileCode2,
  LoaderCircle, Plus, Sparkles, X,
} from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };
const ideas = [
  { title: "Portfolio", description: "Shaxsiy portfolio va ishlarim", icon: "✳" },
  { title: "Landing page", description: "Mahsulot uchun zamonaviy sahifa", icon: "▤" },
  { title: "Web ilova", description: "Oddiy va qulay web dastur", icon: "⌘" },
];

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"preview" | "code">("preview");
  const [error, setError] = useState("");
  const [mobilePanel, setMobilePanel] = useState<"chat" | "preview">("chat");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const messagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesRef.current?.scrollTo({ top: messagesRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  function resizeTextarea() {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }

  async function sendMessage(value = prompt) {
    const text = value.trim();
    if (!text || loading) return;
    const next: Message[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setPrompt("");
    setError("");
    setLoading(true);
    if (textareaRef.current) textareaRef.current.style.height = "auto";

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "So‘rovni bajarib bo‘lmadi.");
      }
      if (!response.body) throw new Error("Javob oqimi mavjud emas.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      let buffer = "";
      setMessages([...next, { role: "assistant", content: "" }]);

      while (true) {
        const { value: chunk, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6).trim();
          if (!data || data === "[DONE]") continue;
          try {
            const parsed = JSON.parse(data);
            answer += parsed.choices?.[0]?.delta?.content || "";
          } catch {
            // Ignore malformed or incomplete server-sent events.
          }
        }
        setMessages([...next, { role: "assistant", content: answer }]);
      }
      if (buffer.startsWith("data: ")) {
        const data = buffer.slice(6).trim();
        if (data && data !== "[DONE]") {
          try {
            const parsed = JSON.parse(data);
            answer += parsed.choices?.[0]?.delta?.content || "";
          } catch { /* Final partial frame is safely ignored. */ }
        }
      }
      setMessages([...next, { role: "assistant", content: answer }]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kutilmagan xatolik yuz berdi.");
      setMessages(next);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage();
  }

  return (
    <main className="kodchi-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Kodchi bosh sahifa">
          <span className="brand-mark"><span /></span>
          <span>Kodchi</span>
        </a>
        <div className="topbar-center">AI yordamida yaratish</div>
        <div className="topbar-actions">
          <span className="free-label"><span className="free-dot" /> Hozircha tekin</span>
          <button className="icon-button top-add" aria-label="Yangi loyiha" onClick={() => { setMessages([]); setError(""); }}>
            <Plus size={17} />
          </button>
        </div>
      </header>

      <div className="mobile-switch">
        <button className={mobilePanel === "chat" ? "selected" : ""} onClick={() => setMobilePanel("chat")}>Chat</button>
        <button className={mobilePanel === "preview" ? "selected" : ""} onClick={() => setMobilePanel("preview")}>Ko‘rish</button>
      </div>

      <div className="workspace">
        <aside className={`chat-panel ${mobilePanel === "chat" ? "mobile-active" : ""}`}>
          <div className="chat-intro">
            <div className="intro-kicker"><Sparkles size={13} /> KODCHI AI</div>
            <h1>G‘oyangizni<br />ishga tushiring.</h1>
            <p>Yaratmoqchi bo‘lgan saytingiz yoki ilovangizni oddiy tilda tasvirlang.</p>
          </div>

          <div className="conversation" ref={messagesRef}>
            {messages.length === 0 ? (
              <div className="starter">
                <div className="starter-heading">
                  <span>Qayerdan boshlaymiz?</span>
                  <span className="starter-count">3 ta g‘oya</span>
                </div>
                <div className="idea-list">
                  {ideas.map((idea) => (
                    <button className="idea-card" key={idea.title} onClick={() => void sendMessage(`${idea.title}: ${idea.description}. Minimal va zamonaviy dizayn yarat.`)}>
                      <span className="idea-icon">{idea.icon}</span>
                      <span className="idea-copy"><strong>{idea.title}</strong><small>{idea.description}</small></span>
                      <span className="idea-arrow">↗</span>
                    </button>
                  ))}
                </div>
                <div className="starter-foot"><span className="tiny-check"><Check size={11} /></span> Boshlash tekin. G‘oyangiz sizniki.</div>
              </div>
            ) : (
              <div className="message-list">
                {messages.map((message, index) => (
                  <article className={`message ${message.role}`} key={index}>
                    {message.role === "assistant" && <div className="assistant-label"><span className="mini-mark">K</span> Kodchi</div>}
                    <div className="message-content">{message.content}</div>
                  </article>
                ))}
                {loading && <div className="typing"><span /><span /><span /> <small>Kodchi yozmoqda</small></div>}
              </div>
            )}
            {error && <div className="error-note"><X size={14} /> {error}</div>}
          </div>

          <div className="composer-area">
            <form className="composer" onSubmit={handleSubmit}>
              <textarea
                ref={textareaRef}
                value={prompt}
                onChange={(event) => { setPrompt(event.target.value); resizeTextarea(); }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder="G‘oyangizni shu yerga yozing..."
                rows={2}
                aria-label="G‘oyangizni yozing"
              />
              <div className="composer-footer">
                <span className="composer-note">Aniqroq yozsangiz, natija yaxshiroq bo‘ladi</span>
                <button className="send-button" type="submit" disabled={!prompt.trim() || loading} aria-label="Yuborish">
                  {loading ? <LoaderCircle size={16} className="spin" /> : <ArrowUp size={18} />}
                </button>
              </div>
            </form>
            <div className="privacy-note">Kodchi xatolarga yo‘l qo‘yishi mumkin. Natijani tekshirib chiqing.</div>
          </div>
        </aside>

        <section className={`preview-panel ${mobilePanel === "preview" ? "mobile-active" : ""}`}>
          <div className="preview-top">
            <div className="project-label"><span className="project-file"><FileCode2 size={14} /></span><span>Yangi loyiha</span><span className="project-separator">/</span><span className="project-muted">Untitled</span></div>
            <div className="preview-controls">
              <div className="view-tabs">
                <button className={tab === "preview" ? "active" : ""} onClick={() => setTab("preview")}><Eye size={14} /> Ko‘rish</button>
                <button className={tab === "code" ? "active" : ""} onClick={() => setTab("code")}><Code2 size={14} /> Kod</button>
              </div>
              <button className="icon-button open-button" aria-label="Preview oynasi"><ExternalLink size={15} /></button>
            </div>
          </div>

          <div className="canvas">
            {tab === "preview" ? (
              <div className="empty-preview">
                <div className="preview-symbol"><span /><span /><span /></div>
                <h2>Loyihangiz shu yerda<br />paydo bo‘ladi.</h2>
                <p>G‘oyangizni chap tomondagi chatga yozing. Kodchi sizga kod va yechim tayyorlashda yordam beradi.</p>
                <button className="preview-start" onClick={() => { setMobilePanel("chat"); textareaRef.current?.focus(); }}>
                  <Sparkles size={14} /> G‘oya yozish
                </button>
                <span className="preview-caption">LIVE PREVIEW <i /> KODCHI WORKSPACE</span>
              </div>
            ) : (
              <div className="code-empty">
                <div className="code-head"><span><Code2 size={14} /> app/page.tsx</span><span>TypeScript</span></div>
                <pre>{`export default function App() {
  return (
    <main>
      <h1>Salom, dunyo!</h1>
      <p>G‘oyangiz shu yerda hayotga keladi.</p>
    </main>
  );
}`}</pre>
                <p className="code-caption">Bu hozircha namuna kod. Haqiqiy loyiha fayllari muharriri keyingi bosqichda ulanadi.</p>
              </div>
            )}
          </div>
          <footer className="preview-footer"><span><span className="footer-dot" /> Tayyor</span><span>Uzbekcha interfeys <span className="footer-divider">·</span> Kodchi</span></footer>
        </section>
      </div>
    </main>
  );
}
