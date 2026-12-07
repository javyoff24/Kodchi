"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Code2, ExternalLink, Eye, LoaderCircle } from "lucide-react";
type Message = { role: "user" | "assistant"; content: string };
const suggestions = ["Zamonaviy portfolio sayti yaratib ber","Oddiy, chiroyli todo ilovasi kerak","Kofe do‘koni uchun landing page yarat"];
export default function Home() {
 const [prompt,setPrompt]=useState(""); const [messages,setMessages]=useState<Message[]>([]); const [loading,setLoading]=useState(false); const [tab,setTab]=useState<"preview"|"code">("preview"); const [error,setError]=useState("");
 const textareaRef=useRef<HTMLTextAreaElement>(null); const messagesRef=useRef<HTMLDivElement>(null);
 useEffect(()=>{messagesRef.current?.scrollTo({top:messagesRef.current.scrollHeight,behavior:"smooth"});},[messages,loading]);
 function resizeTextarea(){const el=textareaRef.current;if(!el)return;el.style.height="auto";el.style.height=`${Math.min(el.scrollHeight,150)}px`;}
 async function sendMessage(value=prompt){
  const text=value.trim();if(!text||loading)return;const next=[...messages,{role:"user" as const,content:text}];setMessages(next);setPrompt("");setError("");setLoading(true);if(textareaRef.current)textareaRef.current.style.height="auto";
  try{
   const response=await fetch("/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:next})});
   if(!response.ok){const data=await response.json().catch(()=>({}));throw new Error(data.error||"So‘rovni bajarib bo‘lmadi.");}
   if(!response.body)throw new Error("Javob oqimi mavjud emas.");
   const reader=response.body.getReader();const decoder=new TextDecoder();let answer="";let buffer="";
   setMessages([...next,{role:"assistant",content:""}]);
   while(true){const {value:chunk,done}=await reader.read();if(done)break;buffer+=decoder.decode(chunk,{stream:true});const lines=buffer.split("\n");buffer=lines.pop()||"";
    for(const line of lines){if(!line.startsWith("data: "))continue;const data=line.slice(6).trim();if(!data||data==="[DONE]")continue;try{const parsed=JSON.parse(data);answer+=parsed.choices?.[0]?.delta?.content||"";}catch{/* Wait for the next complete SSE frame. */}}
    setMessages([...next,{role:"assistant",content:answer}]);
   }
  }catch(caught){setError(caught instanceof Error?caught.message:"Kutilmagan xatolik yuz berdi.");setMessages(next);}
  finally{setLoading(false);}
 }
 function handleSubmit(event:FormEvent<HTMLFormElement>){event.preventDefault();void sendMessage();}
 return <main className="app-shell">
  <header className="topbar"><div className="brand"><span className="brand-mark">K</span><span>Kodchi</span></div><div className="top-actions"><span className="top-note">AI bilan ilova yaratish</span><span className="free-pill">✦ Tekin boshlash</span></div></header>
  <section className="workspace">
   <aside className="chat-panel">
    <div className="chat-heading"><div className="eyebrow">✦ AI APP BUILDER</div><h1>G‘oyangizni yozing.<br/>Kodchi qurib beradi.</h1><p>Oddiy tilda tushuntiring — Kodchi sizga kod va yechim tayyorlashda yordam beradi.</p></div>
    <div className="messages" ref={messagesRef}>
     {messages.length===0&&<div className="welcome-card"><h2>Nima yaratamiz?</h2><p>Quyidagi g‘oyalardan birini tanlang yoki o‘zingiznikini yozing. Boshlash tekin.</p><div className="suggestion-list">{suggestions.map(item=><button className="suggestion" key={item} onClick={()=>void sendMessage(item)}>{item} <span aria-hidden="true">↗</span></button>)}</div></div>}
     {messages.map((message,index)=><div className={`message ${message.role}`} key={index}>{message.role==="assistant"&&<span className="message-label">KODCHI AI</span>}{message.content}</div>)}
     {loading&&<div className="message assistant"><LoaderCircle size={15} className="animate-spin"/> Javob tayyorlanmoqda…</div>}
     {error&&<p role="alert" style={{color:"#fca5a5",fontSize:12}}>{error}</p>}
    </div>
    <div className="composer-wrap"><form className="composer" onSubmit={handleSubmit}>
     <textarea ref={textareaRef} value={prompt} onChange={event=>{setPrompt(event.target.value);resizeTextarea();}} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();void sendMessage();}}} placeholder="Qanday ilova yaratmoqchisiz?" rows={2} aria-label="Ilova g‘oyangiz"/>
     <div className="composer-bottom"><span className="composer-hint">Enter — yuborish · Shift+Enter — yangi qator</span><button className="send-button" type="submit" disabled={!prompt.trim()||loading} aria-label="Yuborish">{loading?<LoaderCircle size={17} className="animate-spin"/>:"↑"}</button></div>
    </form></div>
   </aside>
   <section className="preview-panel">
    <div className="preview-toolbar"><div className="preview-tabs"><button className={`preview-tab ${tab==="preview"?"active":""}`} onClick={()=>setTab("preview")}><Eye size={13} style={{display:"inline",marginRight:6}}/>Preview</button><button className={`preview-tab ${tab==="code"?"active":""}`} onClick={()=>setTab("code")}><Code2 size={13} style={{display:"inline",marginRight:6}}/>Code</button></div><div className="preview-status"><span className="status-dot"/> Demo workspace <ExternalLink size={12}/></div></div>
    <div className="preview-canvas">{tab==="preview"?<div className="browser-frame"><div className="browser-bar"><span className="browser-dot"/><span className="browser-dot"/><span className="browser-dot"/><div className="browser-url">your-project.kodchi.app</div></div><div className="preview-content"><div><div style={{color:"#65a30d",fontSize:11,fontWeight:800,letterSpacing:2}}>YOUR NEXT IDEA STARTS HERE</div><h2>G‘oyadan<br/>haqiqatga.</h2><p>Bu Kodchi preview oynasining namunasi. Keyingi bosqichda yaratilgan loyihalar shu yerda jonli ishlaydi.</p><button className="preview-cta" onClick={()=>setTab("code")}>Kod bilan tanishish →</button></div></div></div>:<div className="code-placeholder">{`// Kodchi workspace\n// Hozircha preview prototipi.\n\nexport default function App() {\n  return (\n    <main>\n      <h1>G‘oyadan haqiqatga.</h1>\n      <p>Ilovangiz shu yerda yaratiladi.</p>\n    </main>\n  );\n}`}</div>}</div>
   </section>
  </section>
 </main>;
}