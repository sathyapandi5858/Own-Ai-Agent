class AIVoiceAssistant {
    constructor() {
        // API Configuration - Updated with new keys
        this.GOOGLE_API_KEY = 'AIzaSyD8RU0kFcfkDQd1R2ped-ZmRxtnCDmHi70';
        this.LIVEKIT_URL = 'wss://jarvis-s2yedhhl.livekit.cloud';
        this.LIVEKIT_API_KEY = 'APIQbVDGoKymUnQ';
        this.LIVEKIT_API_SECRET = 'QRQN6wzUnmWzZJMLRHBTtTaDTywSOjsGaDboHbDclEF';
        
        // Google AI API endpoint
        this.GOOGLE_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${this.GOOGLE_API_KEY}`;
        
        // State
        this.isListening = false;
        this.isSpeaking = false;
        this.isProcessing = false;
        this.isOnline = navigator.onLine;
        this.recognition = null;
        this.synthesis = window.speechSynthesis;
        this.conversation = [];
        this.retryCount = 0;
        this.maxRetries = 3;
        this.aiConnected = false;

        // Initialize components
        this.initSpeechRecognition();
        this.initEventListeners();
        this.updateStatus('Initializing...');
        
        // Test AI connection
        this.testAIConnection();
        
        // Check network status
        this.setupNetworkListeners();
    }

    async testAIConnection() {
        try {
            const response = await this.callGoogleAI("Hello, test connection");
            this.aiConnected = true;
            this.updateStatus('AI Connected');
            console.log('AI connection test successful');
        } catch (error) {
            console.error('AI connection test failed:', error);
            this.aiConnected = false;
            this.updateStatus('AI Offline');
            this.showError('Failed to connect to AI service. Check your API key and internet connection.');
        }
    }

    async callGoogleAI(text) {
        const requestBody = {
            contents: [{
                parts: [{
                    text: `You are ARIA, a helpful and friendly AI assistant. Keep responses conversational, concise (under 100 words), and engaging. User: ${text}`
                }]
            }]
        };

        const response = await fetch(this.GOOGLE_API_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            throw new Error(`API request failed: ${response.status}`);
        }

        const data = await response.json();
        return data.candidates[0].content.parts[0].text;
    }

    initSpeechRecognition() {
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = false;
            this.recognition.interimResults = false;
            this.recognition.lang = 'en-US';

            this.recognition.onstart = () => {
                this.isListening = true;
                this.updateStatus('Listening...');
                this.animateListening(true);
                document.getElementById('micButton').classList.add('listening');
            };

            this.recognition.onresult = (event) => {
                const transcript = event.results[0][0].transcript;
                this.handleUserInput(transcript);
            };

            this.recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                this.updateStatus('Speech Error');
                this.stopListening();
            };

            this.recognition.onend = () => {
                this.stopListening();
            };
        } else {
            console.warn('Speech recognition not supported');
            this.updateStatus('Speech Not Supported');
        }
    }

    initEventListeners() {
        // Microphone button
        document.getElementById('micButton')?.addEventListener('click', () => {
            this.toggleListening();
        });

        // Send button and text input
        document.getElementById('sendButton')?.addEventListener('click', () => {
            this.handleTextInput();
        });

        document.getElementById('textInput')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.handleTextInput();
            }
        });

        // Clear conversation
        document.getElementById('clearButton')?.addEventListener('click', () => {
            this.clearConversation();
        });

        // Error modal
        document.getElementById('retryButton')?.addEventListener('click', () => {
            this.hideError();
            this.retryCount = 0;
            this.testAIConnection();
        });

        document.getElementById('closeErrorModal')?.addEventListener('click', () => {
            this.hideError();
        });
    }

    setupNetworkListeners() {
        window.addEventListener('online', () => {
            this.isOnline = true;
            this.updateStatus('Back Online');
            this.testAIConnection();
        });

        window.addEventListener('offline', () => {
            this.isOnline = false;
            this.aiConnected = false;
            this.updateStatus('Offline');
        });
    }

    toggleListening() {
        if (!this.recognition) {
            this.showError('Speech recognition not supported in your browser');
            return;
        }

        if (this.isListening) {
            this.stopListening();
        } else {
            this.startListening();
        }
    }

    startListening() {
        if (this.recognition && !this.isListening && !this.isProcessing) {
            try {
                this.recognition.start();
            } catch (error) {
                console.error('Failed to start speech recognition:', error);
                this.showError('Failed to start speech recognition');
            }
        }
    }

    stopListening() {
        this.isListening = false;
        this.animateListening(false);
        document.getElementById('micButton')?.classList.remove('listening');
        if (!this.isProcessing) {
            this.updateStatus(this.aiConnected ? 'AI Connected' : 'AI Offline');
        }
    }

    handleTextInput() {
        const textInput = document.getElementById('textInput');
        const text = textInput.value.trim();
        
        if (text) {
            textInput.value = '';
            this.handleUserInput(text);
        }
    }

    async handleUserInput(text) {
        if (this.isProcessing) return;

        this.addToConversation('user', text);
        this.isProcessing = true;
        this.updateStatus('Processing...');
        this.showProcessingIndicator(true);
        this.animateThinking(true);

        try {
            let response;
            
            if (this.aiConnected && this.isOnline) {
                // Use Google AI for response
                response = await this.getAIResponse(text);
            } else {
                // Fallback responses
                response = this.getFallbackResponse(text);
            }

            this.addToConversation('assistant', response);
            await this.speakResponse(response);

        } catch (error) {
            console.error('Error processing input:', error);
            const errorResponse = "I'm having trouble connecting right now. Please try again in a moment.";
            this.addToConversation('assistant', errorResponse);
            await this.speakResponse(errorResponse);
        } finally {
            this.isProcessing = false;
            this.showProcessingIndicator(false);
            this.animateThinking(false);
            this.updateStatus(this.aiConnected ? 'AI Connected' : 'AI Offline');
        }
    }

    async getAIResponse(text) {
        try {
            // Build conversation context
            const conversationContext = this.conversation
                .slice(-4) // Last 4 messages for context
                .map(msg => `${msg.role === 'user' ? 'Human' : 'Assistant'}: ${msg.content}`)
                .join('\n');

            const fullPrompt = conversationContext ? 
                `Previous conversation:\n${conversationContext}\n\nHuman: ${text}` : 
                text;

            const response = await this.callGoogleAI(fullPrompt);
            
            this.retryCount = 0; // Reset retry count on success
            return response;
            
        } catch (error) {
            console.error('Google AI API error:', error);
            
            // Retry logic
            if (this.retryCount < this.maxRetries) {
                this.retryCount++;
                await new Promise(resolve => setTimeout(resolve, 1000 * this.retryCount));
                return await this.getAIResponse(text);
            }
            
            this.retryCount = 0;
            this.aiConnected = false;
            throw error;
        }
    }

    getFallbackResponse(text) {
        const lowerText = text.toLowerCase();
        
        const responses = {
            greeting: [
                "Hello! I'm ARIA, your AI assistant. I'm currently in offline mode, but I can still help with basic tasks!",
                "Hi there! While I can't access live AI right now, I'm here to assist you with what I can.",
                "Greetings! I'm running in offline mode but ready to help however possible."
            ],
            time: [
                `The current time is ${new Date().toLocaleTimeString()}`,
                `It's ${new Date().toLocaleTimeString()} right now`
            ],
            date: [
                `Today is ${new Date().toLocaleDateString()}`,
                `The current date is ${new Date().toLocaleDateString()}`
            ],
            help: [
                "I can help with basic information, tell jokes, provide the time, and have simple conversations. For advanced AI features, please check your internet connection.",
                "I'm currently in offline mode but can still chat, tell the time, or share a joke!"
            ],
            joke: [
                "Why do programmers prefer dark mode? Because light attracts bugs! 😄",
                "What do you call a programmer from Finland? Nerdic! 😂",
                "Why do Java developers wear glasses? Because they don't C#! 👓",
                "How many programmers does it take to change a light bulb? None, that's a hardware problem! 💡",
                "Why don't scientists trust atoms? Because they make up everything! ⚛️"
            ],
            weather: [
                "I don't have access to weather data in offline mode. Try checking your weather app!",
                "For current weather information, please check a weather service or app."
            ],
            default: [
                "I'm currently running in offline mode with limited capabilities. Please check your internet connection for full AI features.",
                "I'd love to give you a detailed response, but I need an internet connection for that. Try asking something simple!",
                "I'm here, but with basic functionality only. For intelligent responses, please ensure you're connected to the internet.",
                "That's an interesting question! Unfortunately, I need to be online to give you a proper answer."
            ]
        };

        if (lowerText.includes('hello') || lowerText.includes('hi') || lowerText.includes('hey') || lowerText.includes('greetings')) {
            return this.getRandomResponse(responses.greeting);
        }
        if (lowerText.includes('time') || lowerText.includes('clock')) {
            return this.getRandomResponse(responses.time);
        }
        if (lowerText.includes('date') || lowerText.includes('today')) {
            return this.getRandomResponse(responses.date);
        }
        if (lowerText.includes('help') || lowerText.includes('what can you do')) {
            return this.getRandomResponse(responses.help);
        }
        if (lowerText.includes('joke') || lowerText.includes('funny')) {
            return this.getRandomResponse(responses.joke);
        }
        if (lowerText.includes('weather') || lowerText.includes('temperature')) {
            return this.getRandomResponse(responses.weather);
        }
        
        return this.getRandomResponse(responses.default);
    }

    getRandomResponse(responses) {
        return responses[Math.floor(Math.random() * responses.length)];
    }

    addToConversation(role, content) {
        this.conversation.push({ role, content, timestamp: new Date() });
        
        const conversationDiv = document.getElementById('conversation');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${role}`;
        
        const time = new Date().toLocaleTimeString();
        messageDiv.innerHTML = `
            <div class="message-content">
                <div class="message-text">${content}</div>
                <div class="message-time">${time}</div>
            </div>
        `;
        
        conversationDiv.appendChild(messageDiv);
        conversationDiv.scrollTop = conversationDiv.scrollHeight;
        
        // Limit conversation history
        if (this.conversation.length > 50) {
            this.conversation = this.conversation.slice(-40);
        }
    }

    async speakResponse(text) {
        return new Promise((resolve) => {
            if (this.synthesis && 'speechSynthesis' in window) {
                const utterance = new SpeechSynthesisUtterance(text);
                utterance.rate = 0.9;
                utterance.pitch = 1.1;
                utterance.volume = 0.8;

                utterance.onstart = () => {
                    this.isSpeaking = true;
                    this.animateSpeaking(true);
                };

                utterance.onend = () => {
                    this.isSpeaking = false;
                    this.animateSpeaking(false);
                    resolve();
                };

                utterance.onerror = () => {
                    this.isSpeaking = false;
                    this.animateSpeaking(false);
                    resolve();
                };

                this.synthesis.speak(utterance);
            } else {
                resolve();
            }
        });
    }

    clearConversation() {
        this.conversation = [];
        document.getElementById('conversation').innerHTML = '';
        this.updateStatus('Conversation cleared');
        setTimeout(() => this.updateStatus(this.aiConnected ? 'AI Connected' : 'AI Offline'), 2000);
    }

    // Animation methods
    animateListening(active) {
        const robot = document.getElementById('robot');
        const chestLight = document.getElementById('chestLight');
        
        if (active) {
            robot.classList.add('listening');
            chestLight.style.animation = 'pulse 1s ease-in-out infinite';
        } else {
            robot.classList.remove('listening');
            chestLight.style.animation = '';
        }
    }

    animateThinking(active) {
        const robot = document.getElementById('robot');
        const leftEye = document.getElementById('leftEye');
        const rightEye = document.getElementById('rightEye');
        
        if (active) {
            robot.classList.add('thinking');
            leftEye.style.animation = 'eyeMove 2s ease-in-out infinite';
            rightEye.style.animation = 'eyeMove 2s ease-in-out infinite reverse';
        } else {
            robot.classList.remove('thinking');
            leftEye.style.animation = '';
            rightEye.style.animation = '';
        }
    }

    animateSpeaking(active) {
        const mouth = document.getElementById('mouth');
        const chestLight = document.getElementById('chestLight');
        
        if (active) {
            mouth.classList.add('speaking');
            chestLight.style.animation = 'speakPulse 0.5s ease-in-out infinite';
        } else {
            mouth.classList.remove('speaking');
            chestLight.style.animation = '';
        }
    }

    showProcessingIndicator(show) {
        const indicator = document.getElementById('processingIndicator');
        if (indicator) {
            indicator.style.display = show ? 'flex' : 'none';
        }
    }

    updateStatus(status) {
        const statusElement = document.getElementById('status');
        const statusIndicator = document.getElementById('statusIndicator');
        
        if (statusElement) {
            statusElement.querySelector('.status-text').textContent = status;
        }
        
        if (statusIndicator) {
            statusIndicator.className = 'status-indicator';
            
            if (status.includes('Connected') || status === 'Ready') {
                statusIndicator.classList.add('connected');
            } else if (status.includes('Error') || status.includes('Offline')) {
                statusIndicator.classList.add('error');
            } else if (status.includes('Processing') || status.includes('Listening') || status.includes('Initializing')) {
                statusIndicator.classList.add('processing');
            }
        }
    }

    showError(message) {
        const errorModal = document.getElementById('errorModal');
        const errorMessage = document.getElementById('errorMessage');
        
        if (errorModal && errorMessage) {
            errorMessage.textContent = message;
            errorModal.style.display = 'flex';
        }
    }

    hideError() {
        const errorModal = document.getElementById('errorModal');
        if (errorModal) {
            errorModal.style.display = 'none';
        }
    }
}

// Initialize the assistant when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.assistant = new AIVoiceAssistant();
});
