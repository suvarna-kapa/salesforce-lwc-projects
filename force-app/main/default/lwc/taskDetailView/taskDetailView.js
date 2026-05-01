import { LightningElement, api, track } from 'lwc';
import getTaskDetails from '@salesforce/apex/ActivityController.getTaskDetails';
import saveTask from '@salesforce/apex/ActivityController.saveTask';
import getPicklistValues from '@salesforce/apex/ActivityController.getPicklistValues';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
export default class TaskDetailView extends LightningElement {
    @api recordId;
    
    // View mode values
    @track subject = '';
    @track priority = '';
    @track status = '';
    @track activityDate = '';
    @track activityDateRaw = '';
    @track comments = '';
    @track ownerName = '';
    @track ownerId = null;
    @track name = '';
    @track nameId = null;
    @track relatedTo = '';
    @track relatedToId = null;
    @track createdByName = '';
    @track createdByDate = '';
    @track createdByLink = '';
    @track lastModifiedByName = '';
    @track lastModifiedByDate = '';
    @track lastModifiedByLink = '';
    
    // Picklist options
    @track subjectOptions = [];
    @track priorityOptions = [];
    @track statusOptions = [];
    
    // UI state
    @track showValidationSummary = false;
    @track validationFields = [];
    @track showButtons = false;
    @track errors = {};
    @track contactDetails = [];  // Add this line
    
    // Temporary edit values
    @track temp = {
        subject: '',
        priority: '',
        status: '',
        comments: '',
        activityDate: '',
        assignedTo: null,
        assignedToName: '',
        name: null,
        nameName: '',
        selectedContacts: [],
        relatedTo: null,
        relatedToName: ''
    };
    
    // Edit mode flags
    @track view = {
        assignedTo: true,
        subject: true,
        activityDate: true,
        priority: true,
        comments: true,
        status: true,
        name: true,
        relatedTo: true
    };
    
    @track showSubjectOptions = false;
    @track filteredSubjectOptions = [];
    boundHandleOutsideClick;
    /* ================= LIFECYCLE ================= */
    connectedCallback() {
        this.boundHandleOutsideClick = this.handleOutsideClick.bind(this);
        document.addEventListener('click', this.boundHandleOutsideClick);
        this.loadPicklistValues();
        this.loadTaskRecord();
        
        // Restore previous state if available
        if (history.state && history.state.showButtons) {
            Object.keys(this.view).forEach(k => (this.view[k] = false));
            this.showButtons = true;
        }
        
        // Restore from session storage
        this.restoreFromSessionStorage();
    }
    renderedCallback() {
        // After rendering, check if we need to restore edit state
        if (sessionStorage.getItem(`taskEditMode_${this.recordId}`) === 'true' && this.recordId && !this.showButtons) {
            this.restoreEditState();
        }
    }
    disconnectedCallback() {
        document.removeEventListener('click', this.boundHandleOutsideClick);
    }
    /* ================= STATE MANAGEMENT ================= */
   restoreFromSessionStorage() {
    if (!this.recordId) return;
    
    try {
        const savedState = sessionStorage.getItem(`taskState_${this.recordId}`);
        if (savedState) {
            const state = JSON.parse(savedState);
            
            // Restore view mode values
            this.subject = state.subject || this.subject;
            this.priority = state.priority || this.priority;
            this.status = state.status || this.status;
            this.activityDate = state.activityDate || this.activityDate;
            this.activityDateRaw = state.activityDateRaw || this.activityDateRaw;
            this.comments = state.comments || this.comments;
            this.ownerName = state.ownerName || this.ownerName;
            this.ownerId = state.ownerId || this.ownerId;
            this.name = state.name || this.name;
            this.nameId = state.nameId || this.nameId;
            this.relatedTo = state.relatedTo || this.relatedTo;
            this.relatedToId = state.relatedToId || this.relatedToId;
            
            // Restore temp values
            if (state.temp) {
                this.temp = { ...this.temp, ...state.temp };
            }
            
            if (state.contactDetails) {
                this.contactDetails = state.contactDetails;
            }
        }
    } catch (error) {
        console.error('Error restoring from session storage:', error);
        this.clearSessionStorage();
    }
}
    restoreEditState() {
        // We're in edit mode after refresh, restore it
        Object.keys(this.view).forEach(k => (this.view[k] = false));
        this.showButtons = true;
        
        // Initialize name lookup after a delay
        setTimeout(() => {
            this.initializeNameLookup();
        }, 200);
    }
    saveToSessionStorage() {
    if (!this.recordId) return;
    
    const state = {
        subject: this.subject,
        priority: this.priority,
        status: this.status,
        activityDate: this.activityDate,
        activityDateRaw: this.activityDateRaw,
        comments: this.comments,
        ownerName: this.ownerName,
        ownerId: this.ownerId,
        name: this.name,
        nameId: this.nameId,
        relatedTo: this.relatedTo,
        relatedToId: this.relatedToId,
        temp: this.temp,
        showButtons: this.showButtons,
        contactDetails: this.contactDetails 
    };
    
    sessionStorage.setItem(`taskState_${this.recordId}`, JSON.stringify(state));
    sessionStorage.setItem(`taskEditMode_${this.recordId}`, this.showButtons.toString());
}
    clearSessionStorage() {
        if (this.recordId) {
            sessionStorage.removeItem(`taskState_${this.recordId}`);
            sessionStorage.removeItem(`taskEditMode_${this.recordId}`);
        }
    }
    /* ================= INITIALIZATION ================= */
    async loadPicklistValues() {
        try {
            this.subjectOptions = (await getPicklistValues({ objectName: 'Task', fieldName: 'Subject' })) || [];
            this.priorityOptions = (await getPicklistValues({ objectName: 'Task', fieldName: 'Priority' })) || [];
            this.statusOptions = (await getPicklistValues({ objectName: 'Task', fieldName: 'Status' })) || [];
        } catch (error) {
            console.error('Error loading picklist values:', error);
        }
    }
    loadTaskRecord() {
        if (!this.recordId) return;
        
        getTaskDetails({ taskId: this.recordId })
            .then(res => {
                this.populateFromTask(res);
                this.populateTemp();
                this.saveToSessionStorage();
            })
            .catch(error => {
                console.error('Error loading task details:', error);
                this.showToast('Error', 'Failed to load task details', 'error');
            });
    }
    handleOutsideClick(event) {
        const container = this.template.querySelector('.subject-container');
        if (!container?.contains(event.target)) {
            this.showSubjectOptions = false;
        }
    }
    /* ================= DATA MANAGEMENT ================= */
    populateFromTask(res) {
        if (!res) return;
        
        // Set view mode values
        this.subject = res.Subject || '';
        this.priority = res.Priority || '';
        this.status = res.Status || '';
        this.activityDateRaw = res.ActivityDate || '';
        this.activityDate = this.formatDate(this.activityDateRaw);
        this.comments = res.Description || '';
        this.ownerName = res.Owner?.Name || '';
        this.ownerId = res.OwnerId || null;
        this.name = res.Who?.Name || '';
        this.nameId = res.WhoId || null;
        this.relatedTo = res.What?.Name || '';
        this.relatedToId = res.WhatId || null;
        this.createdByName = res.CreatedBy?.Name || '';
        this.createdByDate = this.formatDateTime(res.CreatedDate);
        this.createdByLink = `/lightning/r/User/${res.CreatedById}/view`;
        this.lastModifiedByName = res.LastModifiedBy?.Name || '';
        this.lastModifiedByDate = this.formatDateTime(res.LastModifiedDate);
        this.lastModifiedByLink = `/lightning/r/User/${res.LastModifiedById}/view`;
    }
    populateTemp() {
        this.temp = {
            subject: this.subject,
            priority: this.priority,
            status: this.status,
            comments: this.comments,
            assignedTo: this.ownerId,
            assignedToName: this.ownerName,
            name: this.nameId,
            nameName: this.name,
            relatedTo: this.relatedToId,
            relatedToName: this.relatedTo,
            activityDate: this.activityDateRaw
                ? new Date(this.activityDateRaw).toISOString().slice(0, 10)
                : '',
            selectedContacts: []
        };
        
        // Build selectedContacts from current data
        if (this.nameId && this.name) {
            if (Array.isArray(this.nameId)) {
                // Multiple contacts
                const names = this.name.split(',').map(n => n.trim());
                this.temp.selectedContacts = this.nameId.map((id, index) => ({
                    id: id,
                    name: names[index] || '',
                    iconName: 'standard:contact',
                    type: 'Contact'
                }));
            } else {
                // Single record - check if Lead or Contact
                const isLead = this.nameId.startsWith('00Q');
                this.temp.selectedContacts = [{
                    id: this.nameId,
                    name: this.name,
                    iconName: isLead ? 'standard:lead' : 'standard:contact',
                    type: isLead ? 'Lead' : 'Contact'
                }];
            }
        }
        
        this.errors = {};
        this.showValidationSummary = false;
    }
    /* ================= EDIT MODE ================= */
    editField(event) {
        const field = event.currentTarget.dataset.field;
        
        // Enter edit mode for all fields
        Object.keys(this.view).forEach(k => (this.view[k] = false));
        this.populateTemp();
        this.showButtons = true;
        this.validateFields();
        
        // Push edit mode state to history
        history.replaceState({ showButtons: true }, '');
        
        // Save to session storage
        this.saveToSessionStorage();
        
        // Initialize name lookup AFTER DOM is ready
        if (field === 'name') {
            setTimeout(() => {
                this.initializeNameLookup();
            }, 100);
        }
    }
    initializeNameLookup() {
        const child = this.template.querySelector('c-name-lookup');
        if (child && this.temp.selectedContacts && this.temp.selectedContacts.length > 0) {
            // Check if it's a Lead
            const isLead = this.temp.selectedContacts[0].type === 'Lead';
            
            if (isLead) {
                // Single Lead
                child.setSelectedRecords([], this.temp.selectedContacts[0]);
            } else {
                // Contacts (single or multiple)
                child.setSelectedRecords(this.temp.selectedContacts, null);
            }
        }
    }
    handleInput(event) {
        const field = event.target.dataset.field;
        const value = event.target.value;
        
        this.temp[field] = value;
        this.showButtons = true;
        this.validateFields();
        this.saveToSessionStorage();
    }
    handleSelectChange(event) {
        const field = event.target.dataset.field;
        const value = event.target.value;
        
        this.temp[field] = value;
        this.showButtons = true;
        this.validateFields();
        this.saveToSessionStorage();
    }
    handleLookupSelect(event) {
        const field = event.target.dataset.field;
        const detail = event.detail || {};
        
        if (field === 'assignedTo') {
            if (!detail.id) {
                this.temp.assignedTo = null;
                this.temp.assignedToName = '';
            } else {
                this.temp.assignedTo = detail.id;
                this.temp.assignedToName = detail.name;
            }
        } else if (field === 'relatedTo') {
            if (!detail.id) {
                this.temp.relatedTo = null;
                this.temp.relatedToName = '';
            } else {
                this.temp.relatedTo = detail.id;
                this.temp.relatedToName = detail.name;
            }
        } else if (field === 'name') {
            if (Array.isArray(detail)) {
                // Multiple Contacts selected
                this.temp.selectedContacts = [...detail];
                this.temp.name = detail.map(d => d.id);
                this.temp.nameName = detail.map(d => d.name).join(', ');
            } else if (detail.id) {
                // Single Lead selected
                this.temp.selectedContacts = [{
                    ...detail,
                    type: 'Lead'
                }];
                this.temp.name = detail.id;
                this.temp.nameName = detail.name;
            } else {
                // Cleared
                this.temp.selectedContacts = [];
                this.temp.name = null;
                this.temp.nameName = '';
            }
        }
        
        this.showButtons = true;
        this.validateFields();
        this.saveToSessionStorage();
    }
    /* ================= SUBJECT PICKLIST ================= */
    handleSubjectContainerClick(event) {
        event.stopPropagation();
        this.showSubjectOptions = true;
        
        // Show all options initially
        this.filteredSubjectOptions = this.subjectOptions.map(v => ({ 
            label: v, 
            value: v 
        }));
        
        // Focus the input
        const input = this.template.querySelector('.subject-container input');
        if (input) {
            input.focus();
        }
    }
    handleSubjectSearch(event) {
        const val = event.target.value || '';
        this.temp.subject = val;
        this.showButtons = true;
        
        // Filter picklist dynamically
        this.filteredSubjectOptions = this.subjectOptions
            .map(v => ({ label: v, value: v }))
            .filter(opt => opt.label.toLowerCase().includes(val.toLowerCase()));
        
        this.showSubjectOptions = true;
        this.validateFields();
        this.saveToSessionStorage();
    }
    selectSubjectOption(event) {
        const value = event.currentTarget.dataset.value;
        this.temp.subject = value;
        this.filteredSubjectOptions = [];
        this.showSubjectOptions = false;
        this.validateFields();
        this.saveToSessionStorage();
    }
    /* ================= VALIDATION ================= */
    validateFields() {
        let valid = true;
        this.errors = {};
        
        if (!this.temp.assignedTo) {
            this.errors.assignedTo = 'Complete this field.';
            valid = false;
        }
        
        if (!this.temp.subject) {
            this.errors.subject = 'Complete this field.';
            valid = false;
        }
        
        if (!this.temp.priority) {
            this.errors.priority = 'Complete this field.';
            valid = false;
        }
        
        if (!this.temp.status) {
            this.errors.status = 'Complete this field.';
            valid = false;
        }
        
        // Build validation fields for summary
        this.validationFields = [];
        if (this.errors.assignedTo) this.validationFields.push('Assigned To');
        if (this.errors.subject) this.validationFields.push('Subject');
        if (this.errors.priority) this.validationFields.push('Priority');
        if (this.errors.status) this.validationFields.push('Status');
        
        return valid;
    }
    closeValidationSummary() {
        this.showValidationSummary = false;
    }
    handleValidationFieldClick(event) {
        const label = event.target.dataset.label;
        const map = {
            'Assigned To': 'assignedTo',
            'Subject': 'subject',
            'Priority': 'priority',
            'Status': 'status'
        };
        
        const field = map[label];
        if (!field) return;
        
        // Ensure the field is in edit mode
        this.view[field] = false;
        
        setTimeout(() => {
            const row = this.template.querySelector(`[data-field="${field}"]`);
            const input = row?.querySelector('input, lightning-combobox, c-c-lookup');
            
            row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            if (input) {
                if (input.tagName === 'INPUT') {
                    input.focus();
                } else if (input.tagName === 'C-C-LOOKUP') {
                    // Handle lookup focus
                    const lookupInput = input.shadowRoot?.querySelector('input');
                    lookupInput?.focus();
                }
            }
        }, 200);
    }
    /* ================= SAVE / CANCEL ================= */
    handleCancelClick() {
        // Restore original values
        this.populateTemp();
        Object.keys(this.view).forEach(k => (this.view[k] = true));
        this.showButtons = false;
        this.showValidationSummary = false;
        
        // Update history state
        history.replaceState({ showButtons: false }, '');
        
        // Update session storage
        this.saveToSessionStorage();
    }
    handleSaveClick() {
    if (!this.validateFields()) {
        this.showValidationSummary = true;
        return;
    }
    
    this.showValidationSummary = false;
    
    // Prepare payload for save
    const payload = {
        Id: this.recordId,
        Subject: this.temp.subject,
        Priority: this.temp.priority,
        Status: this.temp.status,
        Description: this.temp.comments,
        ActivityDate: this.temp.activityDate,
        OwnerId: this.temp.assignedTo,
        WhoId: Array.isArray(this.temp.name) ? this.temp.name[0] : this.temp.name,
        WhatId: this.temp.relatedTo
    };
    
    saveTask({ updatedTask: payload })
        .then(() => {
            // Update ALL properties from temp to view properties
            this.subject = this.temp.subject;
            this.priority = this.temp.priority;
            this.status = this.temp.status;
            this.comments = this.temp.comments;
            this.activityDate = this.formatDate(this.temp.activityDate);
            this.activityDateRaw = this.temp.activityDate;
            this.ownerId = this.temp.assignedTo;
            this.ownerName = this.temp.assignedToName || this.ownerName;
            this.relatedToId = this.temp.relatedTo;
            this.relatedTo = this.temp.relatedToName || this.relatedTo;
            
            // CRITICAL: Update name properties AND contactDetails
            if (this.temp.selectedContacts && this.temp.selectedContacts.length > 0) {
                this.nameId = this.temp.selectedContacts.map(c => c.id);
                this.name = this.temp.selectedContacts.map(c => c.name).join(', ');
                // ADD THIS LINE:
                this.contactDetails = [...this.temp.selectedContacts];  // Store all contacts
            } else if (this.temp.name) {
                // Single record
                this.nameId = this.temp.name;
                this.name = this.temp.nameName || this.name;
                this.contactDetails = [];  // Clear contact details
            }
            
            // Go back to VIEW mode after save
            Object.keys(this.view).forEach(k => (this.view[k] = true));
            this.showButtons = false;
            this.showValidationSummary = false;
            
            // Update history state
            history.replaceState({ showButtons: false }, '');
            
            // Update session storage
            this.saveToSessionStorage();
            
            this.showToast('Success', 'Task saved successfully', 'success');
            
        })
        .catch(error => {
            console.error('Save error:', error);
            this.showToast('Error', 'Failed to save task: ' + error.body?.message, 'error');
        });
}
    /* ================= GETTERS ================= */
    get priorityOptionsMap() {
        return [{ label: '--None--', value: '' }]
            .concat(this.priorityOptions.map(v => ({ label: v, value: v })));
    }
    get statusOptionsMap() {
        return [{ label: '--None--', value: '' }]
            .concat(this.statusOptions.map(v => ({ label: v, value: v })));
    }
    get subjectOptionsMap() {
        return this.subjectOptions.map(v => ({ label: v, value: v }));
    }
    get hasContacts() {
    return this.contactDetails && this.contactDetails.length > 0;
}
    // Get first name for display
    get firstWhoName() {
    if (this.contactDetails.length === 0) return '';
    return this.contactDetails[0].name;
}
    // Get additional count for display
    get additionalWhoCount() {
        if (!this.name) return '';
        
        const names = this.name.split(',');
        if (names.length > 1) {
            return ` +${names.length - 1}`;
        }
        return '';
    }
    // Check if multiple names
    get hasMultipleNames() {
    return this.contactDetails.length > 1;
}
    // Get formatted additional count
   get formattedAdditionalCount() {
    if (this.contactDetails.length > 1) {
        return `+${this.contactDetails.length - 1}`;
    }
    return '';
}
    get isViewMode() {
        return !this.showButtons;
    }
    get ownerLink() {
        return this.ownerId ? `/lightning/r/User/${this.ownerId}/view` : '';
    }
    // Get name link for first record
    get nameLink() {
        if (!this.nameId) return '';
        
        let firstId;
        let objectType;
        
        if (Array.isArray(this.nameId)) {
            firstId = this.nameId[0];
            objectType = 'Contact';
        } else {
            firstId = this.nameId;
            objectType = this.nameId.startsWith('00Q') ? 'Lead' : 'Contact';
        }
        
        return `/lightning/r/${objectType}/${firstId}/view`;
    }
    get relatedToLink() {
        return this.relatedToId ? `/lightning/r/${this.relatedToId}/view` : '';
    }
    get nameRecordType() {
        if (this.nameId) {
            if (Array.isArray(this.nameId)) {
                return 'Contact';
            } else if (this.nameId.startsWith('00Q')) {
                return 'Lead';
            }
        }
        return 'Contact';
    }
    /* ================= UTILITIES ================= */
    formatDate(d) {
        if (!d) return '';
        const date = new Date(d);
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const year = date.getFullYear();
        return `${month}/${day}/${year}`;
    }
    formatDateTime(d) {
        if (!d) return '';
        const date = new Date(d);
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const year = date.getFullYear();
        let hours = date.getHours();
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        return `${month}/${day}/${year}, ${hours}:${minutes} ${ampm}`;
    }
    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ 
            title, 
            message, 
            variant 
        }));
    }
    
}