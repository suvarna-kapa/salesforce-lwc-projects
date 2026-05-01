public with sharing class fullCalendar {
    public class ObjectInfo {
        @AuraEnabled public String label;
        @AuraEnabled public String apiName;
        public ObjectInfo(String label, String apiName) {
            this.label = label;
            this.apiName = apiName;
        }
    }
    public class ObjectInfoComparator implements Comparator<ObjectInfo> {
        public Integer compare(ObjectInfo a, ObjectInfo b) {
            return a.label.toLowerCase().compareTo(b.label.toLowerCase());
        }
    }
    @AuraEnabled(cacheable=false)
    public static Map<String, List<Map<String, Object>>> getEvents() {
        List<Map<String, Object>> eventsList = new List<Map<String, Object>>();
        List<Map<String, Object>> tasksList  = new List<Map<String, Object>>();
        for (Event ev : [
            SELECT Id, Subject, StartDateTime, EndDateTime,
       WhoId, Who.Name, OwnerId, Status__c, Location, WhatId, IsPrivate, ShowAs, IsAllDayEvent,
       ActivityDate, IsReminderSet, ReminderDateTime
FROM Event WHERE Subject != null
        ]) {
            eventsList.add(new Map<String, Object>{
                'Id' => ev.Id,
                'Subject' => ev.Subject,
                'StartDateTime' => ev.StartDateTime,
                'EndDateTime' => ev.EndDateTime,
                'WhoId' => ev.WhoId,
                'WhoName' => ev.Who != null ? ev.Who.Name : null,
                'OwnerId' => ev.OwnerId,
                'Status__c' => ev.Status__c,
                'Location' => ev.Location,
                'WhatId' => ev.WhatId,
                'IsPrivate' => ev.IsPrivate,
                'ShowAs' => ev.ShowAs,
                'allDay' => ev.IsAllDayEvent,
'IsReminderSet'    => ev.IsReminderSet,
'ReminderDateTime' => ev.ReminderDateTime
            });
        }
        for (Task ts : [
            SELECT Id, Subject, ActivityDate, WhoId, Who.Name, OwnerId, WhatId
            FROM Task WHERE Subject != null
        ]) {
            tasksList.add(new Map<String, Object>{
                'Id' => ts.Id,
                'Subject' => ts.Subject,
                'ActivityDate' => ts.ActivityDate,
                'WhoId' => ts.WhoId,
                'WhoName' => ts.Who != null ? ts.Who.Name : null,
                'OwnerId' => ts.OwnerId,
                'WhatId' => ts.WhatId
            });
        }
        List<Map<String, Object>> accountsList = new List<Map<String, Object>>();
        for (Account acc : [
            SELECT Id, Name, CreatedDate, OwnerId
            FROM Account WHERE Name != null
        ]) {
            accountsList.add(new Map<String, Object>{
                'Id' => acc.Id,
                'Name' => acc.Name,
                'CreatedDate' => acc.CreatedDate,
                'OwnerId' => acc.OwnerId
            });
        }
        return new Map<String, List<Map<String, Object>>>{
            'events'   => eventsList,
            'tasks'    => tasksList,
            'accounts' => accountsList
        };
    }
    @AuraEnabled
    public static List<Id> createTask(String Subject, Date ActivityDate, String Status, String Priority,
                                      List<Id> OwnerId, List<Id> WhoId, Id WhatId, String Description) {
        List<Id> insertedTaskIds = new List<Id>();
        Id primaryWhoId = null;
        if (WhoId != null && WhoId.size() > 0) {
            primaryWhoId = WhoId[0];
        }
        System.debug('Entered createTask method');
        try {
            for (Id ownId : OwnerId) {
                Task newTask = new Task(
                    OwnerId = ownId,
                    Subject = Subject,
                    ActivityDate = ActivityDate,
                    Status = Status,
                    Priority = Priority,
                    WhatId = WhatId,
                    WhoId = primaryWhoId,
                    Description = Description
                );
                insert newTask;
                List<TaskRelation> relationsToInsert = new List<TaskRelation>();
                if (WhoId != null && WhoId.size() > 1) {
                    for (Integer i = 1; i < WhoId.size(); i++) {
                        relationsToInsert.add(new TaskRelation(
                            TaskId = newTask.Id,
                            RelationId = WhoId[i],
                            isWhat = false
                        ));
                    }
                }
                if (!relationsToInsert.isEmpty()) {
                    insert relationsToInsert;
                }
                insertedTaskIds.add(newTask.Id);
            }
            return insertedTaskIds;
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }
    @AuraEnabled(cacheable=true)
    public static List<User> searchUsers(String searchKey) {
        if (String.isBlank(searchKey)) {
            return new List<User>();
        }
        String key = '%' + searchKey + '%';
        return [SELECT Id, Name, Email FROM User WHERE Name LIKE :key LIMIT 10];
    }
    @AuraEnabled(cacheable=true)
    public static List<Contact> searchContacts(String searchKey) {
        if (String.isBlank(searchKey)) return new List<Contact>();
        searchKey = '%' + searchKey + '%';
        return [SELECT Id, Name, Email, Account.Name, AccountId FROM Contact WHERE Name LIKE :searchKey ORDER BY Name LIMIT 10];
    }
    @AuraEnabled(cacheable=true)
    public static List<Lead> searchLeads(String searchKey) {
        if (String.isBlank(searchKey)) return new List<Lead>();
        searchKey = '%' + searchKey + '%';
        return [SELECT Id, Name, Email, Company FROM Lead WHERE Name LIKE :searchKey ORDER BY Name LIMIT 10];
    }
    @AuraEnabled(cacheable=true)
    public static List<Account> searchAccounts(String searchKey) {
        if (String.isBlank(searchKey)) return new List<Account>();
        searchKey = '%' + searchKey + '%';
        return [SELECT Id, Name, Type, Industry FROM Account WHERE Name LIKE :searchKey ORDER BY Name LIMIT 10];
    }
    @AuraEnabled(cacheable=false)
    public static Boolean checkOverlapEvent(DateTime startDT, DateTime endDT, Id ownerId) {
        List<Event> overlappingEvents = [
            SELECT Id FROM Event
            WHERE OwnerId = :ownerId
            AND (StartDateTime < :endDT AND EndDateTime > :startDT)
            LIMIT 1
        ];
        return !overlappingEvents.isEmpty();
    }
    
    @AuraEnabled
public static Id createEvent(String Subject, Id OwnerId, List<Id> WhoId, List<Id> WhatId,
                             String Location, Datetime StartDateTime, Datetime EndDateTime, 
                             String Description, Boolean IsAllDayEvent,
                             Boolean IsReminderSet, Datetime ReminderDateTime) {
        Id primaryWhoId = null;
        if (WhoId != null && WhoId.size() > 0) {
            primaryWhoId = WhoId[0];
        }
        try {
            Event newEvent = new Event(
    Subject = Subject,
    Location = Location,
    OwnerId = OwnerId,
    WhoId = primaryWhoId,
    StartDateTime = StartDateTime,
    EndDateTime = EndDateTime,
    Description = Description,
    IsAllDayEvent = (IsAllDayEvent == true),
IsReminderSet = (IsReminderSet == true),
ReminderDateTime = ReminderDateTime
);
            insert newEvent;
            List<EventRelation> relationsToInsert = new List<EventRelation>();
            if (WhoId != null && WhoId.size() > 1) {
                for (Integer i = 1; i < WhoId.size(); i++) {
                    Schema.SObjectType sType = WhoId[i].getSObjectType();
                    if (sType == Contact.SObjectType || sType == Lead.SObjectType) {
                        relationsToInsert.add(new EventRelation(
                            EventId = newEvent.Id,
                            RelationId = WhoId[i],
                            isParent = true,
                            isWhat = false
                        ));
                    }
                }
            }
            if (WhatId != null) {
                for (Id whatObj : WhatId) {
                    Schema.SObjectType sType = whatObj.getSObjectType();
                    if (sType == Account.SObjectType) {
                        relationsToInsert.add(new EventRelation(
                            EventId = newEvent.Id,
                            RelationId = whatObj,
                            isParent = true,
                            isWhat = true
                        ));
                    }
                }
            }
            if (!relationsToInsert.isEmpty()) {
                insert relationsToInsert;
            }
            return newEvent.Id;
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }
    public class WrapperData {
        @AuraEnabled public Id recordId;
        @AuraEnabled public String Name;
        @AuraEnabled public String recordType;
    }
    @AuraEnabled(cacheable=true)
    public static WrapperData getRecordDetails(Id pageId) {
        WrapperData wd = new WrapperData();
        try {
            Contact con = [SELECT Id, Name FROM Contact WHERE Id = :pageId LIMIT 1];
            wd.recordId = con.Id;
            wd.Name = con.Name;
            wd.recordType = 'Contact';
            return wd;
        } catch (Exception e1) {}
        try {
            Account acc = [SELECT Id, Name FROM Account WHERE Id = :pageId LIMIT 1];
            wd.recordId = acc.Id;
            wd.Name = acc.Name;
            wd.recordType = 'Account';
            return wd;
        } catch (Exception e2) {}
        return null;
    }
    @AuraEnabled(cacheable=true)
    public static List<ObjectInfo> getStdObjects() {
        List<ObjectInfo> results = new List<ObjectInfo>();
        Map<String, String> standardObjects = new Map<String, String>{
            'Account' => 'Account',
            'Asset' => 'Asset',
            'Campaign' => 'Campaign',
            'Case' => 'Case',
            'Contact' => 'Contact',
            'Contract' => 'Contract',
            'Event' => 'Event',
            'Task' => 'Task',
            'Opportunity' => 'Opportunity',
            'Order' => 'Order',
            'Product2' => 'Product',
            'Pricebook2' => 'Price Book',
            'Quote' => 'Quote',
            'Idea' => 'Idea',
            'Invoice' => 'Invoice',
            'Lead' => 'Lead',
            'Holiday' => 'Holiday',
            'Solution' => 'Solution',
            'Topic' => 'Topic',
            'User' => 'User',
            'WorkOrder' => 'Work Order'
        };
        for (String apiName : standardObjects.keySet()) {
            results.add(new ObjectInfo(standardObjects.get(apiName), apiName));
        }
        for (EntityDefinition ed : [
            SELECT QualifiedApiName, Label
            FROM EntityDefinition
            WHERE QualifiedApiName LIKE '%__c'
            AND IsQueryable = true
            AND IsDeprecatedAndHidden = false
        ]) {
            results.add(new ObjectInfo(ed.Label, ed.QualifiedApiName));
        }
        results.sort(new ObjectInfoComparator());
        return results;
    }
    @AuraEnabled
    public static void deleteActivity(Id recordId) {
        SObject sobj = Database.query('SELECT Id FROM ' + recordId.getSObjectType() + ' WHERE Id = :recordId');
        delete sobj;
    }
    @AuraEnabled(cacheable=true)
    public static List<Map<String, String>> getDateFields(String objectApiName) {
        if (String.isBlank(objectApiName)) return new List<Map<String, String>>();
        Map<String, Schema.SObjectType> globalMap = Schema.getGlobalDescribe();
        if (!globalMap.containsKey(objectApiName)) return new List<Map<String, String>>();
        Schema.DescribeSObjectResult objDescribe = globalMap.get(objectApiName).getDescribe();
        Map<String, Schema.SObjectField> fieldsMap = objDescribe.fields.getMap();
        List<Map<String, String>> results = new List<Map<String, String>>();
        for (Schema.SObjectField field : fieldsMap.values()) {
            Schema.DescribeFieldResult fd = field.getDescribe();
            Schema.DisplayType type = fd.getType();
            if (type == Schema.DisplayType.Date || type == Schema.DisplayType.DateTime) {
                results.add(new Map<String, String>{ 'label' => fd.getLabel(), 'value' => fd.getName() });
            }
        }
        return results;
    }
    @AuraEnabled(cacheable=true)
    public static List<Map<String, String>> getDisplayFields(String objectApiName) {
        List<Map<String, String>> result = new List<Map<String, String>>();
        if (String.isBlank(objectApiName)) return result;
        Schema.SObjectType objType = Schema.getGlobalDescribe().get(objectApiName);
        Schema.DescribeSObjectResult objDescribe = objType.getDescribe();
        Map<String, Schema.SObjectField> fields = objDescribe.fields.getMap();
        for (Schema.SObjectField field : fields.values()) {
            Schema.DescribeFieldResult dfr = field.getDescribe();
            if (!dfr.isAccessible()) continue;
            if (dfr.isCalculated() && dfr.getType() != Schema.DisplayType.String) continue;
            Schema.DisplayType type = dfr.getType();
            if (type == Schema.DisplayType.String ||
                type == Schema.DisplayType.Picklist ||
                type == Schema.DisplayType.Email ||
                type == Schema.DisplayType.Phone ||
                type == Schema.DisplayType.Url ||
                type == Schema.DisplayType.Reference) {
                result.add(new Map<String, String>{ 'label' => dfr.getLabel(), 'value' => dfr.getName() });
            }
        }
        return result;
    }
    @AuraEnabled(cacheable=true)
    public static List<ListView> getListViews(String objectApiName) {
        if (String.isBlank(objectApiName)) return new List<ListView>();
        return [SELECT Id, Name, DeveloperName FROM ListView WHERE SObjectType = :objectApiName ORDER BY Name];
    }
    @AuraEnabled(cacheable=true)
    public static Map<Id, String> getOtherCalendarAccess() {
        Id currentUserId = UserInfo.getUserId();
        List<UserShare> shares = [SELECT UserId, UserAccessLevel FROM UserShare WHERE UserOrGroupId = :currentUserId];
        Map<Id, String> ownerAccessMap = new Map<Id, String>();
        for (UserShare us : shares) {
            Id ownerId = us.UserId;
            if (!ownerAccessMap.containsKey(ownerId) || us.UserAccessLevel == 'Edit') {
                ownerAccessMap.put(ownerId, us.UserAccessLevel);
            }
        }
        return ownerAccessMap;
    }
    @AuraEnabled(cacheable=true)
    public static List<Map<String, String>> getObjectRecords(String objectApiName, String startFieldApi, String displayFieldApi) {
        if (String.isBlank(objectApiName) || String.isBlank(startFieldApi) || String.isBlank(displayFieldApi)) {
            return new List<Map<String, String>>();
        }
        String soql = 'SELECT Id, ' + startFieldApi + ', ' + displayFieldApi +
                      ' FROM ' + objectApiName +
                      ' WHERE ' + startFieldApi + ' != null' +
                      ' ORDER BY ' + startFieldApi + ' DESC' +
                      ' LIMIT 50';
        List<SObject> records = Database.query(soql);
        List<Map<String, String>> result = new List<Map<String, String>>();
        for (SObject sobj : records) {
            Object rawValue = sobj.get(startFieldApi);
            String formattedStart;
            if (rawValue instanceof DateTime) {
                formattedStart = ((DateTime)rawValue).formatGMT('yyyy-MM-dd\'T\'HH:mm:ss\'Z\'');
            } else if (rawValue instanceof Date) {
                formattedStart = ((Date)rawValue).format();
            } else {
                formattedStart = String.valueOf(rawValue);
            }
            result.add(new Map<String, String>{
                'Id'    => String.valueOf(sobj.get('Id')),
                'start' => formattedStart,
                'title' => String.valueOf(sobj.get(displayFieldApi))
            });
        }
        return result;
    }
    @AuraEnabled
    public static void updateEventDates(String recordId, String startDT, String endDT) {
        Event ev = [SELECT Id, StartDateTime, EndDateTime FROM Event WHERE Id = :recordId LIMIT 1];
        ev.StartDateTime = (DateTime) JSON.deserialize('"' + startDT + '"', DateTime.class);
        if (String.isNotBlank(endDT)) {
            ev.EndDateTime = (DateTime) JSON.deserialize('"' + endDT + '"', DateTime.class);
        }
        update ev;
    }
    @AuraEnabled
    public static void updateTaskDate(String recordId, String activityDate) {
        Task t = [SELECT Id, ActivityDate FROM Task WHERE Id = :recordId LIMIT 1];
        t.ActivityDate = Date.valueOf(activityDate);
        update t;
    }
    // ========== NEW METHODS FOR RECORD PAGE SUMMARY & UPCOMING ACTIVITIES ==========
    @AuraEnabled(cacheable=true)
    public static Integer getTasksDueToday(Id recordId) {
        Date today = Date.today();
        Integer count = [
            SELECT COUNT()
            FROM Task
            WHERE ActivityDate = :today
            AND (WhoId = :recordId OR WhatId = :recordId)
            AND IsDeleted = false
        ];
        return count;
    }
    @AuraEnabled(cacheable=true)
    public static Integer getEventsThisWeek(Id recordId) {
        Date today = Date.today();
        Date startOfWeek = today.toStartOfWeek();
        Date endOfWeek = startOfWeek.addDays(6);
        DateTime startDateTime = DateTime.newInstance(startOfWeek, Time.newInstance(0, 0, 0, 0));
        DateTime endDateTime   = DateTime.newInstance(endOfWeek, Time.newInstance(23, 59, 59, 0));
        Integer count = [
            SELECT COUNT()
            FROM Event
            WHERE StartDateTime >= :startDateTime
            AND StartDateTime <= :endDateTime
            AND (WhoId = :recordId OR WhatId = :recordId)
            AND IsDeleted = false
        ];
        return count;
    }
    public class UpcomingActivity {
        @AuraEnabled public String id;
        @AuraEnabled public String name;
        @AuraEnabled public String activityTime;
        @AuraEnabled public String assignee;
        @AuraEnabled public String type;
    }
    @AuraEnabled(cacheable=true)
    public static List<UpcomingActivity> getUpcomingActivities(Id recordId, Integer limitRecords) {
        List<UpcomingActivity> activities = new List<UpcomingActivity>();
        Date today = Date.today();
        List<Task> tasks = [
            SELECT Id, Subject, ActivityDate, Owner.Name
            FROM Task
            WHERE ActivityDate >= :today
            AND (WhoId = :recordId OR WhatId = :recordId)
            AND IsDeleted = false
            ORDER BY ActivityDate ASC
            LIMIT :limitRecords
        ];
        for (Task t : tasks) {
            UpcomingActivity act = new UpcomingActivity();
            act.id = t.Id;
            act.name = t.Subject;
            act.activityTime = t.ActivityDate != null ? t.ActivityDate.format() : 'No date';
            act.assignee = t.Owner.Name;
            act.type = 'Task';
            activities.add(act);
        }
        // Trim if we already have enough
        if (activities.size() >= limitRecords) {
            if (activities.size() > limitRecords) {
                List<UpcomingActivity> trimmed = new List<UpcomingActivity>();
                for (Integer i = 0; i < limitRecords; i++) {
                    trimmed.add(activities[i]);
                }
                return trimmed;
            }
            return activities;
        }
        Integer remaining = limitRecords - activities.size();
        DateTime now = DateTime.now();
        List<Event> events = [
            SELECT Id, Subject, StartDateTime, Owner.Name
            FROM Event
            WHERE StartDateTime >= :now
            AND (WhoId = :recordId OR WhatId = :recordId)
            AND IsDeleted = false
            ORDER BY StartDateTime ASC
            LIMIT :remaining
        ];
        for (Event e : events) {
            UpcomingActivity act = new UpcomingActivity();
            act.id = e.Id;
            act.name = e.Subject;
            act.activityTime = e.StartDateTime != null ? e.StartDateTime.format() : 'No date/time';
            act.assignee = e.Owner.Name;
            act.type = 'Event';
            activities.add(act);
        }
        // Final trim if needed
        if (activities.size() > limitRecords) {
            List<UpcomingActivity> trimmed = new List<UpcomingActivity>();
            for (Integer i = 0; i < limitRecords; i++) {
                trimmed.add(activities[i]);
            }
            return trimmed;
        }
        return activities;
    }
    // ── ADD THIS inside your existing fullCalendar class ──
public class WeekData {
    @AuraEnabled public String week;
    @AuraEnabled public Integer calls;
    @AuraEnabled public Integer meetings;
    @AuraEnabled public Integer tasks;
    @AuraEnabled public Integer total;
}
@AuraEnabled(cacheable=true)
public static List<WeekData> getActivityAnalytics(Id recordId, Integer weeks) {
    Date startDate = Date.today().toStartOfWeek().addDays(-(weeks - 1) * 7);
    Map<String, WeekData> weekMap = new Map<String, WeekData>();
    for (Integer i = 0; i < weeks; i++) {
        Date weekStart = startDate.addDays(i * 7);
        String key = 'W' + (i + 1);
        WeekData wd = new WeekData();
        wd.week     = key;
        wd.calls    = 0;
        wd.meetings = 0;
        wd.tasks    = 0;
        wd.total    = 0;
        weekMap.put(key, wd);
    }
    List<Event> events = [
        SELECT Subject, Type, StartDateTime
        FROM Event
        WHERE (WhoId = :recordId OR WhatId = :recordId)
        AND StartDateTime >= :DateTime.newInstance(startDate, Time.newInstance(0,0,0,0))
        AND StartDateTime <= :DateTime.now()
    ];
    for (Event ev : events) {
        Date evDate = ev.StartDateTime.date();
        Integer weekNum = Math.floor(startDate.daysBetween(evDate) / 7).intValue() + 1;
        if (weekNum < 1 || weekNum > weeks) continue;
        String key = 'W' + weekNum;
        WeekData wd = weekMap.get(key);
        if (wd == null) continue;
        if (ev.Type == 'Call')         wd.calls++;
        else if (ev.Type == 'Meeting') wd.meetings++;
        else                           wd.meetings++;
        wd.total++;
    }
    List<Task> taskList = [
        SELECT Subject, Type, ActivityDate
        FROM Task
        WHERE (WhoId = :recordId OR WhatId = :recordId)
        AND ActivityDate >= :startDate
        AND ActivityDate <= :Date.today()
    ];
    for (Task t : taskList) {
        Integer weekNum = Math.floor(startDate.daysBetween(t.ActivityDate) / 7).intValue() + 1;
        if (weekNum < 1 || weekNum > weeks) continue;
        String key = 'W' + weekNum;
        WeekData wd = weekMap.get(key);
        if (wd == null) continue;
        wd.tasks++;
        wd.total++;
    }
    List<WeekData> result = new List<WeekData>();
    for (Integer i = 1; i <= weeks; i++) {
        result.add(weekMap.get('W' + i));
    }
    return result;
}
// ── END OF ADDITION ──
// ── END OF ADDITION ──
@AuraEnabled
public static List<Id> createRecurringEvents(
    String Subject, Id OwnerId, List<Id> WhoId, List<Id> WhatId,
    String Location, Datetime StartDateTime, Datetime EndDateTime,
    String Description, Boolean IsAllDayEvent,
    Boolean IsReminderSet, Datetime ReminderDateTime,
    String RecurrenceType, Integer RecurrenceCount
) {
    List<Id> createdIds = new List<Id>();
    Id primaryWhoId = WhoId != null && WhoId.size() > 0 ? WhoId[0] : null;
    Long durationMs = EndDateTime.getTime() - StartDateTime.getTime();
    for (Integer i = 0; i < RecurrenceCount; i++) {
        Datetime newStart;
        Datetime newEnd;
        if (RecurrenceType == 'daily') {
            newStart = StartDateTime.addDays(i);
            newEnd   = newStart.addSeconds((Integer)(durationMs / 1000));
        } else if (RecurrenceType == 'weekly') {
            newStart = StartDateTime.addDays(i * 7);
            newEnd   = newStart.addSeconds((Integer)(durationMs / 1000));
        } else if (RecurrenceType == 'monthly') {
            newStart = StartDateTime.addMonths(i);
            newEnd   = newStart.addSeconds((Integer)(durationMs / 1000));
        } else {
            break;
        }
        try {
            Event newEvent = new Event(
                Subject       = Subject,
                Location      = Location,
                OwnerId       = OwnerId,
                WhoId         = primaryWhoId,
                StartDateTime = newStart,
                EndDateTime   = newEnd,
                Description   = Description,
                IsAllDayEvent = (IsAllDayEvent == true),
                IsReminderSet = (IsReminderSet == true),
                ReminderDateTime = ReminderDateTime
            );
            insert newEvent;
            createdIds.add(newEvent.Id);
        } catch (Exception e) {
            throw new AuraHandledException(e.getMessage());
        }
    }
    return createdIds;
}
}