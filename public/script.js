(function() {
  'use strict';

  // ========================================
  // Configuration
  // ========================================
  const API_URL = '/api/chat';
  
  // ========================================
  // DOM Elements
  // ========================================
  const elements = {
    sidebar: document.getElementById('sidebar'),
    sidebarToggle: document.getElementById('sidebar-toggle'),
    menuToggle: document.getElementById('menu-toggle'),
    chatForm: document.getElementById('chat-form'),
    chatInput: document.getElementById('chat-input'),
    sendBtn: document.getElementById('send-btn'),
    messagesContainer: document.getElementById('messages-container'),
    messagesList: document.getElementById('messages-list'),
    welcomeScreen: document.getElementById('welcome-screen'),
    productDetails: document.getElementById('product-details'),
    clearChat: document.getElementById('clear-chat')
  };

  // ========================================
  // State
  // ========================================
  let state = {
    isLoading: false,
    pageContext: '',
    conversationHistory: []
  };

  // ========================================
  // Initialize
  // ========================================
  function init() {
    extractPageContext();
    bindEvents();
    autoResizeTextarea();
    
    // 檢查是否有傳入的產品資訊（iframe 模式）
    window.addEventListener('message', handleParentMessage);
    
    // 請求父頁面發送產品資訊
    if (window.parent !== window) {
      window.parent.postMessage({ type: 'AI_ASSISTANT_READY' }, '*');
    }
  }

  // ========================================
  // Event Bindings
  // ========================================
  function bindEvents() {
    // Sidebar toggle (mobile)
    elements.menuToggle.addEventListener('click', toggleSidebar);
    elements.sidebarToggle.addEventListener('click', toggleSidebar);
    
    // Form submission
    elements.chatForm.addEventListener('submit', handleSubmit);
    
    // Input changes
    elements.chatInput.addEventListener('input', handleInputChange);
    
    // Enter to send
    elements.chatInput.addEventListener('keydown', handleKeydown);
    
    // Quick action buttons
    document.querySelectorAll('.quick-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        sendMessage(btn.dataset.question);
      });
    });
    
    // Welcome suggestions
    document.querySelectorAll('.suggestion-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        sendMessage(btn.dataset.question);
      });
    });
    
    // Clear chat
    elements.clearChat.addEventListener('click', clearChat);
    
    // Close sidebar on overlay click (mobile)
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('sidebar-overlay')) {
        toggleSidebar();
      }
    });
  }

  // ========================================
  // Sidebar
  // ========================================
  function toggleSidebar() {
    elements.sidebar.classList.toggle('open');
    
    // Handle overlay
    let overlay = document.querySelector('.sidebar-overlay');
    if (elements.sidebar.classList.contains('open')) {
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay active';
        document.body.appendChild(overlay);
      } else {
        overlay.classList.add('active');
      }
    } else if (overlay) {
      overlay.classList.remove('active');
    }
  }

  // ========================================
  // Page Context Extraction
  // ========================================
  function extractPageContext() {
    // 嘗試從 URL 參數獲取
    const urlParams = new URLSearchParams(window.location.search);
    const productParam = urlParams.get('product');
    
    if (productParam) {
      try {
        const productData = JSON.parse(decodeURIComponent(productParam));
        setProductContext(productData);
        return;
      } catch (e) {
        console.warn('無法解析產品參數');
      }
    }

    // 嘗試從頁面提取（當直接嵌入時）
    const contextData = {
      title: '',
      price: '',
      originalPrice: '',
      description: '',
      url: window.location.href
    };

    const selectors = {
      title: ['.product-title', '.product__title', 'h1.title', 'h1'],
      price: ['.product-price .price', '.product__price', '.current-price'],
      originalPrice: ['.product-price .original-price', '.compare-price'],
      description: ['.product-description', '.product__description']
    };

    for (const [key, selectorList] of Object.entries(selectors)) {
      for (const selector of selectorList) {
        const el = document.querySelector(selector);
        if (el && el.textContent.trim()) {
          contextData[key] = el.textContent.trim();
          break;
        }
      }
    }

    if (contextData.title) {
      setProductContext(contextData);
    } else {
      elements.productDetails.innerHTML = '<p class="placeholder">未偵測到產品資訊</p>';
      state.pageContext = '未提供產品資訊';
    }
  }

  // ========================================
  // Set Product Context
  // ========================================
  function setProductContext(data) {
    const parts = [];
    let html = '';

    if (data.title) {
      parts.push(`產品名稱: ${data.title}`);
      html += `<div class="product-title">${data.title}</div>`;
    }
    
    if (data.price) {
      parts.push(`售價: ${data.price}`);
      html += `<div class="product-price">${data.price}</div>`;
    }
    
    if (data.originalPrice) {
      parts.push(`原價: ${data.originalPrice}`);
      html += `<div class="product-original-price">${data.originalPrice}</div>`;
    }
    
    if (data.description) {
      const shortDesc = data.description.substring(0, 200);
      parts.push(`描述: ${shortDesc}`);
    }
    
    if (data.url) {
      parts.push(`網址: ${data.url}`);
    }

    state.pageContext = parts.join('\n\n');
    elements.productDetails.innerHTML = html || '<p class="placeholder">未偵測到產品資訊</p>';
  }

  // ========================================
  // Handle Parent Message (iframe mode)
  // ========================================
  function handleParentMessage(event) {
    if (event.data && event.data.type === 'PRODUCT_INFO') {
      setProductContext(event.data.product);
    }
  }

  // ========================================
  // Input Handling
  // ========================================
  function handleInputChange() {
    elements.sendBtn.disabled = !elements.chatInput.value.trim();
    autoResizeTextarea();
  }

  function handleKeydown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (elements.chatInput.value.trim() && !state.isLoading) {
        elements.chatForm.dispatchEvent(new Event('submit'));
      }
    }
  }

  function autoResizeTextarea() {
    const textarea = elements.chatInput;
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 150) + 'px';
  }

  // ========================================
  // Form Submit
  // ========================================
  async function handleSubmit(e) {
    e.preventDefault();
    const message = elements.chatInput.value.trim();
    if (!message || state.isLoading) return;
    
    sendMessage(message);
  }

  // ========================================
  // Send Message
  // ========================================
  async function sendMessage(message) {
    if (state.isLoading) return;

    // Hide welcome screen
    elements.welcomeScreen.classList.add('hidden');

    // Add user message
    addMessage(message, 'user');
    state.conversationHistory.push({ role: 'user', content: message });

    // Clear input
    elements.chatInput.value = '';
    elements.sendBtn.disabled = true;
    autoResizeTextarea();

    // Show typing indicator
    state.isLoading = true;
    const typingEl = showTypingIndicator();

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: message,
          pageContext: state.pageContext,
          conversationHistory: state.conversationHistory.slice(-10)
        })
      });

      const data = await response.json();
      typingEl.remove();

      if (data.success && data.reply) {
        addMessage(data.reply, 'bot');
        state.conversationHistory.push({ role: 'assistant', content: data.reply });
      } else {
        addMessage(data.error || '抱歉，發生了錯誤，請稍後再試。', 'bot', true);
      }

    } catch (error) {
      console.error('Chat error:', error);
      typingEl.remove();
      addMessage('網絡連接失敗，請檢查網絡後再試。', 'bot', true);
    } finally {
      state.isLoading = false;
      elements.chatInput.focus();
    }
  }

  // ========================================
  // Add Message to UI
  // ========================================
  function addMessage(content, type, isError = false) {
    const messageEl = document.createElement('div');
    messageEl.className = `message ${type}-message${isError ? ' error-message' : ''}`;

    const avatar = type === 'user' ? '👤' : '🤖';
    const role = type === 'user' ? '你' : 'AI 產品專家';

    messageEl.innerHTML = `
      <div class="message-avatar">${avatar}</div>
      <div class="message-content">
        <div class="message-role">${role}</div>
        <div class="message-text">${formatMessage(content)}</div>
      </div>
    `;

    elements.messagesList.appendChild(messageEl);
    scrollToBottom();
  }

  // ========================================
  // Format Message
  // ========================================
  function formatMessage(text) {
    // 基本格式化：換行轉換、連結識別
    return text
      .replace(/\n/g, '<br>')
      .replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  }

  // ========================================
  // Typing Indicator
  // ========================================
  function showTypingIndicator() {
    const typingEl = document.createElement('div');
    typingEl.className = 'message typing-message bot-message';
    typingEl.innerHTML = `
      <div class="message-avatar">🤖</div>
      <div class="message-content">
        <div class="message-role">AI 產品專家</div>
        <div class="typing-indicator">
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
    `;
    elements.messagesList.appendChild(typingEl);
    scrollToBottom();
    return typingEl;
  }

  // ========================================
  // Scroll to Bottom
  // ========================================
  function scrollToBottom() {
    requestAnimationFrame(() => {
      elements.messagesContainer.scrollTop = elements.messagesContainer.scrollHeight;
    });
  }

  // ========================================
  // Clear Chat
  // ========================================
  function clearChat() {
    elements.messagesList.innerHTML = '';
    elements.welcomeScreen.classList.remove('hidden');
    state.conversationHistory = [];
    elements.chatInput.focus();
  }

  // ========================================
  // Start App
  // ========================================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Expose API for external control
  window.DHW_AI = {
    sendMessage,
    clearChat,
    setProductContext
  };

})();