const { OpenAI } = require("openai");

// CORS 白名單設定
const ALLOWED_ORIGINS = [
  "https://www.dhw.hk",
  "https://dhw.hk",
  "https://digitalhouse.shoplineapp.com"
];

// 檢查來源是否在白名單中
function isAllowedOrigin(origin) {
  if (!origin) return false;
  return ALLOWED_ORIGINS.some(allowed => 
    origin === allowed || origin.endsWith('.dhw.hk') || origin.endsWith('.shoplineapp.com')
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
  
  // 設定 CORS
  setCORSHeaders(res, origin);

  // 處理 OPTIONS 預檢請求
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  // 只允許 POST 請求
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  // 驗證來源
  if (!isAllowedOrigin(origin)) {
    return res.status(403).json({ error: "Origin not allowed" });
  }

  try {
    const { message, pageContext } = req.body;

    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    // 初始化 POE API 客戶端
    const client = new OpenAI({
      apiKey: process.env.POE_API_KEY,
      baseURL: "https://api.poe.com/v1",
    });

    // 建立系統訊息，包含頁面上下文
    const systemMessage = `你是 Digital House W 數碼屋 的 AI 產品專家助手。
你的任務是幫助顧客了解產品資訊和回答電腦、網絡設備相關問題。

當前頁面產品資訊：
${pageContext || "未提供頁面資訊"}

請根據以上產品資訊和你的專業知識，用繁體中文回答用戶問題。
回答要簡潔專業，如果問題與產品無關，可以提供一般性的電腦知識。`;

    // 呼叫 POE API
    const chat = await client.chat.completions.create({
      model: "digitalguy",
      messages: [
        { role: "system", content: systemMessage },
        { role: "user", content: message }
      ],
      max_tokens: 1000,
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