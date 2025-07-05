class ChatBot {
    constructor() {
        this.chatMessages = document.getElementById('chatMessages');
        this.messageInput = document.getElementById('messageInput');
        this.sendButton = document.getElementById('sendButton');
        this.typingIndicator = document.getElementById('typingIndicator');
        this.sessionId = this.generateSessionId();
        
        this.initEventListeners();
        this.loadChatHistory();
    }
    
    generateSessionId() {
        // Generate a unique session ID for this browser session
        let sessionId = localStorage.getItem('chatbot_session_id');
        if (!sessionId) {
            sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
            localStorage.setItem('chatbot_session_id', sessionId);
        }
        return sessionId;
    }
    
    async loadChatHistory() {
        try {
            const response = await fetch(`/api/history/${this.sessionId}`);
            const data = await response.json();
            
            if (data.history && data.history.length > 0) {
                // Clear initial bot message
                this.chatMessages.innerHTML = '';
                
                // Load previous messages
                data.history.forEach(msg => {
                    this.addMessage(msg.content, msg.role === 'user' ? 'user' : 'bot', false);
                });
                
                console.log(`📚 Loaded ${data.history.length} previous messages`);
            }
        } catch (error) {
            console.error('Error loading chat history:', error);
        }
    }
    
    initEventListeners() {
        this.sendButton.addEventListener('click', () => this.sendMessage());
        this.messageInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendMessage();
            }
        });
        
        // Focus on input when page loads
        this.messageInput.focus();
        
        // Add clear history button functionality
        this.addClearHistoryButton();
    }
    
    addClearHistoryButton() {
        const header = document.querySelector('header');
        const clearButton = document.createElement('button');
        clearButton.textContent = '🗑️ Clear History';
        clearButton.className = 'clear-history-btn';
        clearButton.onclick = () => this.clearHistory();
        header.appendChild(clearButton);
    }
    
    async clearHistory() {
        if (confirm('Are you sure you want to clear all chat history?')) {
            try {
                await fetch(`/api/history/${this.sessionId}`, { method: 'DELETE' });
                this.chatMessages.innerHTML = `
                    <div class="message bot-message">
                        <div class="message-content">
                            👋 Hello! I'm your Pizza Assistant. Ask me anything about pizza - recipes, toppings, cooking tips, or anything else!
                        </div>
                    </div>
                `;
                console.log('🗑️ Chat history cleared');
            } catch (error) {
                console.error('Error clearing history:', error);
            }
        }
    }
    
    async sendMessage() {
        const message = this.messageInput.value.trim();
        if (!message) return;
        
        // Add user message to chat
        this.addMessage(message, 'user');
        this.messageInput.value = '';
        this.toggleInputState(false);
        this.showTypingIndicator();
        
        try {
            // Send message to backend with session ID
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ 
                    question: message,
                    sessionId: this.sessionId 
                })
            });
            
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
            }
            
            const data = await response.json();
            
            // Add bot response to chat
            this.hideTypingIndicator();
            this.addMessage(data.response, 'bot');
            
        } catch (error) {
            console.error('Error:', error);
            this.hideTypingIndicator();
            this.addMessage('Sorry, I encountered an error. Please try again. Error: ' + error.message, 'bot');
        } finally {
            this.toggleInputState(true);
        }
    }
      addMessage(content, sender, scroll = true) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        
        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        
        // Format the message content with rich text for bot messages
        if (sender === 'bot') {
            messageContent.innerHTML = this.formatBotMessage(content);
        } else {
            messageContent.textContent = content;
        }
        
        // Add timestamp
        const timestamp = document.createElement('div');
        timestamp.className = 'message-timestamp';
        timestamp.textContent = new Date().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
        
        messageDiv.appendChild(messageContent);
        messageDiv.appendChild(timestamp);
        this.chatMessages.appendChild(messageDiv);
        
        // Scroll to bottom with smooth animation
        if (scroll) {
            setTimeout(() => {
                this.chatMessages.scrollTop = this.chatMessages.scrollHeight;
            }, 100);
        }    }
    
    formatBotMessage(content) {
        // Enhanced formatting for bot messages with rich text and emojis
        let formatted = content;
        
        // Convert **text** to bold
        formatted = formatted.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
        
        // Convert *text* to italic
        formatted = formatted.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
        
        // Convert `code` to code blocks
        formatted = formatted.replace(/`([^`]+)`/g, '<code>$1</code>');
        
        // Convert numbered lists
        formatted = formatted.replace(/^(\d+\.\s)/gm, '<strong>🔢 $1</strong>');
        
        // Convert bullet points
        formatted = formatted.replace(/^[-•*]\s/gm, '🍕 ');
        
        // Add emojis for common pizza-related words
        const emojiMap = {
            'pizza': '🍕',
            'cheese': '🧀',
            'tomato': '🍅',
            'basil': '🌿',
            'mushroom': '🍄',
            'pepperoni': '🍖',
            'oven': '🔥',
            'dough': '🥖',
            'recipe': '📝',
            'cooking': '👨‍🍳',
            'delicious': '😋',
            'hot': '🔥',
            'crispy': '✨',
            'fresh': '🌱',
            'italian': '🇮🇹',
            'temperature': '🌡️',
            'minutes': '⏰',
            'olive oil': '🫒',
            'garlic': '🧄',
            'onion': '🧅',
            'bell pepper': '🫑',
            'sausage': '🌭',
            'bacon': '🥓',
            'mozzarella': '🧀',
            'parmesan': '🧀',
            'sauce': '🥄',
            'herbs': '🌿',
            'spicy': '🌶️',
            'bake': '🔥',
            'slice': '🔪',
            'toppings': '🎯'
        };
        
        // Add emojis (case insensitive, whole words only)
        Object.keys(emojiMap).forEach(word => {
            const regex = new RegExp(`\\b${word}\\b`, 'gi');
            formatted = formatted.replace(regex, (match) => {
                // Don't add emoji if it's already there
                const beforeMatch = formatted.substring(0, formatted.indexOf(match));
                if (beforeMatch.endsWith(emojiMap[word.toLowerCase()] + ' ')) {
                    return match;
                }
                return `${emojiMap[word.toLowerCase()]} ${match}`;
            });
        });
        
        // Convert line breaks to HTML
        formatted = formatted.replace(/\n/g, '<br>');
        
        // Highlight important sections with special styling
        formatted = formatted.replace(/^(Tip:|Note:|Important:|Warning:|Remember:)/gmi, '<span class="highlight-tip">💡 $1</span>');
        formatted = formatted.replace(/^(Ingredients?:)/gmi, '<span class="highlight-ingredients">🛒 $1</span>');
        formatted = formatted.replace(/^(Instructions?:|Directions?:)/gmi, '<span class="highlight-instructions">📋 $1</span>');
        formatted = formatted.replace(/^(Steps?:|Method:)/gmi, '<span class="highlight-steps">👣 $1</span>');
        formatted = formatted.replace(/^(Equipment:|Tools?:)/gmi, '<span class="highlight-equipment">🔧 $1</span>');
        
        // Format temperature and time mentions
        formatted = formatted.replace(/(\d+)°([CF])/g, '<span class="temperature">🌡️ $1°$2</span>');
        formatted = formatted.replace(/(\d+)\s*(minutes?|mins?|hours?|hrs?)/gi, '<span class="time">⏰ $1 $2</span>');
        
        // Format measurements
        formatted = formatted.replace(/(\d+(?:\.\d+)?)\s*(cups?|tablespoons?|teaspoons?|tbsp|tsp|oz|lbs?|grams?|kg)/gi, '<span class="measurement">📏 $1 $2</span>');
        
        return formatted;
    }
    
    showTypingIndicator() {
        this.typingIndicator.style.display = 'flex';
    }
    
    hideTypingIndicator() {
        this.typingIndicator.style.display = 'none';
    }
    
    toggleInputState(enabled) {
        this.messageInput.disabled = !enabled;
        this.sendButton.disabled = !enabled;
        
        if (enabled) {
            this.messageInput.focus();
        }
    }
}

// Initialize the chatbot when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new ChatBot();
    console.log('🍕 Pizza Assistant Web UI initialized!');
});
