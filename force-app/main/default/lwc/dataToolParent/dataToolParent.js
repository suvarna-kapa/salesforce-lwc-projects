import { LightningElement, track } from 'lwc';

export default class DataToolParent extends LightningElement {

    @track selectedMode = '';

    modeOptions = [
        { label: '⬆  Mass Insert', value: 'insert' },
        { label: '✏  Mass Update', value: 'update' },
        { label: '⟳  Mass Upsert', value: 'upsert' },
        { label: '🗑  Mass Delete', value: 'delete' }
    ];

    handleModeChange(event) {
        this.selectedMode = event.detail.value;
    }

    get isInsert() { return this.selectedMode === 'insert'; }
    get isUpdate() { return this.selectedMode === 'update'; }
    get isDelete() { return this.selectedMode === 'delete'; }
    get isUpsert() { return this.selectedMode === 'upsert'; }

    get modeBadgeClass() {
        const map = {
            insert: 'mode-badge mode-badge-insert',
            update: 'mode-badge mode-badge-update',
            delete: 'mode-badge mode-badge-delete',
            upsert: 'mode-badge mode-badge-upsert'
        };
        return map[this.selectedMode] || 'mode-badge';
    }

    get modeBadgeLabel() {
        const map = {
            insert: '⬆ Insert Mode',
            update: '✏ Update Mode',
            delete: '🗑 Delete Mode',
            upsert: '⟳ Upsert Mode'
        };
        return map[this.selectedMode] || '';
    }
}