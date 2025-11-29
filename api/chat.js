const { OpenAI } = require("openai");

// CORS 白名單設定
const ALLOWED_ORIGINS = [
  "https://www.dhw.hk",
  "https://dhw.hk",
  "https://dhw1.shoplineapp.com",
  "http://localhost:3000"
];

// 檢查來源是否在白名單中
function isAllowedOrigin(origin) {
  if (!origin) return false;
  return ALLOWED_ORIGINS.some(allowed => 
    origin === allowed || 
    origin.endsWith('.dhw.hk') || 
    origin.endsWith('.shoplineapp.com') ||
    origin.endsWith('.vercel.app')
  );
}

// 設定 CORS headers
function setCORSHeaders(res, origin) {
  const allowedOrigin = isAllowedOrigin(origin) ? origin : ALLOWED_ORIGINS[0];
  res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Access-Control-Max-Age", "86400");
}

module.exports = async function handler(req, res) {
  const origin = req.headers.origin;
  
  setCORSHeaders(res, origin);

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { message, pageContext, conversationHistory } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    const client = new OpenAI({
      apiKey: process.env.POE_API_KEY,
      baseURL: "https://api.poe.com/v1",
    });

    // 系統訊息
    const systemMessage = `你是 Digital House W 數碼屋 的 AI 產品專家助手。
你的任務是幫助顧客了解產品資訊和回答電腦、網絡設備相關問題。

當前頁面產品資訊：
${pageContext || "未提供頁面資訊"}

指引：
- 用繁體中文回答
- 回答要簡潔專業
- 如果問題與產品相關，優先根據頁面資訊回答
- 如果問題與產品無關，可以提供一般性的電腦/網絡知識
- 保持友善和專業的態度`;

    // 建立訊息陣列
    const messages = [
      { role: "system", content: systemMessage }
    ];

    // 加入對話歷史
    if (conversationHistory && Array.isArray(conversationHistory)) {
      messages.push(...conversationHistory.slice(-10)); // 只保留最近10條
    }

    messages.push({ role: "user", content: message });

    const chat = await client.chat.completions.create({
      model: "digitalguy",
      messages: messages,
      max_tokens: 1500,
    });

    const reply = chat.choices[0]?.message?.content || "抱歉，我暫時無法回應。";

    return res.status(200).json({ 
      success: true,
      reply: reply 
    });

  } catch (error) {
    console.error("API Error:", error);
    return res.status(500).json({ 
      error: "服務暫時無法使用，請稍後再試。",
      details: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
};