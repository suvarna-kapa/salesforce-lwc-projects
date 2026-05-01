import { LightningElement, wire } from 'lwc';
import getCases from '@salesforce/apex/CaseController.getCases';

const COLUMNS = [
    { label: 'Case Number', fieldName: 'Name' },
    { label: 'Status', fieldName: 'Status__c' },
    { label: 'Priority', fieldName: 'Priority__c' },
    { label: 'Category', fieldName: 'Category__c' },
    { 
        label: 'SLA Due Date', 
        fieldName: 'SLA_Due_Date__c', 
        type: 'date' 
    }
];

export default class CaseListView extends LightningElement {
    cases = [];
    columns = COLUMNS;
    error;

    @wire(getCases)
    wiredCases({ error, data }) {
        if (data) {
            this.cases = data;
            this.error = undefined;
        } else if (error) {
            this.error = error;
            this.cases = [];
        }
    }
}