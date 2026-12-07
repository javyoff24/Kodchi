"use client";

import { FormEvent, ReactElement, ReactNode, useEffect, useMemo, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { ArrowUp, Check, Code2, Copy, Eye, FileCode2, LoaderCircle, Moon, Plus, Sparkles, Sun, Monitor, X } from "lucide-react";

type Message = { role: "user" | "assistant"; content: string };
type Files = Record<string, string>;
type Theme = "light" | "dark" | "system";

const suggestions = [
  ["✳", "Portfolio", "Shaxsiy portfolio, loyihalar va aloqa sahifasi"],
  ["▤", "Landing page", "Mahsulot uchun zamonaviy landing page"],
  ["⌘", "Web ilova", "Interaktiv dashboard yoki web dastur"]
];

function Markdown({ content }: { content: string }) {
  return (
    <div className="markdown-body">
      <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]} components={{
        pre({ children, ...props }) {
          const child = Array.isArray(children) ? children[0] : children;
          const code = child as ReactElement<{ className?: string; children?: ReactNode }>;
          const language = code?.props?.className?.replace("language-", "") || "CODE";
          const source = String(code?.props?.children ?? "").replace(/\n$/, "");
          return <div className="code-card">
            <div className="code-toolbar"><span><i /> {language}</span><button onClick={() => void navigator.clipboard.writeText(source)}><Copy size={13} /> Nusxalash</button></div>
            <pre {...props}>{children}</pre>
          </div>;
        },
        a({ href, children }) { return <a href={href} target="_blank" rel="noreferrer">{children}</a>; }
      }}>{content}</ReactMarkdown>
    </div>
  );
}

function makePreview(files: Files) {
  let html = files["index.html"] || files["src/index.html"] || "";
  if (!html) html = '<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kodchi loyiha</title></head><body><main><h1>Loyiha tayyorlanmoqda</h1><p>Agent index.html faylini yaratishi kerak.</p></main></body></html>';
  const css = files["styles.css"] || files["style.css"] || files["src/styles.css"] || "";
  const js = files["app.js"] || files["script.js"] || files["src/app.js"] || "";
  if (css) {
    if (html.includes("</head>")) html = html.replace("</head>", "<style>" + css.replace(/<\/style/gi, "<\\/style") + "</style></head>");
    else html = "<style>" + css + "</style>" + html;
  }
  if (js) {
    if (html.includes("</body>")) html = html.replace("</body>", "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script></body>");
    else html += "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script>";
  }
  return html;
}

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [files, setFiles] = useState<Files>({});
  const [activeFile, setActiveFile] = useState("index.html");
  const [theme, setTheme] = useState<Theme>("system");
  const [tab, setTab] = useState<"preview" | "code">("preview");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mobile, setMobile] = useState<"chat" | "work">("chat");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("kodchi-theme") as Theme | null;
    if (stored === "light" || stored === "dark" || stored === "system") setTheme(stored);
  }, []);

  useEffect(() => {
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      localStorage.setItem("kodchi-theme", theme);
    };
    apply();
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  const preview = useMemo(() => makePreview(files), [files]);
  const fileNames = Object.keys(files).sort();
  const hasProject = fileNames.length > 0;

  async function send(value = prompt) {
    const text = value.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setPrompt("");
    setBusy(true);
    setError("");
    setMobile("work");
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, files })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Agent so'rovni bajara olmadi.");
      if (data.files && typeof data.files === "object") {
        setFiles(data.files);
        const names = Object.keys(data.files);
        if (names.length && !names.includes(activeFile)) setActiveFile(names.includes("index.html") ? "index.html" : names[0]);
        else if (names.length && !files[activeFile]) setActiveFile(names.includes("index.html") ? "index.html" : names[0]);
      }
      setMessages([...next, { role: "assistant", content: data.message || "Loyiha fayllari yangilandi." }]);
      setTab("preview");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Noma'lum xatolik yuz berdi.");
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void send();
  }

  function editFile(value: string) {
    setFiles(current => ({ ...current, [activeFile]: value }));
    setSaved(false);
  }

  function newProject() {
    if (busy) return;
    setMessages([]);
    setFiles({});
    setActiveFile("index.html");
    setError("");
    setSaved(false);
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/"><span className="brand-icon"><span /></span><b>Kodchi</b><small>AI BUILDER</small></a>
        <div className="top-center"><span className="status-dot" /> Agent workspace</div>
        <div className="top-actions">
          <div className="theme-switch" aria-label="Mavzu">
            <button title="Light" className={theme === "light" ? "chosen" : ""} onClick={() => setTheme("light")}><Sun size={15}/></button>
            <button title="System" className={theme === "system" ? "chosen" : ""} onClick={() => setTheme("system")}><Monitor size={15}/></button>
            <button title="Dark" className={theme === "dark" ? "chosen" : ""} onClick={() => setTheme("dark")}><Moon size={15}/></button>
          </div>
          <button className="new-project" onClick={newProject}><Plus size={15}/> Yangi loyiha</button>
        </div>
      </header>

      <div className="mobile-tabs">
        <button className={mobile === "chat" ? "active" : ""} onClick={() => setMobile("chat")}>Agent</button>
        <button className={mobile === "work" ? "active" : ""} onClick={() => setMobile("work")}>Loyiha {hasProject && <span className="tab-count">{fileNames.length}</span>}</button>
      </div>

      <div className="workspace">
        <aside className={`agent-panel ${mobile === "chat" ? "mobile-show" : ""}`}>
          <div className="agent-heading">
            <div className="agent-eyebrow"><span className="sparkle-dot"><Sparkles size={13}/></span> KODCHI AGENT</div>
            <h1>G‘oyangizdan<br/>ishlaydigan ilovagacha.</h1>
            <p>Agent rejalashtiradi, fayllarni yaratadi, tekshiradi va preview'ga chiqaradi.</p>
          </div>
          <div className="chat-scroll">
            {messages.length === 0 ? <div className="suggestions">
              <div className="section-label">Boshlash uchun g‘oya</div>
              {suggestions.map(([icon, title, desc]) => <button key={title} className="suggestion" onClick={() => void send(title + ": " + desc + ". To'liq responsive, chiroyli va ishlaydigan loyiha yarat.")}>
                <span className="suggestion-icon">{icon}</span><span><b>{title}</b><small>{desc}</small></span><span className="suggestion-arrow">↗</span>
              </button>)}
              <div className="agent-capabilities"><span><Check size={12}/> Reja tuzadi</span><span><Check size={12}/> Fayllar yaratadi</span><span><Check size={12}/> Tekshiradi</span></div>
            </div> : <div className="messages">
              {messages.map((m, i) => <article className={`chat-message ${m.role}`} key={i}>
                {m.role === "assistant" && <div className="message-author"><span className="mini-logo">K</span> Kodchi Agent</div>}
                {m.role === "user" ? <div className="user-bubble">{m.content}</div> : <Markdown content={m.content}/>}
              </article>)}
              {busy && <div className="agent-running"><span className="running-icon"><LoaderCircle size={14}/></span><span><b>Agent ishlayapti</b><small>Fayllar ustida ishlayapti, tekshiryapti...</small></span><span className="running-pulse"/></div>}
            </div>}
            {error && <div className="error-box"><X size={14}/><span>{error}</span></div>}
          </div>
          <div className="composer-wrap">
            <form className="composer" onSubmit={submit}>
              <textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); }}} placeholder="Nima yaratamiz? Batafsil yozing..." rows={3}/>
              <div className="composer-bottom"><span>Enter — yuborish · Shift + Enter — yangi qator</span><button type="submit" disabled={!prompt.trim() || busy} aria-label="Yuborish">{busy ? <LoaderCircle size={16} className="spin"/> : <ArrowUp size={18}/>}</button></div>
            </form>
            <div className="composer-disclaimer">Agent bir necha bosqichda ishlaydi. Natijani preview'da ko‘ring.</div>
          </div>
        </aside>

        <section className={`project-panel ${mobile === "work" ? "mobile-show" : ""}`}>
          <div className="project-toolbar">
            <div className="project-name"><FileCode2 size={15}/><b>Workspace</b><span>/</span><small>{hasProject ? "Untitled project" : "Yangi loyiha"}</small></div>
            <div className="project-actions">
              <div className="display-tabs">
                <button className={tab === "preview" ? "active" : ""} onClick={() => setTab("preview")}><Eye size={14}/> Preview</button>
                <button className={tab === "code" ? "active" : ""} onClick={() => setTab("code")}><Code2 size={14}/> Code</button>
              </div>
              <button className="save-button" disabled={!hasProject} onClick={() => { const blob = new Blob([JSON.stringify(files, null, 2)], {type:"application/json"}); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href=url; a.download="kodchi-project.json"; a.click(); URL.revokeObjectURL(url); setSaved(true); }}><Check size={13}/> {saved ? "Saqlangan" : "Export"}</button>
            </div>
          </div>

          {tab === "preview" ? <div className="preview-area">
            {hasProject ? <iframe title="Loyiha preview" className="live-preview" sandbox="allow-scripts allow-forms allow-modals" srcDoc={preview}/> : <div className="preview-empty">
              <div className="preview-emblem"><span/><span/><span/></div>
              <h2>Loyihangiz shu yerda<br/>jonlanadi.</h2>
              <p>Agentga topshiriq bering. U loyiha fayllarini yaratib, shu oynada render qiladi.</p>
              <button onClick={() => setMobile("chat")}><Sparkles size={14}/> Agentga topshiriq berish</button>
              <small>HTML · CSS · JAVASCRIPT · LIVE PREVIEW</small>
            </div>}
          </div> : <div className="code-workspace">
            <div className="file-sidebar">
              <div className="files-title">EXPLORER <span>{fileNames.length}</span></div>
              {fileNames.map(name => <button key={name} className={activeFile === name ? "selected" : ""} onClick={() => setActiveFile(name)}><FileCode2 size={13}/>{name}</button>)}
              {!hasProject && <p>Fayllar hali yaratilmagan.</p>}
            </div>
            <div className="editor-area">
              {hasProject && files[activeFile] !== undefined ? <><div className="editor-title"><span><Code2 size={13}/>{activeFile}</span><button onClick={() => { void navigator.clipboard.writeText(files[activeFile]); setSaved(true); }}><Copy size={13}/> Nusxalash</button></div><textarea className="file-editor" spellCheck={false} value={files[activeFile]} onChange={e => editFile(e.target.value)}/></> : <div className="no-file">Kod fayllari shu yerda ko‘rinadi.</div>}
            </div>
          </div>}
          <footer className="project-footer"><span><i className={hasProject ? "green-dot" : ""}/>{hasProject ? `${fileNames.length} ta fayl · Preview tayyor` : "Loyiha kutilmoqda"}</span><span>Groq Agent <b>·</b> Kodchi</span></footer>
        </section>
      </div>
    </main>
  );
}
