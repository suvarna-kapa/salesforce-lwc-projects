import { LightningElement,wire,track,api } from 'lwc';
import { NavigationMixin,CurrentPageReference } from 'lightning/navigation';
import { loadScript, loadStyle } from 'lightning/platformResourceLoader';
import LightningConfirm from 'lightning/confirm';
import deleteActivity from '@salesforce/apex/fullCalendar.deleteActivity';
import FULL_CALENDAR from '@salesforce/resourceUrl/FullCalendarV3'; 
import getEvents from '@salesforce/apex/fullCalendar.getEvents';
import { refreshApex } from '@salesforce/apex';
import SLDS from '@salesforce/resourceUrl/SLDS';
import createTask from '@salesforce/apex/fullCalendar.createTask';
import { getObjectInfo } from 'lightning/uiObjectInfoApi';
import TASK_OBJECT from '@salesforce/schema/Task';
import searchUsers from '@salesforce/apex/fullCalendar.searchUsers';
import searchContacts from '@salesforce/apex/fullCalendar.searchContacts';
import searchLeads from '@salesforce/apex/fullCalendar.searchLeads';
import searchAccounts from '@salesforce/apex/fullCalendar.searchAccounts';
import createEvent from '@salesforce/apex/fullCalendar.createEvent';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import checkOverlapEvent from '@salesforce/apex/fullCalendar.checkOverlapEvent';
import getRecordDetails from '@salesforce/apex/fullCalendar.getRecordDetails';
import getStdObjects from '@salesforce/apex/fullCalendar.getStdObjects';
import USER_ID from '@salesforce/user/Id';
import getDateFields from '@salesforce/apex/fullCalendar.getDateFields';
import getListViews from '@salesforce/apex/fullCalendar.getListViews';
import getDisplayFields from '@salesforce/apex/fullCalendar.getDisplayFields';
import { getRecord } from 'lightning/uiRecordApi';
import NAME_FIELD from '@salesforce/schema/User.Name';
import getOtherCalendarAccess from '@salesforce/apex/fullCalendar.getOtherCalendarAccess';
import updateEventDates from '@salesforce/apex/fullCalendar.updateEventDates';
import updateTaskDate from '@salesforce/apex/fullCalendar.updateTaskDate';
import getTasksDueToday from '@salesforce/apex/fullCalendar.getTasksDueToday';
import getEventsThisWeek from '@salesforce/apex/fullCalendar.getEventsThisWeek';
import getUpcomingActivities from '@salesforce/apex/fullCalendar.getUpcomingActivities';
import CHARTJS from '@salesforce/resourceUrl/ChartJS';
import getActivityAnalytics from '@salesforce/apex/fullCalendar.getActivityAnalytics';
import getObjectRecords from '@salesforce/apex/fullCalendar.getObjectRecords';
import createRecurringEvents from '@salesforce/apex/fullCalendar.createRecurringEvents';

export default class full_Cal extends NavigationMixin(LightningElement)
{
    currentUserId=USER_ID;
     @wire(getRecord, {
        recordId: USER_ID,
        fields: [NAME_FIELD]
    })
    wiredUser({ data, error }) {
        if (data) {
            this.currentUserName = data.fields.Name.value;
        }
    }
   @api recordId;
    isRecordPage = false;
  showminiCalendar=true;
     @wire(CurrentPageReference)
    getPageRef(pageRef) {
        if (pageRef) {
            this.isRecordPage = pageRef.type === 'standard__recordPage';
        }
    }

    @wire(getObjectInfo, { objectApiName: TASK_OBJECT })
 picklistHandler({ data, error }) {
    if (data) {
        const statusField = data.picklistFieldValues?.Status;
        if (!statusField) return;
        this.statusoptions = statusField.values.map(item => ({
            label: item.label,
            value: item.value
        }));
    } else if (error) {
        console.error('Error fetching picklist values:', error);
    }
}

    typeoptions = [
        { label: 'Call', value: 'Call' },
        { label: 'Email', value: 'Email' },
        { label: 'Send Letter', value: 'Send Letter' },
        { label: 'Send Quote', value: 'Send Quote' },
        { label: 'Meeting', value: 'Meeting' },
        { label: 'Other', value: 'Other' },
       
    ];
    statusoptions=[{label: "None", value: "--None--"},
        {label: "Not Started", value: "Not Started"},
        {label: "In Progress", value: "In Progress"},
        {label: "Completed", value: "Completed"},
        {label: "Waiting on someone else", value: "Waiting on someone else"},
        {label: "Deferred", value: "Deferred"},
    ];
    Priorityoptions = [
        { label: 'High', value: 'High' },
        { label: 'Medium', value: 'Medium' },
        { label: 'Low', value: 'Low' },
    ];
    activityTypes = [{label : 'Event' , value: 'Event'},
    {label : 'Task' , value: 'Task'}]
   @track selectedActivityType='';
  
   @track taskstatus='';
    @track priority='';
    @track taskdate=null;
   
    calendarInitialized = false;
    calendarData =[];
    eventsdisplay=[];
    @track eventTitle = '';
@track showModal=false;
@track filterKeyword = '';
@track filterType = '';
@track filterAssignee = '';

@track analyticsData = [];
@track showAnalytics = false;
@track analyticsWeeks = 8;
chartInstance = null;
chartInitialized = false;
   @track eventModal=false;
   @track activityModal=false;
   @track selectedDate;
   @track eventStartDate;
    @track eventEndDate;
    @track searchKey = '';
     @track searchKeyContact = '';
    @track searchKeyAccount = '';
    @track userList = [];
     @track contactList = [];
    @track accountList = [];
    @track selectedUser;
    @track pendingOwnerUserId;
    @track selectedUsers = [];
     @track selectedContacts= [];
  

// AFTER

@track showEmptyMonthBanner = false;
@track nearestMonthDate = null;
    @track selectedAccounts= [];
    delayTimeout;
    @track eventSub;
    @track EventLoc;
    @track selectedeveUser;
       @track selectedeveContacts=[];
    @track selectedeveAccounts=[];
     
    @track popupMessage = '';
    @track ignoreoverlap=false;
    @track showEventPopup = false;
    @track eventdescription;
    @track taskdescription;
    @track followeventflag=false;
    @track EventColor='pink';
    @track TaskColor='green';
    showEventMapping=false;
    @track calendarName='';
    selectedyear='';
    isevent=false;
    istask=false;
    isMyEvents=false;
   autocontact={Id:'', Name:''};
   autoAccount='';
    @track showPopover = false;
    @track eventData = {};
    popoverX = 0;
    popoverY = 0;
    hideTimer;

     isMenuOpen = false;
    selectedIcon = "standard:contact";

    @track currentDate = new Date();
    weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];


    myCalendars = [{ Id: 'MY_EVENTS', Name: 'My Events',   colorBoxClass: 'color-box pink', showMenu: false,checked: true,  moreObject: false},
                    {Id: 'MY_TASKS', Name: 'My Tasks', colorBoxClass: 'color-box', showMenu: false, colorType: 'standard',standardColor:'green', checked: false, moreObject: false, color: 'green' }
    ];
    
    myObjectsData=[];
    @track Mycalevents=true;
    @track MycalTasks=false;
    tasksDueTodayCount = 0;
eventsThisWeekCount = 0;
upcomingActivities = [];
noUpcomingActivities = false;
monthActive = true;
weekActive = false;
dayActive = false;
  colorOptions = [
    { key: 'blue', className: 'color-box blue' },
    { key: 'green', className: 'color-box green' },
    { key: 'orange', className: 'color-box orange' },
    { key: 'red', className: 'color-box red' },
    { key: 'purple', className: 'color-box purple' },
    { key: 'teal', className: 'color-box teal' },
    { key: 'yellow', className: 'color-box yellow' },
    { key: 'gray', className: 'color-box gray' },
    { key: 'cyan', className: 'color-box cyan' },
    { key: 'pink', className: 'color-box pink' },
    { key: 'navy', className: 'color-box navy' },
    { key: 'lime', className: 'color-box lime' },
    { key: 'mint', className: 'color-box mint' },
    { key: 'lavender', className: 'color-box lavender' },
    { key: 'peach', className: 'color-box peach' },
    { key: 'amber', className: 'color-box amber' },
    { key: 'brown', className: 'color-box brown' },
    { key: 'maroon', className: 'color-box maroon' },
    { key: 'olive', className: 'color-box olive' },
    { key: 'charcoal', className: 'color-box charcoal' }

];
startFieldOptions = [];
endFieldOptions = [];
newCalendar=false;
isobjsearch=false;
selectedApiName='';
 @track objectOptions = [];
 @track filteredObjects = [];

 @track showOtherCalendarPopup = false;
@track userSearchKey = '';
@track orgUsers = [];
@track selectedOtherUser = null;

@track otherCalendars = [];
 myEventsChecked = false;
    myTasksChecked = false;
   isEndFieldDisabled = true;
   @track startField;
    @track endField;
     listViews = [];
     displayFieldOptions =[];
     displayField;
     filterValue;

     activeCalendarId = null;
  showColorPopup = false;
    customColorsApplied = false;
    hasError = false;
    errorMessage = '';
    removeCalendar=false;
    calendarToRemoveId = null;
    sideview=true;
    editCalendarId=null;

    @wire(getStdObjects)
    wiredObjects({ data }) {
        if (data) {
            console.log('Standard Objects fetched:', data);
            this.allObjects = data;
            this.filteredObjects = data;
        }
    }  

    @wire(getTasksDueToday, { recordId: '$recordId' })
wiredTasksCount({ error, data }) {
    if (data) this.tasksDueTodayCount = data;
    else if (error) console.error(error);
}

@wire(getEventsThisWeek, { recordId: '$recordId' })
wiredEventsCount({ error, data }) {
    if (data) this.eventsThisWeekCount = data;
}

@wire(getUpcomingActivities, { recordId: '$recordId', limit: 5 })
wiredUpcoming({ error, data }) {
     console.log('🔍 recordId =', this.recordId);
    console.log('🔍 Apex returned:', JSON.stringify(data));
    if (data) {
        console.log('Raw upcoming data:', JSON.stringify(data)); // Debug
        this.upcomingActivities = data.map(act => ({
            id: act.id,
            name: act.name,
            time: act.activityTime,        // ← MAP activityTime → time
            assignee: act.assignee,
            type: act.type,
            avatarClass: this.getAvatarClass(act.type),
            pillClass: this.getPillClass(act.type),
            initials: this.getInitials(act.assignee)
        }));
        this.noUpcomingActivities = this.upcomingActivities.length === 0;
    } else if (error) {
        console.error('Error fetching upcoming activities:', error);
        this.noUpcomingActivities = true;
    }
}
    handleSearchChange(event) {
      
        const fieldType = event.target.dataset.field;
        const value = event.target.value.trim();
       
        window.clearTimeout(this.delayTimeout);
        this.delayTimeout = setTimeout(() => {
            if (!value) {
                if (fieldType === 'user') this.userList = [];
                else if (fieldType === 'contact') this.contactList = [];
                else if (fieldType === 'account') this.accountList = [];
                return;
            }
            if (fieldType === 'user') {
                searchUsers({ searchKey: value })
                    .then(result => { this.userList = result; })
                    .catch(() => { this.userList = []; });
            } 
            else if (fieldType === 'contact')     
          {
            console.log('Searching contacts for:', value, 'selectedIcon:', this.selectedIcon);
            if(this.selectedIcon=="standard:contact")
             {   
                searchContacts({ searchKey: value })
                    .then(result => { this.contactList = result; })
                    .catch(() => { this.contactList = []; });
             }
            else if(this.selectedIcon=="standard:lead")
             {
                console.log('Searching leads for:', value);
                searchLeads({ searchKey: value })
                    .then(result => { 
                         console.log('Leads found:', JSON.stringify(result));
                        this.contactList = result;
                       
                     })
                    .catch(() => { this.contactList = []; });
             }     
            } 
            else if (fieldType === 'account') {
                searchAccounts({ searchKey: value })
                    .then(result => { this.accountList = result; })
                    .catch(() => { this.accountList = []; });
            }

        }, 400);
    }
    searchRecords(fieldType, searchKey) {
        if (fieldType === 'user') {
            searchUsers({ searchKey })
                .then(result => { this.userList = result; })
                .catch(() => { this.userList = []; });
        } 
        else if (fieldType === 'contact') {
            searchContacts({ searchKey })
                .then(result => { this.contactList = result; })
                .catch(() => { this.contactList = []; });
        } 
        else if (fieldType === 'account') {
            searchAccounts({ searchKey })
                .then(result => { this.accountList = result; })
                .catch(() => { this.accountList = []; });
        }
    }
        handleSelect(event) 
        {
             const selectedId = event.currentTarget.dataset.id;
               const fieldType = event.currentTarget.dataset.field;
    if (fieldType === 'user') {
    const selectedUser = this.userList.find(u => u.Id === selectedId);

    if (selectedUser) {

        // Add to selectedUsers if not already present
        if (!this.selectedUsers.some(u => u.Id === selectedUser.Id)) {
            this.selectedUsers = [...this.selectedUsers, selectedUser];
        }

        // Set primary owner ONLY once (first user)
        if (!this.selectedUser) {
            this.selectedUser = selectedUser;
        }
        this.userList = [];
        this.searchKeyContact = '';
    }

    
    this.searchKeyUser = '';
    this.userList = this.userList.filter(u => u.Id !== selectedId);
    }
    if (fieldType === 'contact')
         {
        const selectedContact = this.contactList.find(c => c.Id === selectedId);
        if (selectedContact && !this.selectedContacts.some(c => c.Id === selectedId)) {
            this.selectedContacts = [...this.selectedContacts, selectedContact];
            if ( selectedContact.AccountId && !this.selectedAccounts.some(a => a.Id === selectedContact.AccountId)
        ) {
            this.selectedAccounts = [...this.selectedAccounts,
                {
                    Id: selectedContact.AccountId,
                    Name: selectedContact.Account.Name // make sure this exists in query
                }
            ];
        }
        }
        this.contactList = [];
        this.searchKeyContact = '';
    }
    if (fieldType === 'account') {
        const selectedAccount = this.accountList.find(a => a.Id === selectedId);
        if (selectedAccount && !this.selectedAccounts.some(a => a.Id === selectedId)) {
            this.selectedAccounts = [...this.selectedAccounts, selectedAccount];
        }
        this.accountList = [];
        this.searchKeyAccount = '';
    }
    if (fieldType === 'eventuser') {
        const selectedUser = this.userList.find(u => u.Id === selectedId);
        console.log('selectedUser:', JSON.stringify(selectedUser));
        if (selectedUser && !this.selectedUser) {
            this.selectedeveUser = selectedUser; 
        }
        this.userList = [];
        this.searchKeyUser = '';
    }
    if (fieldType === 'eventcontact')
         {
        const selectedContact = this.contactList.find(c => c.Id === selectedId);
        if (selectedContact && !this.selectedeveContacts.some(c => c.Id === selectedId)) {
            this.selectedeveContacts = [...this.selectedeveContacts, selectedContact];
            if (
            selectedContact.AccountId &&
            !this.selectedeveAccounts.some(a => a.Id === selectedContact.AccountId)
        ) {
            this.selectedeveAccounts = [
                ...this.selectedeveAccounts,
                {
                    Id: selectedContact.AccountId,
                    Name: selectedContact.Account.Name // make sure this exists in query
                }
            ];
        }
        }
        console.log('selectedeveContacts after addition:', JSON.stringify(this.selectedeveContacts));
        this.contactList = [];
        this.searchKeyContact = '';
    }
    if (fieldType === 'eventaccount') {
        const selectedAccount = this.accountList.find(a => a.Id === selectedId);
        if (selectedAccount && !this.selectedeveAccounts.some(a => a.Id === selectedId)) {
            this.selectedeveAccounts = [...this.selectedeveAccounts, selectedAccount];
        }
        this.accountList = [];
        this.searchKeyAccount = '';
     }
    }

    handleRemove(event) {
    const removeId = event.detail.name;
    const field = event.target.dataset.field;

    switch (field) {
        case 'user':
            this.selectedUser = null;
            this.selectedUsers = this.selectedUsers.filter(u => u.Id !== removeId);
            break;

        case 'contact':
            this.selectedContacts = this.selectedContacts.filter(
                con => con.Id !== removeId
            );
            break;

        case 'account':
            this.selectedAccounts = this.selectedAccounts.filter(
                acc => acc.Id !== removeId
            );
            break;

        case 'eveUser':
            this.selectedeveUser = null;
            break;

        case 'eventcontact':
            this.selectedeveContacts = this.selectedeveContacts.filter(
                con => con.Id !== removeId
            );
            break;

        case 'eventaccount':
            this.selectedeveAccounts = this.selectedeveAccounts.filter(
                acc => acc.Id !== removeId
            );
            break;
    }
}
   handleAddActivity() {
        console.log('Opening modal...');
        this.activityModal = true;
    }
    // close modal
    closeModal() {
        console.log('Closing modal...');
          console.log('Current status options:', this.statusoptions);
        this.showModal = false;
    }
    // handle input change
    handleTitleChange(event) {
        this.eventTitle = event.target.value;
        console.log('Event title changed to: ' + this.eventTitle);
    }
    handleStatusChange(event) {
        this.status = event.target.value;
        console.log('Event status changed to: ' + this.status);
    }
    handleDateChange(event) {
        this.taskdate = event.target.value;
        console.log('Event date changed to: ' + this.taskdate);
    }
    handlepriorityChange(event) {
        this.priority = event.target.value;
        console.log('Event priority changed to: ' + this.priority);
    }
    // save Task
    handleSave() {
       console.log('Saving new task with title: ' + this.eventTitle);
       const whatId = this.selectedAccounts.length ? this.selectedAccounts[0].Id : null;
    console.log('Selected users for OwnerId', this.selectedUsers);
    console.log('ContactId:', this.selectedContacts);
    console.log('AccountId:', whatId);
        createTask({ Subject: this.eventTitle ,ActivityDate: this.taskdate, Status: this.status, Priority: this.priority, OwnerId: this.selectedUsers.map(u => u.Id), WhoId: this.selectedContacts.map(c => c.Id),
        WhatId: whatId, Description: this.taskdescription })
            .then(result => {
                console.log('Task created successfully: ' + (result)); 
                this.showToast('Success', 'Task created successfully with ID ' + result, 'success');
                this.fetchEvents();
                this.eventTitle = '';
                this.taskdate = null;
                this.status = '';
                this.priority = '';
                this.taskdescription = '';
                this.selectedUsers = [];
                this.selectedUser = null;
                this.selectedContacts = [];
                this.selectedAccounts = [];
                })
            .catch(error => {
                console.error('Error creating task: ', error);
            this.showToast('Error', 'Error creating Task: ' + error.body.message, 'error'); });
         
            this.closeModal();
            
       if(!this.followeventflag) 
       {   
        this.closeActModal();
       }
    }
    showToast(title, message, variant) {
        const evt = new ShowToastEvent({
            title: title,
            message: message,
            variant: variant,
            mode: 'dismissable'
        });
        this.dispatchEvent(evt);
        }
    
renderedCallback() {
    this.applyCustomColors();

    if (this.calendarInitialized) {
        const calendarEl = this.getCalendarEl();
        if (
            calendarEl &&
            typeof window.jQuery === 'function' &&
            !window.jQuery(calendarEl).data('fullCalendar')
        ) {
            console.warn('renderedCallback: calendar div found but not initialized, re-initing...');
            this.fetchEvents();
        } else if (
            calendarEl &&
            typeof window.jQuery === 'function' &&
            window.jQuery(calendarEl).data('fullCalendar') &&
            !this.calendarTitle
        ) {
            this.updateTitle();
        }
        return;
    }

    this.calendarInitialized = true;

    const style = document.createElement('style');
    style.innerHTML = `
        .fc-other-month {
            background-color: #f4f6f9 !important;
        }
        .fc-other-month .fc-day-number {
            color: #9faab5 !important;
        }
    `;
    document.head.appendChild(style);

    Promise.resolve()
        .then(() => loadScript(this, FULL_CALENDAR + '/lib/jquery.min.js'))
        .then(() => loadScript(this, FULL_CALENDAR + '/lib/moment.min.js'))
        .then(() => loadScript(this, FULL_CALENDAR + '/fullcalendar.min.js'))
        .then(() => loadStyle(this, FULL_CALENDAR + '/fullcalendar.min.css'))
        .then(() => loadStyle(this, SLDS + '/styles/salesforce-lightning-design-system.min.css'))
        .then(() => this.fetchEvents())
        .catch(error => {
            console.error('Error loading FullCalendar', error);
        });
}
applyCustomColors() {
    [...this.myCalendars, ...this.otherCalendars].forEach(cal => {
        if (
            cal.colorType === 'custom' &&
            cal.customColor
        ) {
            const box = this.template.querySelector(
                `span[data-id="${cal.Id}"]`
            );
            if (box) {
                box.style.setProperty(
                    '--custom-calendar-color',
                    cal.customColor
                );
            }
        }
    });
}


   fetchEvents() {
        getEvents()
            .then(result => {
                 let eventList = [];
                this.calendarData = result;
                 let eventClass = '';
                 const otherCalColorMap = {};
                        this.otherCalendars.forEach(cal => {
                        if (cal.checked && cal.color) {
                            otherCalColorMap[cal.Id] = cal.color;
                             }
                        });
                // Map result into FullCalendar format
                if(result.events)
                    { 

                 result.events.forEach(ev => {
    if (!ev) return;
    const now = new Date();
    // Strip time — compare date only so today is never overdue
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (ev.Status__c != null && ev.Status__c === 'Cancel') 
    {
        eventClass = 'cancelled-event';
    }
    else if (ev.EndDateTime && new Date(ev.EndDateTime) < todayStart) {
        eventClass = 'overdue-event';
    }
    else {
        eventClass = '';
    }

                    if(this.recordId!=null)
                    { 
                            if(ev.WhoId===this.recordId && ev.WhoId!=null) 
{ 
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const evClass = (ev.Status__c != null && ev.Status__c === 'Cancel')
    ? 'cancelled-event'
    : (ev.EndDateTime && new Date(ev.EndDateTime) < todayStart ? 'overdue-event' : '');
    eventList.push({
        id: ev.Id,
        title: this.getEventTitle(ev.Subject, ev.WhoName, false),
        start: moment.utc(ev.StartDateTime).add('hours','5').add('minutes', '30').format('YYYY-MM-DD[T]HH:mm:ss[Z]'),
        end: moment.utc(ev.EndDateTime).add('hours','5').add('minutes', '30').format('YYYY-MM-DD[T]HH:mm:ss[Z]'),
        color: '#e04bc9ff',   
        activityType: 'EVENT',
        Location: ev.Location,
        isPrivate: false,
        allDay: ev.allDay,
        className: [evClass]
    });
}
else if(ev.WhatId!=null && ev.WhatId===this.recordId)
{
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const evClass = (ev.Status__c != null && ev.Status__c === 'Cancel')
    ? 'cancelled-event'
    : (ev.EndDateTime && new Date(ev.EndDateTime) < todayStart ? 'overdue-event' : '');
    eventList.push({
        id: ev.Id,
        title: this.getEventTitle(ev.Subject, ev.WhoName, false),
        start: moment.utc(ev.StartDateTime).add('hours','5').add('minutes', '30').format('YYYY-MM-DD[T]HH:mm:ss[Z]'),
        end: moment.utc(ev.EndDateTime).add('hours','5').add('minutes', '30').format('YYYY-MM-DD[T]HH:mm:ss[Z]'),
        color: '#e04bc9ff',
        activityType: 'EVENT',  
        Location: ev.Location,
        isPrivate: false,
        allDay: ev.allDay,
        className: [evClass]
    });
}
                           
            }
            else {
                if(this.Mycalevents && ev.OwnerId === this.currentUserId)
                { 
               
                 eventList.push({
    id: ev.Id,
    ownerId: ev.OwnerId,
    title: this.getEventTitle(ev.Subject, ev.WhoName, false),
    start: moment.utc(ev.StartDateTime).add('hours','5').add('minutes', '30').format('YYYY-MM-DD[T]HH:mm:ss[Z]'),
    end: moment.utc(ev.EndDateTime).add('hours','5').add('minutes', '30').format('YYYY-MM-DD[T]HH:mm:ss[Z]'),
    color: this.getEventColor(ev.Subject, this.EventColor, 'EVENT'),
    activityType: 'EVENT',
    Location: ev.Location,
      isPrivate: false,
      allDay: ev.allDay,
    className: [eventClass]
});
            }
                else if (this.selectedOtherCalendarUserIds.includes(ev.OwnerId))
                    {
                         const userColor = otherCalColorMap[ev.OwnerId];

    // ❗ only add if color is active
                       if (!userColor) {
                             return;
                        }
                         eventList.push({
                    id: ev.Id,
                    ownerId: ev.OwnerId,
                    title: this.getEventTitle(ev.Subject, ev.WhoName, ev.IsPrivate),
                    start: moment.utc(ev.StartDateTime).add('hours','5').add('minutes', '30').format('YYYY-MM-DD[T]HH:mm:ss[Z]'),
                    end: moment.utc(ev.EndDateTime).add('hours','5').add('minutes', '30').format('YYYY-MM-DD[T]HH:mm:ss[Z]'),
                    color: userColor, 
                    activityType: 'EVENT',
                    Location: ev.Location,
                    className: [eventClass],
                    isPrivate: ev.IsPrivate,
                    allDay: ev.allDay,
                    ShowAs: ev.ShowAs
                });
              } 
            }
            });
        
            }
            if(result.tasks)
            { 
               result.tasks.forEach(ts => {
                if(this.recordId!=null)
                    { 
                       
                            

                        if(ts.WhoId===this.recordId && ts.WhoId!=null) 
{
    const tsNow = new Date();
    const tsTodayStart = new Date(tsNow.getFullYear(), tsNow.getMonth(), tsNow.getDate());
    eventList.push({
        id: ts.Id,
        title: this.getEventTitle(ts.Subject, ts.WhoName),
        start: ts.ActivityDate,
        activityType: 'TASK',
        isPrivate: false,
        color: '#206836ff',
        className: (() => {
            if (!ts.ActivityDate) return [];
            const [y, m, d] = ts.ActivityDate.split('-').map(Number);
            return new Date(y, m - 1, d) < tsTodayStart ? ['overdue-event'] : [];
        })()
    });
}

else if(ts.WhatId!=null && ts.WhatId===this.recordId)
{
    const tsNow = new Date();
    const tsTodayStart = new Date(tsNow.getFullYear(), tsNow.getMonth(), tsNow.getDate());
    eventList.push({
        id: ts.Id,
        title: this.getEventTitle(ts.Subject, ts.WhoName, false),
        start: ts.ActivityDate,
        activityType: 'TASK',
        color: '#206836ff',
        isPrivate: false,
        className: (() => {
            if (!ts.ActivityDate) return [];
            const [y, m, d] = ts.ActivityDate.split('-').map(Number);
            return new Date(y, m - 1, d) < tsTodayStart ? ['overdue-event'] : [];
        })()
    });
}

                        }
            
                  else {
                        if ((this.MycalTasks && ts.OwnerId === this.currentUserId) )
                         {        
                        
                            eventList.push({
    id: ts.Id,
    ownerId: ts.OwnerId,
    title: this.getEventTitle(ts.Subject, ts.WhoName, false),
    start: ts.ActivityDate,  
    activityType: 'TASK',
    isPrivate: false,
    color: this.TaskColor,
    className: (() => {
        if (!ts.ActivityDate) return [];
        const [y, m, d] = ts.ActivityDate.split('-').map(Number);
        const taskDate = new Date(y, m - 1, d);
        const _now = new Date(); // ✅ self-contained, no scope dependency
        const tsTodayStart = new Date(_now.getFullYear(), _now.getMonth(), _now.getDate());
        return taskDate < tsTodayStart ? ['overdue-event'] : [];
    })()
});
                    }
            }
            });
        }
          
             //    this.eventsdisplay = eventList;
                 // 🔥 MULTI OBJECT SUPPORT
         if (this.recordId) {
        this.allEvents = eventList; // store master copy
this.eventsdisplay = this.applyFilters(eventList);
this.initializeCalendar();
this.updateTitle();
this.checkCurrentMonthHasEvents();
return;
    }
     const objectPromises = this.myCalendars
    .filter(cal => cal.moreObject && cal.checked)
    .map(cal => {

        return getObjectRecords({
            objectApiName: cal.objectApiName,
            startFieldApi: cal.startFieldApi,
            displayFieldApi: cal.displayFieldApi
        }).then(result => {
            

            return result.map(rec => ({
                id: rec.Id,
                ownerId: this.currentUserId,
                title: rec.title || '(No Name)',

                start: moment.utc(rec.start)
                    .format('YYYY-MM-DD[T]HH:mm:ss[Z]'),

                end: moment.utc(rec.start)
                    .add(1, 'hour')
                    .format('YYYY-MM-DD[T]HH:mm:ss[Z]'),

                allDay: false,
                activityType: cal.objectApiName,
                color: cal.color,  // You can customize per object
                isPrivate: false,
                className: [],
                Location: ''
            }));
        });

    });


           /*     this.loadData()
    .then(otherEvents => {
   
       
        this.eventsdisplay = [
    ...this.eventsdisplay,
    ...otherEvents
];
     
        this.initializeCalendar();   // 🔥 ONLY call here
    })
    .catch(error => {
        console.error('Error fetching other Objects events:', error);
    }); */
    Promise.all(objectPromises)
    .then(allResults => {

        const allObjectEvents = allResults.flat();

        const combined = [...eventList, ...allObjectEvents];
this.allEvents = combined;
this.eventsdisplay = this.applyFilters(combined);
this.initializeCalendar();
this.updateTitle();
this.checkCurrentMonthHasEvents();

    })
    .catch(error => {
        console.error('Error fetching object calendars:', error);
    });


            
            })
            .catch(error => {
                console.error('Error fetching events:', error);
            }); 
        
    }
    applyFilters(events) {
    let filtered = events || [];
    if (this.filterKeyword) {
        const kw = this.filterKeyword.toLowerCase();
        filtered = filtered.filter(ev =>
            (ev.title || '').toLowerCase().includes(kw)
        );
    }
    if (this.filterType) {
        filtered = filtered.filter(ev => ev.activityType === this.filterType);
    }
    return filtered;
}

handleFilterKeywordChange(event) {
    this.filterKeyword = event.target.value;
    this.eventsdisplay = this.applyFilters(this.allEvents);
    const calendarEl = this.getCalendarEl();
    if (calendarEl && window.jQuery(calendarEl).data('fullCalendar')) {
        window.jQuery(calendarEl).fullCalendar('removeEvents');
        window.jQuery(calendarEl).fullCalendar('addEventSource', this.eventsdisplay);
        window.jQuery(calendarEl).fullCalendar('rerenderEvents');
    }
}

handleFilterTypeChange(event) {
    this.filterType = event.target.value;
    this.eventsdisplay = this.applyFilters(this.allEvents);
    const calendarEl = this.getCalendarEl();
    if (calendarEl && window.jQuery(calendarEl).data('fullCalendar')) {
        window.jQuery(calendarEl).fullCalendar('removeEvents');
        window.jQuery(calendarEl).fullCalendar('addEventSource', this.eventsdisplay);
        window.jQuery(calendarEl).fullCalendar('rerenderEvents');
    }
}

clearFilters() {
    this.filterKeyword = '';
    this.filterType = '';
    this.eventsdisplay = this.allEvents || [];
    const calendarEl = this.getCalendarEl();
    if (calendarEl && window.jQuery(calendarEl).data('fullCalendar')) {
        window.jQuery(calendarEl).fullCalendar('removeEvents');
        window.jQuery(calendarEl).fullCalendar('addEventSource', this.eventsdisplay);
        window.jQuery(calendarEl).fullCalendar('rerenderEvents');
    }
}


    getEventTitle(subject, whoName, isPrivate) {
    let title = subject || 'No Title';
    if(isPrivate) {
        title ='Busy';
    }
    else if (whoName) {
        title += ' | ' + whoName;
    }

    return title;
}
getEventColor(subject, defaultColor, activityType) {
    if (!subject || activityType === 'TASK') return defaultColor;
    const s = subject.toLowerCase();
    if (s === 'call')        return '#378ADD';
    if (s === 'meeting')     return '#1D9E75';
    if (s === 'email')       return '#F5A623';
    if (s === 'send letter') return '#9B59B6';
    if (s === 'send quote')  return '#E67E22';
    if (s === 'other')       return '#888780';
    return defaultColor;
}

get todayAgenda() {
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const todayStr = `${yyyy}-${mm}-${dd}`;

    return (this.allEvents || [])
        .filter(ev => {
            const start = ev.start ? String(ev.start).substring(0, 10) : '';
            return start === todayStr;
        })
        .sort((a, b) => new Date(a.start) - new Date(b.start))
        .map(ev => ({
            id: ev.id,
            title: ev.title || 'No Title',
            time: ev.start && String(ev.start).includes('T')
                ? new Date(ev.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : 'All day',
            type: ev.activityType,
            pillClass: ev.activityType === 'TASK' ? 'agenda-pill-task' : 'agenda-pill-event'
        }));
}

get hasAgendaItems() {
    return this.todayAgenda.length > 0;
}

get filterTypeOptions() {
    return [
        { label: 'All', value: '' },
        { label: 'Events', value: 'EVENT' },
        { label: 'Tasks', value: 'TASK' }
    ];
}

    initializeCalendar() {
    if (typeof window.jQuery !== 'function') {
        console.warn('jQuery not ready, retrying in 300ms...');
        setTimeout(() => this.initializeCalendar(), 300);
        return;
    }

    const self = this;
    console.log('Execution in initializeCalendar');

    const attemptInit = (retryCount) => {
        const calendarEl = this.getCalendarEl();

        if (!calendarEl) {
            if (retryCount < 10) {
                console.warn(`Calendar DOM not found, retry ${retryCount + 1}/10...`);
                setTimeout(() => attemptInit(retryCount + 1), 300);
            } else {
                console.error('Calendar DOM not found after 10 retries.');
            }
            return;
        }

        Promise.resolve().then(() => {

        const existingDate = window.jQuery(calendarEl).data('fullCalendar')
            ? window.jQuery(calendarEl).fullCalendar('getDate')
            : null;

        if (window.jQuery(calendarEl).data('fullCalendar')) {
            window.jQuery(calendarEl).fullCalendar('destroy');
        }

window.jQuery(calendarEl).fullCalendar({
          header: false,
       
      //  timezone : 'UTC',
        defaultView: 'month',
        editable: true,
        events:this.eventsdisplay, 
        selectable: true,           
    selectMirror: true,
    nowIndicator: true,
    selectHelper: true,
    eventTimeFormat: 'h:mm A',
    eventDisplay: 'block',
   height: this.recordId ? 600 : 850,
aspectRatio: this.recordId ? 1.8 : 1.35,
    eventLimit: 3,
    showNonCurrentDates: true,
    
     eventClick: function (event, jsEvent) {
    // remove existing popover
    $('.fc-event-popover').remove();
    // 🔑 store clicked event on LWC
    self.eventData = event;
     const eventSubject = event.title.split('|')[0].trim();
      const isOwner = event.ownerId === self.currentUserId;
      
      console.log(' currentSUerId:', self.currentUserId, ' Event OwnerId:', event.ownerId, ' isOwner:', isOwner);

    // 🔹 Conditionally build Edit / Delete buttons
    const actionButtonsHtml = isOwner ? `
        <div>
            <button class="fc-btn-edit" style="
                padding:4px 10px;
                margin-right:6px;
                border:1px solid #d8dde6;
                background:#fff;
                border-radius:4px;
                cursor:pointer;
            ">Edit</button>

            <button class="fc-btn-delete" style="
                padding:4px 10px;
                border:1px solid #c23934;
                background:#fff;
                color:#c23934;
                border-radius:4px;
                cursor:pointer;
            ">Delete</button>
        </div>
    ` : '';
 
    let popoverHtml = '';
    if(event.isPrivate == false)
    {
        popoverHtml = `
  
<div class="fc-event-popover">
    <!-- Header -->
    <div style="
        display:flex;
        align-items:center;
        justify-content:space-between;
        border-bottom:1px solid #d8dde6;
        padding-bottom:8px;
        margin-bottom:8px;
    ">
       <div style="display:flex; align-items:center; gap:6px;">
    <span
        class="fc-title-link"
        data-recordid="${event.id}"
        style="
            font-size:16px;
            cursor:pointer;
            display:flex;
            align-items:center;
            gap:6px;
            color:#0176d3;
        "
    >
        <span style="font-size:18px;">📅</span>

        <span style="
            font-size:16px;
            font-weight:600;
            text-decoration: underline;
        ">
            ${eventSubject}
        </span>
    </span>
</div>

        <span class="fc-popover-close" style="
            cursor:pointer;
            font-size:16px;
            color:#54698d;
        ">✕</span>
    </div>

    <!-- Body -->
    <div style="font-size:13px;">
        <div style="display:flex; margin-bottom:6px;">
            <div style="width:70px; color:#54698d;">Location</div>
            <div>${event.Location || ''}</div>
        </div>

        <div style="display:flex; margin-bottom:6px;">
            <div style="width:70px; color:#54698d;">Start</div>
            <div>${event.start.format('DD/MM/YYYY, h:mm a')}</div>
        </div>

        <div style="display:flex;">
            <div style="width:70px; color:#54698d;">End</div>
            <div>${event.end ? event.end.format('DD/MM/YYYY, h:mm a') : ''}</div>
        </div>
    </div>

    <!-- Footer -->
    <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        margin-top:12px;
        border-top:1px solid #d8dde6;
        padding-top:8px;
    ">
       <a class="fc-more-details"
   data-recordid="${event.id}"
   style="color:#0176d3; cursor:pointer;">
   More Details
</a> 
 ${actionButtonsHtml}
    </div>
 
</div>

`;
    }else
    {
        console.log('Private event - hiding details');
        popoverHtml = '' ; 
    
    }

    $('body').append(popoverHtml);

    // ✅ bind using LWC context
    if(isOwner)
    { 
    $('.fc-btn-edit').on('click', () => {
        self.handleEdit();
        $popover.remove();

    });

    $('.fc-btn-delete').on('click', () => {
        self.handleDelete();
        $popover.remove();
    });
 }

    $('.fc-popover-close').on('click', () => {
    $popover.remove();
   });
   $('.fc-more-details').on('click', function () {
    const recordId = $(this).data('recordid');
    if (recordId) {
        self.navigateToRecord(recordId);
    }
    $('.fc-event-popover').remove(); // optional: auto-close
});
$('.fc-title-link').on('click', function () {
    const recordId = $(this).data('recordid');
    if (recordId) {
        self.navigateToRecord(recordId);
    }
    $('.fc-event-popover').remove(); // optional auto-close
});


   const $popover = $('.fc-event-popover');
const eventOffset = $(jsEvent.currentTarget).offset();

$popover.css({
    position: 'absolute',
    top: eventOffset.top + $(jsEvent.currentTarget).height() + 6,
    left: eventOffset.left,
    zIndex: 10000,

    // 🔒 Salesforce-like forced styles
    backgroundColor: '#ffffff',
    border: '1px solid #d8dde6',
    borderRadius: '6px',
    boxShadow: '0 6px 16px rgba(0, 0, 0, 0.25)',
    padding: '12px',
    minWidth: '320px',
    fontFamily: 'Salesforce Sans, Arial, sans-serif'
    });


    // auto-close when mouse leaves
    let closeTimer;
    $popover.on('mouseenter', () => clearTimeout(closeTimer));
    $popover.on('mouseleave', () => {
        closeTimer = setTimeout(() => $popover.remove(), 400);
        $popover.on('click', 'button, a', () => {
        $popover.remove();
    });
    
     });
    },
     viewRender: function(view) {
    const calendarEl = self.template.querySelector('.calendar');
    const fcDate = window.jQuery(calendarEl).fullCalendar('getDate');
    self.currentDate = new Date(fcDate.year(),fcDate.month(),1);
    self.selectedyear = String(fcDate.year());
    },
    
    eventRender: function (event, element) {
    const isCompact = self.recordId;
    console.log('Applying styles for event:', event.title, 'isCompact:', isCompact);

    element.css({   
        'min-height': isCompact ? '18px' : '28px',
        'line-height': isCompact ? '18px' : '26px',
        'padding-top': isCompact ? '2px' : '4px',
        'padding-bottom': isCompact ? '2px' : '4px',
        'font-size': isCompact ? '11px' : '13px'
    });
    // keep your existing cancelled logic untouched
    if (event.className && event.className.includes('cancelled-event')) {
        element.css({
            'text-decoration': 'line-through',
            'color': '#c62828',
            'font-weight': '600',
            'background-color': '#e0e0e0',
            'border-color': '#bdbdbd',
            'opacity': '1'
        });
    }
    // overdue: same color, just faded
    if (event.className && event.className.includes('overdue-event')) {
        element.css({
            'opacity': '0.4'
        });
    }

    // ⏱ Duration display
    if (event.start && event.end && event.activityType === 'EVENT' && !event.allDay) {
        const diffMs  = event.end - event.start;
        const diffMin = Math.round(diffMs / 60000);
        let durationLabel = '';
        if (diffMin < 60) {
            durationLabel = diffMin + 'm';
        } else {
            const h = Math.floor(diffMin / 60);
            const m = diffMin % 60;
            durationLabel = m > 0 ? h + 'h ' + m + 'm' : h + 'h';
        }
        if (durationLabel) {
            element.find('.fc-title').append(
                ' <span style="font-size:10px; opacity:0.8; font-weight:400;">(' + durationLabel + ')</span>'
            );
        }
    }
  },

    eventAfterRender: function (event, element) {
                // self is accessible here ✅
                console.log(' event.isPrivate:', event.isPrivate);
                if(!event.isPrivate)
                {   
                element.off('dblclick');
                element.on('dblclick', function (e) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (event.id) {
                        self.navigateToRecord(event.id);
                        $popover.remove();
                    }
                });
            }
        },
        eventDrop: function(event, delta, revertFunc) {
            self.handleEventDrop(event, delta, revertFunc);
        },
    // when user clicks on a day


    dayClick: (date, jsEvent, view) => {
    const localDateStr = date.format('YYYY-MM-DD');
    this.taskdate = localDateStr;

    // Use current local time rounded to next hour as default start
    const now = new Date();
    const defaultHour = now.getHours() + 1; // next hour in local time
    const hh  = String(defaultHour < 24 ? defaultHour : 0).padStart(2, '0');
    const hh2 = String(defaultHour + 1 < 24 ? defaultHour + 1 : 1).padStart(2, '0');

    // Store as plain local ISO strings — no Z, no UTC conversion
    const startLocal = localDateStr + 'T' + hh  + ':00';
    const endLocal   = localDateStr + 'T' + hh2 + ':00';

    Promise.resolve().then(() => {
        setTimeout(() => {
            this.selectedDate   = localDateStr;
            this.eventStartDate = startLocal;   // e.g. "2026-04-28T14:00" — local, no Z
            this.eventEndDate   = endLocal;     // e.g. "2026-04-28T15:00" — local, no Z
            this.activityModal  = true;
        }, 0);
    });
}

      });
        if (existingDate) {
                window.jQuery(calendarEl).fullCalendar('gotoDate', existingDate);
            }
            this.updateTitle();
    });
};
 attemptInit(0);
}
navigateToRecord(recordId) {
    this[NavigationMixin.Navigate]({
        type: 'standard__recordPage',
        attributes: {
            recordId: recordId,
            actionName: 'view'
        }
    });
}
async handleActTypeChange(event) {
    this.selectedActivityType = event.target.value;
    if (this.selectedActivityType === 'Event') {
        this.showModal = false;
         if (this.recordId) {
            try {
                
                const result = await getRecordDetails({ pageId: this.recordId });   // ⬅️ WAIT
                if (result.recordType === 'Contact') {
                    if (!this.selectedeveContacts.some(c => c.Id === result.recordId)) {
                        this.selectedeveContacts = [
                            ...this.selectedeveContacts,
                            { Id: result.recordId, Name: result.Name }
                            
                        ];
                      
                    }
                } else if (result.recordType === 'Account') {
                    if (!this.selectedeveAccounts.some(a => a.Id === result.recordId)) {
                        this.selectedeveAccounts = [
                            ...this.selectedeveAccounts,
                            { Id: result.recordId, Name: result.Name }
                        ];
                    }
                }
               
            } catch (error) {
                console.error("Error fetching record:", error);
            }
        }
       
        // ✅ OPEN EVENT MODAL ONLY AFTER DATA IS READY
        this.eventModal = true;
    }
    else if (this.selectedActivityType === 'Task') {
        this.eventModal=false;
        if (this.recordId) {
            try {
                
                const result = await getRecordDetails({ pageId: this.recordId });   // ⬅️ WAIT
                console.log('handleSave');
                if (result.recordType === 'Contact') {
                    if (!this.selectedContacts.some(c => c.Id === result.recordId)) {
                        this.selectedContacts = [
                            ...this.selectedContacts,
                            { Id: result.recordId, Name: result.Name }
                            
                        ];
                    }
                } else if (result.recordType === 'Account') {
                    if (!this.selectedAccounts.some(a => a.Id === result.recordId)) {
                        this.selectedAccounts = [
                            ...this.selectedAccounts,
                            { Id: result.recordId, Name: result.Name }
                        ];
                    }
                }
               
            } catch (error) {
                console.error("Error fetching record:", error);
            }
        }
        this.showModal = true;
    }
  
}
handleDateClick(info) {
    console.log('Date clicked:', info.dateStr);
     Promise.resolve().then(() => {
        this.selectedDate = info.dateStr;
        this.activityModal = true;
    });
   
}
closeActModal(event)
{
    this.activityModal=false;
}
followEvent(event) 
{
    this.followeventflag=true;
    this.handleSave();
     if (this.eventTitle) {
        this.eventSub = this.eventTitle;
        console.log('Event subject set from followEvent: ' + this.eventSub);
    }
    this.eventModal = true;
    console.log('task title: '+this.eventTitle);
    
    this.selectedeveUser = this.selectedUser;
    this.selectedeveAccounts = this.selectedAccounts;
    this.selectedeveContacts = this.selectedContacts;
   
}
handleEventmodal() {
    console.log('Opening Event modal...');
    this.eventModal = true;
}
closeEventModal() {
    console.log('Closing Event modal...');
    this.eventModal = false;
    this.isAllDayEvent = false;  
    this.isReminderSet = false;
    this.reminderMinutes = 30;
    this.eventSub = '';
    this.EventLoc = '';
    this.eventdescription = '';
    this.eventStartDate = '';
    this.eventEndDate = '';
    this.selectedeveUser = null;
    this.selectedeveContacts = [];
    this.selectedeveAccounts = [];
}


handleStartChange(event) {
    const val = event.target.value; // "2026-04-28T14:00" — local, no Z
    this.eventStartDate = val || ''; // keep as-is, no UTC conversion
}

handleEndChange(event) {
    const val = event.target.value; // "2026-04-28T15:00" — local, no Z
    this.eventEndDate = val || ''; // keep as-is, no UTC conversion
}

handleAllDayStartDateChange(event) {
    const d = event.target.value; // "2026-04-27"
    // Store as start of day in UTC for IST: IST midnight = UTC 18:30 prev day
    // Simplest correct approach: store as date-only, let Apex handle it
    this.eventStartDate = d ? d + 'T00:00:00.000Z' : '';
    // ⚠️ If your Apex stores this as-is, the day will be correct for all-day events
    // because Salesforce treats IsAllDayEvent dates as date-only
}

handleAllDayEndDateChange(event) {
    const d = event.target.value;
    this.eventEndDate = d ? d + 'T23:59:59.000Z' : '';
}
get allDayStartDateValue() {
    return this.eventStartDate ? this.eventStartDate.substring(0, 10) : '';
}
get allDayEndDateValue() {
    return this.eventEndDate ? this.eventEndDate.substring(0, 10) : '';
}
async handleEventSave() {
    
       console.log('Saving new Event with title: ' + this.eventSub);
       const ownerId = this.selectedeveUser ? this.selectedeveUser.Id : null;
        const whatId = this.selectedeveAccounts.length ? this.selectedeveAccounts[0].Id : null;
       try {
            const hasOverlap = !this.ignoreoverlap ?await checkOverlapEvent({
                startDT: this.eventStartDate,
                endDT: this.eventEndDate,
                ownerId: ownerId
            }) : false;
            if (hasOverlap) {
                this.popupMessage = '⚠️ Another event already exists during this time slot. Do you want to continue anyway?';
                this.showPopup = true;
                return; // stop until user responds
            }

 

const reminderDT = this.isReminderSet && this.eventStartDate
    ? new Date(new Date(this.eventStartDate).getTime() - this.reminderMinutes * 60000).toISOString()
    : null;

const savePromise = this.isRecurring
    ? createRecurringEvents({
        Subject: this.eventSub, OwnerId: ownerId,
        WhoId: this.selectedeveContacts.map(c => c.Id), WhatId: whatId,
        Location: this.EventLoc, StartDateTime: this.eventStartDate,
        EndDateTime: this.eventEndDate, Description: this.eventdescription,
        IsAllDayEvent: this.isAllDayEvent, IsReminderSet: this.isReminderSet,
        ReminderDateTime: reminderDT,
        RecurrenceType: this.recurrenceType, RecurrenceCount: this.recurrenceCount
      })
    : createEvent({
        Subject: this.eventSub, OwnerId: ownerId,
        WhoId: this.selectedeveContacts.map(c => c.Id), WhatId: whatId,
        Location: this.EventLoc, StartDateTime: this.eventStartDate,
        EndDateTime: this.eventEndDate, Description: this.eventdescription,
        IsAllDayEvent: this.isAllDayEvent, IsReminderSet: this.isReminderSet,
        ReminderDateTime: reminderDT
      });

await savePromise
    .then(result => {
        const msg = this.isRecurring
            ? `${this.recurrenceCount} recurring events created successfully`
            : 'Event created successfully with ID ' + result;
        this.showToast('Success', msg, 'success');
        this.closeEventModal();
        this.ignoreoverlap = false;
        this.closeActModal();
        this.fetchEvents();
    })
            .catch(error => {
                console.error('Error creating event: ', error);
            this.showToast('Error', 'Error creating event: ' + error.body.message, 'error'); })           
        } catch (error) {
            this.dispatchEvent(new ShowToastEvent({
                title: 'Error',
                message: error.body?.message || 'Error checking overlap',
                variant: 'error'
            }));
        }
    }
    handleSubjectChange(event)
    {
        this.eventSub = event.target.value;
        console.log('Event subject changed to: ' + this.eventSub);    
    }
    updatedlocation(event)
    {
        this.EventLoc = event.target.value;
    }
    // pop up modal methods
    handlepopcancel()
    {
        this.showPopup = false;
        this.eventModal = false; 
    }
    handleObjclose()
    {
        this.newCalendar = false;
    }
     handleContinue()
    {
        this.showPopup = false;
        this.ignoreoverlap=true;
    }
    handleEventClick(calEvent, jsEvent, view) 
    {
    const eventId = calEvent.id;
    this.eventData = {
        id: calEvent.id,
        subject: calEvent.title,
        start: calEvent.start,
        end: calEvent.end
    };
    // Anchor popup near clicked event
    this.popoverX = jsEvent.pageX + 10;
    this.popoverY = jsEvent.pageY + 10;
    this.showPopover = true;
    // Apply inline style to the popover element after it renders (avoid template style binding)
    Promise.resolve().then(() => {
        // Defer to next tick so the element exists in DOM
        setTimeout(() => {
            const pop = this.template.querySelector('.event-popover');
            if (pop && this.popoverX && this.popoverY) {
                pop.style.position = 'absolute';
                pop.style.top = `${this.popoverY}px`;
                pop.style.left = `${this.popoverX}px`;
                pop.style.zIndex = '1000';
            }
        }, 0);
    });
    // Auto close after mouse leaves
    this.startAutoClose();
    }
     startHideTimer() 
     {
        this.hideTimer = setTimeout(() => {
            this.showPopover = false;
        }, 800); // auto-hide after 0.8 sec
    }
    cancelHideTimer() {
        clearTimeout(this.hideTimer);
    }
   get popoverStyle() {
    if (!this.popoverX || !this.popoverY) {
        return '';
    }
    return `position:absolute; top:${this.popoverY}px; left:${this.popoverX}px; z-index:1000;`;
 }
   handleEdit() {
        this[NavigationMixin.Navigate]({
            type: 'standard__recordPage',
            attributes: {
                recordId: this.eventData.id,
                actionName: 'edit'
            }
        });
        this.showPopover = false;
    }
   toggleMenu() {
        this.isMenuOpen = !this.isMenuOpen;
    } 

    conts() {
        this.selectedIcon = "standard:contact";
        this.isMenuOpen = false;
    }

    leads() {
        this.selectedIcon = "standard:lead";
        this.isMenuOpen = false;
    }
    handleDescriptionChange(event) {
        if(event.dataset.type==='event')
        {
            this.eventdescription = event.target.value;
        }
        else if(event.dataset.type==='task')
        this.taskdescription = event.target.value;
    
    }  
    get miniCalendar() {
        return !this.isRecordPage;
    }
    get monthLabel() {
        return this.currentDate
            .toLocaleString('default', { month: 'long' })
            .toUpperCase();
    }
    get year() {
        return this.currentDate.getFullYear();
    }
    get yearOptions() {
        const years = [];
        for (let y = this.year - 10; y <= this.year + 100; y++) {
            years.push({ label: y.toString(), value: y.toString() });
        }
        return years;
    }
    get calendarDays() {
        const days = [];
        const year = this.year;
        const month = this.currentDate.getMonth();
        const firstDayIndex = new Date(year, month, 1).getDay();
        const lastDate = new Date(year, month + 1, 0).getDate();
        const prevLastDate = new Date(year, month, 0).getDate();
        // Previous month days
        for (let i = firstDayIndex - 1; i >= 0; i--) {
            const date = new Date(year, month - 1, prevLastDate - i);
            days.push({
                key: `p-${i}`,
                label: prevLastDate - i,
               fullDate: this.formatDate(date),
                class: 'day muted'
            });
        }
        // Current month days
        for (let d = 1; d <= lastDate; d++) {
            const date = new Date(year, month, d);
              const isToday = this.isToday(date);
            days.push({
                key: d,
                label: d,
               fullDate: this.formatDate(date),
                class: `day ${isToday ? 'today' : ''}`
            });
        }
        // Next month days (to fill grid)
        let nextDays = 1;
        while (days.length % 7 !== 0) {
            const date = new Date(year, month + 1, nextDays++);
            days.push({
                key: `n-${days.length}`,
                label: days.length % 7,
               fullDate: this.formatDate(date),
                class: 'day muted'
            }); 
        }
        return days;
    }
    formatDate(date) {
        const y = date.getFullYear();
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const d = String(date.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    prevMonth() {
        this.currentDate = new Date(
            this.currentDate.setMonth(this.currentDate.getMonth() - 1)
        );
        this.selectedyear=String(this.currentDate.getFullYear());
        
    }
    nextMonth() {
        this.currentDate = new Date(
            this.currentDate.setMonth(this.currentDate.getMonth() + 1)
        );
         this.selectedyear=String(this.currentDate.getFullYear());
    }
    changeYear(event) {
        const newYear = parseInt(event.detail.value, 10);
        this.selectedyear=event.detail.value;
        this.currentDate = new Date(
            newYear,
            this.currentDate.getMonth(),
            1
        );
    }
    isToday(date) {
    const today = new Date();
    return (
        date.getFullYear() === today.getFullYear() &&
        date.getMonth() === today.getMonth() &&
        date.getDate() === today.getDate()
    );
 }
   handlefullcalnavigate(event) {
    const selectedDate = event.currentTarget.dataset.date;
    if (!selectedDate) return;

    const calendarEl = this.template.querySelector('.calendar');

    window.jQuery(calendarEl).fullCalendar(
        'gotoDate',
        moment(selectedDate)
    );
    // Optional: highlight selection
    this.minidate = selectedDate;
    this.updateTitle();
}
get colorBoxClass() {
    return (this.cal ? this.cal.colorClass : '') + ' color-box';
}
toggleCalMenu(event) {
    const calId = event.currentTarget.dataset.id;
      event.stopPropagation(); 
      this.isMyEvents= calId === 'MY_EVENTS' ? this.Mycalevents : !this.Mycalevents;
    this.myCalendars = this.myCalendars.map(cal => ({
        ...cal,
        showMenu: cal.Id === calId ? !cal.showMenu : false
    }));
}

selectColor(event) {
    const calId = event.currentTarget.dataset.id;
    const color = event.currentTarget.dataset.color; // pink, green, blue...
     if (calId === 'MY_EVENTS') {
        this.EventColor = color;
        this.Mycalevents = true;
    } else if (calId === 'MY_TASKS') {
        this.TaskColor = color;
        this.MycalTasks = true; 
    }

    this.myCalendars = this.myCalendars.map(cal => {
        if (cal.Id === calId) {
            return {
                ...cal,
                colorBoxClass: `color-box ${color}`, 
                color: color,                         // store selected color
                colorType: 'standard',
                standardColor: color,
                checked: true,
                showMenu: false
            };
        }

        return cal;
    });
      this.otherCalendars = this.otherCalendars.map(cal => {
        if (cal.Id === calId) {
            return {
                ...cal,
                color: color,                         // store selected color
                colorBoxClass: `color-box ${color}`,
                colorType: 'standard',
                standardColor: color,
                checked: true,
                showMenu: false
            };
        }
        return cal;
    });
    this.saveCalendarState();
    this.fetchEvents();
    this.updateTitle();
}
getCalendars() {
    return this.myCalendars.map(cal => ({
        ...cal,
        colorBoxClass: cal.showColor
            ? `color-box ${cal.originalColor}`
            : 'color-box'
    }));
}
toggleCalendar(event) {
    const calId = event.target.dataset.id;

    this.myCalendars = this.myCalendars.map(cal =>
        cal.Id === calId
            ? { ...cal, checked: event.target.checked }
            : cal
    );
 }
 clearColor(event) {
    const calId = event.target.dataset.id;

    this.myCalendars = this.myCalendars.map(cal => {
        if (cal.Id === calId) {

            // determine color based on calendar
            let colorClass;
              const isActive = cal.colorBoxClass !== 'color-box';

             let restoredClass = 'color-box';
        if (!isActive) {
            if (cal.colorType === 'custom' && cal.customColor) {
                restoredClass = 'color-box custom-color';
            } else {
                restoredClass = `color-box ${cal.standardColor}`;
            }
        }

        // flags
        if (cal.Id === 'MY_EVENTS') {
            this.Mycalevents = !isActive;
        }
        if (cal.Id === 'MY_TASKS') {
            this.MycalTasks = !isActive;
        }

        return {
                ...cal,
                colorBoxClass: restoredClass,
                checked: !isActive
                
            };
        }
        return cal;
    });
     this.otherCalendars = this.otherCalendars.map(cal => {
        if (cal.Id !== calId) return cal;
           const isActive = cal.colorBoxClass !== 'color-box';
        let restoredClass = 'color-box';
        if (!isActive) {
            if (cal.colorType === 'custom' && cal.customColor) {
                restoredClass = `color-box custom-color`;
            } else {
                restoredClass = `color-box ${cal.standardColor}`;
            }
        }

        return {
            ...cal,
            colorBoxClass: restoredClass,
            checked: !isActive
            
        };
    });
   // this.otherCalendars.forEach(cal => {
  //  console.log('Calendar name:', cal.Id, 'Custom color:', cal.customColor);});

    this.customColorsApplied = false;
    this.saveCalendarState();
    this.fetchEvents();
    this.updateTitle();
}

handleMenuSelect(event) {
    const selectedValue = event.detail.value;
    if (selectedValue === 'new') {
        this.newCalendar = true;
    }
}

handleObjSearch(event) {
        this.searchKey = event.target.value.toLowerCase();
        this.isobjsearch = true;

        this.filteredObjects = this.allObjects.filter(
            obj => obj.label.toLowerCase().includes(this.searchKey)
        );
    }
    toggleDropdown() {
        this.isobjsearch = !this.isobjsearch;
        this.filteredObjects = this.allObjects;
    }
    handleObjSelect(event) {
         event.stopPropagation();
        this.searchKey = event.currentTarget.dataset.label;
        this.selectedApiName = event.currentTarget.dataset.apiname;
        this.isobjsearch = false;

       this.loadStartDateFields();
       this.fetchListViews();

        // 🔥 This is what you’ll use for next popup
        console.log('Selected Object API:', this.selectedApiName);
    }
    handleObjEventMap()
    {
        this.newCalendar = false;
        this.showEventMapping=true;
        console.log('Added the new template', this.showEventMapping);
        getDisplayFields({ objectApiName: this.selectedApiName })
    .then(data => {
        this.displayFieldOptions = data;
    })
    .catch(error => {
        console.error(error);
    });

    }
    handleOtherCalSelect(event) {
    if (event.detail.value === 'new') {
        this.showOtherCalendarPopup = true;
        this.userSearchKey = '';
        this.orgUsers = [];
        this.selectedOtherUser = null;
    }
}
selectOtherUser(event) {
     const selectedId = event.currentTarget.dataset.id;
    const selectedName = event.currentTarget.dataset.name;
     const alreadyAdded = this.otherCalendars.some(cal => cal.Id === selectedId);
      this.selectedOtherUser = {
        Id: event.currentTarget.dataset.id,
        Name: event.currentTarget.dataset.name
    };
    this.userSearchKey = this.selectedOtherUser.Name;

    if (alreadyAdded) {
        this.hasError = true;
        this.errorMessage = `You already have access to ${selectedName}’s calendar.`;
        return;
    }
     this.hasError = false;
    this.errorMessage = '';
    this.orgUsers = [];
   
}
addOtherCalendar() {
     if (this.selectedOtherUser?.Id === this.currentUserId) {
        this.dispatchEvent(
            new ShowToastEvent({
                title: 'Action Not Allowed',
                message: 'This Calendar already exists as My Calendar.',
                variant: 'warning'
            })
        );

        this.closeOtherCalendarPopup(); 
        return;
    }
    const exists = this.otherCalendars.some(
        cal => cal.Id === this.selectedOtherUser.Id
    );

    if (!exists) {
        this.otherCalendars = [
            ...this.otherCalendars,
            {
                Id: this.selectedOtherUser.Id,
                Name: this.selectedOtherUser.Name,
                colorType: 'standard',
                standardColor: 'blue',
                color: 'blue',
                colorBoxClass:' color-box blue', 
                checked: true   // ✅ default selected
            }
        ];
    
    }
    this.saveCalendarState();
    this.closeOtherCalendarPopup();
    this.fetchEvents();
}
closeOtherCalendarPopup() {
    this.showOtherCalendarPopup = false;
    this.selectedOtherUser = null;
    this.orgUsers = [];
}
toggleOtherCalendar(event) {
    const calId = event.target.dataset.id;
      event.stopPropagation();
    this.otherCalendars = this.otherCalendars.map(cal =>
        cal.Id === calId
            ? { ...cal, checked: event.target.checked }
            : cal
    );

    console.log('Other calendars:', JSON.stringify(this.otherCalendars));
    console.log('Selected other users:', this.selectedOtherCalendarUserIds);
    this.saveCalendarState();
    this.fetchEvents(); // later filter by OwnerId
    console.log('fectched events accordingly');
}
handleUserSearch(event) {
    const value = event.target.value;
    this.userSearchKey = value;

    if (!value) {
        this.orgUsers = [];
        return;
    }
    searchUsers({ searchKey: value })
        .then(result => {
            this.orgUsers = result;
        })
        .catch(() => {
            this.orgUsers = [];
        });
}

get selectedOtherCalendarUserIds() {
    return this.otherCalendars
        .filter(cal => cal.checked)
        .map(cal => cal.Id);
}
toggleOtherMenu(event) {
    const id = event.currentTarget.dataset.id;
       const user =
        this.userList.find(u => u.Id === id) ||
        this.otherCalendars.find(cal => cal.Id === id);
           if (!user) return;
    this.selectedUsers = [{
        Id: user.Id,
        Name: user.Name
    }];
    this.selectedeveUser={Id:user.Id,Name:user.Name};
      this.userSearchKey = '';
   event.stopPropagation();
    this.otherCalendars = this.otherCalendars.map(cal => ({
        ...cal,
        showMenu: cal.Id === id ? !cal.showMenu : false
    }));
}
removeOtherCalendar(event) {
    const id = event.currentTarget.dataset.id;
    this.otherCalendars = this.otherCalendars.map(cal => ({
        ...cal,
        showMenu: false
    }));
    this.myCalendars = this.myCalendars.map(cal => ({
        ...cal,
        showMenu: false
    }));
    this.calendarToRemoveId = id;
    console.log('Calendar to remove ID:', this.calendarToRemoveId);  
    this.removeCalendar = true;    
}
closeRemoveCal() {
    this.removeCalendar = false;
    this.calendarToRemoveId = null;
}

confirmRemoveCal() {
    if (this.calendarToRemoveId) {
        this.otherCalendars = this.otherCalendars.filter(
            cal => cal.Id !== this.calendarToRemoveId
        );
        this.myCalendars = this.myCalendars.filter(
            cal => cal.Id !== this.calendarToRemoveId
        );
        this.showToast('Success', 'Calendar removed successfully', 'success');
    }
    this.removeCalendar = false;
    this.calendarToRemoveId = null;
    this.saveCalendarState();
    this.fetchEvents();
}

CreatenewActivity(event)
{
    const userId = event.currentTarget.dataset.userid;
    this.activityModal=true;
   // this.pendingOwnerUserId = userId;
   
     this.otherCalendars = this.otherCalendars.map(cal => ({
        ...cal,
        showMenu: false
    }));
}
handleMyEventsToggle(event) {
     this.myEventsChecked = event.target.checked;
}
handleMyTasksToggle(event) {
     this.myTasksChecked = event.target.checked;
}
async handleDelete() {
    const recordId = this.eventData.id;

    const confirmed = await LightningConfirm.open({
        message: 'Are you sure you want to delete this activity?',
        label: 'Confirm Delete',
        theme: 'warning'
    });

    if (!confirmed) return;

    try {
        await deleteActivity({ recordId });

        document.querySelector('.fc-event-popover')?.remove();
        this.saveCalendarState();
        this.fetchEvents();
    } catch (e) {
        console.error('Delete failed', e);
    }
 }
 handleinputclick(event)
 {
    this.isobjsearch = true;
    console.log('clikced', this.filteredObjects);
 }
 handleCalendarNameChange(event)
 {
    this.calendarName=event.target.value;
 }
 loadStartDateFields() {
    getDateFields({ objectApiName: this.selectedApiName })
        .then(result => {
            this.startFieldOptions = result.map(f => ({
                label: f.label,
                value: f.value
            }));
            this.endFieldOptions = this.startFieldOptions;
        })
        .catch(error => {
            console.error('Error fetching date fields', error);
            this.startFieldOptions = [];
        });
}
handleMapclose()
{
    this.showEventMapping=false;
}
handleObjBack()
{
    this.newCalendar=true;
    this.showEventMapping=false;
}
handleStartFieldChange(event) {
    
    this.startField = event.detail.value;
    console.log('Start Field selected:', this.startField);

    // Enable End Field only if Start Field is selected
    this.isEndFieldDisabled = !this.startField;

    // Optional: reset end field when start field changes
    if (!this.startField) {
        this.endField = null;
    }
}
fetchListViews() {
        if (!this.selectedApiName) {
            this.listViews = [];
            return;
        }

        getListViews({ objectApiName: this.selectedApiName })
            .then(data => {
                this.listViews = data.map(lv => ({
                    label: lv.Name,
                    value: lv.Id
                }));
            })
            .catch(error => {
                console.error('Error fetching list views:', error);
                this.listViews = [];
            });
    }
    handleFilterChange(event) {
        const id = event.currentTarget.dataset.id;
        this.filterValue = event.detail.value;  
    }
    handleDisplayFieldChange(event) {
        this.displayField = event.detail.value;
        
    }
    handleEndFieldChange(event) {
        this.endField = event.detail.value; 
    }
  handlemycalendarSave() {

     const trimmedName = this.calendarName?.trim();

    if (!trimmedName) {
        this.showError('Calendar name is required.');
        return;
    }

    // 🔥 Check duplicate name
    const isDuplicate = this.myCalendars.some(cal =>
        cal.Name.toLowerCase() === trimmedName.toLowerCase() &&
        cal.Id !== this.editCalendarId // allow same record in edit mode
    );

    if (isDuplicate) {
        this.showError('Calendar name must be unique.');
        return;
    }

     if (this.editCalendarId) {

        this.myCalendars = this.myCalendars.map(cal => {

            if (cal.Id === this.editCalendarId) {
                return {
                    ...cal,
                    Name: this.calendarName,
                    objectApiName: this.selectedApiName,
                    startFieldApi: this.startField,
                    displayFieldApi: this.displayField
                    // 👆 Color remains untouched automatically
                };
            }

            return cal;
        });
        this.editCalendarId = null; 


    } 
    else
    {   
    const calendarId = this.generateCalendarId(this.selectedApiName);

    const newCalendar = {
        Id: calendarId,
        Name: this.calendarName,
        colorType: 'standard',
        standardColor: 'blue',
        moreObject: true,
         objectApiName: this.selectedApiName,
        startFieldApi: this.startField,
        displayFieldApi: this.displayField,
        color: 'blue',
        colorBoxClass: 'color-box blue', // default blue
        showMenu: false,
        checked: true
    };

    this.myCalendars = [...this.myCalendars, newCalendar];
     /*🔑 Rehydrate state from calendar
    this.selectedApiName = newCalendar.objectApiName;
    this.startField = newCalendar.startFieldApi;
    this.displayField = newCalendar.displayFieldApi; */
}
    //this.loadData();
    this.fetchEvents();
    this.showEventMapping = false;
    
}
showError(message) {
    this.dispatchEvent(
        new ShowToastEvent({
            title: 'Error',
            message: message,
            variant: 'error'
        })
    );
}
loadData() {

    // 🔒 Guard clause
    if (!this.selectedApiName || !this.startField || !this.displayField) {
        console.warn('Account calendar not configured yet');
        return Promise.resolve([]); // 👈 VERY IMPORTANT
    }

    return getObjectRecords({
        objectApiName: this.selectedApiName,
        startFieldApi: this.startField,
        displayFieldApi: this.displayField
    })
    .then(result => {
       return result.map(rec => {

     const startDate = moment(rec.start, 'YYYY-MM-DD HH:mm:ss').format('YYYY-MM-DD');
   //  console.log('Raw start date from server:', rec.start, 'Parsed start date:', startDate);

    return {
        id: rec.Id,
        ownerId: this.currentUserId,
        title: rec.title || '(No Name)',
      //  start:moment().add(1, 'day').hour(10).minute(0).second(0).format('YYYY-MM-DD[T]HH:mm:ss'),
        start:  moment.utc(rec.start)
            .format('YYYY-MM-DD[T]HH:mm:ss[Z]'),
        end: moment.utc(rec.start)
          .add(1, 'hour')
          .format('YYYY-MM-DD[T]HH:mm:ss[Z]'),
     //   end : moment().add(1, 'day').hour(11).minute(0).second(0).format('YYYY-MM-DD[T]HH:mm:ss'),              
        allDay: false,               
        activityType: this.selectedApiName,
        color: 'rgb(54, 57, 215)',
        isPrivate: false,
        className: '',              
        Location: ''                  
    };
  });

    });
}

generateCalendarId(objectApiName) {
    const key = `calendarCounter_${objectApiName}`;
    let counter = Number(localStorage.getItem(key)) || 0;
    counter += 1;
    localStorage.setItem(key, counter);
    return `${objectApiName}_${counter}`;
}


showOnlyThisCalendar(event) {
    const calId = event.currentTarget.dataset.id;


    if(calId === 'MY_EVENTS') {
       
        this.Mycalevents = true;
        this.MycalTasks = false;
    
    } else if(calId === 'MY_TASKS') {
        this.MycalTasks = true;
        this.Mycalevents = false;
    }
    else
    {
        this.MycalTasks = false;
        this.Mycalevents = false;
    }
 
   this.myCalendars = this.myCalendars.map(cal => ({
    ...cal,
    colorBoxClass: cal.Id === calId
        ? `color-box ${cal.color}`   // 🔥 reuse saved color
        : 'color-box',
    showMenu: false,
    checked: cal.Id === calId
}));



    this.otherCalendars = this.otherCalendars.map(cal => ({
        ...cal,
        checked: false,
        colorBoxClass:'color-box',
        showMenu: false,
    }));
    this.saveCalendarState();
    this.fetchEvents();
 }
 showOnlyThisOtherCalendar(event) {
    this.otherCalendars = this.otherCalendars.map(cal => ({
        ...cal,
        showMenu: false
    }));
    const calId = event.currentTarget.dataset.id;
    this.MycalTasks = false;
    this.Mycalevents = false;
    this.myCalendars = this.myCalendars.map(cal => ({
    ...cal,
    colorBoxClass: 'color-box',
    checked: false,
}));

    
    this.otherCalendars = this.otherCalendars.map(cal => ({
        ...cal,
        colorBoxClass:
            cal.Id === calId ? `color-box ${cal.color}` : 'color-box',
        checked: cal.Id === calId
    }));
    this.saveCalendarState();
    this.fetchEvents();
}
get calendarStorageKey() {
    return `customCalendarState_${this.currentUserId}`;
}
saveCalendarState() {
    const state = {
        myCalendars: this.myCalendars,
        otherCalendars: this.otherCalendars,
        EventColor: this.EventColor,
        TaskColor: this.TaskColor,
        Mycalevents: this.Mycalevents,
        MycalTasks: this.MycalTasks
    };

    localStorage.setItem(
        this.calendarStorageKey,
        JSON.stringify(state)
    );
}

connectedCallback() {
    const saved = localStorage.getItem(this.calendarStorageKey);
    this.handleOutsideClick = this.handleOutsideClick.bind(this);
    document.addEventListener('click', this.handleOutsideClick);

    if (saved) {
        const state = JSON.parse(saved);
        this.myCalendars = state.myCalendars || this.myCalendars;
        this.otherCalendars = state.otherCalendars || [];
        this.EventColor = state.EventColor;
        this.TaskColor = state.TaskColor;
        this.Mycalevents = state.Mycalevents;
        this.MycalTasks = state.MycalTasks;
    }
    // ⛔ Do NOT call fetchEvents() here — scripts not loaded yet.
    // renderedCallback handles initial load after scripts are ready.

    if (this.recordId) {
        this.autoRefreshInterval = setInterval(() => {
            this.fetchEvents();
        }, 60000);
    }
}

openColorPopup(event) {
    this.showColorPopup = true;
     this.activeCalendarId = event.target.dataset.id;
}
closeColorPopup() {
    this.showColorPopup = false;
    this.activeCalendarId = null;
}

selectedColor = '#DAA292'; // default

handleColorChange(event) {
    this.selectedColor = event.target.value;
    this.updatePreviewColor();
}

handleHexChange(event) {
     const value = event.target.value;

    // Ensure valid hex
    if (/^#([0-9A-F]{3}){1,2}$/i.test(value)) {
        this.selectedColor = value;
        this.updatePreviewColor();
    }
}
updatePreviewColor() {
    const preview = this.template.querySelector('.preview-box');
    if (preview) {
        preview.style.setProperty('--preview-bg', this.selectedColor);
    }
}
saveColor() {
    // 1️⃣ Set CSS variable ONCE (no inline style)
      const box = this.template.querySelector(
        `span[data-id="${this.activeCalendarId}"]`
    );
    const isMyCalendar = this.myCalendars.some(
        cal => cal.Id === this.activeCalendarId );

    if (box) {
        box.style.setProperty(
            '--custom-calendar-color',
            this.selectedColor
        );
    }
    if(isMyCalendar){ 
    // 2️⃣ Update the calendar row to use custom class
    this.myCalendars = this.myCalendars.map(cal => {

    
        if (cal.Id === this.activeCalendarId) {
             if(cal.Id === 'MY_EVENTS'){
            this.Mycalevents = true;
            this.EventColor = this.selectedColor;
            this.showMenu = false;
        }
        if(cal.Id === 'MY_TASKS'){
            this.MycalTasks = true;
            this.TaskColor = this.selectedColor;
            this.showMenu = false;
        }
            console.log('calendar ID', this.activeCalendarId);
            return {
                ...cal,
                colorType: 'custom',
                colorBoxClass: 'color-box custom-color',
                color: this.selectedColor,
                checked: true,
                customColor: this.selectedColor,
                showMenu: false
            };
        }  
        else
        {
            
        }
    
        
        return cal;
    });
    }
    else
    { 
    this.otherCalendars = this.otherCalendars.map(cal => {
        if (cal.Id === this.activeCalendarId) {
            return {
                ...cal,
                 colorType: 'custom',
                color: this.selectedColor,
                colorBoxClass: 'color-box custom-color',
                checked: true,
                customColor: this.selectedColor,
                showMenu: false
            };
        }
        return {
            ...cal,
            showMenu: false
        };
    });
 } 
 this.customColorsApplied = false;
    this.showColorPopup = false;
    this.saveCalendarState();
    this.fetchEvents();
}
stopPropagation(event) {
    event.stopPropagation();
}
disconnectedCallback() {
    document.removeEventListener('click', this.handleOutsideClick);
}
handleOutsideClick(event) {
    
    
  /*   if (!this.isobjsearch) {
        return; // ⛔ dropdown already closed
    } */
    const wrappers = this.template.querySelectorAll('.dropdown-wrapper');
    const path = event.composedPath();

    const clickedInside = [...wrappers].some(wrapper =>
        path.includes(wrapper)
    );

    if (!clickedInside) {
        this.myCalendars = this.myCalendars.map(cal => ({
            ...cal,
            showMenu: false
        }));
        this.otherCalendars = this.otherCalendars.map(cal => ({
            ...cal,
            showMenu: false
        }));
    }
}
shareCalendar() {
    this.showSharePopup = true; 
}

getCalendarEl() {
    // Always try the most specific selector first, fall back to generic
    return this.template.querySelector('.rec-fc-wrap .calendar')
        || this.template.querySelector('.calendar');
}
 
updateTitle() {
    try {
        const calendarEl = this.getCalendarEl();
        if (!calendarEl) return;
        if (typeof window.jQuery !== 'function') return;
        if (!window.jQuery(calendarEl).data('fullCalendar')) return;
        const view = window.jQuery(calendarEl).fullCalendar('getView');
        if (view) this.calendarTitle = view.title;
    } catch(e) {
        console.warn('updateTitle failed:', e);
    }
}

handlePrev() {
    const calendarEl = this.getCalendarEl();
    if (!calendarEl || !window.jQuery(calendarEl).fullCalendar) {
        console.warn('FullCalendar not ready yet');
        return;
    }
    window.jQuery(calendarEl).fullCalendar('prev');
    this.updateTitle();
    const fcDate = window.jQuery(calendarEl).fullCalendar('getDate');
    this.currentDate = new Date(fcDate.year(), fcDate.month(), 1);
    this.checkCurrentMonthHasEvents();
}

handleNext() {
    const calendarEl = this.getCalendarEl();
    if (!calendarEl || !window.jQuery(calendarEl).fullCalendar) {
        console.warn('FullCalendar not ready yet');
        return;
    }
    window.jQuery(calendarEl).fullCalendar('next');
    this.updateTitle();
    const fcDate = window.jQuery(calendarEl).fullCalendar('getDate');
    this.currentDate = new Date(fcDate.year(), fcDate.month(), 1);
    this.checkCurrentMonthHasEvents();
}

handleToday() {
    const calendarEl = this.getCalendarEl();
    if (!calendarEl || !window.jQuery(calendarEl).fullCalendar) {
        console.warn('FullCalendar not ready yet');
        return;
    }
    window.jQuery(calendarEl).fullCalendar('today');
    this.updateTitle();
    const fcDate = window.jQuery(calendarEl).fullCalendar('getDate');
    this.currentDate = new Date(fcDate.year(), fcDate.month(), 1);
    this.checkCurrentMonthHasEvents();
}


    handleRefresh() {
    console.log('Refreshing calendar...');

    this.fetchEvents().then(() => {
        const calendarEl = this.getCalendarEl();

        // 🔥 force reload calendar with new data
        window.jQuery(calendarEl).fullCalendar('removeEvents');
        window.jQuery(calendarEl).fullCalendar('addEventSource', this.eventsdisplay);
        window.jQuery(calendarEl).fullCalendar('rerenderEvents');
    });
}

    handleViewChange(event) {
    const viewName = event.detail.value;
    this.listActive   = viewName === 'list';
    this.showListView = viewName === 'list';
    this.monthActive  = viewName === 'month';
    this.weekActive   = viewName === 'agendaWeek';
    this.dayActive    = viewName === 'agendaDay';

    if (viewName !== 'list') {
        const calendarEl = this.getCalendarEl();
        window.jQuery(calendarEl).fullCalendar('changeView', viewName);
        this.updateTitle();
    }
}

togglesideview()
{
    this.showminiCalendar=!this.showminiCalendar;
    return this.showminiCalendar;
}
EditCalendar(event) {

   this.myCalendars = this.myCalendars.map(cal => ({
        ...cal,
        showMenu: false
    }));

    const calId = event.currentTarget.dataset.id;
    this.editCalendarId = calId;

    const cal = this.myCalendars.find(c => c.Id === calId);

    if (!cal) {
        console.error('Calendar not found');
        return;
    }

    this.cal = cal;

    this.showEventMapping = true;
    this.calendarName = cal.Name;
    this.selectedApiName = cal.objectApiName;
    this.startField = cal.startFieldApi;
    this.displayField = cal.displayFieldApi;
     getDisplayFields({ objectApiName: this.selectedApiName })
    .then(data => {
        this.displayFieldOptions = data;
    })
    .catch(error => {
        console.error(error);
    });

    this.loadStartDateFields();
    this.fetchListViews();
}

handleEventDrop(event, delta, revertFunc) {
    const activityType = event.activityType;
    const now = new Date();

    if (activityType === 'EVENT') {
        const startDT = event.start.toISOString();
        const endDT   = event.end ? event.end.toISOString() : null;

        updateEventDates({ recordId: event.id, startDT: startDT, endDT: endDT })
            .then(() => {
                this.showToast('Success', 'Item was updated.', 'success');

                // ✅ Remove overdue class if dropped to today or future
                const droppedEnd = event.end ? new Date(event.end.toISOString()) : new Date(event.start.toISOString());
                const isNowCurrent = droppedEnd >= now;

                const calendarEl = this.getCalendarEl();
                const $ = window.jQuery;
                if (calendarEl && $(calendarEl).data('fullCalendar')) {
                    const fcEvent = $(calendarEl).fullCalendar('clientEvents', event.id)[0];
                    if (fcEvent) {
                        fcEvent.className = isNowCurrent
                            ? fcEvent.className.filter(c => c !== 'overdue-event')
                            : [...(fcEvent.className || []).filter(c => c !== 'overdue-event'), 'overdue-event'];
                        $(calendarEl).fullCalendar('updateEvent', fcEvent);
                    }
                }

                // ✅ Also update allEvents master copy
                this.allEvents = (this.allEvents || []).map(ev => {
                    if (ev.id !== event.id) return ev;
                    const classes = (ev.className || []).filter(c => c !== 'overdue-event');
                    if (!isNowCurrent) classes.push('overdue-event');
                    return { ...ev, className: classes };
                });
            })
            .catch(error => {
                revertFunc();
                this.showToast('Error', error.body?.message || 'Update failed', 'error');
            });

    } else if (activityType === 'TASK') {
        const activityDate = event.start.format('YYYY-MM-DD');
const [dy, dm, dd] = activityDate.split('-').map(Number);
const droppedDate = new Date(dy, dm - 1, dd); // ✅ local midnight, no UTC shift
const todayDateOnly = new Date(now.getFullYear(), now.getMonth(), now.getDate());
const isNowCurrent = droppedDate >= todayDateOnly;

        updateTaskDate({ recordId: event.id, activityDate: activityDate })
            .then(() => {
                this.showToast('Success', 'Item was updated.', 'success');

                // ✅ Remove overdue class if dropped to today or future
                const calendarEl = this.getCalendarEl();
                const $ = window.jQuery;
                if (calendarEl && $(calendarEl).data('fullCalendar')) {
                    const fcEvent = $(calendarEl).fullCalendar('clientEvents', event.id)[0];
                    if (fcEvent) {
                        fcEvent.className = isNowCurrent
                            ? fcEvent.className.filter(c => c !== 'overdue-event')
                            : [...(fcEvent.className || []).filter(c => c !== 'overdue-event'), 'overdue-event'];
                        $(calendarEl).fullCalendar('updateEvent', fcEvent);
                    }
                }

                // ✅ Also update allEvents master copy
                this.allEvents = (this.allEvents || []).map(ev => {
                    if (ev.id !== event.id) return ev;
                    const classes = (ev.className || []).filter(c => c !== 'overdue-event');
                    if (!isNowCurrent) classes.push('overdue-event');
                    return { ...ev, className: classes };
                });
            })
            .catch(error => {
                revertFunc();
                this.showToast('Error', error.body?.message || 'Update failed', 'error');
            });
    }
}

// ADD this new method
checkCurrentMonthHasEvents() {
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();

    const hasRecords = this.eventsdisplay.some(ev => {
        const d = new Date(ev.start);
        return d.getFullYear() === year && d.getMonth() === month;
    });

    if (!hasRecords && this.eventsdisplay.length > 0) {
        // Find nearest month with records
        const current = new Date(year, month, 1).getTime();
        let nearest = null;
        let minDiff = Infinity;

        this.eventsdisplay.forEach(ev => {
            const d = new Date(ev.start);
            const candidate = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
            const diff = Math.abs(candidate - current);
            if (diff < minDiff) {
                minDiff = diff;
                nearest = new Date(d.getFullYear(), d.getMonth(), 1);
            }
        });

        this.nearestMonthDate = nearest;
        this.showEmptyMonthBanner = true;
    } else {
        this.showEmptyMonthBanner = false;
        this.nearestMonthDate = null;
    }
}

getAvatarClass(type) {
    if (type === 'Task') return 'av-green';
    if (type === 'Event') return 'av-pink';
    return 'av-blue';
}
getPillClass(type) {
    if (type === 'Task') return 'pill-task';
    if (type === 'Event') return 'pill-event';
    return 'pill-meet';
}
getInitials(name) {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);
}

// ADD this new method
handleNavigateToNearestMonth() {
    if (!this.nearestMonthDate) return;

    this.currentDate = new Date(this.nearestMonthDate);
    this.selectedyear = String(this.currentDate.getFullYear());
    this.showEmptyMonthBanner = false;

    const calendarEl = this.template.querySelector('.calendar');
    window.jQuery(calendarEl).fullCalendar('gotoDate', moment(this.nearestMonthDate));
    this.updateTitle();
    this.checkCurrentMonthHasEvents();
}

// ... helper methods ...

handleViewToggle(event) {
    const view = event.currentTarget.dataset.view;
    this.monthActive = view === 'month';
    this.weekActive  = view === 'week';
    this.dayActive   = view === 'day';
    this.listActive  = view === 'list';
    this.showListView = view === 'list';   // ← ADD THIS LINE

    if (view !== 'list') {
        const calendarEl = this.getCalendarEl();
        if (!calendarEl || !window.jQuery(calendarEl).fullCalendar) {
            console.warn('FullCalendar not ready yet');
            return;
        }
        window.jQuery(calendarEl).fullCalendar('changeView', view);
        this.updateTitle();
    }
}

viewAllActivities() {
    this[NavigationMixin.Navigate]({
        type: 'standard__objectPage',
        attributes: { objectApiName: 'Task', actionName: 'list' },
        state: { filterName: 'Recent' }
    });
}

navigateToActivity(event) {
    const activityId = event.currentTarget.dataset.id;
    if (activityId) {
        this[NavigationMixin.Navigate]({
            type: 'standard__recordPage',
            attributes: { recordId: activityId, actionName: 'view' }
        });
    }
}

handleAddTask() {
    this.selectedActivityType = 'Task';
    this.showModal = true;
    this.eventModal = false;
    this.activityModal = true;
}

logEmail() {
    this.showToast('Email logging', 'Feature coming soon', 'info');
}

toggleAnalytics() {
    this.showAnalytics = !this.showAnalytics;
    if (this.showAnalytics) {
        this.loadAnalytics();
    }
}

loadAnalytics() {
    getActivityAnalytics({
        recordId: this.recordId,
        weeks: this.analyticsWeeks
    })
    .then(result => {
        this.analyticsData = result;
        this.renderChart();
    })
    .catch(error => {
        console.error('Analytics error:', error);
    });
}

handleAnalyticsRangeChange(event) {
    this.analyticsWeeks = parseInt(event.target.dataset.weeks);
    this.chartInitialized = false;
    this.loadAnalytics();
}

renderChart() {
    loadScript(this, CHARTJS)
        .then(() => {
            // Destroy previous instance if exists
            if (this.chartInstance) {
                this.chartInstance.destroy();
                this.chartInstance = null;
            }

            const canvas = this.template.querySelector('.analytics-canvas');
            if (!canvas) return;

            const labels   = this.analyticsData.map(d => d.week);
            const calls    = this.analyticsData.map(d => d.calls);
            const meetings = this.analyticsData.map(d => d.meetings);
            const tasks    = this.analyticsData.map(d => d.tasks);
            const totals   = this.analyticsData.map(d => d.total);

            this.chartInstance = new window.Chart(canvas, {
                type: 'bar',
                data: {
                    labels,
                    datasets: [
                        {
                            type: 'bar',
                            label: 'Calls',
                            data: calls,
                            backgroundColor: '#85B7EB',
                            borderColor: '#378ADD',
                            borderWidth: 1,
                            borderRadius: 3,
                            stack: 'stack',
                            order: 2
                        },
                        {
                            type: 'bar',
                            label: 'Meetings',
                            data: meetings,
                            backgroundColor: '#5DCAA5',
                            borderColor: '#1D9E75',
                            borderWidth: 1,
                            borderRadius: 3,
                            stack: 'stack',
                            order: 2
                        },
                        {
                            type: 'bar',
                            label: 'Tasks',
                            data: tasks,
                            backgroundColor: '#FAC775',
                            borderColor: '#BA7517',
                            borderWidth: 1,
                            borderRadius: 3,
                            stack: 'stack',
                            order: 2
                        },
                        {
                            type: 'line',
                            label: 'Total',
                            data: totals,
                            borderColor: '#888780',
                            borderWidth: 2,
                            borderDash: [5, 4],
                            pointBackgroundColor: '#888780',
                            pointRadius: 3,
                            fill: false,
                            tension: 0.35,
                            order: 1
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    interaction: { mode: 'index', intersect: false },
                    plugins: { legend: { display: false } },
                    scales: {
                        x: {
                            stacked: true,
                            grid: { display: false },
                            ticks: { color: '#888780', font: { size: 11 } },
                            border: { display: false }
                        },
                        y: {
                            stacked: true,
                            grid: { color: 'rgba(136,135,128,0.15)' },
                            ticks: { color: '#888780', font: { size: 11 },
                                callback: v => Number.isInteger(v) ? v : ''
                            },
                            border: { display: false }
                        }
                    }
                }
            });
        })
        .catch(err => console.error('ChartJS load error:', err));
}
get analyticsRange6Class()  { return this.analyticsWeeks===6  ? 'ana-rng active' : 'ana-rng'; }
get analyticsRange8Class()  { return this.analyticsWeeks===8  ? 'ana-rng active' : 'ana-rng'; }
get analyticsRange12Class() { return this.analyticsWeeks===12 ? 'ana-rng active' : 'ana-rng'; }

get totalCalls()    { return this.analyticsData.reduce((s,d) => s + d.calls,    0); }
get totalMeetings() { return this.analyticsData.reduce((s,d) => s + d.meetings, 0); }
get totalTasks()    { return this.analyticsData.reduce((s,d) => s + d.tasks,    0); }
// Add these tracked properties (near your other @track declarations)
@track isAllDayEvent = false;
@track showListView = false;
@track listSortField = 'start';
@track listSortAsc = true;
listActive = false;
@track openActionMenuId = null;


@track reminderMinutes = 30;
@track isReminderSet = false;
reminderOptions = [
    { label: '5 minutes before',  value: 5   },
    { label: '10 minutes before', value: 10  },
    { label: '15 minutes before', value: 15  },
    { label: '30 minutes before', value: 30  },
    { label: '1 hour before',     value: 60  },
    { label: '2 hours before',    value: 120 },
    { label: '1 day before',      value: 1440},
];
@track isRecurring = false;
@track recurrenceType = 'daily';
@track recurrenceCount = 5;
recurrenceOptions = [
    { label: 'Daily',   value: 'daily'   },
    { label: 'Weekly',  value: 'weekly'  },
    { label: 'Monthly', value: 'monthly' },
];
recurrenceCountOptions = [
    { label: '2 times',  value: 2  },
    { label: '3 times',  value: 3  },
    { label: '5 times',  value: 5  },
    { label: '10 times', value: 10 },
    { label: '15 times', value: 15 },
    { label: '20 times', value: 20 },
];

// Add list view sort handler
handleListSort(event) {
    const field = event.currentTarget.dataset.field;
    if (this.listSortField === field) {
        this.listSortAsc = !this.listSortAsc;
    } else {
        this.listSortField = field;
        this.listSortAsc = true;
    }
}

// Add getter for sorted list events
get listViewEvents() {
    const events = (this.allEvents || []).map(ev => ({
        id: ev.id,
        title: (ev.title || 'No Title').split('|')[0].trim(),
        whoName: ev.title && ev.title.includes('|') ? ev.title.split('|')[1]?.trim() : '',
        start: ev.start,
        end: ev.end || null,
        type: ev.activityType || 'EVENT',
        color: ev.color || '#0176d3',
        startFormatted: ev.start
            ? (String(ev.start).includes('T')
                ? new Date(ev.start).toLocaleString([], { month: 'short', day: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                : new Date(ev.start).toLocaleDateString([], { month: 'short', day: '2-digit', year: 'numeric' }))
            : '',
        endFormatted: ev.end && String(ev.end).includes('T')
            ? new Date(ev.end).toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })
            : '',
        isTask: ev.activityType === 'TASK',
        isEvent: ev.activityType === 'EVENT',
        iconName: ev.activityType === 'TASK' ? 'standard:task' : 'standard:event',
        pillClass: ev.activityType === 'TASK' ? 'list-pill task' : 'list-pill event',
        rowClass: ev.activityType === 'TASK' ? 'list-row task-row' : 'list-row event-row',
        isMenuOpen: this.openActionMenuId === ev.id,
        allDay: ev.allDay === true,
    }));

    const sorted = [...events].sort((a, b) => {
        let valA = a[this.listSortField] || '';
        let valB = b[this.listSortField] || '';
        if (typeof valA === 'string') valA = valA.toLowerCase();
        if (typeof valB === 'string') valB = valB.toLowerCase();
        if (valA < valB) return this.listSortAsc ? -1 : 1;
        if (valA > valB) return this.listSortAsc ? 1 : -1;
        return 0;
    });
    return sorted;
}

get listViewEmpty() {
    return this.listViewEvents.length === 0;
}

get sortIconTitle()  { return this.listSortAsc ? 'title-asc'  : 'title-desc'; }
get sortIconStart()  { return this.listSortField === 'start'  ? (this.listSortAsc ? '↑' : '↓') : '↕'; }
get sortIconEnd()    { return this.listSortField === 'end'    ? (this.listSortAsc ? '↑' : '↓') : '↕'; }
get sortIconType()   { return this.listSortField === 'type'   ? (this.listSortAsc ? '↑' : '↓') : '↕'; }
get sortIconName()   { return this.listSortField === 'title'  ? (this.listSortAsc ? '↑' : '↓') : '↕'; }

toggleActionMenu(event) {
    event.stopPropagation();
    const id = event.currentTarget.dataset.id;
    this.openActionMenuId = this.openActionMenuId === id ? null : id;
}

closeActionMenus() {
    this.openActionMenuId = null;
}

handleListEdit(event) {
    event.stopPropagation();
    const recordId = event.currentTarget.dataset.id;
    this.openActionMenuId = null;
    this[NavigationMixin.Navigate]({
        type: 'standard__recordPage',
        attributes: {
            recordId: recordId,
            actionName: 'edit'
        }
    });
}

async handleListDelete(event) {
    event.stopPropagation();
    const recordId = event.currentTarget.dataset.id;
    this.openActionMenuId = null;

    const confirmed = await LightningConfirm.open({
        message: 'Are you sure you want to delete this activity?',
        label: 'Confirm Delete',
        theme: 'warning'
    });

    if (!confirmed) return;

    try {
        await deleteActivity({ recordId });
        this.showToast('Success', 'Activity deleted successfully', 'success');
        this.fetchEvents();
    } catch (e) {
        this.showToast('Error', e.body?.message || 'Delete failed', 'error');
    }
}
handleAllDayToggle(event) {
    this.isAllDayEvent = event.target.checked;
}
handleReminderToggle(event) {
    this.isReminderSet = event.target.checked;
}
handleReminderMinutesChange(event) {
    this.reminderMinutes = parseInt(event.detail.value, 10);
}
handleRecurringToggle(event) {
    this.isRecurring = event.target.checked;
}
handleRecurrenceTypeChange(event) {
    this.recurrenceType = event.detail.value;
}
handleRecurrenceCountChange(event) {
    this.recurrenceCount = parseInt(event.detail.value, 10);
}

handleExportCalendar() {
    const events = this.allEvents || [];
    if (events.length === 0) {
        this.showToast('Info', 'No events to export', 'info');
        return;
    }

    const formatICSDate = (dateStr) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    };

    let icsContent = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Salesforce Custom Calendar//EN',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH'
    ];

    events.forEach(ev => {
        if (ev.activityType !== 'EVENT') return;
        icsContent.push('BEGIN:VEVENT');
        icsContent.push('UID:' + ev.id + '@salesforce.com');
        icsContent.push('SUMMARY:' + (ev.title || 'No Title').split('|')[0].trim());
        icsContent.push('DTSTART:' + formatICSDate(ev.start));
        icsContent.push('DTEND:' + formatICSDate(ev.end || ev.start));
        icsContent.push('LOCATION:' + (ev.Location || ''));
        icsContent.push('DTSTAMP:' + formatICSDate(new Date().toISOString()));
        icsContent.push('END:VEVENT');
    });

    icsContent.push('END:VCALENDAR');

   const icsString = icsContent.join('\r\n');
    const dataUri = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(icsString);
    const a = document.createElement('a');
    a.href = dataUri;
    a.download = 'salesforce-calendar.ics';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    this.showToast('Success', 'Calendar exported successfully', 'success');
}
// ADD AFTER handleEndChange
get eventStartDateLocal() {
    if (!this.eventStartDate) return '';
    if (!this.eventStartDate.endsWith('Z') && !this.eventStartDate.includes('+')) {
        return this.eventStartDate.substring(0, 16);
    }
    const d = new Date(this.eventStartDate);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

get eventEndDateLocal() {
    if (!this.eventEndDate) return '';
    if (!this.eventEndDate.endsWith('Z') && !this.eventEndDate.includes('+')) {
        return this.eventEndDate.substring(0, 16);
    }
    const d = new Date(this.eventEndDate);
    const pad = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
}