import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

type ChatMessage = { role: "user" | "assistant"; content: string };
type ProjectFiles = Record<string, string>;

const toolDefinitions = [
  {
    type: "function",
    function: {
      name: "write_file",
      description: "Create or replace a project file. Use this to implement the requested app.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Relative file path, e.g. index.html, styles.css, app.js" },
          content: { type: "string", description: "Complete file contents" }
        },
        required: ["path", "content"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "read_file",
      description: "Read an existing project file before modifying it.",
      parameters: {
        type: "object",
        properties: { path: { type: "string" } },
        required: ["path"],
        additionalProperties: false
      }
    }
  },
  {
    type: "function",
    function: {
      name: "list_files",
      description: "List all current project files.",
      parameters: { type: "object", properties: {}, additionalProperties: false }
    }
  },
  {
    type: "function",
    function: {
      name: "finish",
      description: "Finish only after the requested app is implemented and you have reviewed its files.",
      parameters: {
        type: "object",
        properties: { summary: { type: "string", description: "Short Uzbek summary of what is ready" } },
        required: ["summary"],
        additionalProperties: false
      }
    }
  }
];

const systemPrompt = `Siz Kodchi Agent — foydalanuvchi topshirig'ini ishlaydigan web ilovaga aylantiradigan avtonom dasturchisiz. Faqat o'zbek tilida muloqot qiling.

ISH JARAYONI:
1. Talabni tahlil qiling va qisqa reja tuzing.
2. write_file orqali to'liq loyiha fayllarini yarating. Har bir faylni to'liq yozing, qisqartirmang va "qolgan kod..." kabi placeholder ishlatmang.
3. Har bir loyiha uchun index.html, styles.css, app.js fayllarini yarating. index.html styles.css va app.js fayllarini to'g'ri ulang.
4. Zamonaviy, responsive, puxta UI va haqiqiy ishlaydigan interaksiyalar yarating. Tugmalar ishlashi shart. Demo ma'lumotlar kerak bo'lsa, realistik namunalar ishlating.
5. Mavjud fayllarni saqlang va faqat kerakli joylarini yangilang. read_file/list_files dan foydalaning.
6. Fayllarni yozgach, ularni qayta o'qib mantiqiy xatolarni tekshiring. Xato topsangiz tuzating.
7. Faqat ish tugagach finish chaqiring. Javobda nima tayyor bo'lganini va qanday ishlatishni qisqa tushuntiring.

CHEKLOVLAR:
- Bu workspace statik HTML/CSS/JS preview'ni render qiladi. React/Next server talab qiladigan funksiyalarni ishlaydigan deb da'vo qilmang; bunday talab bo'lsa, preview uchun brauzerda ishlaydigan prototip yarating va cheklovni ayting.
- Hech qachon API kalitlarini, maxfiy tokenlarni yoki server sirlarini frontend fayllarga yozmang.
- Foydalanuvchi "yasab ber" desa, faqat reja yoki kod parchasini bermang — barcha kerakli fayllarni yaratib, yakunlang.
- Dizayn minimal, professional va mobilga mos bo'lsin; foydalanuvchi boshqa uslub so'rasa, o'shanga amal qiling.
- Birinchi urinishda tugatolmasangiz, tool chaqiruvlarini davom ettiring. Maksimal 10 bosqich ichida yakunlang.`;

function safePath(value: unknown) {
  if (typeof value !== "string") return null;
  const path = value.replace(/\\\\/g, "/").replace(/^\/+/, "");
  if (!path || path.split("/").some((part) => part === "..") || path.length > 120) return null;
  return path;
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return Response.json({ error: "GROQ_API_KEY sozlanmagan. Vercel → Settings → Environment Variables bo'limiga API kalitini kiriting." }, { status: 503 });

  let body: { messages?: ChatMessage[]; files?: ProjectFiles };
  try { body = await request.json(); } catch { return Response.json({ error: "Noto'g'ri so'rov formati." }, { status: 400 }); }

  const messages = Array.isArray(body.messages)
    ? body.messages.filter((m): m is ChatMessage => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string").slice(-12).map((m) => ({ role: m.role, content: m.content.slice(0, 10000) }))
    : [];
  if (!messages.length || messages[messages.length - 1].role !== "user") return Response.json({ error: "Topshiriq matnini yuboring." }, { status: 400 });

  const files: ProjectFiles = {};
  if (body.files && typeof body.files === "object") {
    for (const [key, value] of Object.entries(body.files).slice(0, 30)) {
      const path = safePath(key);
      if (path && typeof value === "string") files[path] = value.slice(0, 30000);
    }
  }

  const conversation: Array<Record<string, unknown>> = [
    { role: "system", content: systemPrompt + "\n\nHOZIRGI LOYIHA FAYLLARI:\n" + (Object.keys(files).length ? Object.keys(files).join(", ") : "Hali fayl yo'q. Yangi loyiha yarating.") },
    ...messages
  ];
  let summary = "";
  let finished = false;
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-20b";

  try {
    for (let step = 0; step < 10; step++) {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages: conversation,
          tools: toolDefinitions,
          tool_choice: "auto",
          parallel_tool_calls: false,
          temperature: 0.15,
          max_tokens: 6000
        }),
        signal: request.signal
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        return Response.json({ error: response.status === 429 ? "Groq limiti tugadi. Birozdan keyin qayta urinib ko'ring." : `Groq xatosi (${response.status}): ${detail.slice(0, 260)}`, files }, { status: response.status });
      }

      const payload = await response.json();
      const assistant = payload.choices?.[0]?.message;
      if (!assistant) throw new Error("AI bo'sh javob qaytardi.");
      conversation.push(assistant);

      const calls = assistant.tool_calls || [];
      if (!calls.length) {
        summary = assistant.content || "Agent javobni yakunladi.";
        finished = true;
        break;
      }

      for (const call of calls) {
        let args: Record<string, unknown> = {};
        try { args = JSON.parse(call.function.arguments || "{}"); } catch { /* Invalid arguments are reported to the model. */ }
        const name = call.function.name;
        let result: unknown = { ok: false, error: "Noma'lum amal." };

        if (name === "write_file") {
          const path = safePath(args.path);
          if (!path || typeof args.content !== "string") result = { ok: false, error: "Fayl yo'li yoki matni noto'g'ri." };
          else if (args.content.length > 30000) result = { ok: false, error: "Fayl 30 KB dan katta. Uni kichikroq fayllarga bo'ling." };
          else { files[path] = args.content; result = { ok: true, path, characters: args.content.length }; }
        } else if (name === "read_file") {
          const path = safePath(args.path);
          result = path && files[path] !== undefined ? { path, content: files[path] } : { ok: false, error: "Fayl topilmadi." };
        } else if (name === "list_files") {
          result = { files: Object.keys(files) };
        } else if (name === "finish") {
          if (!files["index.html"] && !files["src/index.html"]) {
            result = { ok: false, error: "Yakunlashdan oldin index.html yaratish va loyihaning asosiy fayllarini tekshirish shart." };
          } else {
            summary = typeof args.summary === "string" ? args.summary : "Loyiha tayyor.";
            finished = true;
            result = { ok: true, finished: true };
          }
        }

        conversation.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
      }
      if (finished) break;
    }
    if (!finished) summary = "Agent bosqichlar chegarasiga yetdi. Fayllar saqlandi; davom ettirish uchun yana topshiriq yuboring.";
    return Response.json({ message: summary, files, finished, steps: Math.min(10, conversation.filter((m) => m.role === "assistant").length) });
  } catch (error) {
    if (request.signal.aborted) return new Response("So'rov bekor qilindi.", { status: 499 });
    return Response.json({ error: error instanceof Error ? error.message : "Agentda noma'lum xatolik.", files }, { status: 500 });
  }
}
