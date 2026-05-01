import { LightningElement, api, track, wire } from 'lwc';
import getEventAttendees from '@salesforce/apex/EventAttendeesController.getEventAttendees';
import saveEventAttendees from '@salesforce/apex/EventAttendeesController.saveEventAttendees';
import searchPeople from '@salesforce/apex/EventAttendeesController.searchPeople';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
export default class EventAttendeesPanel extends LightningElement {
   @api recordId; // Event Id
   // =========================
   // STATE
   // =========================
   @track attendees = [];
   @track selectedPeople = [];
   @track isEditMode = false;
   acceptedCount = 0;
   declinedCount = 0;
   noResponseCount = 0;
   searchKey = '';
searchResults = [];
showDropdown = false;
searchTimer;
 
   // =========================
   // LOAD ATTENDEES
   // =========================
   @wire(getEventAttendees, { eventId: '$recordId' })
   wiredAttendees({ data, error }) {
       if (data) {
           this.attendees = data;
           // Since we don't have response status yet,
           // show everything as No Response (standard safe default)
           this.acceptedCount = 0;
           this.declinedCount = 0;
           this.noResponseCount = data.length;
           // Prepare pills for edit mode
           this.selectedPeople = data.map(a => ({
               id: a.relationId,
               name: a.name
           }));
       } else if (error) {
           this.showToast('Error', 'Failed to load attendees', 'error');
           console.error(error);
       }
   }
   // =========================
   // VIEW ↔ EDIT
   // =========================
   handleEdit() {
       this.isEditMode = true;
   }
   handleCancel() {
       this.isEditMode = false;
   }
   // =========================
   // PILL REMOVAL
   // =========================
   handleRemovePerson(event) {
       const removeId = event.target.name;
       this.selectedPeople = this.selectedPeople.filter(p => p.id !== removeId);
   }
   // =========================
   // SAVE
   // =========================
   handleSave() {
       const peopleIds = this.selectedPeople.map(p => p.id);
       saveEventAttendees({
           eventId: this.recordId,
           peopleIds: peopleIds
       })
       .then(() => {
           this.showToast('Success', 'Attendees updated', 'success');
           this.isEditMode = false;
       })
       .catch(error => {
           this.showToast('Error', 'Failed to save attendees', 'error');
           console.error(error);
       });
   }
   // =========================
   // TOAST
   // =========================
   showToast(title, message, variant) {
       this.dispatchEvent(
           new ShowToastEvent({
               title,
               message,
               variant
           })
       );
   }
   handleSearch(event) {
   this.searchKey = event.target.value;
   clearTimeout(this.searchTimer);
   if (this.searchKey.length < 2) {
       this.showDropdown = false;
       return;
   }
   this.searchTimer = setTimeout(() => {
       searchPeople({ searchKey: this.searchKey })
           .then(res => {
               this.searchResults = res;
               this.showDropdown = res.length > 0;
           })
           .catch(err => {
               console.error(err);
               this.showDropdown = false;
           });
   }, 300); // debounce like standard
}
handleSelect(event) {
   const id = event.currentTarget.dataset.id;
   const name = event.currentTarget.dataset.name;
   // Avoid duplicates
   if (this.selectedPeople.some(p => p.id === id)) {
       this.showDropdown = false;
       return;
   }
   this.selectedPeople = [
       ...this.selectedPeople,
       { id, name }
   ];
   this.searchKey = '';
   this.searchResults = [];
   this.showDropdown = false;
}
}