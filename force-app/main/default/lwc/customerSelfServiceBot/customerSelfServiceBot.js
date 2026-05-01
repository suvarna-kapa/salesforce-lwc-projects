import { LightningElement, track, api, wire } from 'lwc';
import handleMessage from '@salesforce/apex/ChatBotController.handleMessage';
import { CurrentPageReference } from 'lightning/navigation';
export default class CustomerSelfServiceBot extends LightningElement {
    @api recordId;
    @api objectApiName;
    @track isChatOpen = false;
    @track messages = [];
    @track isTyping = false;
    @track isSending = false;
    @track showQuickActions = true;
    @track showCaseForm = false;
    @track showStatusForm = false;
    @track inputMessage = '';
    @track caseEmail = '';
    @track caseSubject = '';
    @track caseDescription = '';
    @track caseNumberInput = '';
    @track conversationHistory = [];
    messageIdCounter = 0;
_currentPageRef = null;
@wire(CurrentPageReference)
pageRefHandler(pageRef) {
    if (pageRef) {
        this._currentPageRef = pageRef;
        // Extract recordId from page reference
        if (pageRef.attributes && pageRef.attributes.recordId) {
            this.recordId = pageRef.attributes.recordId;
        }
        if (pageRef.attributes && pageRef.attributes.objectApiName) {
            this.objectApiName = pageRef.attributes.objectApiName;
        }
        // Also check state for recordId
        if (pageRef.state && pageRef.state.recordId) {
            this.recordId = pageRef.state.recordId;
        }
    }
}
    // ─── LIFECYCLE ────────────────────────────────────────────────────
    
connectedCallback() {
    let welcomeMsg = '👋 Hi! I\'m your AI Assistant.\n\n';
    if (this.objectApiName && this.recordId) {
        welcomeMsg += 'I can see you\'re on a '
            + this.objectApiName + ' record page.\n'
            + 'Ask me anything about this record or your org!\n\n';
    }
    welcomeMsg += 'I can help with:\n'
        + '• Questions about this record\n'
        + '• Any Salesforce queries\n'
        + '• Creating a support case\n'
        + '• Checking case status\n'
        + '• Connecting to a live agent';
    this.addBotMessage(welcomeMsg);
}
    // ─── TOGGLE ───────────────────────────────────────────────────────
    toggleChat() {
        this.isChatOpen = !this.isChatOpen;
        if (this.isChatOpen) {
            setTimeout(() => this.scrollToBottom(), 100);
        }
    }
    // ─── MESSAGE HELPERS ──────────────────────────────────────────────
   addBotMessage(text) {
    this.messages = [...this.messages, {
        id: ++this.messageIdCounter,
        text: text,
        rowClass: 'msg-row',
        bubbleClass: 'bubble-bot',
        colClass: 'msg-col',
        timeClass: 'time-bot',
        isBot: true,
        time: this.getCurrentTime()
    }];
    setTimeout(() => this.scrollToBottom(), 50);
}
addUserMessage(text) {
    this.messages = [...this.messages, {
        id: ++this.messageIdCounter,
        text: text,
        rowClass: 'msg-row-user',
        bubbleClass: 'bubble-user',
        colClass: 'msg-col-user',
        timeClass: 'time-user',
        isBot: false,
        time: this.getCurrentTime()
    }];
    setTimeout(() => this.scrollToBottom(), 50);
}
    getCurrentTime() {
        return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    scrollToBottom() {
        const container = this.template.querySelector('.chat-messages');
        if (container) {
            container.scrollTop = container.scrollHeight;
        }
    }
    // ─── INPUT HANDLERS ───────────────────────────────────────────────
    handleInputChange(event) {
        this.inputMessage = event.target.value;
    }
    handleKeyUp(event) {
        if (event.key === 'Enter' && this.inputMessage.trim()) {
            this.sendMessage();
        }
    }
    handleEmailChange(event) { this.caseEmail = event.target.value; }
    handleSubjectChange(event) { this.caseSubject = event.target.value; }
    handleDescChange(event) { this.caseDescription = event.target.value; }
    handleCaseNumberChange(event) { this.caseNumberInput = event.target.value; }
    // ─── QUICK ACTIONS ────────────────────────────────────────────────
    handleQuickAction(event) {
        const action = event.target.dataset.action;
        this.showQuickActions = false;
        if (action === 'faq') {
            this.addUserMessage('I have a question');
            this.addBotMessage('Sure! Type your question and I\'ll find the best answer for you.');
        } else if (action === 'createCase') {
            this.addUserMessage('I want to create a case');
            this.addBotMessage('I\'ll help you create a case. Please fill in the details below:');
            this.showCaseForm = true;
        } else if (action === 'checkStatus') {
            this.addUserMessage('I want to check my case status');
            this.addBotMessage('Please enter your case number:');
            this.showStatusForm = true;
        } else if (action === 'escalate') {
            this.addUserMessage('I want to speak to a live agent');
            this.callApex({ userMessage: 'I want to speak to a human agent' });
        }
    }
    // ─── SEND MESSAGE ─────────────────────────────────────────────────
    sendMessage() {
    const msg = this.inputMessage.trim();
    if (!msg || this.isSending) return;
    // Only block if very short AND no conversation history yet
    const meaninglessInputs = ['hi', 'hey', 'hello', 'bye'];
    if (msg.length < 3 && this.conversationHistory.length === 0) {
        this.addUserMessage(msg);
        this.addBotMessage(
            'Hi there! 😊 How can I help you today?\n• Ask any Salesforce question\n• Create a support case\n• Check case status\n• Connect to a live agent'
        );
        this.inputMessage = '';
        return;
    }
    // Block pure greetings only at start of conversation
    if (meaninglessInputs.includes(msg.toLowerCase()) && this.conversationHistory.length === 0) {
        this.addUserMessage(msg);
        this.addBotMessage('Hello! 👋 How can I help you today?');
        this.inputMessage = '';
        return;
    }
    this.addUserMessage(msg);
    this.inputMessage = '';
    this.showQuickActions = false;
    this.callApex({ userMessage: msg });
}
    // ─── APEX CALL ────────────────────────────────────────────────────
   callApex(requestObj) {
    this.isTyping = true;
    this.isSending = true;
    if (requestObj.userMessage) {
        this.conversationHistory = [...this.conversationHistory, {
            role: 'user',
            content: requestObj.userMessage
        }];
    }
    requestObj.chatHistory = JSON.stringify(this.conversationHistory);
requestObj.recordId = this.recordId || '';
requestObj.objectApiName = this.objectApiName || '';
console.log('DEBUG recordId:', this.recordId);
console.log('DEBUG objectApiName:', this.objectApiName);
    handleMessage({ request: requestObj })
        .then(response => {
            this.isTyping = false;
            this.isSending = false;
            if (response && response.message) {
                this.addBotMessage(response.message);
                this.conversationHistory = [...this.conversationHistory, {
                    role: 'assistant',
                    content: response.message
                }];
                if (this.conversationHistory.length > 20) {
                    this.conversationHistory = this.conversationHistory.slice(-20);
                }
                if (response.escalate) {
                    this.handleEscalationUI();
                }
                if (!response.escalate) {
                    setTimeout(() => { this.showQuickActions = true; }, 500);
                }
            } else {
                this.addBotMessage('Received empty response. Please try again.');
                setTimeout(() => { this.showQuickActions = true; }, 500);
            }
        })
        .catch(error => {
            this.isTyping = false;
            this.isSending = false;
            // Show actual error instead of generic message
            let errorMsg = 'Something went wrong.';
            if (error && error.body && error.body.message) {
                errorMsg = 'Error: ' + error.body.message;
            } else if (error && error.message) {
                errorMsg = 'Error: ' + error.message;
            } else if (error) {
                errorMsg = 'Error: ' + JSON.stringify(error);
            }
            this.addBotMessage(errorMsg);
            console.error('ChatBot Full Error:', JSON.stringify(error));
            setTimeout(() => { this.showQuickActions = true; }, 500);
        });
}
    // ─── CASE FORM SUBMIT ─────────────────────────────────────────────
    submitCase() {
        if (!this.caseEmail || !this.caseSubject) {
            this.addBotMessage('⚠️ Please fill in your email and subject before submitting.');
            return;
        }
        this.showCaseForm = false;
        this.addUserMessage(`Creating case: "${this.caseSubject}"`);
        this.callApex({
            userMessage: 'create case',
            intent: 'createCase',
            subject: this.caseSubject,
            description: this.caseDescription,
            email: this.caseEmail
        });
        // Reset form
        this.caseEmail = '';
        this.caseSubject = '';
        this.caseDescription = '';
    }
    // ─── STATUS CHECK SUBMIT ──────────────────────────────────────────
    submitStatusCheck() {
        if (!this.caseNumberInput) {
            this.addBotMessage('⚠️ Please enter a case number.');
            return;
        }
        this.showStatusForm = false;
        this.addUserMessage(`Checking status for case: ${this.caseNumberInput}`);
        this.callApex({
            userMessage: 'check status',
            intent: 'checkStatus',
            caseNumber: this.caseNumberInput
        });
        this.caseNumberInput = '';
    }
    // ─── CANCEL FORM ──────────────────────────────────────────────────
    cancelForm() {
        this.showCaseForm = false;
        this.showStatusForm = false;
        this.showQuickActions = true;
        this.addBotMessage('No problem! How else can I help you?');
    }
    // ─── ESCALATION UI ────────────────────────────────────────────────
    handleEscalationUI() {
        setTimeout(() => {
            this.addBotMessage(
                '✅ You\'ve been added to the queue.\n\nA live agent will join this chat shortly.\nIn the meantime, feel free to describe your issue here.'
            );
        }, 2000);
    }
}