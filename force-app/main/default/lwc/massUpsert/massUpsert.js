import { LightningElement, track, wire } from 'lwc';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import getObjects        from '@salesforce/apex/InsertDTController.getObjects';
import getObjectFields   from '@salesforce/apex/InsertDTController.getObjectFields';
import upsertRecords     from '@salesforce/apex/InsertDTController.upsertRecords';

export default class MassUpsert extends LightningElement {

    // ── State ──────────────────────────────────────────────
    @track selectedObject   = '';
    @track selectedMatchKey = '';
    @track objectOptions    = [];
    @track rawFields        = [];          // full field metadata from Apex
    @track fieldOptions     = [];          // enriched pills array
    @track matchKeyOptions  = [];          // external id + Id fields
    @track pasteData        = '';
    @track tableColumns     = [];
    @track tableRows        = [];
    @track isLoading        = false;
    @track showSummary      = false;
    @track createdCount     = 0;
    @track updatedCount     = 0;
    @track failedCount      = 0;

    // ── Wire: load all objects ─────────────────────────────
    @wire(getObjects)
    wiredObjects({ data, error }) {
        if (data) {
            this.objectOptions = data.map(o => ({ label: o.label, value: o.value }));
        } else if (error) {
            this.showToast('Error', 'Failed to load objects', 'error');
        }
    }

    // ── Object change ──────────────────────────────────────
    handleObjectChange(event) {
        this.selectedObject   = event.detail.value;
        this.selectedMatchKey = '';
        this.fieldOptions     = [];
        this.matchKeyOptions  = [];
        this.rawFields        = [];
        this.tableColumns     = [];
        this.tableRows        = [];
        this.pasteData        = '';
        this.showSummary      = false;

        getObjectFields({ objectName: this.selectedObject })
            .then(fields => {
                this.rawFields = fields;

                // Build field pills
                this.fieldOptions = fields.map(f => ({
                    label    : f.label,
                    value    : f.value,
                    selected : false,
                    pillClass: 'mu-pill'
                }));

                // Build match key options: Id + any ExternalId/unique fields
                const mkOptions = [{ label: 'Id (Standard)', value: 'Id' }];
                fields.forEach(f => {
                    if (f.isExternalId || f.isUnique) {
                        mkOptions.push({ label: f.label + ' (' + f.value + ')', value: f.value });
                    }
                });
                this.matchKeyOptions = mkOptions;
            })
            .catch(() => this.showToast('Error', 'Failed to load fields', 'error'));
    }

    // ── Match Key change ───────────────────────────────────
    handleMatchKeyChange(event) {
        this.selectedMatchKey = event.detail.value;
        // Auto-select the match key field in field pills
        this.fieldOptions = this.fieldOptions.map(f => {
            if (f.value === this.selectedMatchKey) {
                return { ...f, selected: true, pillClass: 'mu-pill mu-pill-selected mu-pill-key' };
            }
            return f;
        });
    }

    // ── Field pill toggle ──────────────────────────────────
    toggleField(event) {
        const val = event.currentTarget.dataset.value;
        // Don't allow deselecting the match key
        if (val === this.selectedMatchKey) return;

        this.fieldOptions = this.fieldOptions.map(f => {
            if (f.value === val) {
                const nowSelected = !f.selected;
                return {
                    ...f,
                    selected : nowSelected,
                    pillClass: nowSelected ? 'mu-pill mu-pill-selected' : 'mu-pill'
                };
            }
            return f;
        });
    }

    // ── Paste textarea change ──────────────────────────────
    handlePasteChange(event) {
        this.pasteData = event.detail.value;
    }

    // ── Load Data ──────────────────────────────────────────
    handleLoadData() {
        if (!this.pasteData.trim()) {
            this.showToast('Warning', 'Please paste some data first', 'warning');
            return;
        }
        if (!this.selectedMatchKey) {
            this.showToast('Warning', 'Please select a Match Key field first', 'warning');
            return;
        }

        const lines = this.pasteData.trim().split('\n').filter(l => l.trim());
        if (lines.length < 2) {
            this.showToast('Warning', 'Need at least a header row and one data row', 'warning');
            return;
        }

        const delimiter = lines[0].includes('\t') ? '\t' : ',';
        const headers   = lines[0].split(delimiter).map(h => h.trim());

        // Match headers → field API names
        const matchedFields = headers.map(h => {
            const hLow = h.toLowerCase();
            return this.rawFields.find(f =>
                f.label.toLowerCase() === hLow ||
                f.value.toLowerCase() === hLow
            );
        });

        // Verify match key column exists
        const mkIndex = matchedFields.findIndex(f => f && f.value.toLowerCase() === this.selectedMatchKey.toLowerCase());
        if (mkIndex === -1) {
            this.showToast('Error',
                'Match Key column "' + this.selectedMatchKey + '" not found in pasted headers. Please include it.',
                'error');
            return;
        }

        const unmatched = headers.filter((h, i) => !matchedFields[i]);
        if (unmatched.length) {
            this.showToast('Info', 'Skipped unrecognised columns: ' + unmatched.join(', '), 'info');
        }

        // Auto-select matched fields in pills
        const matchedApiNames = new Set(matchedFields.filter(Boolean).map(f => f.value));
        this.fieldOptions = this.fieldOptions.map(f => {
            const sel = matchedApiNames.has(f.value);
            let cls = sel ? 'mu-pill mu-pill-selected' : 'mu-pill';
            if (f.value === this.selectedMatchKey) cls += ' mu-pill-key';
            return { ...f, selected: sel, pillClass: cls };
        });

        // Build columns
        this.tableColumns = matchedFields
            .map((f, i) => f ? {
                label      : headers[i],
                field      : f.value,
                isMatchKey : f.value.toLowerCase() === this.selectedMatchKey.toLowerCase(),
                thClass    : f.value.toLowerCase() === this.selectedMatchKey.toLowerCase()
                             ? 'mu-th mu-th-key' : 'mu-th'
            } : null)
            .filter(Boolean);

        // Build rows
        this.tableRows = lines.slice(1).map((line, idx) => {
            const vals = line.split(delimiter).map(v => v.trim());
            const cells = this.tableColumns.map(col => {
                const hIdx = headers.findIndex(h => h.toLowerCase() === col.label.toLowerCase());
                return {
                    key       : col.field,
                    field     : col.field,
                    value     : hIdx !== -1 ? (vals[hIdx] || '') : '',
                    isMatchKey: col.isMatchKey,
                    tdClass   : col.isMatchKey ? 'mu-td mu-td-key' : 'mu-td'
                };
            });
            return {
                _rowId     : 'row-' + idx,
                cells,
                rowClass   : 'mu-tr',
                hasStatus  : false,
                statusCreated : false,
                statusUpdated : false,
                statusFailed  : false,
                errorMsg   : ''
            };
        });

        this.showSummary = false;
        this.showToast('Success', this.tableRows.length + ' rows loaded', 'success');
    }

    // ── Inline cell edit ───────────────────────────────────
    handleCellChange(event) {
        const rowId = event.target.dataset.row;
        const field = event.target.dataset.field;
        const val   = event.detail.value;
        this.tableRows = this.tableRows.map(row => {
            if (row._rowId !== rowId) return row;
            return {
                ...row,
                cells: row.cells.map(c => c.field === field ? { ...c, value: val } : c)
            };
        });
    }

    // ── Upsert ─────────────────────────────────────────────
    handleUpsert() {
        if (!this.tableRows.length) return;
        if (!this.selectedMatchKey) {
            this.showToast('Warning', 'Please select a Match Key', 'warning');
            return;
        }

        this.isLoading   = true;
        this.showSummary = false;

        const records = this.tableRows.map(row => {
            const rec = {};
            row.cells.forEach(c => { if (c.value !== '') rec[c.field] = c.value; });
            return rec;
        });

        upsertRecords({
            objectName    : this.selectedObject,
            externalIdField: this.selectedMatchKey,
            recordsJson   : JSON.stringify(records)
        })
        .then(results => {
            let created = 0, updated = 0, failed = 0;
            this.tableRows = this.tableRows.map((row, i) => {
                const res = results[i] || {};
                const isCreated = res.isCreated === true;
                const isUpdated = res.isUpdated === true;
                const isFailed  = !!res.error;
                if (isCreated) created++;
                else if (isUpdated) updated++;
                else if (isFailed) failed++;
                return {
                    ...row,
                    hasStatus     : true,
                    statusCreated : isCreated,
                    statusUpdated : isUpdated,
                    statusFailed  : isFailed,
                    errorMsg      : res.error || '',
                    rowClass      : isFailed ? 'mu-tr mu-tr-failed'
                                  : isCreated ? 'mu-tr mu-tr-created'
                                  : 'mu-tr mu-tr-updated'
                };
            });
            this.createdCount = created;
            this.updatedCount = updated;
            this.failedCount  = failed;
            this.showSummary  = true;
            this.isLoading    = false;
            this.showToast('Success',
                `Upsert done — Created: ${created}, Updated: ${updated}, Failed: ${failed}`,
                failed > 0 ? 'warning' : 'success');
        })
        .catch(err => {
            this.isLoading = false;
            this.showToast('Error', err.body?.message || 'Upsert failed', 'error');
        });
    }

    // ── Clear ──────────────────────────────────────────────
    handleClear() {
        this.pasteData   = '';
        this.tableColumns = [];
        this.tableRows   = [];
        this.showSummary = false;
        this.fieldOptions = this.fieldOptions.map(f => ({
            ...f,
            selected : f.value === this.selectedMatchKey,
            pillClass: f.value === this.selectedMatchKey
                       ? 'mu-pill mu-pill-selected mu-pill-key' : 'mu-pill'
        }));
    }

    // ── Helpers ────────────────────────────────────────────
    get hasRows()  { return this.tableRows.length > 0; }
    get rowCount() { return this.tableRows.length; }

    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}