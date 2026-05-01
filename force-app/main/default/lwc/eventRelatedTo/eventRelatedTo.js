import { LightningElement, api, track } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
// ✅ MATCHES APEX METHOD NAMES EXACTLY
import getAllObjects from '@salesforce/apex/RelatedToLookupController.getAllObjects';
import search from '@salesforce/apex/RelatedToLookupController.search';
export default class RelatedToLookup extends NavigationMixin(LightningElement) {
    @api label = 'Related To';
    
    @track objectOptions = [];
    @track selectedObject = 'Account';
    @track selectedIcon = 'standard:account';
    @track searchKey = '';
    @track records = [];
    @track selectedRecord;
    @track showObjectPicker = false;
    @track showRecordList = false;
    get hasError() {
    return !!this.errorMessage;
}
    outsideClickHandler;
   
_isManuallyCleared = false;
    _apiValueId;
_apiValueName;
@api
get valueId() {
    return this._apiValueId;
}
set valueId(val) {
    this._apiValueId = val;
    this.updateSelectedRecord();
}
@api
get valueName() {
    return this._apiValueName;
}
set valueName(val) {
    this._apiValueName = val;
    this.updateSelectedRecord();
}
updateSelectedRecord() {
    // ⛔ ignore parent updates after manual clear
    if (this._isManuallyCleared) {
        return;
    }
    if (this._apiValueId && this._apiValueName) {
        this.selectedRecord = {
            id: this._apiValueId,
            name: this._apiValueName,
            iconName: this.selectedIcon
        };
        this.searchKey = '';
        // ✅ DO NOT clear error if parent set it
        // errorMessage is controlled by validation APIs
    } else {
        this.clearSelection();
    }
}
// reusable clear method
clearSelection() {
    this.selectedRecord = null;
    this.searchKey = '';
    this.records = [];
    this.errorMessage = '';
}
    disconnectedCallback() {
        window.removeEventListener('click', this.outsideClickHandler);
    }
    // ---------------- GETTERS ----------------
    get inputValue() {
        if (this.searchKey) return this.searchKey;
        if (this.selectedRecord) return this.selectedRecord.name;
        return '';
    }
    get rightIcon() {
        return this.selectedRecord ? 'utility:close' : 'utility:search';
    }
    get formElementControlClass() {
    return `slds-form-element__control ${this.errorMessage ? 'slds-has-error' : ''}`;
}
    get selectedObjectLabel() {
        const obj = this.objectOptions.find(o => o.apiName === this.selectedObject);
        return obj ? obj.label : 'Record';
    }
    get newRecordLabel() {
    return ` New ${this.selectedObjectLabel}`;
}
    // ---------------- UI HANDLERS ----------------
    handleToggleObjectPicker(event) {
        event.stopPropagation();
        this.showObjectPicker = !this.showObjectPicker;
        this.showRecordList = false;
    }
    handleInputClick(event) {
        event.stopPropagation();
        this.showObjectPicker = false;
        this.loadRecords(this.searchKey || '');
    }
    handleInput(event) {
        this.searchKey = event.target.value;
        this.selectedRecord = null;
        this.loadRecords(this.searchKey);
    }
    handleRightIconClick(event) {
    event.stopPropagation();
    if (this.selectedRecord) {
        // 🔒 lock clearing
        this._isManuallyCleared = true;
        this._apiValueId = null;
        this._apiValueName = null;
        this.clearSelection();
        // 🔔 force parent clear
        this.dispatchEvent(new CustomEvent('recordselect', {
            detail: {
                id: null,
                name: null,
                objectApi: this.selectedObject
            }
        }));
    }
}
    handleObjectSelect(event) {
        event.stopPropagation();
        const apiName = event.currentTarget.dataset.apiname;
        const obj = this.objectOptions.find(o => o.apiName === apiName);
        if (!obj) return;
        this.selectedObject = obj.apiName;
        this.selectedIcon = obj.icon;
        this.selectedRecord = null;
        this.searchKey = '';
        this.showObjectPicker = false;
        // ✅ OPEN RECORD LIST AUTOMATICALLY
        this.loadRecords('');
    }
    handleRecordSelect(event) {
    this._isManuallyCleared = false; // 🔓 unlock
    const id = event.currentTarget.dataset.id;
    const name = event.currentTarget.dataset.name;
    this.selectedRecord = {
        id,
        name,
        iconName: this.selectedIcon
    };
    this.searchKey = '';
    this.records = [];
    this.showRecordList = false;
    this.errorMessage = '';
    this.dispatchEvent(new CustomEvent('recordselect', {
        detail: {
            id,
            name,
            objectApi: this.selectedObject
        }
    }));
}
    handleNewRecord(event) {
        event.stopPropagation();
        this.showObjectPicker = false;
        this.showRecordList = false;
        this[NavigationMixin.Navigate]({
            type: 'standard__objectPage',
            attributes: {
                objectApiName: this.selectedObject,
                actionName: 'new'
            }
        });
    }
    // ---------------- DATA ----------------
    loadRecords(keyword) {
        this.showRecordList = true;
        search({
            objectApiName: this.selectedObject,
            searchKey: keyword
        })
            .then(result => {
                this.records = (result || []).map(r => ({
                    Id: r.Id,
                    Name: r.Name,
                    iconName: this.selectedIcon
                }));
            })
            .catch(error => {
                console.error('search error', error);
                this.records = [];
            });
    }
handleOutsideClick(event) {
    if (this.template.contains(event.target)) return;
    this.showObjectPicker = false;
    this.showRecordList = false;
    // Free-text error: Related To
    const hasFreeText = this.searchKey && !this.selectedRecord;
    if (hasFreeText) {
        this.errorMessage = 'Select an option from the picklist or remove the search term.';
        // Notify parent if needed
        this.dispatchEvent(
            new CustomEvent('blurinvalid', {
                bubbles: true,
                composed: true,
                detail: {
                    field: 'relatedTo',
                    message: this.errorMessage,
                    nonBlocking: true
                }
            })
        );
    } else {
        this.errorMessage = '';
    }
}
connectedCallback() {
    // 🔹 Bind outside click
    this.outsideClickHandler = this.handleOutsideClick.bind(this);
    window.addEventListener('click', this.outsideClickHandler);
    // 🔹 Load object options from Apex
    getAllObjects()
        .then(result => {
            this.objectOptions = result || [];
        })
        .catch(err => console.error('getAllObjects error', err));
}
disconnectedCallback() {
    // Clean up
    window.removeEventListener('click', this.outsideClickHandler);
}
@api validate() {
    const hasFreeText = this.searchKey && !this.selectedRecord;
    if (hasFreeText) {
        const msg = 'Select an option from the picklist or remove the search term.';
        this.errorMessage = msg;
        // 🔔 Notify parent (BLOCKING validation)
        this.dispatchEvent(
            new CustomEvent('invalid', {
                bubbles: true,
                composed: true,
                detail: {
                    field: 'relatedTo',
                    label: this.label,
                    message: msg
                }
            })
        );
        return { isValid: false, message: msg };
    }
    this.errorMessage = '';
    return { isValid: true };
}
@api
setCustomValidity(message) {
    this.errorMessage = message || '';
}
@api
reportValidity() {
    const input = this.template.querySelector('lightning-input');
    if (input) {
        input.setCustomValidity(this.errorMessage);
        input.reportValidity();
    }
    return !this.errorMessage;
}
}