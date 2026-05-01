import { LightningElement, api, track, wire } from 'lwc';
import getEventResources from '@salesforce/apex/ResourceController.getEventResources';
import saveEventResources from '@salesforce/apex/ResourceController.saveEventResources';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';

export default class CustomEventResources extends LightningElement {
    @api recordId;

    @track selectedResources = []; // [{id, name}]
    @track selectedIds = [];

    // Load existing resources
    @wire(getEventResources, { eventId: '$recordId' })
    wiredResources({ data, error }) {
        if (data) {
            this.selectedResources = data.map(r => ({ id: r.id, name: r.name }));
            this.selectedIds = this.selectedResources.map(r => r.id);
        } else if (error) {
            console.error(error);
        }
    }

    // Handle selection from lightning-record-picker
    handleSelection(event) {
        this.selectedIds = event.detail.recordIds;

        // Maintain names for UI display
        // If an Id is already selected, keep its name
        this.selectedResources = this.selectedIds.map(id => {
            const existing = this.selectedResources.find(r => r.id === id);
            return existing ? existing : { id, name: id }; // fallback to Id if name missing
        });
    }

    async handleSave() {
        try {
            await saveEventResources({
                eventId: this.recordId,
                resourceIds: this.selectedIds
            });

            this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Success',
                    message: 'Resources saved successfully',
                    variant: 'success'
                })
            );

            // Notify parent (optional)
            this.dispatchEvent(
                new CustomEvent('resourceschange', {
                    detail: { ids: this.selectedIds }
                })
            );

        } catch (e) {
            console.error(e);
            this.dispatchEvent(
                new ShowToastEvent({
                    title: 'Error',
                    message: 'Failed to save resources',
                    variant: 'error'
                })
            );
        }
    }

    get hasResources() {
        return this.selectedResources.length > 0;
    }
}