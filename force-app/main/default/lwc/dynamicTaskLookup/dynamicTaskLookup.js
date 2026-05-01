import { LightningElement, api, track } from 'lwc';
import searchRecords from '@salesforce/apex/DynamicTaskLookupController.searchRecords';
import getRecordName from '@salesforce/apex/DynamicTaskLookupController.getRecordName';  // ✅ ADD

export default class DynamicTaskLookup extends LightningElement {
    @api fieldApi;
    @api objectApiName;
    
    _recordId;
    @api get recordId() {
        return this._recordId;
    }
    set recordId(val) {
        this._recordId = val;
        this.tryFetchName();   // ✅ Trigger fetch when ID changes
    }

    _recordName = '';
    @api get recordName() {
        return this._recordName;
    }
    set recordName(val) {
        this._recordName = val || '';
        this.searchTerm = this._recordName;
    }
    
    @track searchTerm = '';
    @track results = [];
    @track showResults = false;

    get placeholder() {
        return `Search ${this.objectApiName || 'records'}...`;
    }

    tryFetchName() {
        // If we have an ID but no name, fetch it
        if (this._recordId && this.objectApiName && !this._recordName) {
            getRecordName({ objectName: this.objectApiName, recordId: this._recordId })
                .then(name => {
                    if (name) {
                        this._recordName = name;
                        this.searchTerm = name;
                    }
                })
                .catch(error => console.error('Fallback fetch failed', error));
        }
    }
    
    handleSearch(event) {
        this.searchTerm = event.target.value;
        if (this.searchTerm.length < 2) {
            this.results = [];
            return;
        }
        searchRecords({
            objectName: this.objectApiName,
            searchKey: this.searchTerm
        }).then(data => {
            this.results = data;
            this.showResults = true;
        }).catch(error => console.error('Search error', error));
    }
    
    handleSelect(event) {
        const id = event.currentTarget.dataset.id;
        const selected = this.results.find(r => r.Id === id);
        this.searchTerm = selected.Name;
        this._recordId = id;
        this._recordName = selected.Name;
        this.showResults = false;
        
        this.dispatchEvent(new CustomEvent('select', {
            detail: {
                recordId: id,
                recordName: selected.Name,
                fieldApi: this.fieldApi
            }
        }));
    }
    
    handleClick() {
        if (this.results.length > 0) this.showResults = true;
    }
    
    handleFocus() {
        if (this.results.length > 0) this.showResults = true;
    }
}