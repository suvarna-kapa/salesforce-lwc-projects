import { LightningElement, track, wire } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getObjects         from '@salesforce/apex/InsertDTController.getObjects';
import getFieldsForObject from '@salesforce/apex/DataToolCont.getFieldsForObject';
import previewRecords     from '@salesforce/apex/DeleteDTController.previewRecords';
import updateRecord       from '@salesforce/apex/DeleteDTController.updateRecord';
import deleteRecords      from '@salesforce/apex/DeleteDTController.deleteRecords';
import deleteRecordsAsync from '@salesforce/apex/DeleteDTController.deleteRecordsAsync';

const HISTORY_KEY     = 'massDeleteQueryHistory';
const SAVED_KEY       = 'massDeleteSavedQueries';
const MAX_HISTORY     = 10;

export default class MassDelete extends LightningElement {

    // ── LEFT panel ──
    @track soqlQuery       = '';
    @track showSuggestions = false;
    @track suggestions     = [];

    // ── RIGHT panel ──
    @track selectedObject = '';
    @track whereClause    = '';
    @track objectOptions  = [];

    // ── Table ──
    @track previewRows    = [];
    @track previewColumns = [];
    @track showTable      = false;

    // ── Delete options ──
    @track selectedDeleteMode = 'sync';
    @track isHardDelete       = false;

    // ── Modal ──
    @track showConfirmModal = false;
    @track confirmText      = '';

    // ── Status filter ──
    @track hasResults       = false;
    @track selectedStatuses = ['total', 'Success', 'Failed'];

    // ── Query history & saved ──
    @track queryHistory    = [];
    @track showHistory     = false;
    @track savedQueries    = [];
    @track showSavedQueries = false;

    // active SOQL reused for delete
    activeSoql   = '';
    activeObject = '';

    deleteModeOptions = [
        { label: 'Synchronous',  value: 'sync'  },
        { label: 'Asynchronous', value: 'async' }
    ];

    // ── Wire ──
    @wire(getObjects)
    wiredObjects({ data, error }) {
        if (data)  this.objectOptions = data;
        if (error) console.error(error);
    }

    connectedCallback() {
        const h = localStorage.getItem(HISTORY_KEY);
        if (h) this.queryHistory = JSON.parse(h);
        const s = localStorage.getItem(SAVED_KEY);
        if (s) this.savedQueries = JSON.parse(s);
    }

    // ════════════════════════════════════════
    // LEFT — SOQL input + autocomplete
    // ════════════════════════════════════════
    handleSoqlChange(event) {
        this.soqlQuery = event.target.value || '';
    }

    handleSoqlKeyup(event) {
        this.soqlQuery = event.target.value || '';
        const lower = this.soqlQuery.toLowerCase();
        const fromIdx = lower.indexOf('from');
        const cursorPos = event.target.selectionStart;

        if (fromIdx !== -1 && cursorPos <= fromIdx) {
            const afterFrom  = this.soqlQuery.substring(fromIdx + 4).trim();
            const objMatch   = afterFrom.match(/^(\w+)/);
            if (objMatch) {
                const objName = objMatch[1];
                const before  = this.soqlQuery.substring(0, cursorPos);
                const lastSep = Math.max(before.lastIndexOf(','), before.lastIndexOf(' '));
                const word    = before.substring(lastSep + 1).trim().toLowerCase();

                getFieldsForObject({ objectName: objName })
                    .then(fields => {
                        this.suggestions     = fields.filter(f => f.toLowerCase().startsWith(word));
                        this.showSuggestions = this.suggestions.length > 0;
                    })
                    .catch(() => { this.showSuggestions = false; });
            } else {
                this.showSuggestions = false;
            }
        } else {
            this.showSuggestions = false;
        }
    }

    selectSuggestion(event) {
        const field    = event.currentTarget.dataset.value;
        const textarea = this.template.querySelector('textarea');
        const pos      = textarea.selectionStart;
        const before   = textarea.value.substring(0, pos);
        const after    = textarea.value.substring(pos);
        const lastSep  = Math.max(before.lastIndexOf(','), before.lastIndexOf(' '));
        const newVal   = before.substring(0, lastSep + 1) + ' ' + field + after;
        textarea.value    = newVal;
        this.soqlQuery    = newVal;
        this.showSuggestions = false;
        const cursor = lastSep + field.length + 2;
        setTimeout(() => { textarea.focus(); textarea.setSelectionRange(cursor, cursor); }, 0);
    }

    handleFetchViaSoql() {
        const query = this.soqlQuery.trim();
        if (!query) { this.toast('Error', 'Please enter a SOQL query', 'error'); return; }
        const lower = query.toLowerCase();
        if (!lower.startsWith('select')) { this.toast('Error', 'Query must start with SELECT', 'error'); return; }
        if (!lower.includes(' id') && !lower.includes(',id') && !lower.startsWith('select id')) {
            this.toast('Error', 'Query must include the Id field', 'error'); return;
        }
        let finalSoql = query;
        if (!/\blimit\b/i.test(finalSoql)) finalSoql += ' LIMIT 10000';
        this.activeSoql = finalSoql;
        this.extractActiveObject(finalSoql);
        this.saveToHistory(finalSoql);
        this.fetchAndDisplay(finalSoql);
    }

    // ════════════════════════════════════════
    // RIGHT — Preview by Object
    // ════════════════════════════════════════
    handleObjectChange(event) {
        this.selectedObject = event.detail.value;
        this.resetTableState();
    }

    handleWhereChange(event) {
        this.whereClause = event.target.value || '';
    }

    handlePreviewByObject() {
        if (!this.selectedObject) { this.toast('Error', 'Please select an object first', 'error'); return; }
        const nameField = this.selectedObject === 'Case'  ? 'CaseNumber'
                        : this.selectedObject === 'Task'  ? 'Subject'
                        : this.selectedObject === 'Event' ? 'Subject'
                        : 'Name';
        let soql = `SELECT Id, ${nameField} FROM ${this.selectedObject}`;
        if (this.whereClause && this.whereClause.trim()) soql += ` WHERE ${this.whereClause.trim()}`;
        soql += ' LIMIT 10000';
        this.activeSoql   = soql;
        this.activeObject = this.selectedObject;
        this.saveToHistory(soql);
        this.fetchAndDisplay(soql);
    }

    extractActiveObject(soql) {
        const m = soql.match(/\bFROM\s+(\w+)/i);
        this.activeObject = m ? m[1] : '';
    }

    // ════════════════════════════════════════
    // Shared fetch
    // ════════════════════════════════════════
    fetchAndDisplay(soql) {
        previewRecords({ soqlQuery: soql })
            .then(result => {
                if (!result || result.length === 0) {
                    this.toast('No Records', 'No records found', 'warning');
                    this.showTable = false;
                    return;
                }
                const keys    = Object.keys(result[0]).filter(k => k !== 'attributes');
                const colKeys = keys.slice(0, 5);
                this.previewColumns = colKeys.map(k => ({ fieldName: k, label: k }));
                this.previewRows = result.map((rec, idx) => ({
                    Id: rec.Id, serialNumber: idx + 1,
                    checked: true, isEditing: false, isSaving: false, editBackup: null,
                    status: '', statusClass: '', rowClass: 'md-row-checked',
                    cells: colKeys.map(k => ({
                        key: `${rec.Id}_${k}`, fieldName: k,
                        value: rec[k] != null ? String(rec[k]) : ''
                    }))
                }));
                this.showTable  = true;
                this.hasResults = false;
                this.toast('Success', `${result.length} record(s) fetched`, 'success');
            })
            .catch(error => { this.toast('Error', error.body?.message || 'Fetch failed', 'error'); });
    }

    // ════════════════════════════════════════
    // Query History
    // ════════════════════════════════════════
    saveToHistory(query) {
        if (!query || !query.trim()) return;
        const filtered = this.queryHistory.filter(q => q.query !== query);
        this.queryHistory = [{ query, index: 1 }, ...filtered]
            .slice(0, MAX_HISTORY)
            .map((q, i) => ({ query: q.query, index: i + 1 }));
        localStorage.setItem(HISTORY_KEY, JSON.stringify(this.queryHistory));
    }

    toggleHistory()   { this.showHistory = !this.showHistory; }

    selectHistory(event) {
        const q = event.currentTarget.dataset.query;
        this.soqlQuery = q;
        const ta = this.template.querySelector('textarea');
        if (ta) ta.value = q;
        this.showHistory = false;
    }

    removeHistory(event) {
        event.stopPropagation();
        const idx = parseInt(event.currentTarget.dataset.index, 10);
        this.queryHistory = this.queryHistory
            .filter((_, i) => i !== idx)
            .map((q, i) => ({ query: q.query, index: i + 1 }));
        localStorage.setItem(HISTORY_KEY, JSON.stringify(this.queryHistory));
    }

    clearHistory() {
        this.queryHistory = [];
        localStorage.removeItem(HISTORY_KEY);
    }

    // ════════════════════════════════════════
    // Save / Manage Queries
    // ════════════════════════════════════════
    saveQuery() {
        const q = this.soqlQuery.trim();
        if (!q) { this.toast('Error', 'Enter a query first', 'error'); return; }
        if (this.savedQueries.includes(q)) { this.toast('Info', 'Query already saved', 'info'); return; }
        this.savedQueries = [...this.savedQueries, q];
        localStorage.setItem(SAVED_KEY, JSON.stringify(this.savedQueries));
        this.toast('Saved', 'Query saved successfully', 'success');
    }

    openSavedQueries()  { this.showSavedQueries = true; }
    closeSavedQueries() { this.showSavedQueries = false; }

    selectSavedQuery(event) {
        const q = event.currentTarget.dataset.query;
        this.soqlQuery = q;
        const ta = this.template.querySelector('textarea');
        if (ta) ta.value = q;
        this.showSavedQueries = false;
    }

    deleteSavedQuery(event) {
        event.stopPropagation();
        const idx = parseInt(event.currentTarget.dataset.index, 10);
        this.savedQueries = this.savedQueries.filter((_, i) => i !== idx);
        localStorage.setItem(SAVED_KEY, JSON.stringify(this.savedQueries));
    }

    // ════════════════════════════════════════
    // Export — Copy CSV to clipboard
    // ════════════════════════════════════════
    handleCopyCSV() {
        if (!this.previewRows.length) { this.toast('Error', 'No data to copy', 'error'); return; }
        const csv = this.buildCSVString();
        navigator.clipboard.writeText(csv)
            .then(() => { this.toast('Copied!', 'CSV copied to clipboard', 'success'); })
            .catch(() => {
                // fallback for older browsers
                const ta = document.createElement('textarea');
                ta.value = csv;
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                this.toast('Copied!', 'CSV copied to clipboard', 'success');
            });
    }

    // ════════════════════════════════════════
    // Export — Download CSV file
    // ════════════════════════════════════════
    handleDownloadCSV() {
        if (!this.previewRows.length) { this.toast('Error', 'No data to export', 'error'); return; }
        const csv     = this.buildCSVString();
        const dataUri = 'data:text/csv;charset=utf-8,\uFEFF' + encodeURIComponent(csv);
        const link    = document.createElement('a');
        link.setAttribute('href', dataUri);
        link.setAttribute('download', (this.activeObject || 'records') + '_export.csv');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        this.toast('Downloaded', 'CSV file downloaded', 'success');
    }

    // ════════════════════════════════════════
    // Export — Download Excel (.xls HTML table format)
    // Works without external libraries in LWC
    // ════════════════════════════════════════
    handleDownloadExcel() {
        if (!this.previewRows.length) { this.toast('Error', 'No data to export', 'error'); return; }
        const headers = this.previewColumns.map(c => c.label);
        let tableHtml = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">';
        tableHtml += '<head><meta charset="UTF-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>';
        tableHtml += '<x:Name>' + (this.activeObject || 'Records') + '</x:Name>';
        tableHtml += '<x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body>';
        tableHtml += '<table border="1">';
        tableHtml += '<tr style="background:#0176d3;color:white;font-weight:bold;"><th>#</th>';
        headers.forEach(h => { tableHtml += '<th>' + this.escapeHtml(h) + '</th>'; });
        tableHtml += '</tr>';
        this.previewRows.forEach((row, idx) => {
            const bg = idx % 2 === 0 ? '#ffffff' : '#f3f2f2';
            tableHtml += '<tr style="background:' + bg + ';">';
            tableHtml += '<td>' + row.serialNumber + '</td>';
            row.cells.forEach(cell => { tableHtml += '<td>' + this.escapeHtml(cell.value) + '</td>'; });
            tableHtml += '</tr>';
        });
        tableHtml += '</table></body></html>';
        const dataUri = 'data:application/vnd.ms-excel;charset=utf-8,' + encodeURIComponent(tableHtml);
        const link    = document.createElement('a');
        link.setAttribute('href', dataUri);
        link.setAttribute('download', (this.activeObject || 'records') + '_export.xls');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        this.toast('Downloaded', 'Excel file downloaded', 'success');
    }

    // ── CSV builder (shared) ──
    buildCSVString() {
        const headers = this.previewColumns.map(c => c.label);
        const rows    = this.previewRows.map(row =>
            row.cells.map(cell => `"${(cell.value || '').replace(/"/g, '""')}"`).join(',')
        );
        return [headers.join(','), ...rows].join('\r\n');
    }

    escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    // ════════════════════════════════════════
    // Checkboxes
    // ════════════════════════════════════════
    handleSelectAll(event) {
        const checked = event.target.checked;
        this.previewRows = this.previewRows.map(row => ({
            ...row, checked, rowClass: checked ? 'md-row-checked' : 'md-row-unchecked'
        }));
    }

    handleRowCheck(event) {
        const id = event.target.dataset.id, checked = event.target.checked;
        this.previewRows = this.previewRows.map(row =>
            row.Id === id ? { ...row, checked, rowClass: checked ? 'md-row-checked' : 'md-row-unchecked' } : row
        );
    }

    // ════════════════════════════════════════
    // Inline Edit
    // ════════════════════════════════════════
    handleEditRow(event) {
        const id = event.currentTarget.dataset.id;
        this.previewRows = this.previewRows.map(row =>
            row.Id === id ? { ...row, isEditing: true, editBackup: row.cells.map(c => ({ ...c })) } : row
        );
    }

    handleCellEdit(event) {
        const id = event.currentTarget.dataset.id;
        const fieldName = event.currentTarget.dataset.field;
        const value = event.target.value;
        this.previewRows = this.previewRows.map(row =>
            row.Id === id
                ? { ...row, cells: row.cells.map(cell => cell.fieldName === fieldName ? { ...cell, value: String(value ?? '') } : cell) }
                : row
        );
    }

    handleSaveRow(event) {
        const id  = event.currentTarget.dataset.id;
        const row = this.previewRows.find(r => r.Id === id);
        if (!row) return;
        const fieldValues = { Id: id };
        row.cells.forEach(cell => { if (cell.fieldName !== 'Id') fieldValues[cell.fieldName] = cell.value; });
        this.previewRows = this.previewRows.map(r => r.Id === id ? { ...r, isSaving: true } : r);
        updateRecord({ objectApiName: this.activeObject, fieldValues })
            .then(() => {
                this.previewRows = this.previewRows.map(r =>
                    r.Id === id ? { ...r, isEditing: false, isSaving: false, editBackup: null } : r
                );
                this.toast('Saved', 'Record updated in Salesforce', 'success');
            })
            .catch(error => {
                this.previewRows = this.previewRows.map(r => r.Id === id ? { ...r, isSaving: false } : r);
                this.toast('Save Failed', error.body?.message || 'Update failed', 'error');
            });
    }

    handleCancelEdit(event) {
        const id = event.currentTarget.dataset.id;
        this.previewRows = this.previewRows.map(row =>
            row.Id === id && row.editBackup
                ? { ...row, isEditing: false, isSaving: false, cells: row.editBackup.map(c => ({ ...c })), editBackup: null }
                : row
        );
    }

    // ════════════════════════════════════════
    // Delete Options
    // ════════════════════════════════════════
    handleDeleteModeChange(event) { this.selectedDeleteMode = event.detail.value; }
    handleHardDeleteToggle(event) { this.isHardDelete = event.target.checked; }

    // ════════════════════════════════════════
    // Delete Flow
    // ════════════════════════════════════════
    handleDeleteClick() {
        if (this.checkedCount === 0) { this.toast('Warning', 'Select at least one record to delete', 'warning'); return; }
        this.confirmText = ''; this.showConfirmModal = true;
    }

    closeConfirmModal() { this.showConfirmModal = false; }
    handleConfirmTextChange(event) { this.confirmText = event.detail.value; }

    executeDelete() {
        this.showConfirmModal = false;
        const checkedIds = this.previewRows.filter(r => r.checked).map(r => `'${r.Id}'`).join(',');
        const fromMatch  = this.activeSoql.match(/\bFROM\s+(\w+)/i);
        const objectName = fromMatch ? fromMatch[1] : '';
        const soql       = `SELECT Id FROM ${objectName} WHERE Id IN (${checkedIds})`;

        if (this.selectedDeleteMode === 'async') {
            deleteRecordsAsync({ soqlQuery: soql, hardDelete: this.isHardDelete })
                .then(() => {
                    this.previewRows = this.previewRows.map(row => ({
                        ...row,
                        status:      row.checked ? 'Queued'  : 'Skipped',
                        statusClass: row.checked ? 'md-badge md-badge-processing' : 'md-badge md-badge-skipped'
                    }));
                    this.hasResults = true;
                    this.toast('Success', 'Async delete job submitted', 'success');
                })
                .catch(error => { this.toast('Error', error.body?.message || 'Failed', 'error'); });
        } else {
            deleteRecords({ soqlQuery: soql, hardDelete: this.isHardDelete })
                .then(results => {
                    let idx = 0;
                    this.previewRows = this.previewRows
                        .map(row => {
                            if (!row.checked) return { ...row, status: 'Skipped', statusClass: 'md-badge md-badge-skipped' };
                            const res = results[idx++];
                            if (!res) return row;
                            return {
                                ...row,
                                status:      res.success ? 'Deleted' : (res.errorMessage || 'Failed'),
                                statusClass: res.success ? 'md-badge md-badge-success' : 'md-badge md-badge-failed'
                            };
                        })
                        .filter(row => row.status !== 'Deleted');

                    if (this.previewRows.length === 0) this.showTable = false;
                    const succeeded = results.filter(r => r.success).length;
                    const failed    = results.filter(r => !r.success).length;
                    this.hasResults = failed > 0;
                    this.toast('Delete Complete', `${succeeded} deleted, ${failed} failed`, failed > 0 ? 'warning' : 'success');
                })
                .catch(error => { this.toast('Error', error.body?.message || 'Failed', 'error'); });
        }
    }

    // ════════════════════════════════════════
    // Status filter / Clear
    // ════════════════════════════════════════
    handleStatusFilter(event) {
        const value = event.target.value;
        this.selectedStatuses = event.target.checked
            ? [...this.selectedStatuses, value]
            : this.selectedStatuses.filter(v => v !== value);
    }

    handleClear() { this.resetTableState(); }

    resetTableState() {
        this.previewRows = []; this.previewColumns = [];
        this.showTable = false; this.hasResults = false;
        this.confirmText = ''; this.activeSoql = ''; this.activeObject = '';
    }

    toast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }

    // ════════════════════════════════════════
    // Getters
    // ════════════════════════════════════════
    get recordCount()       { return this.previewRows.length; }
    get successCount()      { return this.previewRows.filter(r => r.status === 'Deleted').length; }
    get failedCount()       { return this.previewRows.filter(r => r.status && !['Deleted','Queued','Skipped'].includes(r.status)).length; }
    get checkedCount()      { return this.previewRows.filter(r => r.checked).length; }
    get allChecked()        { return this.previewRows.length > 0 && this.previewRows.every(r => r.checked); }
    get isDeleteDisabled()  { return !this.showTable || this.checkedCount === 0; }
    get isConfirmDisabled() { return this.confirmText !== 'DELETE'; }
    get hasHistory()        { return this.queryHistory.length > 0; }
    get isHistoryEmpty()    { return this.queryHistory.length === 0; }
    get hasSavedQueries()   { return this.savedQueries.length > 0; }

    get deleteButtonLabel() {
        const n = this.checkedCount;
        return n > 0 ? `Delete ${n} Record${n > 1 ? 's' : ''}` : 'Delete Records';
    }

    get deleteButtonWrapperClass() {
        return this.isDeleteDisabled
            ? 'md-delete-btn-wrap md-delete-btn-wrap--disabled'
            : 'md-delete-btn-wrap md-delete-btn-wrap--active';
    }

    get displayedRows() {
        if (!this.hasResults || this.selectedStatuses.includes('total')) return this.previewRows;
        return this.previewRows.filter(row => {
            if (row.status === 'Deleted' && this.selectedStatuses.includes('Success')) return true;
            if (!['Deleted','Queued','Skipped'].includes(row.status) && row.status && this.selectedStatuses.includes('Failed')) return true;
            return false;
        });
    }
}