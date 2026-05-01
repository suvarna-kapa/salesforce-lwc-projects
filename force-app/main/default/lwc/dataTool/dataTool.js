import { LightningElement, track } from 'lwc';

import fetchRecords from '@salesforce/apex/DataToolCont.fetchRecords';
import getObjectFields from '@salesforce/apex/DataToolCont.getObjectFields';
import getFieldsForObject from '@salesforce/apex/DataToolCont.getFieldsForObject';
import updateRecordsSync from '@salesforce/apex/DataToolCont.updateRecordsSync';
import updateRecordsAsync from '@salesforce/apex/DataToolCont.updateRecordsAsync';
import logAction from '@salesforce/apex/DataToolCont.logAction';
import generateCSVFile from '@salesforce/apex/DataToolCont.generateCSVFile';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getLogs from '@salesforce/apex/DataToolCont.getLogs';
export default class DataTool extends LightningElement {

@track soqlQuery='';
@track records=[];
@track columns=[];
@track showUpdateSection=false;

@track updateRows=[{id:1,field:'',value:''}];

@track fieldOptions=[];

@track showSuggestions=false;
@track suggestions=[];  

selectedMode='sync';
@track draftValues = [];
@track editedCellMap = {};

@track queryHistory = [];
@track showHistory = false;
MAX_HISTORY = 5;
HISTORY_STORAGE_KEY = 'dataToolQueryHistory';
@track fieldMeta = {};

@track savedQueries = [];
@track showSavedQueries = false;
@track logs=[];
@track showLogs=false;

SAVED_QUERY_KEY = 'dataToolSavedQueries';

modeOptions=[
{label:'Synchronous',value:'sync'},
{label:'Asynchronous',value:'async'}
];

handleSoqlChange(event){
this.soqlQuery=event.target.value;
}

handleInput(event){
    this.soqlQuery = event.target.value;
    const cursorPos = event.target.selectionStart;
    const lowerQuery = this.soqlQuery.toLowerCase();
    const fromIndex = lowerQuery.indexOf('from');
    
    if (fromIndex !== -1 && cursorPos < fromIndex) {
        const objectPart = this.soqlQuery.substring(fromIndex + 4).trim();
        const objectMatch = objectPart.match(/^(\w+)/);
        if (objectMatch) {
            const objectName = objectMatch[1];
            getFieldsForObject({objectName: objectName})
           .then(fields => {
    const textarea = this.template.querySelector('textarea');
    const cursorPos = textarea.selectionStart;
    const text = textarea.value;
    const before = text.substring(0, cursorPos);
    const lastComma = before.lastIndexOf(',');
    const lastSpace = before.lastIndexOf(' ');
    const startPos = Math.max(lastComma, lastSpace);
    const currentWord = before.substring(startPos + 1).trim().toLowerCase();
    this.suggestions = fields.filter(field =>
        field.toLowerCase().startsWith(currentWord)
    );
    this.showSuggestions = this.suggestions.length > 0;
           })
  .catch(error => {
                this.showSuggestions = false;
            });
        } else {
            this.showSuggestions = false;
        }
    } else {
        this.showSuggestions = false;
    }
}

selectSuggestion(event){
    const field = event.currentTarget.dataset.value;
    const textarea = this.template.querySelector('textarea');
    const cursorPos = textarea.selectionStart;
    const text = textarea.value;
    const before = text.substring(0, cursorPos);
    const after = text.substring(cursorPos);
    const lastComma = before.lastIndexOf(',');
    const lastSpace = before.lastIndexOf(' ');
    const startPos = Math.max(lastComma, lastSpace);
    const newBefore = before.substring(0, startPos + 1);
    const newValue = newBefore + ' ' + field + after;
    textarea.value = newValue;
    this.soqlQuery = newValue;
    this.showSuggestions = false;
    const newCursor = newBefore.length + field.length + 1;
    setTimeout(()=>{
        textarea.focus();
        textarea.setSelectionRange(newCursor,newCursor);
    },0);
}

handleFetch(){
     this.saveToHistory(this.soqlQuery);
      fetchRecords({soqlQuery:this.soqlQuery})
        .then(result=>{
         this.records = result.records.map(rec => {
    return {
        ...rec,
        recordLink: '/' + rec.Id
    };
});
          this.columns = result.columns.map(col => {
    if(col.fieldName === 'Id'){
        return {
            label: 'Record Id',
            fieldName: 'recordLink',
            type: 'url',
            typeAttributes: {
                label: { fieldName: 'Id' },
                target: '_blank'
            }
        };
    }
    return {
        ...col,
        editable: true
    };
});
          this.showUpdateSection=true;
         return getObjectFields({soqlQuery:this.soqlQuery});
         })
       .then(fields=>{
    this.fieldOptions = [];
    this.fieldMeta = {};
    fields.forEach(f => {
        this.fieldOptions.push({
            label: f.name,
            value: f.name
        });
        this.fieldMeta[f.name] = f;
    });
})
         .catch(error=>{
    this.toast('Error',error.body.message,'error');
           });
   }

addRow(){
this.updateRows=[
...this.updateRows,
{id:Date.now(),field:'',value:''}
];
}

removeRow(event){
let index=event.currentTarget.dataset.index;
this.updateRows.splice(index,1);
this.updateRows=[...this.updateRows];
}

handleFieldChange(event){
let index = event.target.dataset.index;
let fieldName = event.detail.value;
this.updateRows[index].field = fieldName;
const meta = this.fieldMeta[fieldName];
if(meta && meta.type === 'PICKLIST'){
    this.updateRows[index].isPicklist = true;
    this.updateRows[index].picklistOptions =
        meta.picklistValues.map(v => {
            return {label:v,value:v};
        });
}else{
    this.updateRows[index].isPicklist = false;
}
this.updateRows = [...this.updateRows];
}

handleValueChange(event){
let index=event.target.dataset.index;
this.updateRows[index].value=event.target.value;
 this.updateRows = [...this.updateRows];
    let updateMap = {};
    this.updateRows.forEach(row => {
        if(row.field && row.value){
            updateMap[row.field] = row.value;
        }
    });
  this.columns = this.columns.map(col => {
    if(updateMap[col.fieldName]){
        return {
            ...col,
            cellAttributes: { class: 'slds-theme_warning' }
        };
    }
    return {
        ...col,
        cellAttributes: {}
    };
});
    this.records = this.records.map(rec => {
        let updatedRec = { ...rec };
        Object.keys(updateMap).forEach(field => {
            updatedRec[field] = updateMap[field];
        });
        return updatedRec;
    });
}

handleModeChange(event){
this.selectedMode=event.detail.value;
}

handleUpdate(){
    let fieldMap = {};
    this.updateRows.forEach(r => {
        if(r.field && r.value !== undefined && r.value !== null)
             fieldMap[r.field] = r.value;
    });
    const inlineDrafts = this.draftValues;
    if(Object.keys(fieldMap).length === 0 && inlineDrafts.length === 0){
        this.toast('Update Not Executed','Please select a field or edit a cell.','warning');
        return;
    }
    let bulkPromise = Object.keys(fieldMap).length > 0
        ? (this.selectedMode === 'sync'
            ? updateRecordsSync({ soqlQuery: this.soqlQuery, fieldValues: fieldMap })
            : updateRecordsAsync({ soqlQuery: this.soqlQuery, fieldValues: fieldMap }))
        : Promise.resolve(null);
    const objectName = this.getObjectName();
    const inlinePromises = inlineDrafts.map(draft => {
        const { Id, ...fields } = draft;
        return updateRecordsSync({
            soqlQuery: `SELECT Id FROM ${objectName} WHERE Id = '${Id}'`,
            fieldValues: fields
        });
    });
    Promise.all([bulkPromise, ...inlinePromises])
    .then(() => {
        this.toast('Success', 'Records updated successfully', 'success');
        logAction({
    query: this.soqlQuery,
    fieldValues: fieldMap,
    recordCount: this.records.length,
    mode: this.selectedMode
});
        this.records = this.records.map(rec => {
            const draft = inlineDrafts.find(d => d.Id === rec.Id);
            return draft ? { ...rec, ...draft } : rec;
        });
        this.draftValues = [];
        this.editedCellMap = {};
        this.columns = this.columns.map(col => ({
            ...col,
            cellAttributes: {}
        }));
    })
    .catch(error=>{
    this.toast('Error',error.body.message,'error');
    });
}

saverecords(event){
    const drafts = event.detail.draftValues;
    if(!drafts || drafts.length === 0){
        this.toast('No Changes','No records edited','warning');
        return;
    }
    const objectName = this.getObjectName();
    const promises = drafts.map(draft => {
        const { Id, ...fields } = draft;
        return updateRecordsSync({
            soqlQuery: `SELECT Id FROM ${objectName} WHERE Id='${Id}'`,
            fieldValues: fields
        });
    });
    Promise.all(promises)
    .then(()=>{
        this.toast('Success','Records updated successfully','success');
        this.records = this.records.map(rec => {
            const draft = drafts.find(d => d.Id === rec.Id);
            return draft ? { ...rec, ...draft } : rec;
        });
        this.draftValues = [];
        const datatable = this.template.querySelector('lightning-datatable');
        if(datatable){
            datatable.draftValues = [];
        }
    })
    .catch(error=>{
        this.toast('Error', error.body.message, 'error');
    });
}

getObjectName(){
    const lower = this.soqlQuery.toLowerCase();
    const fromIndex = lower.indexOf('from') + 4;
    return this.soqlQuery.substring(fromIndex).trim().split(' ')[0];
}
get recordCount(){
    return this.records ? this.records.length : 0;
}
handleCellChange(event){
    const changedCells = event.detail.draftValues;
    changedCells.forEach(draft => {
        const existing = this.draftValues.find(d => d.Id === draft.Id);
        if(existing){
            Object.assign(existing, draft);
        } else {
            this.draftValues = [...this.draftValues, draft];
        }
        Object.keys(draft).forEach(field => {
            if(field !== 'Id'){
                this.editedCellMap = {
                    ...this.editedCellMap,
                    [`${draft.Id}_${field}`]: true
                };
            }
        });
    });
    this.refreshColumnHighlights();
}

refreshColumnHighlights(){
    this.columns = this.columns.map(col => ({
        ...col,
        cellAttributes: {
            class: {
                fieldName: `highlight_${col.fieldName}`
            }
        }
    }));
    this.records = this.records.map(rec => {
        let updated = { ...rec };
        this.columns.forEach(col => {
            const key = `${rec.Id}_${col.fieldName}`;
            updated[`highlight_${col.fieldName}`] = 
                this.editedCellMap[key] ? 'green-cell' : '';
        });
        return updated;
    });
}
toast(title, message, variant){
    this.dispatchEvent(
        new ShowToastEvent({
            title: title,
            message: message,
            variant: variant
        })
    );
}
toggleHistory(){
    this.showHistory = !this.showHistory;
}

selectHistory(event){
    this.soqlQuery = event.currentTarget.dataset.query;
    const textarea = this.template.querySelector('textarea');
    if(textarea) textarea.value = this.soqlQuery;
    this.showHistory = false;
}

removeHistory(event){
    event.stopPropagation();
    const index = parseInt(event.currentTarget.dataset.index, 10);
    this.queryHistory = this.queryHistory
        .filter((_, i) => i !== index)
        .map((q, i) => ({ query: q.query, index: i + 1 }));
    localStorage.setItem(this.HISTORY_STORAGE_KEY, JSON.stringify(this.queryHistory));
}

clearHistory(){
    this.queryHistory = [];
    localStorage.removeItem(this.HISTORY_STORAGE_KEY);
}

saveToHistory(query){
    if(!query || !query.trim()) return;
    const filtered = this.queryHistory.filter(q => q.query !== query);
    const updated = [{ query, index: 1 }, ...filtered]
        .slice(0, this.MAX_HISTORY)
        .map((q, i) => ({ query: q.query, index: i + 1 }));
    this.queryHistory = updated;
    localStorage.setItem(this.HISTORY_STORAGE_KEY, JSON.stringify(this.queryHistory));
}

get isHistoryEmpty(){
    return this.queryHistory.length === 0;
}
connectedCallback(){
    const savedHistory = localStorage.getItem(this.HISTORY_STORAGE_KEY);
    if(savedHistory){
        this.queryHistory = JSON.parse(savedHistory);
    }
    const savedQueries = localStorage.getItem(this.SAVED_QUERY_KEY);
    if(savedQueries){
        this.savedQueries = JSON.parse(savedQueries);
    }
}
downloadCSV(){
    if(!this.soqlQuery){
        this.toast('Error','No query found','error');
        return;
    }
    generateCSVFile({ soqlQuery: this.soqlQuery })
    .then(fileId => {
        if(!fileId){
            this.toast('No Data','No records to export','warning');
            return;
        }
        window.open('/sfc/servlet.shepherd/version/download/' + fileId);
    })
    .catch(error=>{
        this.toast('Error','Download failed','error');
    });
}
saveQuery(){
    if(!this.soqlQuery || !this.soqlQuery.trim()){
        this.toast('Error','Query cannot be empty','error');
        return;
    }
    let queries = [...this.savedQueries];
    if(queries.includes(this.soqlQuery)){
        this.toast('Info','Query already saved','info');
        return;
    }
    queries.push(this.soqlQuery);
    this.savedQueries = queries;
    localStorage.setItem(this.SAVED_QUERY_KEY, JSON.stringify(this.savedQueries));
    this.toast('Success','Query saved','success');
}
selectSavedQuery(event){
    const query = event.currentTarget.dataset.query;
    this.soqlQuery = query;
    const textarea = this.template.querySelector('textarea');
    if(textarea){
        textarea.value = query;
    }
    this.showSavedQueries = false;
}
closeSavedQueries(){
    this.showSavedQueries = false;
}
openSavedQueries(){
    this.showSavedQueries = true;
}
deleteSavedQuery(event){
    event.stopPropagation();
    const index = event.currentTarget.dataset.index;
    this.savedQueries.splice(index,1);
    this.savedQueries = [...this.savedQueries];
    localStorage.setItem(this.SAVED_QUERY_KEY, JSON.stringify(this.savedQueries));
}
openLogs(){
    getLogs()
    .then(result=>{
        this.logs = result;
        this.showLogs = true;
    });
}
closeLogs(){
    this.showLogs = false;  
}
}