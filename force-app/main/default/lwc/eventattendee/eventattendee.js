import { LightningElement, api, track } from 'lwc';
import searchPeople from '@salesforce/apex/eventattendee.searchPeople';
export default class EventAttendee extends LightningElement {
    // -------------------------------
    // SOURCE OF TRUTH (from parent)
    // -------------------------------
    _attendees = []; // all attendees including organizer
    @api
    get attendees() {
        return this._attendees;
    }
    set attendees(value) {
        this._attendees = Array.isArray(value)
            ? JSON.parse(JSON.stringify(value))
            : [];
        this.prepareAttendees();
    }
    // -------------------------------
    // LOCAL STATE
    // -------------------------------
    @api isViewMode; 
    @track attendeeList = []; // pills
    @track searchKey = '';
    @track results = [];
    @track showResults = false;
    @track activeTab = 'People';
    // -------------------------------
    // LIFECYCLE
    // -------------------------------
    connectedCallback() {
        document.addEventListener('click', this.handleOutsideClick);
        this.prepareAttendees();
    }
    disconnectedCallback() {
        document.removeEventListener('click', this.handleOutsideClick);
    }
    // -------------------------------
    // PREPARE ATTENDEE PILLS
    // -------------------------------
    prepareAttendees() {
        if (!Array.isArray(this._attendees)) this._attendees = [];
        this.attendeeList = this._attendees.map(a => {
            const id = a?.id || '--';
            const name = a?.name || '--';
            const resp =
                (!a?.response || a.response === 'None' || a.response === 'New')
                    ? 'No Response'
                    : a.response;
            let displayLabel = name;
            if (this.isViewMode) {
                displayLabel = a.isOrganizer ? `${name} (Organizer)` : `${name} ${resp}`;
            }
            return {
                ...a,
                id,
                name,
                response: resp,
                displayLabel,
                disabled: !!a?.isOrganizer,
                cssClass: a?.isOrganizer ? 'organizer-pill' : 'standard-attendee',
                title: a?.isOrganizer ? 'Organizer' : 'Attendee',
                iconName: a.icon || a.iconName || 'standard:user'
            };
        });
    }
    // -------------------------------
    // SEARCH & DROPDOWN
    // -------------------------------
    handleSearch(event) {
        this.searchKey = event.target.value;
        if (!this.searchKey || this.searchKey.length < 2) {
            this.results = [];
            this.showResults = false;
            return;
        }
        if (this.activeTab === 'People') {
            this.doSearch();
        }
    }
    doSearch() {
        searchPeople({ searchKey: this.searchKey })
            .then(data => {
                const mapped = (data || []).map(r => ({
                    id: r.id,
                    name: r.name,
                    icon: r.icon || 'utility:user',
                    response: r.response || 'None'
                }));
                this.results = mapped;
                this.showResults = this.results.length > 0;
            })
            .catch(() => {
                this.results = [];
                this.showResults = false;
            });
    }
    get computedResults() {
        return (this.results || []).map(r => ({
            ...r,
            itemClass: this._attendees.some(a => a.id === r.id) 
                ? 'slds-dropdown__item disabled-item' 
                : 'slds-dropdown__item'
        }));
    }
    selectRecord(event) {
        event.stopPropagation();
        const id = event.currentTarget.dataset.id;
        const selected = this.results.find(r => r.id === id);
        if (!selected) return;
        if (this._attendees.some(a => a.id === selected.id)) return;
        const updated = [...this._attendees, { ...selected, isOrganizer: false }];
        this._attendees = this.mergeOrganizerFirst(updated);
        this.prepareAttendees();
        this.notifyParent(this._attendees);
        this.searchKey = '';
        this.showResults = false;
    }
    // -------------------------------
    // REMOVE ATTENDEE
    // -------------------------------
    handleRemove(event) {
        const id = event.detail.name;
        const record = this._attendees.find(a => a.id === id);
        if (record?.isOrganizer) return; // cannot remove organizer
        const updated = this._attendees.filter(a => a.id !== id);
        this._attendees = this.mergeOrganizerFirst(updated);
        this.prepareAttendees();
        this.notifyParent(this._attendees);
    }
    // -------------------------------
    // PARENT SYNC
    // -------------------------------
    @api
    refresh(attendees) {
        if (!Array.isArray(attendees)) attendees = [];
        this._attendees = this.mergeOrganizerFirst(attendees);
        this.prepareAttendees();
    }
    notifyParent(updated) {
        this.dispatchEvent(
            new CustomEvent('attendeeschange', {
                detail: { records: updated },
                bubbles: true,
                composed: true
            })
        );
    }
    mergeOrganizerFirst(attendees) {
        const organizer = attendees.find(a => a.isOrganizer);
        if (organizer) {
            return [
                { ...organizer },
                ...attendees.filter(a => !a.isOrganizer)
            ];
        }
        return [...attendees];
    }
    // -------------------------------
    // UI HELPERS
    // -------------------------------
    handleOutsideClick = (event) => {
        if (!this.template.contains(event.target)) {
            this.showResults = false;
        }
    };
    handleTabChange(event) {
        this.activeTab = event.detail.value;
        this.searchKey = '';
        this.results = [];
        this.showResults = false;
    }
    stopPropagation(event) {
        event.stopPropagation();
    }
    get placeholder() {
        return this.activeTab === 'Resources'
            ? 'Search Resources...'
            : 'Search People...';
    }
}