import { LightningElement, api, track } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import getEventDetails from '@salesforce/apex/DynamicEventController.getEventDetails';
import saveEvent from '@salesforce/apex/DynamicEventController.saveEvent';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getPicklistValues from '@salesforce/apex/DynamicEventController.getPicklistValues';
import getActiveDynamicFields from '@salesforce/apex/EventDynamicFieldController.getActiveFields';
import getFieldConfig from '@salesforce/apex/EventFieldConfigController.getFieldConfig';
import saveFieldConfig from '@salesforce/apex/EventFieldConfigController.saveFieldConfig';
import getRecordName from '@salesforce/apex/DynamicEventLookupController.getRecordName';
export default class DynamicEventDetailStandard extends NavigationMixin(LightningElement) {
    @api recordId;
    
    // Data properties
    @track subject = '';
    @track description = '';
    @track location = '';
    @track ownerName = '';
    @track ownerId;
    @track name = '';
    @track nameId;
    @track relatedTo = '';
    @track relatedToId;
    @track createdByName = '';
    @track createdByDate = '';
    @track createdByLink = '';
    @track lastModifiedByName = '';
    @track lastModifiedByDate = '';
    @track lastModifiedByLink = '';
    @track contactDetails = [];
    @track attendeeRecords = [];
    @track resourceRecords = [];
    @track showFieldSelector = false;
@track allFields = [];
@track activeFields = [];
    // UI state properties
    @track showButtons = false;
    @track showSubjectOptions = false;
    @track showStartTimeOptions = false;
    @track showEndTimeOptions = false;
    @track showErrorBanner = false;
    @track nameLookupReady = false;
    @track resumeNameEditAfterNavigation = false;
    @track activeAttendeeTab = 'people';
    @track assignedToSearchTerm = '';
    @track dynamicFields = [];
@track dynamicFieldValues = {};
    // Validation properties
    @track errors = {};
    @track errorFields = [];
    
    // Form data
    @track temp = {
        subject: '',
        description: '',
        location: '',
        assignedTo: null,
        name: null,
        relatedTo: null,
        allDay: false,
        selectedContacts: [],
        startDate: '',
        startTime: '00:00',
        endDate: '',
        endTime: '00:00',
        start: '',
        end: ''
    };
    
    // View state
    @track view = {
        assignedTo: true,
        subject: true,
        name: true,
        relatedTo: true,
        description: true,
        location: true,
        start: true,
        end: true,
        allDay: true,
        attendees: true,
        resources: true 
    };
    
    // Picklist data
    @track subjectOptions = [];
    @track filteredSubjectOptions = [];
    @track timeOptions = [];
    
    // Event timing properties
    @track originalSameDay = false;
    @track previousStartDate;
    @track originalDurationMs;
    @track endManuallyChanged = false;
    @track previousStartTime;
@track previousEndTime;
    // Attendee counts
    @track attendeeResponseCounts = {
        acceptedOrMaybe: 0,
        declined: 0,
        noResponse: 0
    };
    
    // Event handlers
    boundHandleOutsideClick;
    // ========== LIFECYCLE HOOKS ==========
    
    connectedCallback() {
    // Load dynamic field definitions first
    getActiveDynamicFields()
        .then(result => {
            this.dynamicFields = result.map(field => ({
                ...field,
                Field_API_Name__c: field.Field_API_Name__c,
                value: null,
                isText: field.Field_Type__c === 'Text',
                isDate: field.Field_Type__c === 'Date',
                isPicklist: field.Field_Type__c === 'Picklist',
                isLookup: field.Field_Type__c === 'Lookup',
                isCheckbox: field.Field_Type__c === 'Checkbox',
                picklistOptions: field.Picklist_Values__c
                    ? field.Picklist_Values__c.split(',').map(v => ({ label: v.trim(), value: v.trim() }))
                    : []
            }));
            // Now load the event record (values will be applied later)
            this.loadEvent();
        })
        .catch(error => console.error('Error loading dynamic fields', error));
    // Load hardcoded field config
    getFieldConfig()
        .then(result => {
            this.allFields = result.map(f => ({ ...f }));
            this.activeFields = result
                .filter(f => f.Is_Visible__c)
                .map(f => f.Field_API_Name__c);
        })
        .catch(error => console.error('Error loading field config', error));
    this.boundHandleOutsideClick = this.handleOutsideClick.bind(this);
    document.addEventListener('click', this.boundHandleOutsideClick);
    this.generateTimeOptions();
    this.loadPicklistValues();
    if (this.resumeNameEditAfterNavigation) {
        this.view.name = false;
    }
}
    disconnectedCallback() {
        document.removeEventListener('click', this.boundHandleOutsideClick);
    }
    
    renderedCallback() {
        if (this.view.name === false && !this.nameLookupReady) {
            this.initializeNameLookup();
            this.nameLookupReady = true;
        }
    }
    // ========== GETTERS ==========
    
    get startDateTime() {
    return this.temp.allDay
        ? this.formatDateOnly(this.temp.start)   
        : this.formatDateTime(this.temp.start);
}
get endDateTime() {
    return this.temp.allDay
        ? this.formatDateOnly(this.temp.end)    
        : this.formatDateTime(this.temp.end);
}
    
    get fieldLabelMap() {
        return {
            assignedTo: 'Assigned To',
            subject: 'Subject'
        };
    }
    
    get startErrorClass() {
        return (this.errors.start || this.errors.startTime)
            ? 'datetime-wrapper input-error-wrapper'
            : 'datetime-wrapper';
    }
    
    get endErrorClass() {
        return (this.errors.end || this.errors.endTime)
            ? 'datetime-wrapper input-error-wrapper'
            : 'datetime-wrapper';
    }
    
    get startDateErrorClass() {
        return this.errors.start ? 'input-error-wrapper' : '';
    }
    
    get endDateErrorClass() {
        return this.errors.end ? 'input-error-wrapper' : '';
    }
    
    get hasContacts() {
        return this.contactDetails && this.contactDetails.length > 0;
    }
    
    get firstWhoName() {
        return this.contactDetails.length === 0 ? '' : this.contactDetails[0].name;
    }
    
    get hasMultipleNames() {
        return this.contactDetails.length > 1;
    }
    
    get formattedAdditionalCount() {
        return this.contactDetails.length > 1 ? `+${this.contactDetails.length - 1}` : '';
    }
    
    get nameLink() {
        if (!this.hasContacts || !this.contactDetails[0]) return '';
        const firstContact = this.contactDetails[0];
        const objectType = firstContact.type === 'Lead' ? 'Lead' : 'Contact';
        return `/lightning/r/${objectType}/${firstContact.id}/view`;
    }
    
    get ownerLink() {
        return this.ownerId ? `/lightning/r/User/${this.ownerId}/view` : '';
    }
    
    get relatedToLink() {
        return this.relatedToId ? `/lightning/r/Account/${this.relatedToId}/view` : '';
    }
        
    get attendeesSummary() {
        if (!this.attendeeRecords || this.attendeeRecords.length === 0) {
            return 'Accepted or Maybe: 0, Declined: 0, No Response: 0';
        }
        return `Accepted or Maybe: ${this.attendeeResponseCounts.acceptedOrMaybe}, Declined: ${this.attendeeResponseCounts.declined}, No Response: ${this.attendeeResponseCounts.noResponse}`;
    }
    
    get isPeopleTab() {
        return this.activeAttendeeTab === 'people';
    }
    
    get isResourcesTab() {
        return this.activeAttendeeTab === 'resources';
    }
    
    get peopleTabClass() {
        return this.activeAttendeeTab === 'people' ? 'tab active' : 'tab';
    }
    
    get resourcesTabClass() {
        return this.activeAttendeeTab === 'resources' ? 'tab active' : 'tab';
    }
    
    get isViewMode() {
        return Object.values(this.view).every(v => v === true);
    }
    
    get attendeeDisplayList() {
        if (!this.attendeeRecords || !this.attendeeRecords.length) {
            return [];
        }
        
        return this.attendeeRecords.map((rel, index) => {
            let statusIcon, statusTitle;
            
            if (rel.isOrganizer) {
                statusIcon = 'utility:check';
                statusTitle = 'Organizer';
            } else if (rel.responseStatus === 'Accepted') {
                statusIcon = 'utility:check';
                statusTitle = 'Accepted';
            } else if (rel.responseStatus === 'Declined') {
                statusIcon = 'utility:close';
                statusTitle = 'Declined';
            } else {
                statusIcon = 'utility:question';
                statusTitle = 'No Response';
            }
            
            return {
                id: rel.id,
                recordId: rel.relationId,
                name: rel.name,
                isOrganizer: rel.isOrganizer,
                statusIcon,
                statusTitle,
                showComma: index < this.attendeeRecords.length - 1
            };
        });
    }
    
    get resourceDisplayList() {
        if (!this.resourceRecords || this.resourceRecords.length === 0) return [];
        return this.resourceRecords.map((res, index) => ({
            id: res.id,
            name: res.name,
            showComma: index < this.resourceRecords.length - 1
        }));
    }
    
    get resourceSummary() {
        if (!this.resourceRecords.length) return '--None--';
        let name = this.resourceRecords[0].name;
        if (this.resourceRecords.length > 1) {
            name += ` +${this.resourceRecords.length - 1}`;
        }
        return name;
    }
    
    get computedErrorClass() {
        return this.errorMessage ? 'slds-form-element slds-has-error' : 'slds-form-element';
    }
    // ========== PUBLIC METHODS ==========
    
    getSObjectTypeFromId(id) {
        if (!id) return 'User';
        const p = String(id).substring(0, 3);
        if (p === '005') return 'User';
        if (p === '003') return 'Contact';
        if (p === '00Q') return 'Lead';
        return 'User';
    }
    // ========== EVENT HANDLERS ==========
    
    // Field edit handlers
    editField(e) {
        const field = e.currentTarget.dataset.field;
        Object.keys(this.view).forEach(k => (this.view[k] = false));
        this.showButtons = true;
        
        this.nameLookupReady = false;
        
        if (field === 'name') {
            this.view[field] = false;
        } else if (field === 'attendees') {
            this.view[field] = false;
            setTimeout(() => {
                const cmp = this.template.querySelector('c-eventattendee');
                if (cmp) {
                    cmp.isViewMode = false;
                    cmp.refresh([...this.attendeeRecords]);
                }
            }, 0);
        } else if (field === 'resources') {
            this.view[field] = false; 
            setTimeout(() => {
                const cmp = this.template.querySelector('c-eventattendee');
                if (cmp) {
                    cmp.isViewMode = false;
                    cmp.setActiveTab('Resources');
                    cmp.refresh(this.attendeeRecords, this.resourceRecords);
                }
            }, 0);
        } else {
            this.view[field] = false;
        }
    }
    
    handleInput(e) {
        this.temp[e.target.dataset.field] = e.target.value;
        this.showButtons = true;
    }
    
    handleCheckboxChange(e) {
    const wasAllDay = this.temp.allDay;
    this.temp.allDay = e.target.checked;
    if (this.temp.allDay && !wasAllDay) {
        // ✅ SAVE previous times
        this.previousStartTime = this.temp.startTime;
        this.previousEndTime = this.temp.endTime;
        // All-day uses midnight internally
        this.temp.startTime = '00:00';
        this.temp.endTime = '00:00';
    }
    if (!this.temp.allDay && wasAllDay) {
        // ✅ RESTORE previous times
        this.temp.startTime = this.previousStartTime || '09:00';
        this.temp.endTime = this.previousEndTime || '10:00';
    }
    this.updateTempDateTimes();
     if (this.temp.startDate && this.temp.endDate) {
    const startDT = new Date(`${this.temp.startDate}T00:00`);
    const endDT = new Date(`${this.temp.endDate}T00:00`);
    this.originalDurationMs = endDT.getTime() - startDT.getTime();
}
        this.showButtons = true;
    }
    
handleStartDateChange(e) {
    this.temp.startDate = e.target.value;
    if (!this.temp.startDate) return;
    // ✅ If End Date is empty → copy Start Date
    if (!this.temp.endDate) {
        this.temp.endDate = this.temp.startDate;
    }
    // ✅ If no duration stored yet → default 1 hour
    if (!this.originalDurationMs) {
        this.originalDurationMs = 60 * 60 * 1000; // 1 hour
    }
    // ✅ Recalculate End using duration (standard behavior)
    this.recalculateEndFromDuration();
    this.updateTempDateTimes();
    this.showButtons = true;
}
    
    handleEndDateChange(e) {
    this.temp.endDate = e.target.value;
    if (!this.temp.startDate || !this.temp.endDate) return;
    const startDT = new Date(`${this.temp.startDate}T${this.temp.startTime || '00:00'}`);
    const endDT = new Date(`${this.temp.endDate}T${this.temp.endTime || '00:00'}`);
    // 🔥 Store new duration (Manual End wins)
    this.originalDurationMs = endDT.getTime() - startDT.getTime();
    this.updateTempDateTimes();
    this.showButtons = true;
}
    
handleStartTimeChange(e) {
    this.temp.startTime = e.target.value || '00:00';
    if (!this.temp.startDate) return;
    // First time → default 1 hour
    if (!this.originalDurationMs) {
        this.originalDurationMs = 60 * 60 * 1000;
    }
    this.recalculateEndFromDuration();
    this.showButtons = true;
}
handleEndTimeChange(e) {
    this.temp.endTime = e.target.value || '00:00';
    if (!this.temp.startDate || !this.temp.endDate) return;
    const startDT = new Date(`${this.temp.startDate}T${this.temp.startTime || '00:00'}`);
    const endDT = new Date(`${this.temp.endDate}T${this.temp.endTime}`);
    // 🔥 Store new duration (Manual End wins)
    this.originalDurationMs = endDT.getTime() - startDT.getTime();
    this.updateTempDateTimes();
    this.showButtons = true;
}
// Standard → Custom
syncCustomStartToStandard() {
    this.temp.start = `${this.temp.startDate}T${this.temp.startTime || '00:00'}`;
}
syncCustomEndToStandard() {
    this.temp.end = `${this.temp.endDate}T${this.temp.endTime || '00:00'}`;
}
// Custom → Standard (if you have separate Custom field input)
handleCustomStartChange(value) {
    this.temp.start = value;
    const dt = new Date(value);
    this.temp.startDate = dt.toISOString().slice(0, 10);
    this.temp.startTime = dt.toTimeString().slice(0, 5);
    this.showButtons = true;
}
handleCustomEndChange(value) {
    this.temp.end = value;
    const dt = new Date(value);
    this.temp.endDate = dt.toISOString().slice(0, 10);
    this.temp.endTime = dt.toTimeString().slice(0, 5);
    this.showButtons = true;
}
    // Lookup handlers
    handleLookupSelect(e) {
        const { field } = e.target.dataset;
        const rec = e.detail;
        
        if (field === 'name') {
            this.handleNameLookupSelect(rec);
        } else if (field === 'assignedTo') {
            this.handleAssignedToLookupSelect(rec);
        } else if (field === 'relatedTo') {
            this.handleRelatedToLookupSelect(rec);
        }
        
        this.showButtons = true;
    }
    
    handleAssignedSelect(event) {
        const ownerId = event.detail.recordId;
        const ownerName = event.detail.recordName;
        
        if (!ownerId) {
            this.temp.assignedTo = null;
            this.ownerId = null;
            this.ownerName = '';
            this.attendeeRecords = this.attendeeRecords.filter(r => !r.isOrganizer);
            this.syncAttendeesToChild();
            return;
        }
        
        this.temp.assignedTo = ownerId;
        this.ownerId = ownerId;
        this.ownerName = ownerName;
        
        this.updateOrganizerInAttendees(ownerId, ownerName);
        this.showButtons = true;
    }
    
    handleAssignedSearch(event) {
        this.assignedToSearchTerm = (event.detail?.searchTerm ?? event.target?.value ?? '').trim();
        this.temp.assignedTo = null;
        this.clearAssignedToError();
    }
    
    // Attendee/Resource handlers
    handleAttendeesChange(event) {
        const incoming = event.detail.records || [];
        const organizer = this.attendeeRecords.find(a => a.isOrganizer);
        
        this.attendeeRecords = [
            ...(organizer ? [{ ...organizer, locked: true }] : []),
            ...incoming.filter(r => !r.isOrganizer).map(r => ({ ...r, locked: false }))
        ];
        
        this.recalculateAttendeeCounts();
        this.showButtons = true;
    }
    
    handleResourcesChange(event) {
        this.resourceRecords = event.detail.records || [];
        this.showButtons = true;
    }
    
    // Navigation handlers
    handleAttendeeNavigate(event) {
        const recordId = event.currentTarget.dataset.id;
        if (!recordId) return;
        
        this[NavigationMixin.Navigate]({
            type: 'standard__recordPage',
            attributes: {
                recordId: recordId,
                actionName: 'view'
            }
        });
    }
    
    handleNewName(event) {
        const objectApiName = event.detail?.objectApiName;
        if (!objectApiName) return;
        
        this.resumeNameEditAfterNavigation = true;
        this[NavigationMixin.Navigate]({
            type: 'standard__objectPage',
            attributes: {
                objectApiName: objectApiName,
                actionName: 'new'
            }
        });
    }
    
    // Subject handlers
    handleSubjectSearch(event) {
        const value = event.target.value;
        this.temp.subject = value;
        this.showButtons = true;
        this.filteredSubjectOptions = this.subjectOptions.filter(opt =>
            opt.label.toLowerCase().includes(value.toLowerCase())
        );
        this.showSubjectOptions = true;
    }
    
    handleSubjectContainerClick(event) {
        event.stopPropagation();
        this.filteredSubjectOptions = this.subjectOptions;
        this.showSubjectOptions = true;
    }
    
    selectSubjectOption(event) {
        const value = event.currentTarget.dataset.value;
        this.temp.subject = value;
        this.showSubjectOptions = false;
        this.showButtons = true;
    }
    
    // Error handlers
    handleErrorFieldClick(event) {
        const field = event.currentTarget.dataset.field;
        const el = this.template.querySelector(`[data-field="${field}"]`);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
            el.focus?.();
        }
    }
    
    handleAssignedBlurInvalid() {
        const msg = 'Select an option from the picklist or remove the search term.';
        this.temp.assignedTo = null;
        
        const lookup = this.template.querySelector('[data-field="assignedTo"]');
        if (lookup) {
            lookup.errorMessage = msg;
        }
        
        this.errors.assignedTo = msg;
        if (!this.errorFields.some(e => e.key === 'assignedTo')) {
            this.errorFields.push({ key: 'assignedTo', label: 'Assigned To' });
        }
    }
    
    handleNameBlurInvalid(event) {
        const msg = event.detail?.message || 'Select an option from the picklist or remove the search term.';
        this.temp.selectedContacts = [];
        this.contactDetails = [];
        this.temp.name = null;
        this.name = '--None--';
        this.nameId = null;
        
        const nameCmp = this.template.querySelector('c-event-Name');
        if (nameCmp) {
            nameCmp.errorMessage = msg;
        }
        
        this.errors = { ...this.errors, name: msg };
        if (!this.errorFields.some(e => e.key === 'name')) {
            this.errorFields.push({ key: 'name', label: 'Name' });
        }
        
        this.showErrorBanner = true;
    }
    
    handleRelatedBlurInvalid(event) {
        const msg = 'Select an option from the picklist or remove the search term.';
        this.temp.relatedTo = null;
        this.relatedTo = '';
        
        const lookup = this.template.querySelector('[data-field="relatedTo"]');
        if (lookup) {
            lookup.errorMessage = msg;
        }
        
        this.errors.relatedTo = msg;
        if (!this.errorFields.some(e => e.key === 'relatedTo')) {
            this.errorFields.push({ key: 'relatedTo', label: 'Related To' });
        }
    }
    
    // Action handlers
    handleCancelClick() {
        Object.keys(this.view).forEach(k => (this.view[k] = true));
        this.showButtons = false;
        this.errors = {};
        this.errorFields = [];
        this.showErrorBanner = false;
        
        this.template.querySelectorAll('lightning-input').forEach(el => {
            el.setCustomValidity('');
            el.reportValidity();
        });
        
        setTimeout(() => {
            const cmp = this.template.querySelector('c-eventattendee');
            if (cmp) {
                cmp.isViewMode = true;
                cmp.refresh([...(this.attendeeRecords || [])]);
            }
        }, 0);
    }
    
    handleSaveClick() {
        if (!this.validateBeforeSave()) {
            return;
        }
        
        const startDT = this.temp.startDate
    ? this.buildDateTime(this.temp.startDate, this.temp.startTime)
    : null;
const endDT = this.temp.endDate
    ? this.buildDateTime(this.temp.endDate, this.temp.endTime)
    : null;
        const attendeeIds = this.attendeeRecords.filter(r => !r.isOrganizer).map(r => r.id);
        this.temp.selectedContacts = [...this.temp.selectedContacts];
        const eventData = this.buildEventData(startDT, endDT);
        const nameRelationsPayload = this.buildNameRelationsPayload();
        
        saveEvent({
            eventIdStr: this.recordId,
            eventJson: JSON.stringify(eventData),
            nameRelationsJson: JSON.stringify(nameRelationsPayload),
            attendeeIdsJson: JSON.stringify(attendeeIds),
            dynamicFieldsJson: JSON.stringify(this.dynamicFieldValues)
        })
        .then((result) => {
            this.handleSaveSuccess(result);
        })
        .catch(error => {
            console.error('Save error details:', error);
            this.showToast('Error', 'Failed to save event: ' + (error.body?.message || error.message), 'error');
        });
    }
    
    handleOutsideClick(event) {
        const subjectContainer = this.template.querySelector('.subject-container');
        const timeContainers = this.template.querySelectorAll('.time-box');
        const clickedInsideTime = [...timeContainers].some(el => el.contains(event.target));
        
        if (!subjectContainer?.contains(event.target) && !clickedInsideTime) {
            this.showSubjectOptions = false;
            this.showStartTimeOptions = false;
            this.showEndTimeOptions = false;
        }
    }
    
    closeErrorBanner() {
        this.showErrorBanner = false;
    }
    // ========== PRIVATE METHODS ==========
    
    initializeNameLookup() {
        const nameLookup = this.template.querySelector('c-event-Name');
        if (!nameLookup) return;
        
        const contacts = (this.temp.selectedContacts || []).filter(c => c.type === 'Contact');
        const lead = (this.temp.selectedContacts || []).find(c => c.type === 'Lead') || null;
        nameLookup.setSelectedRecords(contacts, lead);
    }
    
    generateTimeOptions() {
        const times = [];
        for (let h = 0; h < 24; h++) {
            for (let m = 0; m < 60; m += 15) {
                const hour = h % 12 || 12;
                const min = m.toString().padStart(2, '0');
                const ampm = h < 12 ? 'AM' : 'PM';
                times.push(`${hour}:${min} ${ampm}`);
            }
        }
        this.timeOptions = times;
    }
    
    async loadPicklistValues() {
        try {
            const data = await getPicklistValues({ fieldName: 'Subject' }) || [];
            this.subjectOptions = data.map(val => ({ label: val, value: val }));
            this.filteredSubjectOptions = this.subjectOptions;
        } catch (error) {
            console.error('Error loading picklist values:', error);
        }
    }
    
    loadEvent() {
    getEventDetails({ eventId: this.recordId })
        .then((res) => {
            let eventData;
            let whoRecords = [];
            let dynamicValues = {};
            if (res.Event) {
                eventData = res.Event;
                whoRecords = res.NameFieldRecords || [];
                dynamicValues = res.DynamicFieldValues || {};   // 👈 get dynamic map
            } else {
                eventData = res;
                whoRecords = [];
                dynamicValues = {};
            }
            this.updateEventFields(eventData);
            this.updateContactDetails(whoRecords);
            this.updateAttendees(res.Attendees || []);
            this.populateTemp(eventData);
            // 👇 Store dynamic field values
            this.dynamicFieldValues = dynamicValues;
            // Update each dynamic field's value property (for direct binding)
            if (this.dynamicFields && this.dynamicFields.length) {
                this.dynamicFields = this.dynamicFields.map(field => {
                    const apiName = field.Field_API_Name__c;
                    const savedValue = dynamicValues[apiName];
                    return { ...field, value: savedValue };
                });
            }
            this.populateLookupNames();
        })
        
        .catch((error) => {
            console.error('Error loading event:', error);
            this.showToast('Error', 'Failed to load event details', 'error');
        });
}
    
    updateEventFields(eventData) {
        this.subject = eventData.Subject || '';
        this.description = eventData.Description || '';
        this.location = eventData.Location || '';
        this.ownerName = eventData.Owner?.Name;
        this.ownerId = eventData.OwnerId;
        this.relatedTo = eventData.What ? eventData.What.Name : '';
this.relatedToId = eventData.WhatId || null;
        this.createdByName = eventData.CreatedBy?.Name;
        this.createdByDate = this.formatDateTime(eventData.CreatedDate);
        this.createdByLink = `/lightning/r/User/${eventData.CreatedById}/view`;
        this.lastModifiedByName = eventData.LastModifiedBy?.Name;
        this.lastModifiedByDate = this.formatDateTime(eventData.LastModifiedDate);
        this.lastModifiedByLink = `/lightning/r/User/${eventData.LastModifiedById}/view`;
    }
    
    updateContactDetails(whoRecords) {
        if (Array.isArray(whoRecords) && whoRecords.length > 0) {
            const normalized = whoRecords.map(rec => {
                const type = rec.ObjectType || (String(rec.Id).startsWith('00Q') ? 'Lead' : 'Contact');
                return {
                    id: rec.Id,
                    name: rec.Name,
                    iconName: type === 'Lead' ? 'standard:lead' : 'standard:contact',
                    type
                };
            });
            this.contactDetails = normalized;
            this.temp.selectedContacts = [...normalized];
            this.name = normalized[0].name;
            this.nameId = normalized[0].id;
            if (normalized.length > 1) {
                this.name += ` +${normalized.length - 1}`;
            }
            requestAnimationFrame(() => {
                const lookup = this.template.querySelector('c-event-Name');
                if (lookup) {
                    const contacts = this.contactDetails.filter(c => c.type === 'Contact');
                    const lead = this.contactDetails.find(c => c.type === 'Lead') || null;
                    lookup.setSelectedRecords(contacts, lead);
                }
            });
        } else {
            this.contactDetails = [];
            this.temp.selectedContacts = [];
            this.name = '--None--';
            this.nameId = null;
        }
    }
    
    updateAttendees(allAttendees) {
        this.attendeeRecords = this.normalizeAttendees(allAttendees);
    }
    
    populateTemp(eventData) {
        const s = eventData.StartDateTime ? new Date(eventData.StartDateTime) : null;
        const e = eventData.EndDateTime ? new Date(eventData.EndDateTime) : null;
        
        this.temp = {
            subject: eventData.Subject || '',
            description: eventData.Description || '',
            location: eventData.Location || '',
            assignedTo: eventData.OwnerId,
            name: eventData.WhoId,
            relatedTo: eventData.WhatId,
            allDay: eventData.IsAllDayEvent,
            selectedContacts: [...(this.contactDetails || [])]
        };
        
        if (s) {
            this.temp.startDate = s.toISOString().slice(0, 10);
            this.temp.startTime = s.toTimeString().slice(0, 5);
        }
        
        if (e) {
            this.temp.endDate = e.toISOString().slice(0, 10);
            this.temp.endTime = e.toTimeString().slice(0, 5);
        }
        
        this.updateTempDateTimes();
        
        if (s && e) {
            this.originalDurationMs = e.getTime() - s.getTime();
            this.originalSameDay = s.toISOString().slice(0, 10) === e.toISOString().slice(0, 10);
            this.previousStartDate = this.temp.startDate;
        }
    }
    
    updateTempDateTimes() {
    if (!this.temp.startDate || !this.temp.endDate) {
        this.temp.start = null;
        this.temp.end = null;
        return;
    }
    this.temp.start = `${this.temp.startDate}T${this.temp.startTime || '00:00'}`;
    this.temp.end = `${this.temp.endDate}T${this.temp.endTime || '00:00'}`;
}
    normalizeAttendees(attendees) {
        const seen = new Set();
        const normalized = [];
        this.attendeeResponseCounts = { acceptedOrMaybe: 0, declined: 0, noResponse: 0 };
        
        (attendees || []).forEach(a => {
            const id = a.RelationId || a.AttendeeId || a.Id;
            const name = a.Relation?.Name || a.Attendee?.Name || a.Name;
            const response = a.response || a.Status || 'None';
            
            if (!id || seen.has(id)) return;
            
            const isOrganizer = id === this.ownerId;
            
            normalized.push({
                id,
                name,
                icon: this.getIconForId(id),
                isOrganizer: isOrganizer,
                locked: isOrganizer,
                response: isOrganizer ? 'Accepted' : response
            });
            
            seen.add(id);
            
            if (isOrganizer) {
                this.attendeeResponseCounts.acceptedOrMaybe++;
            } else if (response === 'Accepted' || response === 'Maybe') {
                this.attendeeResponseCounts.acceptedOrMaybe++;
            } else if (response === 'Declined') {
                this.attendeeResponseCounts.declined++;
            } else {
                this.attendeeResponseCounts.noResponse++;
            }
        });
        
        if (this.ownerId && this.ownerName && !seen.has(this.ownerId)) {
            normalized.unshift({
                id: this.ownerId,
                name: this.ownerName,
                icon: 'utility:user',
                isOrganizer: true,
                locked: true,
                response: 'Accepted'
            });
            this.attendeeResponseCounts.acceptedOrMaybe++;
        }
        
        return normalized;
    }
    
    updateOrganizerInAttendees(ownerId, ownerName) {
        const existingOrganizerIndex = this.attendeeRecords.findIndex(a => a.isOrganizer);
        const otherAttendees = this.attendeeRecords.filter(r => !r.isOrganizer);
        
        if (existingOrganizerIndex > -1) {
            this.attendeeRecords[existingOrganizerIndex] = {
                id: ownerId,
                name: ownerName,
                icon: 'utility:user',
                isOrganizer: true,
                locked: true,
                response: 'Accepted'
            };
        } else {
            this.attendeeRecords = [
                {
                    id: ownerId,
                    name: ownerName,
                    icon: 'utility:user',
                    isOrganizer: true,
                    locked: true,
                    response: 'Accepted'
                },
                ...otherAttendees
            ];
        }
        
        this.recalculateAttendeeCounts();
        this.syncAttendeesToChild();
    }
    
    syncAttendeesToChild() {
        const cmp = this.template.querySelector('c-eventattendee');
        if (!cmp || typeof cmp.refresh !== 'function') return;
        
        const safeAttendees = [...(this.attendeeRecords || [])].map(a => ({
            id: a.id,
            name: a.name,
            response: a.response || 'None',
            icon: a.icon || this.getIconForId(a.id),
            isOrganizer: !!a.isOrganizer,
            locked: !!a.isOrganizer
        }));
        
        cmp.isViewMode = this.view.attendees;
        cmp.refresh(safeAttendees);
    }
    
    recalculateAttendeeCounts() {
        const organizers = this.attendeeRecords.filter(a => a.isOrganizer);
        const nonOrganizers = this.attendeeRecords.filter(a => !a.isOrganizer);
        
        const acceptedOrMaybeCount = organizers.filter(a => a.response === 'Accepted' || a.response === 'Maybe').length
            + nonOrganizers.filter(a => a.response === 'Accepted' || a.response === 'Maybe').length;
        
        const declinedCount = nonOrganizers.filter(a => a.response === 'Declined').length;
        const noResponseCount = nonOrganizers.filter(a => !a.response || a.response === 'None' || a.response === 'New').length;
        
        this.attendeeResponseCounts = {
            acceptedOrMaybe: acceptedOrMaybeCount,
            declined: declinedCount,
            noResponse: noResponseCount
        };
    }
    
    buildAttendeesPayload() {
        return (this.attendeeRecords || [])
            .filter(a => !a.isOrganizer)
            .map(a => ({
                id: a.id,
                name: a.name,
                response: a.response || 'None',
                icon: a.icon || 'utility:user'
            }));
    }
    
    getIconForId(id) {
        if (!id) return 'utility:user';
        const p = String(id).substring(0, 3);
        if (p === '003') return 'standard:contact';
        if (p === '00Q') return 'standard:lead';
        return 'utility:user';
    }
    
    refreshChildAttendees() {
        requestAnimationFrame(() => {
            const cmp = this.template.querySelector('c-eventattendee');
            if (cmp && typeof cmp.refresh === 'function') {
                cmp.refresh(this.attendeeRecords);
            }
        });
    }
    
    // Validation methods
    validateBeforeSave() {
        this.errors = {};
        this.errorFields = [];
        let valid = true;
        
        const nameCmp = this.template.querySelector('c-event-name');
if (nameCmp && !nameCmp.validateFreeText()) {
    const msg = 'Select an option from the picklist or remove the search term.';
    this.errors.name = msg;
    if (!this.errorFields.some(e => e.key === 'name')) {
        this.errorFields.push({ key: 'name', label: 'Name' });
    }
    this.showErrorBanner = true;
    valid = false;
}
        
        this.template.querySelectorAll('lightning-input').forEach(el => {
            el.setCustomValidity('');
            el.reportValidity();
        });
        
        // ⛔ Lead vs Related To must HARD-STOP save
if (!this.validateLeadRules(true)) {
    return false;
}
// 🔥 Related To — TRUST CHILD VALIDATION
const relatedLookup = this.template.querySelector('[data-field="relatedTo"]');
if (relatedLookup && typeof relatedLookup.validate === 'function') {
    const result = relatedLookup.validate();
    if (!result.isValid) {
        this.errors.relatedTo = result.message;
        if (!this.errorFields.some(e => e.key === 'relatedTo')) {
            this.errorFields.push({ key: 'relatedTo', label: 'Related To' });
        }
        this.showErrorBanner = true;
        valid = false;
    }
}
   
        const assignedLookup = this.template.querySelector('[data-field="assignedTo"]');
        const hasTypedText = this.assignedToSearchTerm && this.assignedToSearchTerm.trim().length > 0;
        
        if (!this.temp.assignedTo && hasTypedText) {
            const msg = 'Select an option from the picklist or remove the search term.';
            this.errors.assignedTo = msg;
            this.errorFields.push({ key: 'assignedTo', label: 'Assigned To ID' });
            assignedLookup.errorMessage = msg;
            valid = false;
        } else if (!this.temp.assignedTo) {
            const msg = 'Complete this field.';
            this.errors.assignedTo = msg;
            this.errorFields.push({ key: 'assignedTo', label: 'Assigned To' });
            assignedLookup.errorMessage = msg;
            valid = false;
        } else {
            this.clearAssignedToError();
        }
        
        if (!this.temp.subject || !this.temp.subject.trim()) {
            this.errors.subject = 'Complete this field.';
            this.errorFields.push({ key: 'subject', label: 'Subject' });
            valid = false;
        }
        
        if (!this.temp.startDate) {
    valid = false;
    if (!this.errorFields.some(e => e.key === 'start')) {
        this.errorFields.push({ key: 'start', label: 'Start' });
    }
    const input = this.template.querySelector('[data-field="startDate"]');
    if (input && typeof input.setCustomValidity === 'function') {
        input.setCustomValidity('Use format Dec 31, 2024');
        input.reportValidity();
    }
}
        
        if (!this.temp.allDay && !this.temp.startTime) {
            const input = this.template.querySelector('[data-field="startTime"]');
            input?.setCustomValidity('Your entry does not match the allowed format h:mm a.');
            valid = false;
            this.errorFields.push({ key: 'startTime', label: '' });
        }
        
        if (!this.temp.endDate) {
            const input = this.template.querySelector('[data-field="endDate"]');
            input?.setCustomValidity('Use format Dec 31, 2024');
            valid = false;
            this.errorFields.push({ key: 'end', label: 'End' });
        }
        
        if (!this.temp.allDay && !this.temp.endTime) {
            const input = this.template.querySelector('[data-field="endTime"]');
            input?.setCustomValidity('Your entry does not match the allowed format h:mm a.');
            valid = false;
            this.errorFields.push({ key: 'endTime', label: '' });
        }
        
        this.template.querySelectorAll('lightning-input').forEach(el => el.reportValidity());
        this.showErrorBanner = !valid && this.errorFields.length > 0;
        
        return valid;
    }
    
   
    // Helper methods
    clearAssignedToError() {
        delete this.errors.assignedTo;
        const lookup = this.template.querySelector('[data-field="assignedTo"]');
        if (lookup) {
            lookup.errorMessage = '';
        }
    }
    
    formatDateTime(value) {
        if (!value) return '';
        const dt = new Date(value);
        return dt.toLocaleString('en-US', {
            month: 'numeric',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true
        });
    }
    
    buildDateTime(date, time) {
        if (!date) return null;
        
        let hours = 0, minutes = 0;
        if (time) {
            if (time.includes('AM') || time.includes('PM')) {
                const [timePart, ampm] = time.split(' ');
                [hours, minutes] = timePart.split(':').map(Number);
                if (ampm === 'PM' && hours < 12) hours += 12;
                if (ampm === 'AM' && hours === 12) hours = 0;
            } else {
                [hours, minutes] = time.split(':').map(Number);
            }
        }
        
        const dt = new Date(date);
        dt.setHours(hours, minutes, 0, 0);
        return dt.toISOString();
    }
    
    showToast(title, message, variant) {
        this.dispatchEvent(
            new ShowToastEvent({
                title: title,
                message: message,
                variant: variant
            })
        );
    }
    
    // Lookup handler helper methods
    handleNameLookupSelect(rec) {
        if (!rec || (Array.isArray(rec) && rec.length === 0)) {
    this.temp.selectedContacts = [];
    this.contactDetails = [];
    this.name = '--None--';
    this.lastEditedField = null;
}
 else if (Array.isArray(rec)) {
            this.temp.selectedContacts = rec.map(r => ({ ...r, type: 'Contact' }));
            this.contactDetails = [...this.temp.selectedContacts];
            this.name = this.contactDetails.length > 1
                ? `${this.contactDetails[0].name} +${this.contactDetails.length - 1}`
                : this.contactDetails[0].name;
        } else {
            this.temp.selectedContacts = [{ ...rec, type: rec.type || 'Lead' }];
            this.contactDetails = [...this.temp.selectedContacts];
            this.name = rec.name;
        }
        
        const nameCmp = this.template.querySelector('c-event-Name');
        if (nameCmp) nameCmp.errorMessage = '';
        delete this.errors.name;
        
        const relatedLookup = this.template.querySelector('[data-field="relatedTo"]');
        if (relatedLookup) relatedLookup.errorMessage = '';
        this.lastEditedField = 'name';
    }
    
    handleAssignedToLookupSelect(rec) {
        if (rec && rec.id) {
            this.temp.assignedTo = rec.id;
            this.ownerId = rec.id;
            this.ownerName = rec.name;
            this.assignedToSearchTerm = '';
            this.clearAssignedToError();
            delete this.errors.assignedTo;
            this.errorFields = this.errorFields.filter(e => e.key !== 'assignedTo');
            
            if (this.errorFields.length === 0) {
                this.showErrorBanner = false;
            }
            
            this.updateOrganizerInAttendees(rec.id, rec.name);
        } else {
            this.temp.assignedTo = null;
        }
    }
    
    handleRelatedToLookupSelect(rec) {
    if (!rec) {
        // Clear Related To field completely
        this.temp.relatedTo = null;
        this.relatedTo = '';
         this.relatedToId = null;        // ✅ clear ID too
        this.lastEditedField = null;
        // Clear any name-related errors caused by validation
        const nameCmp = this.template.querySelector('c-event-Name');
        if (nameCmp) nameCmp.errorMessage = '';
        this.clearNameError();
        this.clearRelatedToError();
        return;
    }
    // When a record is selected
    this.temp.relatedTo = rec.id;
    this.relatedTo = rec.name;
    this.lastEditedField = 'relatedTo';
    // Clear name errors if any
    const nameCmp = this.template.querySelector('c-event-Name');
    if (nameCmp) nameCmp.errorMessage = '';
    this.clearNameError();
}
    
    // Save helper methods
    buildEventData(startDT, endDT) {
        let whoIdValue = null;
        if (this.temp.selectedContacts && this.temp.selectedContacts.length > 0) {
            whoIdValue = this.temp.selectedContacts[0].id;
        }
        
        const eventData = {
            Subject: this.temp.subject || '',
            Description: this.temp.description || '',
            Location: this.temp.location || '',
            StartDateTime: startDT,
            EndDateTime: endDT,
            IsAllDayEvent: this.temp.allDay || false,
            OwnerId: this.temp.assignedTo,
            WhoId: whoIdValue,
            WhatId: this.temp.relatedTo || null
        };
        
       // ❗ DO NOT delete WhoId
    Object.keys(eventData).forEach(key => {
    if (
        (eventData[key] === null || eventData[key] === undefined || eventData[key] === '') &&
        key !== 'WhoId' &&
        key !== 'WhatId'   // ✅ DO NOT DELETE WhatId
    ) {
        delete eventData[key];
    }
});
        
        return eventData;
    }
    
    buildNameRelationsPayload() {
        const payload = [];
        
        if (this.temp.selectedContacts && this.temp.selectedContacts.length > 0) {
            this.temp.selectedContacts.forEach(contact => {
                payload.push({
                    Id: contact.id,
                    Name: contact.name,
                    ObjectType: contact.type
                });
            });
        }
        
        return payload;
    }
    
    handleSaveSuccess(result) {
        this.view.resources = true;
        const evt = result.Event || result;
        
        if (evt) {
            this.updateEventFieldsFromSave(evt);
        }
        
        if (this.temp.selectedContacts && this.temp.selectedContacts.length > 1) {
            this.name = this.contactDetails[0].name;
            if (this.contactDetails.length > 1) {
                this.name += ` +${this.contactDetails.length - 1}`;
            }
            this.nameId = this.contactDetails[0].id;
            
            requestAnimationFrame(() => {
                const lookup = this.template.querySelector('c-event-Name');
                if (lookup) {
                    const contacts = this.contactDetails.filter(c => c.type === 'Contact');
                    const lead = this.contactDetails.find(c => c.type === 'Lead') || null;
                    lookup.setSelectedRecords(contacts, lead);
                }
            });
       } else {
    // ✅ ALWAYS trust UI state after save
    this.contactDetails = [...(this.temp.selectedContacts || [])];
 
    if (this.contactDetails.length > 0) {
        this.name = this.contactDetails[0].name;
        this.nameId = this.contactDetails[0].id;
 
        if (this.contactDetails.length > 1) {
            this.name += ` +${this.contactDetails.length - 1}`;
        }
 
        requestAnimationFrame(() => {
            const lookup = this.template.querySelector('c-event-Name');
            if (lookup) {
                const contacts = this.contactDetails.filter(c => c.type === 'Contact');
                const lead = this.contactDetails.find(c => c.type === 'Lead') || null;
                lookup.setSelectedRecords(contacts, lead);
            }
        });
    } else {
        this.name = '--None--';
        this.nameId = null;
    }
}
 
        
        const serverAttendees = result.Attendees || [];
        this.attendeeRecords = this.normalizeAttendees(serverAttendees);
        this.recalculateAttendeeCounts();
        
        setTimeout(() => {
            const cmp = this.template.querySelector('c-eventattendee');
            if (cmp) {
                cmp.isViewMode = true;
                cmp.refresh([...this.attendeeRecords]);
            }
        }, 0);
        
        this.showErrorBanner = false;
        this.showToast('Success', 'Event saved successfully', 'success');
        
        Object.keys(this.view).forEach(k => (this.view[k] = true));
        this.showButtons = false;
    }
    
    updateEventFieldsFromSave(evt) {
        this.subject = evt.Subject || '';
        this.description = evt.Description || '';
        this.location = evt.Location || '';
        this.ownerName = evt.Owner?.Name;
        this.ownerId = evt.OwnerId;
        this.relatedTo = evt.What ? evt.What.Name : '';
this.relatedToId = evt.WhatId || null;
this.temp.relatedTo = evt.WhatId || null;
        
        this.temp.subject = evt.Subject || '';
        this.temp.description = evt.Description || '';
        this.temp.location = evt.Location || '';
        
        
        if (evt.StartDateTime && evt.EndDateTime) {
            const s = new Date(evt.StartDateTime);
            const e = new Date(evt.EndDateTime);
            
            this.temp.startDate = s.toISOString().slice(0, 10);
            this.temp.startTime = s.toTimeString().slice(0, 5);
            this.temp.endDate = e.toISOString().slice(0, 10);
            this.temp.endTime = e.toTimeString().slice(0, 5);
            this.temp.start = `${this.temp.startDate}T${this.temp.startTime}`;
            this.temp.end = `${this.temp.endDate}T${this.temp.endTime}`;
            
            this.originalDurationMs = e.getTime() - s.getTime();
            this.originalSameDay = s.toISOString().slice(0, 10) === e.toISOString().slice(0, 10);
            this.previousStartDate = this.temp.startDate;
        }
        
        this.temp.allDay = evt.IsAllDayEvent;
        this.temp.assignedTo = evt.OwnerId;
    }
    clearNameError() {
    const cmp = this.template.querySelector('c-event-name');
    delete this.errors.name;
    this.errorFields = this.errorFields.filter(e => e.key !== 'name');
    if (cmp) cmp.errorMessage = '';
}
clearRelatedToError() {
    const cmp = this.template.querySelector('[data-field="relatedTo"]');
    delete this.errors.relatedTo;
    this.errorFields = this.errorFields.filter(e => e.key !== 'relatedTo');
    if (cmp) {
        if (typeof cmp.setCustomValidity === 'function') {
            cmp.setCustomValidity('');
            cmp.reportValidity();
        }
        cmp.errorMessage = '';
    }
}
applyNameError(showInline) {
    const cmp = this.template.querySelector('c-event-name');
    const msg =
        'You can’t relate a lead to an event already related to an account, opportunity, or other object.';
    this.errors.name = msg;
    this.errorFields.push({ key: 'name', label: 'Name' });
    if (showInline && cmp) cmp.errorMessage = msg;
    this.showErrorBanner = true;
}
applyRelatedToError(showInline) {
    const cmp = this.template.querySelector('[data-field="relatedTo"]');
    const msg =
        'You can’t relate an account, opportunity, or other object to an event already related to a lead.';
    // Summary
    this.errors.relatedTo = msg;
    if (!this.errorFields.some(e => e.key === 'relatedTo')) {
        this.errorFields.push({ key: 'relatedTo', label: 'Related To' });
    }
    // 🔥 FORCE INLINE ERROR
    if (showInline && cmp) {
        // If lookup exposes setCustomValidity (best case)
        if (typeof cmp.setCustomValidity === 'function') {
            cmp.setCustomValidity(msg);
            cmp.reportValidity();
            
        }
    }
    this.showErrorBanner = true;
}
validateLeadRules(showInline = false) {
    this.clearNameError();
    this.clearRelatedToError();
if (this.errorFields.length === 0) {
    this.showErrorBanner = false;
}
    const nameIsLead =
        this.temp.selectedContacts?.length === 1 &&
        this.temp.selectedContacts[0].type === 'Lead';
    const relatedExists = !!this.temp.relatedTo;
    if (nameIsLead && relatedExists && this.lastEditedField === 'name') {
        this.applyNameError(showInline);
        return false;
    }
    if (nameIsLead && relatedExists && this.lastEditedField === 'relatedTo') {
        this.applyRelatedToError(showInline);
        return false;
    }
    return true;
}
get detailsWrapperClass() {
    return this.isViewMode
        ? 'details-wrapper view-card'
        : 'details-wrapper edit-card';
}
formatDateOnly(value) {
    if (!value) return '';
    const dt = new Date(value);
    return dt.toLocaleDateString('en-US', {
        month: 'numeric',
        day: 'numeric',
        year: 'numeric'
    });
}
recalculateEndFromDuration() {
    if (!this.originalDurationMs || !this.temp.startDate) return;
    const startDT = new Date(`${this.temp.startDate}T${this.temp.startTime || '00:00'}`);
    const endDT = new Date(startDT.getTime() + this.originalDurationMs);
    this.temp.endDate = endDT.toISOString().slice(0, 10);
    this.temp.endTime = endDT.toTimeString().slice(0, 5);
    this.updateTempDateTimes();
}
get showAssignedTo()    { return this.activeFields.includes('assignedTo'); }
get showSubject()       { return this.activeFields.includes('subject'); }
get showName()          { return this.activeFields.includes('name'); }
get showRelatedTo()     { return this.activeFields.includes('relatedTo'); }
get showCreatedBy()     { return this.activeFields.includes('createdBy'); }
get showDescription()   { return this.activeFields.includes('description'); }
get showLocation()      { return this.activeFields.includes('location'); }
get showStart()         { return this.activeFields.includes('start'); }
get showEnd()           { return this.activeFields.includes('end'); }
get showAllDay()        { return this.activeFields.includes('allDay'); }
get showAttendees()     { return this.activeFields.includes('attendees'); }
get showLastModifiedBy(){ return this.activeFields.includes('lastModifiedBy'); }
openFieldSelector() {
    this.allFields = this.allFields.map(f => ({
        ...f,
        Is_Visible__c: this.activeFields.includes(f.Field_API_Name__c)
    }));
    this.showFieldSelector = true;
}
closeFieldSelector() {
    this.showFieldSelector = false;
}
handleFieldToggle(event) {
    const id = event.target.dataset.id;
    const checked = event.target.checked;
    this.allFields = this.allFields.map(f => 
        f.Id === id ? { ...f, Is_Visible__c: checked } : f
    );
}
saveFieldSelector() {
    saveFieldConfig({ records: this.allFields })
        .then(() => {
            this.activeFields = this.allFields
                .filter(f => f.Is_Visible__c)
                .map(f => f.Field_API_Name__c);
            this.showToast('Success', 'Field visibility updated', 'success');
            this.showFieldSelector = false;
        })
        .catch(error => {
            console.error(error);
            this.showToast('Error', 'Save failed', 'error');
        });
}
handleDynamicFieldChange(event) {
    const fieldApi = event.target.dataset.field;
    if (!fieldApi) return;
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    // Update dictionary used for save
    this.dynamicFieldValues[fieldApi] = value;
    // Update the field's value property (for direct binding)
    this.dynamicFields = this.dynamicFields.map(f => 
        f.Field_API_Name__c === fieldApi ? { ...f, value } : f
    );
}

get fieldsWithValues() {
    if (!this.dynamicFields) return [];
    return this.dynamicFields.map(field => ({
        ...field,
        currentId: this.dynamicFieldValues[field.Field_API_Name__c],
        currentName: field.value
    }));
}
populateLookupNames() {
    if (!this.dynamicFields || !this.dynamicFieldValues) return;
    const lookupFields = this.dynamicFields.filter(
        field => field.isLookup && this.dynamicFieldValues[field.Field_API_Name__c]
    );
    if (lookupFields.length === 0) return;
    const promises = lookupFields.map(field => {
        const objectName = field.Lookup_Object__c;
        const recordId = this.dynamicFieldValues[field.Field_API_Name__c];
        return getRecordName({ objectName, recordId })
            .then(name => {
                this.dynamicFields = this.dynamicFields.map(f =>
                    f.Field_API_Name__c === field.Field_API_Name__c
                        ? { ...f, value: name }
                        : f
                );
            })
            .catch(error => {
                console.error('Error fetching name for lookup', error);
                return null;
            });
    });
    Promise.all(promises).then(() => {});
}

handleDynamicLookupSelect(event) {
    const fieldApi = event.detail.fieldApi;
    const recordId = event.detail.recordId;
    const recordName = event.detail.recordName;

    this.dynamicFieldValues[fieldApi] = recordId;
    if (Array.isArray(this.dynamicFields)) {
        this.dynamicFields = this.dynamicFields.map(f =>
            f.Field_API_Name__c === fieldApi
                ? { ...f, value: recordName }
                : f
        );
    }
}

}