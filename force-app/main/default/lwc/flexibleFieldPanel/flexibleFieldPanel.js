import { LightningElement, api, track } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { NavigationMixin } from 'lightning/navigation';
import getTaskDetails from '@salesforce/apex/flexibleFieldPanel.getTaskDetails';
import saveTask from '@salesforce/apex/flexibleFieldPanel.saveTask';
import getPicklistValues from '@salesforce/apex/flexibleFieldPanel.getPicklistValues';
import searchRecords from '@salesforce/apex/flexibleFieldPanel.searchRecords';
import searchNameLookup from '@salesforce/apex/flexibleFieldPanel.searchNameLookup';
import getAllObjects from '@salesforce/apex/flexibleFieldPanel.getAllObjects';
import searchRelated from '@salesforce/apex/flexibleFieldPanel.searchRelated';
import getUserPhoto from '@salesforce/apex/flexibleFieldPanel.getUserPhoto';
import getFieldConfig from '@salesforce/apex/TaskFieldConfigController.getFieldConfig';
import saveFieldConfig from '@salesforce/apex/TaskFieldConfigController.saveFieldConfig';
import getAllTaskFieldsWithConfig from '@salesforce/apex/flexibleFieldPanel.getAllTaskFieldsWithConfig';
import getRecordName from '@salesforce/apex/DynamicTaskLookupController.getRecordName';
export default class flexibleFieldPanel extends NavigationMixin(LightningElement) {
    
    @api recordId;
    @track conflictSource = null; 
    // View mode values
    @track isFormValid = true;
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
    @track assignedToSearchTerm = '';
@track hasSaveBeenClicked = false;
    @track nameSearchTerm = '';
    @track hasNameBeenEdited = false;
    // Picklist options
    @track subjectOptions = [];
    @track priorityOptions = [];
    @track statusOptions = [];
    @track activeFields = [];
    // UI state
    @track showValidationSummary = false;
    @track validationFields = [];
    @track showButtons = false;
    @track errors = {};
    @track contactDetails = [];
    @track createdByPhotoUrl = '';
@track lastModifiedByPhotoUrl = '';
@track assignedToPhotoUrl = ''
// Add these lines with other @track properties
@track showFieldSelector = false;
@track allFields = [];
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
    @track dynamicFields = [];
@track dynamicFieldValues = {};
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
    
    @track assignedToLookup = {
        showResults: false,
        showObjectPicker: false,
        searchKey: '',
        results: [],
        selectedObject: 'User',
        selectedIcon: 'standard:user',
        selectedRecord: null,
        cachedResults: { User: [], Group: [] }
    };
    
    @track nameLookup = {
        showResults: false,
        showObjectPicker: false,
        searchKey: '',
        results: [],
        selectedObject: 'Contact',
        selectedIcon: 'standard:contact',
        selectedContacts: [],
        selectedLead: null,
        cachedResults: { Contact: [], Lead: [] }
    };
    
    @track relatedToLookup = {
    showResults: false,
    showObjectPicker: false,
    searchKey: '',
    results: [],
    objectOptions: [],
    selectedObject: 'Account',
    selectedIcon: 'standard:account',
    selectedRecord: null,
    // 🔥 ADD
    showNewOption: false,
    selectedObjectLabel: ''
};
    boundHandleOutsideClick;
    debounceTimer;
    pageFocusHandler;
    
    
    renderedCallback() {
    }
    
    disconnectedCallback() {
        document.removeEventListener('click', this.boundHandleOutsideClick);
        window.removeEventListener('focus', this.pageFocusHandler);
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
        }
    }
    loadFromSessionStorage() {
        if (!this.recordId) return;
        
        try {
            const savedState = sessionStorage.getItem(`taskState_${this.recordId}`);
            if (savedState) {
                const state = JSON.parse(savedState);
                
                if (state.contactDetails) {
                    this.contactDetails = state.contactDetails;
                    
                    if (this.contactDetails.length > 0) {
                        let displayName = this.contactDetails[0].name;
                        if (this.contactDetails.length > 1) {
                            displayName += ` +${this.contactDetails.length - 1}`;
                        }
                        this.name = displayName;
                        this.nameId = this.contactDetails[0].id;
                        
                        // Update name lookup state
                        this.nameLookup.selectedContacts = [...this.contactDetails];
                    }
                }
            }
        } catch (error) {
            console.error('Error loading from session storage:', error);
            this.clearSessionStorage();
        }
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
            contactDetails: this.contactDetails
        };
        
        sessionStorage.setItem(`taskState_${this.recordId}`, JSON.stringify(state));
    }
    
    clearSessionStorage() {
        if (this.recordId) {
            sessionStorage.removeItem(`taskState_${this.recordId}`);
        }
    }
    
    // ========== INITIALIZATION METHODS ==========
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
            let taskData;
            let whoRecords = [];
            let dynamicValues = {};
            if (res.Task) {
                taskData = res.Task;
                whoRecords = res.WhoRecords || [];
                dynamicValues = res.DynamicFieldValues || {};
            } else {
                taskData = res;
                whoRecords = [];
                dynamicValues = {};
            }
            this.populateFromTask(taskData, whoRecords);
            this.populateTemp();
            // Store dynamic field values (IDs)
            this.dynamicFieldValues = dynamicValues ? { ...dynamicValues } : {};
            // Step 1: Set dynamicFields with IDs as value (temporary)
            if (this.dynamicFields && this.dynamicFields.length) {
                this.dynamicFields = this.dynamicFields.map(field => {
                    const apiName = field.Field_API_Name__c;
                    const savedValue = dynamicValues[apiName];
                    return { ...field, value: savedValue }; // initially ID
                });
            }
            // Step 2: Fetch names for lookup fields and update dynamicFields
            this.populateLookupNames();
            this.saveToSessionStorage();
        })
        .catch(error => {
            console.error('Error loading task details:', error);
            this.showToast('Error', 'Failed to load task details', 'error');
        });
}
    
    async loadRelatedObjects() {
    try {
        const objects = await getAllObjects();
        this.relatedToLookup.objectOptions = objects || [];
        // 🔥 ADD DEFAULT LABEL
        const defaultObj = objects.find(o => o.apiName === this.relatedToLookup.selectedObject);
        if (defaultObj) {
            this.relatedToLookup.selectedObjectLabel = defaultObj.label;
        }
    } catch (error) {
        console.error('Error loading related objects:', error);
    }
}
    
    // ========== DATA POPULATION METHODS ==========
    populateFromTask(taskData, whoRecords) {
        if (!taskData) return;
        
        this.subject = taskData.Subject || '';
        this.priority = taskData.Priority || '';
        this.status = taskData.Status || '';
        this.activityDateRaw = taskData.ActivityDate || '';
        this.activityDate = this.formatDate(this.activityDateRaw);
        this.comments = taskData.Description || '';
        this.ownerName = taskData.Owner?.Name || '';
        this.ownerId = taskData.OwnerId || null;
        this.relatedTo = taskData.What?.Name || '';
        this.relatedToId = taskData.WhatId || null;
        this.createdByName = taskData.CreatedBy?.Name || '';
        this.createdByDate = this.formatDateTime(taskData.CreatedDate);
        this.createdByLink = `/lightning/r/User/${taskData.CreatedById}/view`;
        this.lastModifiedByName = taskData.LastModifiedBy?.Name || '';
        this.lastModifiedByDate = this.formatDateTime(taskData.LastModifiedDate);
        this.lastModifiedByLink = `/lightning/r/User/${taskData.LastModifiedById}/view`;
        
        // Update assignedTo lookup state
        if (this.ownerId) {
            this.assignedToLookup.selectedRecord = {
                Id: this.ownerId,
                Name: this.ownerName,
                iconName: 'standard:user'
            };
        }
        
        // Update relatedTo lookup state
        if (this.relatedToId) {
            this.relatedToLookup.selectedRecord = {
                Id: this.relatedToId,
                Name: this.relatedTo,
                iconName: this.relatedToLookup.selectedIcon
            };
        }
        
        if (this.contactDetails && this.contactDetails.length > 0) {
            return;
        }
        
        if (whoRecords && whoRecords.length > 0) {
            this.contactDetails = whoRecords.map((record) => ({
                Id: record.Id,
                Name: record.Name,
                iconName: record.IconName || (record.ObjectType === 'Lead' ? 'standard:lead' : 'standard:contact'),
                type: record.ObjectType
            }));
            
            // Update name lookup state
            this.nameLookup.selectedContacts = [...this.contactDetails];
            
            if (this.contactDetails.length > 0) {
                let displayName = this.contactDetails[0].Name;
                if (this.contactDetails.length > 1) {
                    displayName += ` +${this.contactDetails.length - 1}`;
                }
                this.name = displayName;
                this.nameId = this.contactDetails[0].Id;
            } else {
                this.name = '--None--';
                this.nameId = null;
            }
        } else if (taskData.WhoId && taskData.Who?.Name) {
            const isLead = String(taskData.WhoId).startsWith('00Q');
            this.contactDetails = [{
                Id: taskData.WhoId,
                Name: taskData.Who.Name,
                iconName: isLead ? 'standard:lead' : 'standard:contact',
                type: isLead ? 'Lead' : 'Contact'
            }];
            this.name = taskData.Who.Name;
            this.nameId = taskData.WhoId;
            this.nameLookup.selectedContacts = [...this.contactDetails];
        } else {
            this.contactDetails = [];
            this.name = '--None--';
            this.nameId = null;
        }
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
            selectedContacts: this.contactDetails.length > 0 ? [...this.contactDetails] : []
        };
        
        this.errors = {};
         // ✅ clear invalid Related To search key
    this.relatedToLookup.searchKey = '';
    this.relatedToErrorMessage = '';
        
    }
    
    // ========== EDIT MODE METHODS ==========
    editField(event) {
    const field = event.currentTarget.dataset.field;
    
this.hasNameBeenEdited = false;      // ✅ ADD
this.nameSearchTerm = '';
this.nameLookup.searchKey = '';
delete this.errors.name;
const nameCmp = this.template.querySelector('c-name-lookup');
if (nameCmp) {
    nameCmp.clearError();
}
// ❌ do NOT show error box on edit open
this.showValidationSummary = false;
    Object.keys(this.view).forEach(k => (this.view[k] = false));
    this.populateTemp();
    this.showButtons = true;
    if (field === 'name') {
        setTimeout(() => {
            this.initializeNameLookup();
        }, 100);
    }
}
    
    initializeNameLookup() {
        if (this.nameLookup.selectedContacts && this.nameLookup.selectedContacts.length > 0) {
            const isLead = this.nameLookup.selectedContacts[0].type === 'Lead';
            
            if (isLead) {
                this.nameLookup.selectedObject = 'Lead';
                this.nameLookup.selectedIcon = 'standard:lead';
                this.nameLookup.selectedLead = this.nameLookup.selectedContacts[0];
                this.nameLookup.selectedContacts = [];
            } else {
                this.nameLookup.selectedObject = 'Contact';
                this.nameLookup.selectedIcon = 'standard:contact';
            }
        }
    }
    
    handleInput(event) {
        const field = event.target.dataset.field;
        const value = event.target.value;
        
        this.temp[field] = value;
        this.showButtons = true;
        this.validateFields();
    }
    
    handleSelectChange(event) {
        const field = event.target.dataset.field;
        const value = event.target.value;
        
        this.temp[field] = value;
        this.showButtons = true;
        this.validateFields();
    }
    
    // ========== ASSIGNED TO LOOKUP METHODS ==========
    handleAssignedToContainerClick(event) {
        event.stopPropagation();
        if (!this.assignedToLookup.showObjectPicker) {
            this.assignedToLookup.showResults = true;
            this.doAssignedToSearch();
        }
    }
    
    handleAssignedToFocus() {
        this.assignedToLookup.showResults = true;
        this.doAssignedToSearch();
    }
    
    handleAssignedToInputClick() {
        this.assignedToLookup.showResults = true;
        this.doAssignedToSearch();
    }
    
    handleAssignedToLookup(event) {
    const val = event.target.value;
    // 🔥 track typed text
    this.assignedToSearchTerm = val?.trim() || '';
    this.assignedToLookup.searchKey = val;
    this.assignedToLookup.selectedRecord = null;
    // ❌ no valid selection yet
    this.temp.assignedTo = null;
    this.temp.assignedToName = '';
    this.assignedToLookup.showObjectPicker = false;
    this.assignedToLookup.showResults = true;
    this.debouncedAssignedToSearch();
    // clear error while typing
    delete this.errors.assignedTo;
}
    
    debouncedAssignedToSearch() {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
            this.doAssignedToSearch();
        }, 300);
    }
    
    doAssignedToSearch() {
        searchRecords({
            objectName: this.assignedToLookup.selectedObject,
            searchKey: this.assignedToLookup.searchKey || '',
            idSearch: false
        })
        .then(results => {
            this.assignedToLookup.results = results || [];
        })
        .catch(error => {
            console.error('Assigned to search error:', error);
            this.assignedToLookup.results = [];
        });
    }
    
    toggleAssignedToObjectPicker(event) {
        event.stopPropagation();
        this.assignedToLookup.showObjectPicker = !this.assignedToLookup.showObjectPicker;
        this.assignedToLookup.showResults = false;
    }
    
    handleAssignedToObjectChange(event) {
        const value = event.currentTarget.dataset.value;
        this.assignedToLookup.selectedObject = value;
        const opt = this.assignedToObjectOptions.find(o => o.value === value);
        this.assignedToLookup.selectedIcon = opt.icon;
        this.assignedToLookup.selectedRecord = null;
        this.assignedToLookup.searchKey = '';
        this.assignedToLookup.showObjectPicker = false;
        this.assignedToLookup.showResults = true;
        
        this.doAssignedToSearch();
    }
    
    handleAssignedToSelect(event) {
    const id = event.currentTarget.dataset.id;
    const rec = this.assignedToLookup.results.find(r => r.Id === id);
    if (!rec) return;
    this.assignedToLookup.selectedRecord = rec;
    this.temp.assignedTo = rec.Id;
    this.temp.assignedToName = rec.Name;
    // ✅ CRITICAL FIX
    this.assignedToSearchTerm = '';
    this.assignedToLookup.searchKey = '';
    this.assignedToLookup.showResults = false;
    // auto-close error
    delete this.errors.assignedTo;
    this.showButtons = true;
    this.validateFields();
}
    
    handleClearAssignedTo() {
    this.assignedToLookup.selectedRecord = null;
    this.temp.assignedTo = null;
    this.temp.assignedToName = '';
    // ✅ reset typed text
    this.assignedToSearchTerm = '';
    this.assignedToLookup.searchKey = '';
    this.assignedToLookup.showResults = true;
    this.doAssignedToSearch();
    this.showButtons = true;
    this.validateFields();
}
    
    // ========== NAME LOOKUP METHODS ==========
    handleNameContainerClick(event) {
        event.stopPropagation();
        if (!this.nameLookup.showObjectPicker) {
            this.openNameDropdown();
        }
    }
    
    handleNameFocus() {
        if (this.nameLookup.selectedLead) {
            this.nameLookup.selectedLead = null;
            this.updateNameSelection();
        }
        this.openNameDropdown();
    }
    
    openNameDropdown() {
        this.nameLookup.showResults = true;
        this.doNameSearch();
    }
    
    handleNameLookup(event) {
    const val = event.target.value;
    this.conflictSource = 'NAME'; 
// 🔥 mark user interaction (KEY FIX)
this.hasNameBeenEdited = true;
this.nameSearchTerm = val?.trim() || '';
this.nameLookup.searchKey = val;
    // ❌ no valid selection yet
    this.temp.name = null;
    this.temp.nameName = '';
    this.nameLookup.showObjectPicker = false;
    this.nameLookup.showResults = true;
    delete this.errors.name; // clear error while typing
    this.debouncedNameSearch();
}
    
    debouncedNameSearch() {
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
            this.doNameSearch();
        }, 300);
    }
    
    doNameSearch() {
        searchNameLookup({
            objectName: this.nameLookup.selectedObject,
            searchKey: this.nameLookup.searchKey || '',
            idSearch: false
        })
        .then(data => {
            let rows = data || [];
            
            // Filter already selected contacts
            if (this.nameLookup.selectedObject === 'Contact') {
                const ids = this.nameLookup.selectedContacts.map(c => c.Id);
                rows = rows.filter(r => !ids.includes(r.Id));
            }
            
            this.nameLookup.results = rows;
            this.nameLookup.showResults = true;
        })
        .catch(err => {
            console.error('Name lookup error', err);
            this.nameLookup.results = [];
        });
    }
    
    handleNameSelect(event) {
         this.conflictSource = 'NAME';
        const id = event.currentTarget.dataset.id;
        const rec = this.nameLookup.results.find(r => r.Id === id);
        if (!rec) return;
        
        if (this.nameLookup.selectedObject === 'Contact') {
            if (!this.nameLookup.selectedContacts.find(c => c.Id === rec.Id)) {
                this.nameLookup.selectedContacts = [...this.nameLookup.selectedContacts, rec];
            }
            this.nameLookup.searchKey = '';
            this.nameLookup.showResults = true;
            this.doNameSearch();
        } else {
            this.nameLookup.selectedLead = rec;
            this.nameLookup.selectedContacts = [];
            this.nameLookup.searchKey = '';
            this.nameLookup.showResults = false;
            this.nameLookup.results = [];
        }
        
        this.updateNameSelection();
    }
    
    updateNameSelection() {
        if (this.nameLookup.selectedObject === 'Contact' && this.nameLookup.selectedContacts.length > 0) {
            this.temp.selectedContacts = [...this.nameLookup.selectedContacts];
            this.temp.name = this.nameLookup.selectedContacts[0]?.Id || null;
            this.temp.nameName = this.nameLookup.selectedContacts.map(c => c.Name).join(', ');
        } else if (this.nameLookup.selectedObject === 'Lead' && this.nameLookup.selectedLead) {
            this.temp.selectedContacts = [{
                ...this.nameLookup.selectedLead,
                type: 'Lead'
            }];
            this.temp.name = this.nameLookup.selectedLead.Id;
            this.temp.nameName = this.nameLookup.selectedLead.Name;
        } else {
            this.temp.selectedContacts = [];
            this.temp.name = null;
            this.temp.nameName = '';
        }
        
       // After save success
this.nameSearchTerm = '';
delete this.errors.name;
const nameCmp = this.template.querySelector('c-name-lookup');
if (nameCmp) {
    nameCmp.clearError();
}
    }
    
    removeContact(event) {
        const id = event.currentTarget.dataset.id;
        this.nameLookup.selectedContacts = this.nameLookup.selectedContacts.filter(c => c.Id !== id);
        this.updateNameSelection();
    }
    
    clearNameSelection() {
        this.nameLookup.selectedContacts = [];
        this.nameLookup.selectedLead = null;
        this.nameLookup.searchKey = '';
        this.openNameDropdown();
        this.updateNameSelection();
    }
    
    toggleNameObjectPicker(event) {
        event.preventDefault();
        event.stopPropagation();
        this.nameLookup.showObjectPicker = !this.nameLookup.showObjectPicker;
        this.nameLookup.showResults = false;
    }
    
    handleNameObjectChange(event) {
    event.stopPropagation();
    const value = event.currentTarget.dataset.value;
    // Prevent selecting Lead if there are already selected Contacts
    if (value === 'Lead' && this.nameLookup.selectedContacts.length > 0) {
        // Optional: show a toast to inform user
        
        return;
    }
    // Reset previous selection when switching object
    this.nameLookup.selectedContacts = [];
    this.nameLookup.selectedLead = null;
    this.nameLookup.selectedObject = value;
    
    const opt = this.nameObjectOptions.find(o => o.value === value);
    this.nameLookup.selectedIcon = opt.icon;
    this.nameLookup.searchKey = '';
    this.nameLookup.showObjectPicker = false;
    this.nameLookup.showResults = true;
    this.doNameSearch();
}
    
    // ========== NEW CONTACT/LEAD METHODS ==========
    handleNewContact(event) {
        event.stopPropagation();
        this.nameLookup.showResults = false;
        
        this[NavigationMixin.Navigate]({
            type: 'standard__objectPage',
            attributes: {
                objectApiName: 'Contact',
                actionName: 'new'
            },
            state: {
                defaultFieldValues: this.getDefaultContactFields(),
                nooverride: '1',
                backgroundContext: `/lightning/r/Task/${this.recordId}/view`
            }
        });
    }
    
    handleNewLead(event) {
        event.stopPropagation();
        this.nameLookup.showResults = false;
        
        this[NavigationMixin.Navigate]({
            type: 'standard__objectPage',
            attributes: {
                objectApiName: 'Lead',
                actionName: 'new'
            },
            state: {
                defaultFieldValues: this.getDefaultLeadFields(),
                nooverride: '1',
                backgroundContext: `/lightning/r/Task/${this.recordId}/view`
            }
        });
    }
    
    getDefaultContactFields() {
        const searchTerm = this.nameLookup.searchKey?.trim() || '';
        if (!searchTerm) return '';
        
        let lastName = searchTerm;
        let firstName = '';
        
        // Try to parse first and last name if there's a space
        if (searchTerm.includes(' ')) {
            const parts = searchTerm.split(' ');
            if (parts.length >= 2) {
                firstName = parts.slice(0, -1).join(' ');
                lastName = parts[parts.length - 1];
            }
        }
        
        const fieldValues = {
            LastName: lastName
        };
        
        if (firstName) {
            fieldValues.FirstName = firstName;
        }
        
        return btoa(JSON.stringify(fieldValues));
    }
    get relatedToContainerClass() {
    return 'lookup-container slds-form-element' + (this.relatedToErrorMessage ? ' slds-has-error' : '');
}
    getDefaultLeadFields() {
        const searchTerm = this.nameLookup.searchKey?.trim() || '';
        if (!searchTerm) return '';
        
        let lastName = searchTerm;
        let firstName = '';
        
        // Try to parse first and last name if there's a space
        if (searchTerm.includes(' ')) {
            const parts = searchTerm.split(' ');
            if (parts.length >= 2) {
                firstName = parts.slice(0, -1).join(' ');
                lastName = parts[parts.length - 1];
            }
        }
        
        const fieldValues = {
            LastName: lastName,
            Company: 'Unknown Company' // Required field for Lead
        };
        
        if (firstName) {
            fieldValues.FirstName = firstName;
        }
        
        return btoa(JSON.stringify(fieldValues));
    }
    
    handlePageFocus() {
        // Refresh the lookup if user just created a new contact/lead
        if (this.nameLookup.selectedObject && this.nameLookup.searchKey) {
            setTimeout(() => {
                this.doNameSearch();
            }, 1000);
        }
    }
    
    // ========== RELATED TO LOOKUP METHODS ==========
    handleRelatedToInputClick(event) {
        event.stopPropagation();
        this.relatedToLookup.showObjectPicker = false;
        this.doRelatedToSearch();
    }
    
    handleRelatedToLookup(event) {
    const val = event.target.value;
    
    this.conflictSource = 'RELATED_TO'; 
    this.relatedToLookup.searchKey = val;
    this.relatedToLookup.selectedRecord = null;
    this.temp.relatedTo = null;
    this.temp.relatedToName = '';
    // 🔥 SHOW + NEW
    this.doRelatedToSearch();
}
 
    doRelatedToSearch() {
    // ✅ ALWAYS show + New when dropdown opens
    this.relatedToLookup.showNewOption = true;
    this.relatedToLookup.showResults = true;
    searchRelated({
        objectApiName: this.relatedToLookup.selectedObject,
        searchKey: this.relatedToLookup.searchKey || ''
    })
    .then(result => {
        this.relatedToLookup.results = result || [];
    })
    .catch(() => {
        this.relatedToLookup.results = [];
    });
}
    
    toggleRelatedToObjectPicker(event) {
        event.stopPropagation();
        this.relatedToLookup.showObjectPicker = !this.relatedToLookup.showObjectPicker;
        this.relatedToLookup.showResults = false;
    }
    
   handleRelatedToObjectChange(event) {
    const apiName = event.currentTarget.dataset.apiname;
    const obj = this.relatedToLookup.objectOptions.find(
        o => o.apiName === apiName
    );
    this.relatedToLookup.selectedObject = obj.apiName;
    this.relatedToLookup.selectedIcon = obj.icon;
    this.relatedToLookup.selectedObjectLabel = obj.label;
    this.relatedToLookup.newObjectLabel = obj.label; // 🔥 This is the key fix
    this.relatedToLookup.searchKey = '';
    this.doRelatedToSearch();
}
    
    handleRelatedToSelect(event) {
          this.conflictSource = 'RELATED_TO';
    const id = event.currentTarget.dataset.id;
    const name = event.currentTarget.dataset.name;
    this.relatedToLookup.selectedRecord = {
        Id: id,
        Name: name,
        iconName: this.relatedToLookup.selectedIcon
    };
    this.temp.relatedTo = id;
    this.temp.relatedToName = name;
    this.relatedToLookup.searchKey = '';
    this.relatedToLookup.showResults = false;
    this.relatedToLookup.showNewOption = false; // 🔥 ADD
    this.relatedToErrorMessage = '';
    delete this.errors.relatedTo;
    this.showButtons = true;
    this.validateFields();
}
    handleRelatedToRightIconClick(event) {
        event.stopPropagation();
        if (this.relatedToLookup.selectedRecord) {
            this.relatedToLookup.selectedRecord = null;
            this.temp.relatedTo = null;
            this.temp.relatedToName = '';
            this.relatedTo = '--None--'; // ✅ Add this line
this.relatedToId = null; 
            this.relatedToLookup.searchKey = '';
            this.doRelatedToSearch();
        } else {
            this.template.querySelector('.search-input')?.focus();
        }
        
        this.showButtons = true;
        this.validateFields();
    }
    
    handleNewRecord(event) {
    event.stopPropagation();
    const objectApiName = event.detail.objectApiName;
    this[NavigationMixin.Navigate]({
        type: 'standard__objectPage',
        attributes: {
            objectApiName,
            actionName: 'new'
        },
        state: {
            nooverride: '1',
            backgroundContext: `/lightning/r/Task/${this.recordId}/view`
        }
    });
}
    
    // ========== SUBJECT PICKLIST METHODS ==========
    handleSubjectContainerClick(event) {
        event.stopPropagation();
        this.showSubjectOptions = true;
        
        this.filteredSubjectOptions = this.subjectOptions.map(v => ({ 
            label: v, 
            value: v 
        }));
        
        const input = this.template.querySelector('.subject-container input');
        if (input) {
            input.focus();
        }
    }
    
    handleSubjectSearch(event) {
        const val = event.target.value || '';
        this.temp.subject = val;
        this.showButtons = true;
        
        this.filteredSubjectOptions = this.subjectOptions
            .map(v => ({ label: v, value: v }))
            .filter(opt => opt.label.toLowerCase().includes(val.toLowerCase()));
        
        this.showSubjectOptions = true;
        this.validateFields();
    }
    
    selectSubjectOption(event) {
        const value = event.currentTarget.dataset.value;
        this.temp.subject = value;
        this.filteredSubjectOptions = [];
        this.showSubjectOptions = false;
        this.validateFields();
    }
    
    // ========== VALIDATION METHODS ==========
    validateFields() {
    let valid = true;
    // 🔥 Preserve conflict ownership
    const activeConflict = this.conflictSource;
// 🔥 reset errors ONLY ONCE
this.errors = {};
// 🔥 restore ownership
this.conflictSource = activeConflict;
        
// Assigned To validation
const hasTypedText =
    this.assignedToSearchTerm &&
    this.assignedToSearchTerm.trim().length > 0;
// ❌ Invalid typed text → ALWAYS show
if (!this.temp.assignedTo && hasTypedText) {
    this.errors.assignedTo = 'Select an option from the picklist or remove the search term.';
    valid = false;
// ❌ Empty → ONLY after Save
} else if (!this.temp.assignedTo && this.hasSaveBeenClicked) {
    this.errors.assignedTo = 'Complete this field.';
    valid = false;
}
        
        if (!this.temp.subject) {
            this.errors.subject = 'Complete this field.';
            valid = false;
        }
        
        // PRIORITY validation
if (!this.temp.priority && this.hasSaveBeenClicked) {
    this.errors.priority = 'Complete this field.';
    valid = false;
}
// STATUS validation
if (!this.temp.status && this.hasSaveBeenClicked) {
    this.errors.status = 'Complete this field.';
    valid = false;
}
          // Name field validation
   const isNameValid = this.validateNameField();
if (!isNameValid) valid = false;
// NAME lookup validation (❗ DOES NOT BLOCK SAVE)
// ---------- NAME free-text validation ----------
const hasInvalidNameText =
    this.conflictSource === 'NAME' &&        // 🔥 owner
    !this.errors.relatedTo &&                // 🔥 NEW
    this.hasNameBeenEdited &&
    this.nameSearchTerm &&
    !this.temp.name &&
    this.nameSearchTerm.trim().length > 0;
const nameCmp = this.template.querySelector('c-name-lookup');
if (hasInvalidNameText) {
    const msg = 'Select an option from the picklist or remove the search term.';
    this.errors.name = msg;
    if (nameCmp) nameCmp.setError(msg);
} else {
    // 🔥 CLEAR EVERYTHING when text is removed
    delete this.errors.name;
    if (nameCmp) nameCmp.clearError();
}
// ✅ ONLY clear error if none should exist
if (!hasInvalidNameText && !this.validateNameField()) {
    // keep lead-related error
} else if (!hasInvalidNameText && !this.errors.name) {
    if (nameCmp) nameCmp.clearError();
}
// ================= RELATED TO FREE-TEXT (DO NOT OVERRIDE CONFLICT) =================
const hasRelatedConflict = !!this.errors.relatedTo; // 🔥 KEY
const hasInvalidRelatedText =
    !hasRelatedConflict &&                          // 🔥 PROTECT CONFLICT
    this.relatedToLookup.searchKey &&
    !this.temp.relatedTo &&
    this.relatedToLookup.searchKey.trim().length > 0;
if (hasInvalidRelatedText) {
    const msg = 'Select an option from the picklist or remove the search term.';
    delete this.errors.name;           // ✅ ADD
this.nameErrorMessage = '';  
    this.errors.relatedTo = msg;
    this.relatedToErrorMessage = msg;
    valid = false;
} else if (!hasRelatedConflict) {
    delete this.errors.relatedTo;
    this.relatedToErrorMessage = '';
}
        this.validationFields = [];
        if (this.errors.assignedTo) this.validationFields.push('Assigned To');
        if (this.errors.subject) this.validationFields.push('Subject');
        if (this.errors.priority) this.validationFields.push('Priority');
        if (this.errors.status) this.validationFields.push('Status');
        if (this.errors.name) this.validationFields.push('Name');
        if (this.errors.relatedTo) this.validationFields.push('Related To');
        
        this.isFormValid = valid;
        
        return valid;
        
    }
    
    
   closeValidationSummary(event) {
    event.stopPropagation();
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
        
        this.view[field] = false;
        
        setTimeout(() => {
            const row = this.template.querySelector(`[data-field="${field}"]`);
            const input = row?.querySelector('input, lightning-combobox');
            
            row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            if (input) {
                if (input.tagName === 'INPUT') {
                    input.focus();
                }
            }
        }, 200);
    }
    
    // ========== SAVE / CANCEL METHODS ==========
    handleCancelClick() {
        this.loadTaskRecord();
        Object.keys(this.view).forEach(k => (this.view[k] = true));
this.showButtons = false;
this.showValidationSummary = false;
this.resetLookups();
// ✅ Reset the save flag so validation errors only appear on next save
this.hasSaveBeenClicked = false;
this.hasNameBeenEdited = false; 
    }
    
   handleSaveClick() {
    this.hasSaveBeenClicked = true;
    this.hasNameBeenEdited = false;
    // 🔥 RESET previous validation state
    this.errors = {};
    this.validationFields = [];
    this.showValidationSummary = false;
    const isValid = this.validateFields();
    if (!isValid) {
        this.showValidationSummary = true;
        return;
    }
        
        this.showValidationSummary = false;
        
        let additionalContacts = [];
        if (this.temp.selectedContacts && this.temp.selectedContacts.length > 1) {
            additionalContacts = this.temp.selectedContacts.slice(1).map(c => c.Id);
        }
        
        let whoIdValue = null;
        if (this.temp.selectedContacts && this.temp.selectedContacts.length > 0) {
            whoIdValue = this.temp.selectedContacts[0].Id;
        }
        
        const taskData = {
            Subject: this.temp.subject || '',
            Priority: this.temp.priority || '',
            Status: this.temp.status || '',
            Description: this.temp.comments || '',
            ActivityDate: this.temp.activityDate,
            OwnerId: this.temp.assignedTo,
            WhoId: whoIdValue,
            WhatId: this.temp.relatedTo
        };
        
        Object.keys(taskData).forEach(key => {
    // ✅ Keep WhatId even if null so Apex can clear it
    if (key !== 'WhatId' && (taskData[key] === null || taskData[key] === undefined || taskData[key] === '')) {
        delete taskData[key];
    }
});
      Object.keys(this.dynamicFieldValues).forEach(key => {
    if (this.dynamicFieldValues[key]) {
        taskData[key] = this.dynamicFieldValues[key];
    }
});
  
        saveTask({
            taskIdStr: this.recordId,
            taskJson: JSON.stringify(taskData),
            additionalContactsJson: JSON.stringify(additionalContacts),
            dynamicFieldsJson: JSON.stringify(this.dynamicFieldValues) 
        })
        .then((result) => {
            if (result.WhoRecords) {
                this.contactDetails = result.WhoRecords.map(record => ({
                    Id: record.Id,
                    Name: record.Name,
                    iconName: record.IconName || (record.ObjectType === 'Lead' ? 'standard:lead' : 'standard:contact'),
                    type: record.ObjectType
                }));
                
                this.nameLookup.selectedContacts = [...this.contactDetails];
                
                let displayName = this.contactDetails[0]?.Name || '--None--';
                if (this.contactDetails.length > 1) {
                    displayName += ` +${this.contactDetails.length - 1}`;
                }
                this.name = displayName;
                this.nameId = this.contactDetails[0]?.Id || null;
                
                this.saveToSessionStorage();
            }
            
            const taskRes = result.Task || result;
            if (taskRes) {
                this.subject = taskRes.Subject || '';
                this.priority = taskRes.Priority || '';
                this.status = taskRes.Status || '';
                this.comments = taskRes.Description || '';
                this.ownerName = taskRes.Owner?.Name;
                this.ownerId = taskRes.OwnerId;
                this.relatedTo = taskRes.What?.Name;
                this.relatedToId = taskRes.WhatId;
                this.activityDateRaw = taskRes.ActivityDate || '';
                this.activityDate = this.formatDate(this.activityDateRaw);
                this.relatedTo = taskRes.What?.Name || '';   
    this.relatedToId = taskRes.WhatId || null;
    this.relatedToLookup.selectedRecord = taskRes.What
        ? { Id: taskRes.WhatId, Name: taskRes.What.Name, iconName: this.relatedToLookup.selectedIcon }
        : null;     
                this.temp.subject = taskRes.Subject || '';
                this.temp.priority = taskRes.Priority || '';
                this.temp.status = taskRes.Status || '';
                this.temp.comments = taskRes.Description || '';
                this.temp.activityDate = taskRes.ActivityDate 
                    ? new Date(taskRes.ActivityDate).toISOString().slice(0, 10)
                    : '';
                    this.temp.relatedTo = this.relatedToId;
        this.temp.relatedToName = this.relatedTo;
    }
            
            
            Object.keys(this.view).forEach(k => (this.view[k] = true));
            this.showButtons = false;
            this.showValidationSummary = false;
            this.resetLookups();
            
            this.showToast('Success', 'Task saved successfully', 'success');
        })
        .catch(error => {
    console.error('Save error details:', error);
    const msg = error?.body?.message || error?.message || '';
    // 🔥 Lead-RelatedTo conflict: show inline error instead of toast
    if (msg.includes("TaskRelation can't be created for a Task that already has a lead")) {
        const inlineMsg = "You can’t relate an account, opportunity, or other object to an event already related to a lead.";
        this.errors.relatedTo = inlineMsg;
        this.relatedToErrorMessage = inlineMsg;
        // Show validation summary
        this.showValidationSummary = true;
        this.isFormValid = false;
        // Scroll Related To field into view
        const row = this.template.querySelector('.related-to-container');
        row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return; // Exit catch
    }
    // 🔹 fallback for other errors
    this.showToast('Error', 'Failed to save task: ' + msg, 'error');
});
    }
    
    resetLookups() {
        this.assignedToLookup.showResults = false;
        this.assignedToLookup.showObjectPicker = false;
        this.assignedToLookup.results = [];
        
        this.nameLookup.showResults = false;
        this.nameLookup.showObjectPicker = false;
        this.nameLookup.results = [];
        
        this.relatedToLookup.showResults = false;
        this.relatedToLookup.showObjectPicker = false;
        this.relatedToLookup.results = [];
        
        this.showSubjectOptions = false;
        this.filteredSubjectOptions = [];
    }
    
    // ========== UTILITY METHODS ==========
   handleOutsideClick(event) {
    const container = this.template.querySelector('.subject-container');
    if (!container?.contains(event.target)) {
        this.showSubjectOptions = false;
    }
    if (!this.template.querySelector('.lookup-container')?.contains(event.target)) {
        this.assignedToLookup.showResults = false;
        this.assignedToLookup.showObjectPicker = false;
        this.nameLookup.showResults = false;
        this.nameLookup.showObjectPicker = false;
        this.relatedToLookup.showResults = false;
        this.relatedToLookup.showObjectPicker = false;
        // 🔥 validate on blur
        this.validateFields();
        // 🔥 SHOW error box if Name OR Related To invalid
        if (this.errors.name || this.errors.relatedTo) {
            this.showValidationSummary = true;
        }
    }
    
}
    stopBlur(event) {
        event.preventDefault();
        event.stopPropagation();
    }
    
    formatDate(d) {
        if (!d) return '';
        const date = new Date(d);
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}/${month}/${year}`;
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
        return `${day}/${month}/${year}, ${hours}:${minutes} ${ampm}`;
    }
    
    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ 
            title, 
            message, 
            variant 
        }));
    }
    
    // ========== GETTERS ==========
    get priorityOptionsMap() {
        return [{ label: '--None--', value: '' }]
            .concat(this.priorityOptions.map(v => ({ label: v, value: v })));
    }
    
    get statusOptionsMap() {
        return [{ label: '--None--', value: '' }]
            .concat(this.statusOptions.map(v => ({ label: v, value: v })));
    }
    
    get hasContacts() {
        return this.contactDetails && this.contactDetails.length > 0;
    }
    
    get firstWhoName() {
        if (this.contactDetails.length === 0) return '';
        return this.contactDetails[0].Name;
    }
    
    get hasMultipleNames() {
        return this.contactDetails.length > 1;
    }
    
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
    
    get nameLink() {
        if (!this.hasContacts || !this.contactDetails[0]) return '';
        const firstContact = this.contactDetails[0];
        const objectType = firstContact.type === 'Lead' ? 'Lead' : 'Contact';
        return `/lightning/r/${objectType}/${firstContact.Id}/view`;
    }
    
    get relatedToLink() {
        return this.relatedToId ? `/lightning/r/${this.relatedToId}/view` : '';
    }
    
    get assignedToObjectOptions() {
        return [
            { label: 'People', value: 'User', icon: 'standard:user' },
            { label: 'Queues', value: 'Group', icon: 'standard:queue' }
        ];
    }
    
    get assignedToPlaceholder() {
        return `Search ${this.assignedToLookup.selectedObject}s...`;
    }
    
    get assignedToInputValue() {
        return this.assignedToLookup.searchKey
            ? this.assignedToLookup.searchKey
            : this.assignedToLookup.selectedRecord
                ? this.assignedToLookup.selectedRecord.Name
                : '';
    }
    
    get assignedToResultsHeader() {
        return `${this.assignedToLookup.searchKey ? `"${this.assignedToLookup.searchKey}" ` : ''}in ${this.assignedToLookup.selectedObject}s`;
    }
    
    get nameObjectOptions() {
        return [
            { label: 'Contacts', value: 'Contact', icon: 'standard:contact' },
            { label: 'Leads', value: 'Lead', icon: 'standard:lead' }
        ];
    }
    
    get namePlaceholder() {
        return `Search ${this.nameLookup.selectedObject}s...`;
    }
    
    get nameInputValue() {
        if (this.nameLookup.selectedLead) {
            return this.nameLookup.selectedLead.Name;
        }
        return this.nameLookup.searchKey;
    }
    
    get nameClearIcon() {
        return (this.nameLookup.selectedContacts.length || this.nameLookup.selectedLead)
            ? 'utility:close'
            : 'utility:search';
    }
    
    get nameResultsHeader() {
        return `${this.nameLookup.searchKey ? `"${this.nameLookup.searchKey}" ` : ''}in ${this.nameLookup.selectedObject}s`;
    }
    
    // NEW GETTERS FOR + NEW CONTACT/LEAD OPTIONS
   get showNewContactOption() {
    return this.nameLookup.selectedObject === 'Contact' &&
           !this.nameLookup.selectedLead;
}
get showNewLeadOption() {
    return this.nameLookup.selectedObject === 'Lead';
}
    get newContactLabel() {
        return this.nameLookup.selectedObject === 'Contact' ? '+ New Contact' : '+ New Lead';
    }
    
    get relatedToInputValue() {
        if (this.relatedToLookup.searchKey) return this.relatedToLookup.searchKey;
        if (this.relatedToLookup.selectedRecord) return this.relatedToLookup.selectedRecord.Name;
        return '';
    }
    
    get relatedToRightIcon() {
        return this.relatedToLookup.selectedRecord ? 'utility:close' : 'utility:search';
    }
    
    get selectedObjectLabel() {
        const obj = this.relatedToLookup.objectOptions.find(o => o.apiName === this.relatedToLookup.selectedObject);
        return obj ? obj.label : 'Record';
    }
    get isSaveDisabled() {
    return !this.isFormValid;
}
// Check if due date is past
get isActivityDateOverdue() {
    if (!this.activityDateRaw) return false;
    const today = new Date();
    const dueDate = new Date(this.activityDateRaw);
    // Compare only date part
    today.setHours(0, 0, 0, 0);
    dueDate.setHours(0, 0, 0, 0);
    return dueDate < today;
}
// CSS class for Due Date field
get activityDateClass() {
    return this.isActivityDateOverdue ? 'field-value overdue' : 'field-value';
}
validateNameField() {
     if (this.conflictSource !== 'NAME') return true;
    const isLead =
        this.temp.selectedContacts?.length === 1 &&
        this.temp.selectedContacts[0].type === 'Lead';
    if (
        this.hasSaveBeenClicked &&
        isLead &&
        this.temp.relatedTo &&
        this.conflictSource === 'NAME'
    ) {
        const msg =
            'You can’t relate a lead to an event already related to an account, opportunity, or other object.';
        // 🔥 Clear Related To error
        delete this.errors.relatedTo;
        this.relatedToErrorMessage = '';
        this.errors.name = msg;
        this.nameErrorMessage = msg;
        return false;
    }
    return true;
}
validateRelatedToForLead() {
     if (this.conflictSource !== 'RELATED_TO') return true;
    const isLead =
        this.temp.selectedContacts?.length === 1 &&
        this.temp.selectedContacts[0].type === 'Lead';
    if (
        this.hasSaveBeenClicked &&
        isLead &&
        this.temp.relatedTo &&
        this.conflictSource === 'RELATED_TO'
    ) {
        const msg =
            'You can’t relate an account, opportunity, or other object to an event already related to a lead.';
        // 🔥 Clear Name error
        delete this.errors.name;
        this.nameErrorMessage = '';
        this.errors.relatedTo = msg;
        this.relatedToErrorMessage = msg;
        return false;
    }
    return true;
}
 handleNewRelatedTo(event) {
    event.stopPropagation();
    
    const objectApiName = this.relatedToLookup.selectedObject;
    this[NavigationMixin.Navigate]({
        type: 'standard__objectPage',
        attributes: {
            objectApiName,
            actionName: 'new'
        },
        state: {
            nooverride: '1',
            backgroundContext: `/lightning/r/Task/${this.recordId}/view`
        }
    });
}
loadUserPhotos() {
    // Created By
    if (this.recordId && this.createdByLink) {
        const createdById = this.createdByLink.split('/').pop();
        getUserPhoto({ userId: createdById })
            .then(user => {
                this.createdByPhotoUrl = user.SmallPhotoUrl;
            })
            .catch(err => console.error(err));
    }
    // Last Modified By
    if (this.recordId && this.lastModifiedByLink) {
        const lastModifiedById = this.lastModifiedByLink.split('/').pop();
        getUserPhoto({ userId: lastModifiedById })
            .then(user => {
                this.lastModifiedByPhotoUrl = user.SmallPhotoUrl;
            })
            .catch(err => console.error(err));
    }
    // Assigned To
    if (this.ownerId) {
        getUserPhoto({ userId: this.ownerId })
            .then(user => {
                this.assignedToPhotoUrl = user.SmallPhotoUrl;
            })
            .catch(err => console.error(err));
    }
}
connectedCallback() {
    // Load dynamic field definitions from schema + config
    getAllTaskFieldsWithConfig()
        .then(result => {
            this.dynamicFields = result.map(field => {
                // Map the API response to the structure your component expects
                const mapped = {
                    // Keep original Id if available, otherwise use apiName as temporary key
                    Id: field.apiName,
                    Field_API_Name__c: field.apiName,
                    Field_Label__c: field.label,
                    Lookup_Object__c: field.lookupObject,
                    isVisible: field.isVisible,          // ← NEW: visibility flag
                    displayOrder: field.displayOrder,
                    value: null,                          // will be set later
                    // Set type flags based on fieldType
                    isText: field.fieldType === 'STRING' || field.fieldType === 'TEXTAREA' || field.fieldType === 'EMAIL' || field.fieldType === 'PHONE',
                    isDate: field.fieldType === 'DATE',
                    isPicklist: field.fieldType === 'PICKLIST' || field.fieldType === 'Picklist',
                    isLookup: field.fieldType === 'REFERENCE' || field.fieldType === 'Lookup',
                    isCheckbox: field.fieldType === 'BOOLEAN',
                    picklistOptions: field.picklistOptions 
                        ? field.picklistOptions.map(val => ({ label: val, value: val })) 
                        : []
                };
                return mapped;
            });
            // Now load the task record – dynamic fields are ready
            this.loadTaskRecord();
        })
        .catch(error => console.error('Error loading dynamic fields', error));
        
    // Load hardcoded field config (field selector)
    getFieldConfig()
        .then(result => {
            this.allFields = result.map(f => ({ ...f }));
            this.activeFields = result
                .filter(f => f.Is_Visible__c)
                .map(f => f.Field_API_Name__c);
        })
        .catch(error => console.error('Error loading field config', error));
    this.boundHandleOutsideClick = this.handleOutsideClick.bind(this);
    this.pageFocusHandler = this.handlePageFocus.bind(this);
    document.addEventListener('click', this.boundHandleOutsideClick);
    window.addEventListener('focus', this.pageFocusHandler);
    this.loadPicklistValues();
    this.loadRelatedObjects();
    this.loadFromSessionStorage();
    this.loadUserPhotos();
}

stopValidationClick(event) {
    event.stopPropagation();
}
get detailsWrapperClass() {
    return this.isViewMode ? 'details-wrapper' : 'details-wrapper edit-card';
}
handleClearRelatedTo(event) {
    event.stopPropagation();
    // Clear selection
    this.relatedToLookup.selectedRecord = null;
    this.relatedToInputValue = '';
    // Reset lookup UI
    this.relatedToLookup.showResults = false;
    this.relatedToLookup.showObjectPicker = false;
    // Switch to search mode
    this.relatedToRightIcon = 'utility:search';
    // Focus input (next tick)
    requestAnimationFrame(() => {
        const input = this.template.querySelector(
            '.related-to-lookup .search-input'
        );
        if (input) {
            input.focus();
        }
    });
}
// Add these getters at the end of the class, before the last }
get activeLeftFields() {
    // Left column fields order maintain cheyali ante
    const leftFields = ['assignedTo', 'subject', 'activityDate', 'priority', 'createdBy', 'comments'];
    return leftFields.filter(field => this.activeFields.includes(field));
}
get activeRightFields() {
    // Right column fields
    const rightFields = ['status', 'name', 'relatedTo', 'lastModifiedBy'];
    return rightFields.filter(field => this.activeFields.includes(field));
}
// Helper method to check if field is active
isFieldActive(fieldName) {
    return this.activeFields.includes(fieldName);
}
// taskDetailPanel.js lo ee getters add cheyyi
get showAssignedTo() {
    return this.activeFields.includes('assignedTo');
}
get showSubject() {
    return this.activeFields.includes('subject');
}
get showActivityDate() {
    return this.activeFields.includes('activityDate');
}
get showPriority() {
    return this.activeFields.includes('priority');
}
get showCreatedBy() {
    return this.activeFields.includes('createdBy');
}
get showComments() {
    return this.activeFields.includes('comments');
}
get showStatus() {
    return this.activeFields.includes('status');
}
get showName() {
    return this.activeFields.includes('name');
}
get showRelatedTo() {
    return this.activeFields.includes('relatedTo');
}
get showLastModifiedBy() {
    return this.activeFields.includes('lastModifiedBy');
}

openFieldSelector() {
    // ✅ Existing config fields with synced visibility
    const configuredApis = new Set(this.allFields.map(f => f.Field_API_Name__c));
    const syncedExisting = this.allFields.map(f => ({
        ...f,
        Is_Visible__c: this.activeFields.includes(f.Field_API_Name__c)
    }));

    // ✅ New Task fields detected from schema but NOT yet in Task_Field_Config__c
    const newSchemaFields = this.dynamicFields
        .filter(f => !configuredApis.has(f.Field_API_Name__c))
        .map(f => ({
            Id: f.Field_API_Name__c,         // temp key
            Field_API_Name__c: f.Field_API_Name__c,
            Label__c: f.Field_Label__c,
            Is_Visible__c: false             // hidden by default
        }));

    // ✅ Merge both — existing on top, new ones at bottom
    this.allFields = [...syncedExisting, ...newSchemaFields];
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
    // ✅ Send plain objects instead of SObject records
    const payload = this.allFields.map(f => ({
        Field_API_Name__c: f.Field_API_Name__c,
        Is_Visible__c: f.Is_Visible__c,
        Label__c: f.Label__c
    }));

    saveFieldConfig({ records: payload })
        .then(() => {
            // ✅ Update active fields in UI
            this.activeFields = this.allFields
                .filter(f => f.Is_Visible__c)
                .map(f => f.Field_API_Name__c);

            // ✅ Reload dynamic fields so newly enabled field appears
            return getAllTaskFieldsWithConfig();
        })
        .then(result => {
            this.dynamicFields = result.map(field => ({
                Id: field.apiName,
                Field_API_Name__c: field.apiName,
                Field_Label__c: field.label,
                Lookup_Object__c: field.lookupObject,
                isVisible: field.isVisible,
                displayOrder: field.displayOrder,
                value: null,
                isText: field.fieldType === 'STRING' || field.fieldType === 'TEXTAREA' 
                        || field.fieldType === 'EMAIL' || field.fieldType === 'PHONE',
                isDate: field.fieldType === 'DATE',
                isPicklist: field.fieldType === 'PICKLIST',
                isLookup: field.fieldType === 'REFERENCE',
                isCheckbox: field.fieldType === 'BOOLEAN',
                picklistOptions: field.picklistOptions
                    ? field.picklistOptions.map(val => ({ label: val, value: val }))
                    : []
            }));
            this.loadTaskRecord();
            this.showToast('Success', 'Field visibility updated', 'success');
            this.showFieldSelector = false;
        })
        .catch(error => {
            console.error(error);
            this.showToast('Error', 'Save failed', 'error');
        });
}

handleDynamicFieldChange(event) {
    try {
        const fieldApi = event.target.dataset.field;
        if (!fieldApi) {
            console.warn('Missing data-field attribute on input', event.target);
            return;
        }
        const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
        // Create a new object with the updated value (immutable update)
        this.dynamicFieldValues = { ...this.dynamicFieldValues, [fieldApi]: value };
        // Update UI value only if dynamicFields is an array
        if (Array.isArray(this.dynamicFields)) {
            this.dynamicFields = this.dynamicFields.map(f =>
                f.Field_API_Name__c === fieldApi ? { ...f, value } : f
            );
        }
    } catch (err) {
        console.error('Error in handleDynamicFieldChange:', err);
    }
}
handleLookupSelect(event) {
    const fieldApi = event.detail.fieldApi;   // from component
    const recordId = event.detail.recordId;
    const recordName = event.detail.recordName;
    // Store the ID for saving
    this.dynamicFieldValues[fieldApi] = recordId;
    // Update the field's value in the dynamicFields array so view mode shows the name
    if (Array.isArray(this.dynamicFields)) {
        this.dynamicFields = this.dynamicFields.map(f =>
            f.Field_API_Name__c === fieldApi
                ? { ...f, value: recordName }
                : f
        );
    }
}
getPicklistOptions(dynField) {
    if (!dynField.Picklist_Values__c) return [];
    return dynField.Picklist_Values__c.split(',').map(val => ({
        label: val.trim(),
        value: val.trim()
    }));
}
get dynamicFieldsContainerClass() {
    return 'slds-m-top_medium' + (this.isViewMode ? ' dynamic-view-mode' : '');
}
populateLookupNames() {
    if (!this.dynamicFields || !this.dynamicFieldValues) return;
    // Find all lookup fields that have an ID
    const lookupFields = this.dynamicFields.filter(
        field => field.isLookup && this.dynamicFieldValues[field.Field_API_Name__c]
    );
    if (lookupFields.length === 0) return;
    // For each lookup, fetch the record name
    const promises = lookupFields.map(field => {
        const objectName = field.Lookup_Object__c;
        const recordId = this.dynamicFieldValues[field.Field_API_Name__c];
        return getRecordName({ objectName, recordId })
            .then(name => {
                // Update the specific field's value property with the name
                this.dynamicFields = this.dynamicFields.map(f =>
                    f.Field_API_Name__c === field.Field_API_Name__c
                        ? { ...f, value: name }
                        : f
                );
            })
            .catch(error => {
                console.error('Error fetching name for lookup', error);
                // On error, keep ID as fallback
                return null;
            });
    });
    // Optional: wait for all if you need to do something after all names loaded
    Promise.all(promises).then(() => {
        // All names updated
    });
}
get fieldsWithValues() {
    if (!this.dynamicFields) return [];
    return this.dynamicFields.map(field => ({
        ...field,
        currentId: this.dynamicFieldValues[field.Field_API_Name__c],
        currentName: field.value   // from populateLookupNames
    }));
}
}