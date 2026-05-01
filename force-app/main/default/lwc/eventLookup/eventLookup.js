import { LightningElement, api, track } from 'lwc';
import searchRecords from '@salesforce/apex/EventLookupController.searchRecords';
import { NavigationMixin } from 'lightning/navigation';
export default class AssignedToLookup extends NavigationMixin(LightningElement) {
    @api label = 'Assigned To';
    @api valueId;
    @api valueName;
    @track selectedObject = 'User';
    @track selectedRecord = null;
    @track selectedIcon = 'standard:user';
    @track searchKey = '';
    @track results = [];
    @track showObjectPicker = false;
    @track showResults = false;
    @track cachedResults = { User: [], Group: [] };
    connectedCallback() {
        window.addEventListener('click', this.handleOutsideClick);
        if (this.valueId && this.valueName) {
            this.selectedRecord = {
                id: this.valueId,
                name: this.valueName,
                iconName: this.selectedIcon
            };
        } else if (this.valueId) {
            this.fetchById(this.valueId);
        }
    }
    disconnectedCallback() {
        window.removeEventListener('click', this.handleOutsideClick);
    }
    /* ---------------------- GETTERS ---------------------- */
    get objectOptions() {
        return [
            { label: 'People', value: 'User', icon: 'standard:user' },
        ];
    }
    get placeholder() {
    return 'Search People...';
}
    get inputValue() {
        return this.searchKey
            ? this.searchKey
            : this.selectedRecord
                ? this.selectedRecord.name
                : '';
    }
    get boxClass() {
        return 'lookup-box slds-grid slds-grid_vertical-align-center';
    }
    get selectedRecordIcon() {
        return this.selectedRecord ? this.selectedRecord.iconName : this.selectedIcon;
    }
    get resultsHeader() {
        return `${this.searchKey ? `"${this.searchKey}" ` : ''}in ${this.selectedObject}s`;
    }
    /* ---------------------- APEX CALL ---------------------- */
    fetchById(id) {
        searchRecords({ objectName: this.selectedObject, searchKey: id, idSearch: true })
            .then(data => {
                if (data?.length > 0) {
                    const r = data[0];
                    this.selectedRecord = { id: r.Id, name: r.Name, iconName: r.iconName };
                    this.selectedIcon = r.iconName;
                }
            })
            .catch(err => console.error(err));
    }
    doSearch() {
        if (!this.searchKey && this.cachedResults[this.selectedObject]?.length) {
            this.results = this.cachedResults[this.selectedObject];
        }
        searchRecords({
            objectName: this.selectedObject,
            searchKey: this.searchKey || '',
            idSearch: false
        })
            .then(data => {
                this.results = (data || []).map(d => ({
                    id: d.Id,
                    name: d.Name,
                    iconName: d.iconName
                }));
                if (!this.searchKey) this.cachedResults[this.selectedObject] = this.results;
            })
            .catch(err => console.error(err));
    }
    /* ---------------------- INPUT / CONTAINER EVENTS ---------------------- */
    handleFocus() {
        this.showResults = true;
        this.doSearch();
    }
    handleInputClick() {
        this.showResults = true;
        this.doSearch();
    }
    handleInput(event) {
    this.searchKey = event.target.value;   // typed text
    this.selectedRecord = null;
    this.showObjectPicker = false;
    this.showResults = true;
    this.doSearch();
    // 🔥 CRITICAL FIX: notify parent of typed text
    this.dispatchEvent(
        new CustomEvent('search', {
            detail: {
                searchTerm: this.searchKey
            }
        })
    );
}
    handleContainerClick(event) {
        event.stopPropagation();
        if (!this.showObjectPicker) {
            this.showResults = true;
            if (!this.searchKey) {
                this.results = this.cachedResults[this.selectedObject] || [];
            } else {
                this.doSearch();
            }
        }
    }
    stopBlur(event) {
        event.preventDefault();
        event.stopPropagation();
    }
    /* ---------------------- OBJECT PICKER ---------------------- */
    toggleObjectPicker(event) {
        event.stopPropagation();
        this.showObjectPicker = !this.showObjectPicker;
        if (this.showObjectPicker) {
            this.showResults = false;
        }
    }
    handleObjectChange(event) {
        const val = event.currentTarget.dataset.value;
        this.selectedObject = val;
        const opt = this.objectOptions.find(o => o.value === val);
        this.selectedIcon = opt.icon;
        this.selectedRecord = null;
        this.searchKey = '';
        this.showObjectPicker = false;
        if (!this.cachedResults[this.selectedObject]) {
            this.cachedResults[this.selectedObject] = [];
        }
        this.showResults = true;
        this.doSearch();
    }
    /* ---------------------- RECORD SELECTION ---------------------- */
    handleSelect(event) {
        const id = event.currentTarget.dataset.id;
        const rec = this.results.find(r => r.id === id);
        if (!rec) return;
        this.selectedRecord = { id: rec.id, name: rec.name, iconName: rec.iconName };
        this.selectedIcon = rec.iconName;
        this.searchKey = '';
        this.results = [];
        this.showResults = false;
        this.dispatchEvent(new CustomEvent('recordselect', { detail: this.selectedRecord }));
    }
    handleClearClick(event) {
    event.stopPropagation();
    this.selectedRecord = null;
    this.searchKey = '';
    this.showResults = true;
    if (this.cachedResults[this.selectedObject]?.length) {
        this.results = this.cachedResults[this.selectedObject];
    } else {
        this.doSearch();
    }
    // ✅ safely send null detail
    this.dispatchEvent(new CustomEvent('recordselect', { detail: null }));
}
    handleOutsideClick = (event) => {
    if (!this.template.contains(event.target)) {
        this.showObjectPicker = false;
        this.showResults = false;
        this.results = [];
        // 🔥 OUTSIDE CLICK + FREE TEXT
        if (this.searchKey && !this.selectedRecord) {
            this.dispatchEvent(
                new CustomEvent('blurinvalid', {
                    bubbles: true,
                    composed: true, // ⭐ REQUIRED
                    detail: {
                        searchTerm: this.searchKey
                    }
                })
            );
        }
    }
};
}