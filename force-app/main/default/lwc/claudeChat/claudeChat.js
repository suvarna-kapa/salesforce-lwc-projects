import { LightningElement, track } from 'lwc';
import sendMessage from '@salesforce/apex/ClaudeCallout.sendMessage';

export default class ClaudeChat extends LightningElement {
    @track messages = [
        { id: 0, text: '👋 Hello! I am your Groq AI Salesforce assistant. Ask me anything!', rowClass: 'msg-row ai', bubbleClass: 'bubble ai-bubble', avatarText: 'AI', time: 'Now' }
    ];
    @track userInput = '';
    @track isLoading = false;
    counter = 1;

    getTime() {
        const n = new Date();
        const h = n.getHours();
        const m = String(n.getMinutes()).padStart(2, '0');
        return `${h}:${m} ${h >= 12 ? 'PM' : 'AM'}`;
    }

    handleInput(event) {
        this.userInput = event.target.value;
    }

    handleKeyDown(event) {
        if (event.key === 'Enter') this.sendMessage();
    }

    handleChip(event) {
        this.userInput = event.target.dataset.text;
        this.sendMessage();
    }

    async sendMessage() {
        if (!this.userInput.trim()) return;
        const text = this.userInput;
        this.userInput = '';

        this.messages = [...this.messages, {
            id: this.counter++,
            text: text,
            rowClass: 'msg-row user',
            bubbleClass: 'bubble user-bubble',
            avatarText: 'You',
            time: this.getTime()
        }];

        this.isLoading = true;

        try {
            const reply = await sendMessage({ userMessage: text });
            this.messages = [...this.messages, {
                id: this.counter++,
                text: reply,
                rowClass: 'msg-row ai',
                bubbleClass: 'bubble ai-bubble',
                avatarText: 'AI',
                time: this.getTime()
            }];
        } catch (error) {
            this.messages = [...this.messages, {
                id: this.counter++,
                text: error.body?.message || 'Something went wrong',
                rowClass: 'msg-row ai',
                bubbleClass: 'bubble error-bubble',
                avatarText: '!',
                time: this.getTime()
            }];
        } finally {
            this.isLoading = false;
        }
    }
}