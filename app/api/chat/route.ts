import { NextRequest } from "next/server";
export const runtime = "nodejs";
type ChatMessage = { role: "user" | "assistant"; content: string };
export async function POST(request: NextRequest) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return Response.json({ error: "GROQ_API_KEY sozlanmagan. .env.local fayliga API kalitini kiriting." }, { status: 503 });
  let body: { messages?: ChatMessage[] };
  try { body = await request.json(); } catch { return Response.json({ error: "Noto‘g‘ri so‘rov formati." }, { status: 400 }); }
  const messages = Array.isArray(body.messages) ? body.messages : [];
  const safeMessages = messages.filter((m): m is ChatMessage => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string").slice(-16).map(({role,content})=>({role,content:content.slice(0,12000)}));
  if (!safeMessages.length || safeMessages[safeMessages.length-1].role !== "user") return Response.json({ error: "Avval topshiriq matnini yuboring." }, { status: 400 });
  const upstream = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method:"POST", headers:{Authorization:`Bearer ${apiKey}`,"Content-Type":"application/json"},
    body:JSON.stringify({model:process.env.GROQ_MODEL||"openai/gpt-oss-20b",stream:true,temperature:0.2,max_tokens:1800,messages:[
      {role:"system",content:"Siz Kodchi nomli AI dasturlash yordamchisisiz. Foydalanuvchiga o‘zbek tilida, aniq va amaliy javob bering. Hozircha Kodchi workspace prototipidasiz: kod takliflari va tushuntirishlar bera olasiz, lekin foydalanuvchi loyihasidagi fayllarni bevosita o‘zgartirayotganingizni da’vo qilmang. Ilova yaratish topshirig‘ida avval qisqa reja, so‘ng kerakli kodni bering."},
      ...safeMessages
    ]}), signal:request.signal
  });
  if (!upstream.ok) {
    const detail=await upstream.text().catch(()=>"");
    return Response.json({error:upstream.status===429?"AI so‘rovlari vaqtincha limitga yetdi. Birozdan keyin qayta urinib ko‘ring.":`AI xizmati xatosi (${upstream.status}). ${detail.slice(0,240)}`},{status:upstream.status});
  }
  if (!upstream.body) return Response.json({error:"AI javob oqimini boshlay olmadi."},{status:502});
  return new Response(upstream.body,{headers:{"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-cache, no-transform",Connection:"keep-alive"}});
}