(function() {
  'use strict';

  // API 配置 - 部署後更改為你的 Vercel URL
  const API_URL = window.DHW_AI_CONFIG?.apiUrl || '/api/chat';
  
  // DOM 元素
  const chatToggle = document.getElementById('chat-toggle');
  const chatContainer = document.getElementById('chat-container');
  const chatMinimize = document.getElementById('chat-minimize');
  const chatMessages = document.getElementById('chat-messages');
  const chatForm = document.getElementById('chat-form');
  const chatInput = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-btn');
  const pageContextDisplay = document.getElementById('page-context-display');

  // 狀態
  let isOpen = false;
  let isLoading = false;
  let pageContext = '';

  // 初始化
  function init() {
    extractPageContext();
    bindEvents();
  }

  // 綁定事件
  function bindEvents() {
    chatToggle.addEventListener('click', toggleChat);
    chatMinimize.addEventListener('click', toggleChat);
    chatForm.addEventListener('submit', handleSubmit);
    
    // 按 Escape 關閉
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen) {
        toggleChat();
      }
    });
  }

  // 切換聊天視窗
  function toggleChat() {
    isOpen = !isOpen;
    chatContainer.classList.toggle('active', isOpen);
    chatToggle.classList.toggle('active', isOpen);
    
    if (isOpen) {
      setTimeout(() => chatInput.focus(), 300);
    }
  }

  // 提取頁面產品資訊
  function extractPageContext() {
    const contextData = {
      url: window.location.href,
      title: '',
      price: '',
      originalPrice: '',
      description: '',
      specs: [],
      brand: '',
      category: ''
    };

    try {
      // Shopline 產品頁面選擇器
      const selectors = {
        title: [
          '.product-title',
          '.product__title',
          'h1.title',
          '[data-product-title]',
          '.product-name',
          'h1'
        ],
        price: [
          '.product-price .price',
          '.product__price',
          '[data-product-price]',
          '.current-price',
          '.sale-price'
        ],
        originalPrice: [
          '.product-price .original-price',
          '.compare-price',
          '[data-compare-price]',
          '.was-price'
        ],
        description: [
          '.product-description',
          '.product__description',
          '[data-product-description]',
          '.description-content'
        ]
      };

      // 提取標題
      for (const selector of selectors.title) {
        const el = document.querySelector(selector);
        if (el && el.textContent.trim()) {
          contextData.title = el.textContent.trim();
          break;
        }
      }

      // 提取價格
      for (const selector of selectors.price) {
        const el = document.querySelector(selector);
        if (el && el.textContent.trim()) {
          contextData.price = el.textContent.trim();
          break;
        }
      }

      // 提取原價
      for (const selector of selectors.originalPrice) {
        const el = document.querySelector(selector);
        if (el && el.textContent.trim()) {
          contextData.originalPrice = el.textContent.trim();
          break;
        }
      }

      // 提取描述
      for (const selector of selectors.description) {
        const el = document.querySelector(selector);
        if (el && el.textContent.trim()) {
          contextData.description = el.textContent.trim().substring(0, 500);
          break;
        }
      }

      // 提取規格（如果有表格）
      const specRows = document.querySelectorAll('.product-specs tr, .specifications tr');
      specRows.forEach(row => {
        const cells = row.querySelectorAll('td, th');
        if (cells.length >= 2) {
          contextData.specs.push(`${cells[0].textContent.trim()}: ${cells[1].textContent.trim()}`);
        }
      });

      // 建立上下文字串
      const parts = [];
      if (contextData.title) parts.push(`產品名稱: ${contextData.title}`);
      if (contextData.price) parts.push(`售價: ${contextData.price}`);
      if (contextData.originalPrice) parts.push(`原價: ${contextData.originalPrice}`);
      if (contextData.description) parts.push(`描述: ${contextData.description}`);
      if (contextData.specs.length > 0) parts.push(`規格:\n${contextData.specs.join('\n')}`);
      parts.push(`頁面網址: ${contextData.url}`);

      pageContext = parts.join('\n\n');

      // 顯示已讀取的頁面資訊
      if (contextData.title) {
        pageContextDisplay.textContent = `📄 已讀取: ${contextData.title}`;
        pageContextDisplay.classList.add('active');
      }

    } catch (error) {
      console.warn('無法提取頁面資訊:', error);
      pageContext = `頁面網址: ${window.location.href}`;
    }
  }

  // 處理表單提交
  async function handleSubmit(e) {
    e.preventDefault();
    
    const message = chatInput.value.trim();
    if (!message || isLoading) return;

    // 添加用戶訊息
    addMessage(message, 'user');
    chatInput.value = '';
    
    // 顯示載入動畫
    isLoading = true;
    sendBtn.disabled = true;
    const typingEl = showTypingIndicator();

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: message,
          pageContext: pageContext
        })
      });

      const data = await response.json();

      // 移除載入動畫
      typingEl.remove();

      if (data.success && data.reply) {
        addMessage(data.reply, 'bot');
      } else {
        addMessage(data.error || '抱歉，發生了錯誤，請稍後再試。', 'bot', true);
      }

    } catch (error) {
      console.error('Chat error:', error);
      typingEl.remove();
      addMessage('網絡連接失敗，請檢查網絡後再試。', 'bot', true);
    } finally {
      isLoading = false;
      sendBtn.disabled = false;
      chatInput.focus();
    }
  }

  // 添加訊息到聊天視窗
  function addMessage(content, type, isError = false) {
    const messageEl = document.createElement('div');
    messageEl.className = `message ${type}-message${isError ? ' error-message' : ''}`;
    
    const contentEl = document.createElement('div');
    contentEl.className = 'message-content';
    contentEl.textContent = content;
    
    messageEl.appendChild(contentEl);
    chatMessages.appendChild(messageEl);
    
    // 滾動到底部
    scrollToBottom();
  }

  // 顯示輸入中動畫
  function showTypingIndicator() {
    const typingEl = document.createElement('div');
    typingEl.className = 'typing-indicator';
    typingEl.innerHTML = '<span></span><span></span><span></span>';
    chatMessages.appendChild(typingEl);
    scrollToBottom();
    return typingEl;
  }

  // 滾動到底部
  function scrollToBottom() {
    requestAnimationFrame(() => {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    });
  }

  // 頁面載入完成後初始化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // 暴露全局配置（供嵌入使用）
  window.DHW_AI_Assistant = {
    open: () => { if (!isOpen) toggleChat(); },
    close: () => { if (isOpen) toggleChat(); },
    toggle: toggleChat
  };

})();