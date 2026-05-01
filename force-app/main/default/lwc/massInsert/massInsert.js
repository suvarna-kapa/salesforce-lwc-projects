import { LightningElement, track, wire } from 'lwc';
import { NavigationMixin } from 'lightning/navigation';
import getObjectFields from '@salesforce/apex/InsertDTController.getObjectFields';
import insertRecords from '@salesforce/apex/InsertDTController.insertRecords';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getObjects from '@salesforce/apex/InsertDTController.getObjects';
import insertUsingFuture from '@salesforce/apex/InsertDTController.insertUsingFuture';
import insertUsingBatch from '@salesforce/apex/InsertDTController.insertUsingBatch';
export default class MassInsert extends NavigationMixin(LightningElement) {
    @track objectName = '';
    @track columns = [];
    @track rows = [];
    @track fieldOptions = [];
    @track selectedFields = [];
     @track allObjects = [];
    @track filteredObjects = [];
    @track objectOptions = [];
    selectedObject;
     pastedData = '';
     @track isReadOnly = false;
     @track showResultColumns = false;
     @track fieldOptions = [];
@track filteredFieldOptions = [];
@track statusOptions = [
    { label: 'Total Records', value: 'total' },
    { label: 'Success', value: 'Success' },
    { label: 'Failed', value: 'Failed' }
];
@track showInsertModal = false;
insertOptions = [
    { label: 'Insert Now (Synchronous)', value: 'sync' },
    { label: 'Insert in Background (Async)', value: 'async' }
];
selectedInsertMode = 'sync';
@track selectedStatuses = ['total', 'Success', 'Failed'];
    @wire(getObjects)
    wiredObjects({ data, error }) {
        if (data) {
            this.objectOptions = data;
        } else if (error) {
            console.error(error);
        }
    }
    handleObjectChange(event){
    this.objectName = event.target.value;
    if(!this.objectName) return;
    getObjectFields({ objectName: this.objectName })
    .then(result => {
        this.fieldOptions = result;
    this.filteredFieldOptions = [...result];
    this.selectedFields = [];
        this.rows = [];
        this.columns = [];
    })
    .catch(error => {
        this.toast('Error', error.body.message, 'error');
    });
   
}
   
 handleFieldSelection(event){
    const newSelectedFields = event.detail.value;
    const addedFields = newSelectedFields.filter(f => !this.selectedFields.includes(f));
    const removedFields = this.selectedFields.filter(f => !newSelectedFields.includes(f));
    this.selectedFields = newSelectedFields;
    this.columns = this.selectedFields.map(field => {
        const meta = this.fieldOptions.find(f => f.value === field);
        return {
            fieldName: field,
            isPicklist: meta?.isPicklist,
            picklistValues: meta?.picklistValues || [],
            isBoolean: meta?.isBoolean,
            isDate: meta?.isDate
        };
    });
    if(!this.rows || this.rows.length === 0){
        this.rows = this.addSerialNumbers([this.createRow()]);
        return;
    }
    this.rows = this.addSerialNumbers(this.rows.map(row => {
        let updatedCells = [...row.cells];
        addedFields.forEach(field => {
            const meta = this.fieldOptions.find(f => f.value === field);
            updatedCells.push({
                fieldName: field,
                value: '',
                key: field + '_' + Math.random(),
                isPicklist: meta?.isPicklist,
                picklistValues: meta?.picklistValues || [],
                isBoolean: meta?.isBoolean,
                isDate: meta?.isDate
            });
        });
        updatedCells = updatedCells.filter(cell => 
            !removedFields.includes(cell.fieldName)
        );
        return {
            ...row,
            cells: updatedCells
        };
    }));
}
    createEmptyRow(){
        return {
            id: Date.now() + Math.random(),
            cells: this.columns.map(col => ({
                fieldName: col.fieldName,
                value: ''
            }))
        };
    }
  addRow(){
    const newRows = [...this.rows, this.createEmptyRow()];
    this.rows = this.addSerialNumbers(newRows);
}
    handleCellChange(event){
        const rowId = event.target.dataset.rowid;
        const field = event.target.dataset.field;
        const value = event.target.value;
        this.rows = this.rows.map(row => {
            if(row.id == rowId){
                const updatedCells = row.cells.map(cell => {
                    if(cell.fieldName === field){
                        return { ...cell, value };
                    }
                    return cell;
                });
                return { ...row, cells: updatedCells };
            }
            return row;
        });
    }
    handleDuplicateClick(event){
        const rowId = event.target.dataset.rowid;
        const count = prompt('How many copies?');
        if(!count || isNaN(count)) return;
        const rowToCopy = this.rows.find(r => r.id == rowId);
        let newRows = [];
        for(let i=0; i<count; i++){
            newRows.push({
                id: Date.now() + Math.random(),
                cells: rowToCopy.cells.map(cell => ({
                    ...cell
                }))
            });
        }
       this.rows = this.addSerialNumbers([...this.rows, ...newRows]);
    }
    handleSave(){
    let records = this.rows.map(row => {
        let rec = {};
        row.cells.forEach(cell => {
            if(cell.fieldName !== 'Id'){
                rec[cell.fieldName] = cell.value;
            }
        });
        return rec;
    });
    insertRecords({
        objectName: this.objectName,
        records: records
    })
    .then(result => {
        this.rows = this.addSerialNumbers(this.rows.map((row, index) => {
            const res = result[index];
            if(res.success){
                return {
                    ...row,
                    recordId: res.id,
                    status: 'Success',
                    statusClass: 'slds-text-color_success'
                };
            } else {
                return {
                    ...row,
                    recordId: '',
                    status: res.errorMessage,
                    statusClass: 'slds-text-color_error'
                };
            }
        }));
        this.isReadOnly = true;
        this.showResultColumns = true;
        this.toast('Done', 'Insert Completed', 'success');
    })
    .catch(error => {
        this.toast('Error', error.body.message, 'error');
    });
}
    toast(title, message, variant){
        this.dispatchEvent(
            new ShowToastEvent({ title, message, variant })
        );
    }
createRow(){
    return {
        id: Date.now() + Math.random(),
        cells: this.columns.map(col => ({
            fieldName: col.fieldName,
            value: '',
            key: col.fieldName + '_' + Math.random(),
            isPicklist: col.isPicklist,
            picklistValues: col.picklistValues,
            isBoolean: col.isBoolean,
            isDate: col.isDate
        }))
    };
}
 handleSearch(event) {
        this.searchKey = event.target.value.toLowerCase();
        this.filteredObjects = this.allObjects.filter(obj =>
            obj.label.toLowerCase().includes(this.searchKey)
        );
    }
    handleChange(event) {
        this.selectedObject = event.detail.value;
    }
  handleDeleteRow(event){
    const rowId = event.currentTarget.dataset.rowid;
    const filtered = this.rows.filter(row => row.id != rowId);
    this.rows = this.addSerialNumbers(filtered);
}
handlePasteData(event){
    this.pastedData = event.target.value;
}
processPastedData(){
    if(!this.objectName){
        this.toast('Error', 'Please select an Object before loading data', 'error');
        return;
    }
    if(!this.pastedData || !this.pastedData.trim()){
        this.toast('Error', 'Please paste data', 'error');
        return;
    }
    let rows = this.pastedData.trim().split('\n');
    let separator = rows[0].includes('\t') ? '\t' : ',';
    let headers = rows[0].split(separator).map(h => h.trim());
    const mappedHeaders = headers.map(h => {
        const match = this.fieldOptions.find(f => 
            f.value.toLowerCase() === h.toLowerCase()
        );
        return match ? match.value : null;
    }).filter(h => h !== null);
    this.selectedFields = [...mappedHeaders];
    this.columns = mappedHeaders.map(field => {
        const meta = this.fieldOptions.find(f => f.value === field);
        return {
            fieldName: field,
            isPicklist: meta?.isPicklist || false,
            picklistValues: meta?.picklistValues || [],
            isBoolean: meta?.isBoolean || false,
            isDate: meta?.isDate || false
        };
    });
    let dataRows = [];
    for(let i = 1; i < rows.length; i++){
        let values = rows[i].split(separator).map(v => v.trim());
        let newRow = {
            id: Date.now() + Math.random(),
            cells: this.columns.map((col, index) => {
                let val = values[index] || '';
                if(val.toLowerCase() === 'null'){
                    val = '';
                }
                return {
                    fieldName: col.fieldName,
                    value: val,
                    key: col.fieldName + '_' + i + '_' + index,
                    isPicklist: col.isPicklist,
                    picklistValues: col.picklistValues,
                    isBoolean: col.isBoolean,
                    isDate: col.isDate
                };
            })
        };
        dataRows.push(newRow);
    }
    this.rows = this.addSerialNumbers([...dataRows]);
    this.toast('Success', 'Data loaded successfully', 'success');
}
  addSerialNumbers(rows){
    return rows.map((row, index) => {
        return {
            ...row,
            serialNumber: index + 1
        };
    });
}
get totalRecords() {
    return this.rows ? this.rows.length : 0;
}
get successCount() {
    return this.rows.filter(r => r.status === 'Success').length;
}
get failedCount() {
    return this.rows.filter(r => r.status && r.status !== 'Success').length;
}
get hasResults() {
    return this.rows.some(r => r.status);
}
handleFieldSearch(event) {
    const searchKey = event.target.value.toLowerCase();
    let filtered;
    if (!searchKey) {
        filtered = [...this.fieldOptions];
    } else {
        filtered = this.fieldOptions.filter(field =>
            field.label.toLowerCase().includes(searchKey)
        );
    }
    const selectedItems = this.fieldOptions.filter(field =>
        this.selectedFields.includes(field.value)
    );
    this.filteredFieldOptions = [
        ...new Map(
            [...filtered, ...selectedItems].map(item => [item.value, item])
        ).values()
    ];
}
get displayedRows() {
    if (this.selectedStatuses.includes('total')) {
        return this.rows;
    }
    return this.rows.filter(row => {
        if (row.status === 'Success' && this.selectedStatuses.includes('Success')) {
            return true;
        }
        if (row.status === 'Processing' && this.selectedStatuses.includes('processing')) {
            return true;
        }
        if (row.status && row.status !== 'Success' && row.status !== 'Processing' 
            && this.selectedStatuses.includes('Failed')) {
            return true;
        }
        return false;
    });
}
handleStatusChange(event) {
    const value = event.target.value;
    if (event.target.checked) {
        this.selectedStatuses = [...this.selectedStatuses, value];
    } else {
        this.selectedStatuses = this.selectedStatuses.filter(v => v !== value);
    }
}
handleClearAll() {
    this.rows = [];
}
get isOnlyFailedSelected() {
    return (
        this.selectedStatuses.length === 1 &&
        this.selectedStatuses.includes('Failed')
    );
}
get showEditFailedButton() {
    return this.isOnlyFailedSelected;
}
handleEditFailed() {
    this.isReadOnly = false;
    this.rows = this.rows.map(row => {
        const isFailed = row.status && row.status !== 'Success';
        return {
            ...row,
            isEditable: isFailed,
            isDisabled: !isFailed
        };
    });
}
handleNavigateToRecord(event) {
    const recordId = event.currentTarget.dataset.id;
    this[NavigationMixin.Navigate]({
        type: 'standard__recordPage',
        attributes: {
            recordId: recordId,
            actionName: 'view'
        }
    });
}
get isEditableMode() {
    return !this.isReadOnly;
}
get showActionButtons() {
    return this.isEditableMode;
}
get isInsertDisabled() {
    return this.isReadOnly || !this.rows || this.rows.length === 0;
}
openInsertModal() {
    this.showInsertModal = true;
}
closeModal() {
    this.showInsertModal = false;
}
handleInsertModeChange(event) {
    this.selectedInsertMode = event.detail.value;
}
confirmInsert() {
    this.showInsertModal = false;
    if (this.selectedInsertMode === 'sync') {
        this.handleFutureInsert();
    } else {
        this.handleBatchInsert();
    }
}
handleFutureInsert() {
    const records = this.prepareRecords();
    insertUsingFuture({
        objectName: this.objectName,
        records: records
    })
    .then(() => {
        this.isReadOnly = true;
        this.showResultColumns = false;
        this.rows = this.rows.map(row => ({
            ...row,
            status: 'Processing',
            statusClass: 'slds-text-color_warning'
        }));
        this.toast('Success', 'Records are being processed asynchronously', 'success');
    })
    .catch(error => {
        this.toast('Error', error.body.message, 'error');
    });
}
handleBatchInsert() {
    const records = this.prepareRecords();
    insertUsingBatch({
        objectName: this.objectName,
        records: records
    })
    .then(() => {
        this.isReadOnly = true;
        this.showResultColumns = false;
        this.rows = this.rows.map(row => ({
            ...row,
            status: 'Processing',
            statusClass: 'slds-text-color_warning'
        }));
        this.toast('Success', 'Batch job started', 'success');
    })
    .catch(error => {
        this.toast('Error', error.body.message, 'error');
    });
}
prepareRecords() {
    return this.rows.map(row => {
        let rec = {};
        row.cells.forEach(cell => {
            rec[cell.fieldName] = cell.value;
        });
        return rec;
    });
}
}