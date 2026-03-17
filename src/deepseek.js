const OpenAI = require("openai");

const client = new OpenAI({
  apiKey: process.env.DEEPSEEK_API_KEY,
  baseURL: "https://api.deepseek.com"
});

function extractJson(text) {
  let clean = (text || "").trim();
  clean = clean.replace(/^```json\s*/i, "");
  clean = clean.replace(/^```\s*/i, "");
  clean = clean.replace(/\s*```$/i, "");

  const start = clean.indexOf("{");
  const end = clean.lastIndexOf("}");

  if (start !== -1 && end !== -1) {
    clean = clean.slice(start, end + 1);
  }

  return clean;
}

function extractEmail(sender) {
  if (!sender) return "";
  const match = sender.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  return match ? match[0].toLowerCase() : "";
}

async function analyzeEmail(email, threadMemory) {
  const senderEmail = extractEmail(email.remetente);

  if (senderEmail.endsWith("@gmail.com")) {
    return {
      tipo_remetente: "pessoa",
      deve_responder: true,
      motivo: "Remetente com domínio @gmail.com tratado como pessoa.",
      resumo: "Mensagem vinda de conta pessoal Gmail.",
      resposta: `Olá! Sou o assistente do Sérgio. Recebi sua mensagem sobre "${email.assunto}". Obrigado pelo contato. Dei seguimento ao ponto principal e, se necessário, retornaremos com mais detalhes por aqui.`
    };
  }

  const prompt = `
Analise este e-mail e responda APENAS em JSON válido.

Objetivos:
1. identificar se o remetente parece pessoa ou empresa
2. resumir a intenção
3. decidir se deve responder
4. gerar resposta curta e profissional como assistente do Sérgio

Regras:
- Se for empresa: normalmente não responder
- Se for pessoa: pode responder
- Nunca dizer que é IA
- Nunca inventar fatos
- Resposta curta
- Considere o histórico da thread quando existir

Formato:
{
  "tipo_remetente": "pessoa",
  "deve_responder": true,
  "motivo": "string",
  "resumo": "string",
  "resposta": "string"
}

Histórico salvo da thread:
${JSON.stringify(threadMemory || {}, null, 2)}

E-mail atual:
${JSON.stringify(email, null, 2)}
`;

  const response = await client.chat.completions.create({
    model: "deepseek-chat",
    temperature: 0.3,
    messages: [
      {
        role: "system",
        content: "Responda somente JSON válido, sem markdown."
      },
      {
        role: "user",
        content: prompt
      }
    ]
  });

  const raw = response.choices[0].message.content || "";
  const parsed = extractJson(raw);

  try {
    return JSON.parse(parsed);
  } catch (error) {
    console.log("Resposta bruta da IA:", raw);

    return {
      tipo_remetente: "empresa",
      deve_responder: false,
      motivo: "Falha ao interpretar JSON da IA.",
      resumo: "",
      resposta: ""
    };
  }
}

module.exports = { analyzeEmail };
