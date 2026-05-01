import { LightningElement, api, track } from 'lwc';
import search from '@salesforce/apex/eventName.search';
export default class NameLookup extends LightningElement {
    @api label = 'Name';
    @api valueId = null;
    @api recordType = 'Contact';
    @track selectedObject = 'Contact';
    @track selectedIcon = 'standard:contact';
    @track searchKey = '';
    @track errorMessage = '';   // ✅ ONLY ONCE
   
    
    showObjectPicker = false;
// Contacts (multi)
selectedContacts = [];
results = [];
showResults = false;
    // Lead (single)
    @track selectedLead = null;
    
    /* ================= LIFECYCLE ================= */
    connectedCallback() {
        this.boundOutside = this.handleOutsideClick.bind(this);
        window.addEventListener('click', this.boundOutside);
        if (!this.selectedContacts.length && !this.selectedLead && this.recordType === 'Lead') {
        this.selectedObject = 'Lead';
        this.selectedIcon = 'standard:lead';
    }
}
    disconnectedCallback() {
        window.removeEventListener('click', this.boundOutside);
    }
    /* ================= GETTERS ================= */
    get boxClass() {
    return `lookup-box slds-grid slds-grid_vertical-align-center ${
        this.errorMessage ? 'slds-has-error' : ''
    }`;
}
    get placeholder() {
        return `Search ${this.selectedObject}s...`;
    }
    get inputValue() {
    if (this.selectedLead) {
        return this.selectedLead.name;
    }
    return this.searchKey || '';
}
    get clearIcon() {
        return (this.selectedContacts.length || this.selectedLead)
            ? 'utility:close'
            : 'utility:search';
    }
    get objectOptions() {
        return [
            { label: 'Contacts', value: 'Contact', icon: 'standard:contact' },
            { label: 'Leads', value: 'Lead', icon: 'standard:lead' }
        ];
    }
    /* ================= SEARCH ================= */
    handleFocus() {
        if (this.selectedLead) {
            this.selectedLead = null;
            this.fireChange();
        }
        this.openDropdown();
    }
    handleContainerClick(event) {
        event.stopPropagation();
        this.openDropdown();
    }
    openDropdown() {
        this.showResults = true;
        this.doSearch();
    }
    handleSearch(event) {
    this.searchKey = event.target.value;
    this.showObjectPicker = false;
    this.showResults = true;
    this.doSearch();
}
    doSearch() {
        search({
            objectName: this.selectedObject,
            searchKey: this.searchKey || '',
            idSearch: false
        })
        .then(data => {
            let rows = (data || []).map(d => ({
                id: d.id || d.Id,
                name: d.name || d.Name,
                iconName: d.iconName || (this.selectedObject === 'Lead'
                    ? 'standard:lead'
                    : 'standard:contact'),
                subtitle: d.subtitle || ''
            }));
            if (this.selectedObject === 'Contact') {
                const ids = this.selectedContacts.map(c => c.id);
                rows = rows.filter(r => !ids.includes(r.id));
            }
            this.results = rows;
            this.showResults = true;
        })
        .catch(() => {
            this.results = [];
        });
    }
    /* ================= SELECTION ================= */
    handleSelect(event) {
        const id = event.currentTarget.dataset.id;
        const rec = this.results.find(r => r.id === id);
        if (!rec) return;
        if (this.selectedObject === 'Contact') {
    if (this.selectedContacts.some(c => c.id === rec.id)) return;
    this.selectedContacts = [...this.selectedContacts, rec];
    this.searchKey = '';
    this.showResults = true;
    this.doSearch();
} else {
            this.selectedLead = rec;
            this.selectedContacts = [];
            this.showResults = false;
        }
         this.errorMessage = ''; 
        this.fireChange();
    }
    @api
setError(message) {
    this.errorMessage = message || '';
}
@api
clearError() {
    this.errorMessage = '';
}
fireChange() {
    let selected = null;
 
    if (this.selectedObject === 'Contact' && this.selectedContacts.length) {
        selected = [...this.selectedContacts];
    } else if (this.selectedObject === 'Lead' && this.selectedLead) {
        selected = this.selectedLead;
    } else {
        // ✅ IMPORTANT: Name cleared → notify parent
        this.dispatchEvent(
            new CustomEvent('recordselect', {
                detail: [], // empty means clear Name
                bubbles: true,
                composed: true
            })
        );
        return;
    }
 
    this.dispatchEvent(
        new CustomEvent('recordselect', {
            detail: selected,
            bubbles: true,
            composed: true
        })
    );
}
 
    /* ================= CLEAR ================= */
    removeContact(event) {
        const id = event.currentTarget.dataset.id;
        this.selectedContacts = this.selectedContacts.filter(c => c.id !== id);
        this.fireChange();
    }
    handleClearClick() {
        this.selectedContacts = [];
        this.selectedLead = null;
        this.searchKey = '';
        this.openDropdown();
        this.fireChange();
    }
    /* ================= OBJECT PICKER ================= */
    toggleObjectPicker(event) {
        event.stopPropagation();
        this.showObjectPicker = !this.showObjectPicker;
        this.showResults = false;
    }
    handleObjectChange(event) {
        const value = event.currentTarget.dataset.value;
        if (value === 'Lead' && this.selectedContacts.length) return;
        if (value === 'Contact' && this.selectedLead) return;
        this.selectedObject = value;
        this.selectedIcon = value === 'Lead'
            ? 'standard:lead'
            : 'standard:contact';
        this.searchKey = '';
        this.showResults = true;
        this.showObjectPicker = false;
        this.doSearch();
    }
    handleOutsideClick(event) {
    if (this.template.contains(event.target)) {
        return;
    }
    this.showResults = false;
    this.showObjectPicker = false;
    // ✅ Free-text inline error on blur (non-blocking)
    const hasFreeText =
        this.searchKey &&
        !this.selectedContacts.length &&
        !this.selectedLead;
    if (hasFreeText) {
        this.errorMessage =
            'Select an option from the picklist or remove the search term.';
        // 🔔 Notify parent for error summary (warning)
        this.dispatchEvent(
            new CustomEvent('fieldinvalid', {
                bubbles: true,
                composed: true,
                detail: {
                    field: 'name',
                    message: this.errorMessage,
                    nonBlocking: true
                }
            })
        );
    }
}

    /* ================= PUBLIC API ================= */
   @api
setSelectedRecords(contacts = [], lead = null) {
    // Set all Contacts
    if (Array.isArray(contacts) && contacts.length) {
        this.selectedContacts = contacts.map(c => ({
            id: c.id,
            name: c.name,
            iconName: c.iconName || 'standard:contact'
        }));
    } else {
        this.selectedContacts = [];
    }
    // Set Lead (optional)
    if (lead?.id) {
        this.selectedLead = {
            id: lead.id,
            name: lead.name,
            iconName: lead.iconName || 'standard:lead'
        };
    } else {
        this.selectedLead = null;
    }
    // Determine selectedObject/icon for display
    if (this.selectedLead) {
        this.selectedObject = 'Lead';
        this.selectedIcon = 'standard:lead';
    } else if (this.selectedContacts.length) {
        this.selectedObject = 'Contact';
        this.selectedIcon = 'standard:contact';
    }
    this.showResults = false;
    this.showObjectPicker = false;
    this.searchKey = '';
}
handleNewContact() {
    this.showResults = false;
    this.showObjectPicker = false;
    this.dispatchEvent(
        new CustomEvent('newname', {
            detail: { objectApiName: 'Contact' },
            bubbles: true,
            composed: true
        })
    );
}
handleNewLead() {
    this.showResults = false;
    this.showObjectPicker = false;
    this.dispatchEvent(
        new CustomEvent('newname', {
            detail: { objectApiName: 'Lead' },
            bubbles: true,
            composed: true
        })
    );
}
get showNewContactOption() {
    return this.selectedObject === 'Contact';
}
get showNewLeadOption() {
    return this.selectedObject === 'Lead';
}
stopBlur(event) {
    event.preventDefault();
    event.stopPropagation();
}
@api
get hasInvalidFreeText() {
    return (
        this.searchKey &&
        !this.selectedContacts.length &&
        !this.selectedLead
    );
}
@api
validateFreeText() {
    const hasFreeText =
        this.searchKey &&
        !this.selectedContacts.length &&
        !this.selectedLead;
    if (hasFreeText) {
        this.errorMessage =
            'Select an option from the picklist or remove the search term.';
        // Error summary support (warning)
        this.dispatchEvent(
            new CustomEvent('fieldinvalid', {
                bubbles: true,
                composed: true,
                detail: {
                    field: 'name',
                    message: this.errorMessage,
                    nonBlocking: true // 🟡 semantic hint
                }
            })
        );
        return true; // ✅ DO NOT block Save
    }
    this.errorMessage = '';
    return true;
}

}