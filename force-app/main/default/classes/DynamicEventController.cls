public with sharing class DynamicEventController {
    // Inner class to handle attendee data
    public class AttendeeWrapper {
        public String id;
        public String response;
    }
    // --------------------- GET EVENT DETAILS ---------------------
    @AuraEnabled
public static Map<String, Object> getEventDetails(String eventId) {
    Map<String, Object> result = new Map<String, Object>();
    try {
        // 1️⃣ Get active dynamic field API names
        List<String> dynamicFieldNames = new List<String>();
        List<Event_Dynamic_Field__c> dynFields = [
            SELECT Field_API_Name__c
            FROM Event_Dynamic_Field__c
            WHERE Is_Active__c = true
        ];
        for (Event_Dynamic_Field__c df : dynFields) {
            if (String.isNotBlank(df.Field_API_Name__c)) {
                dynamicFieldNames.add(df.Field_API_Name__c);
            }
        }

        // 2️⃣ Build dynamic SOQL
        String soql = 'SELECT Id, Subject, Description, Location, OwnerId, Owner.Name, ' +
                      'WhoId, Who.Name, Who.Type, WhatId, What.Name, ' +
                      'StartDateTime, EndDateTime, IsAllDayEvent, ' +
                      'CreatedById, CreatedBy.Name, CreatedDate, ' +
                      'LastModifiedById, LastModifiedBy.Name, LastModifiedDate';
        for (String fName : dynamicFieldNames) {
            soql += ', ' + fName;
        }
        soql += ' FROM Event WHERE Id = :eventId LIMIT 1';

        // 3️⃣ Execute query
        SObject evtSobj = Database.query(soql);
        Event evt = (Event)evtSobj;

        // 4️⃣ Build dynamic field values map
        Map<String, Object> dynamicValues = new Map<String, Object>();
        for (String fName : dynamicFieldNames) {
            dynamicValues.put(fName, evtSobj.get(fName));
        }

        result.put('Event', evt);
        result.put('DynamicFieldValues', dynamicValues);

        // 5️⃣ Continue with existing logic
        List<Map<String, Object>> nameFieldRecords = buildNameFieldRecords(evt.WhoId, evt.Id);
        result.put('NameFieldRecords', nameFieldRecords);

        List<Map<String, Object>> attendees = new List<Map<String, Object>>();
        List<EventRelation> allAttendees = [
            SELECT Id, RelationId, Relation.Name, Relation.Type, Status
            FROM EventRelation
            WHERE EventId = :eventId
            AND IsInvitee = true
            ORDER BY CreatedDate ASC
        ];
        for (EventRelation er : allAttendees) {
            String iconName = 'standard:user';
            if (er.RelationId.getSObjectType() == Contact.SObjectType) iconName = 'standard:contact';
            else if (er.RelationId.getSObjectType() == Lead.SObjectType) iconName = 'standard:lead';
            else if (er.RelationId.getSObjectType() == User.SObjectType) iconName = 'utility:user';
            attendees.add(new Map<String, Object>{
                'Id' => er.RelationId,
                'Name' => er.Relation.Name,
                'iconName' => iconName,
                'response' => er.Status
            });
        }
        result.put('Attendees', attendees);

        return result;
    } catch (Exception e) {
        throw new AuraHandledException('Error loading event details: ' + e.getMessage());
    }
}
    // --------------------- BUILD NAME FIELD RECORDS ---------------------
    private static List<Map<String, Object>> buildNameFieldRecords(Id whoId, Id eventId) {
        List<Map<String, Object>> nameFieldRecords = new List<Map<String, Object>>();
        Set<Id> addedIds = new Set<Id>();
        // 1️⃣ Include primary WhoId
        if (whoId != null) {
            SObjectType whoType = whoId.getSObjectType();
            if (whoType == Contact.SObjectType) {
                Contact c = [SELECT Id, Name FROM Contact WHERE Id = :whoId];
                nameFieldRecords.add(new Map<String, Object>{
                    'Id' => c.Id,
                    'Name' => c.Name,
                    'ObjectType' => 'Contact'
                });
                addedIds.add(c.Id);
            } else if (whoType == Lead.SObjectType) {
                Lead l = [SELECT Id, Name FROM Lead WHERE Id = :whoId];
                nameFieldRecords.add(new Map<String, Object>{
                    'Id' => l.Id,
                    'Name' => l.Name,
                    'ObjectType' => 'Lead'
                });
                addedIds.add(l.Id);
            }
        }
        // 2️⃣ Include ALL non-invitee EventRelations (Contact/Lead)
        List<EventRelation> nameRelations = [
    SELECT RelationId, Relation.Name, Relation.Type
    FROM EventRelation
    WHERE EventId = :eventId
    AND IsParent = true
    AND Relation.Type IN ('Contact', 'Lead')
];
        for (EventRelation er : nameRelations) {
            if (!addedIds.contains(er.RelationId)) {
                nameFieldRecords.add(new Map<String, Object>{
                    'Id' => er.RelationId,
                    'Name' => er.Relation.Name,
                    'ObjectType' => er.Relation.Type
                });
                addedIds.add(er.RelationId);
            }
        }
        return nameFieldRecords;
    }
    // --------------------- SAVE EVENT ---------------------
    @AuraEnabled
public static Map<String, Object> saveEvent(
    String eventIdStr, 
    String eventJson, 
    String nameRelationsJson,
    String attendeeIdsJson,
    String dynamicFieldsJson
) {
    Map<String, Object> result = new Map<String, Object>();
    Savepoint sp = Database.setSavepoint();
    try {
        Map<String, Object> eventData = (Map<String, Object>) JSON.deserializeUntyped(eventJson);
        
        // Parse dynamic fields
        Map<String, Object> dynamicFields = new Map<String, Object>();
        if (String.isNotBlank(dynamicFieldsJson)) {
            dynamicFields = (Map<String, Object>) JSON.deserializeUntyped(dynamicFieldsJson);
            System.debug('dynamicFields from JS: ' + dynamicFields);
        }
        System.debug('dynamicFields keys: ' + dynamicFields.keySet());

        // ✅ Convert dynamic field values based on metadata
        Map<String, Schema.SObjectField> fieldMap = Schema.SObjectType.Event.fields.getMap();
        Map<String, Object> convertedFields = new Map<String, Object>();

        for (String fName : dynamicFields.keySet()) {
            Object value = dynamicFields.get(fName);
            
            // Treat empty string as null
            if (value == null || (value instanceof String && String.isBlank((String)value))) {
                convertedFields.put(fName, null);
                continue;
            }

            Schema.SObjectField field = fieldMap.get(fName);
            if (field == null) {
                System.debug('Field not found: ' + fName);
                continue;
            }

            Schema.DisplayType fieldType = field.getDescribe().getType();
            System.debug('Field: ' + fName + ', Type: ' + fieldType + ', Value: ' + value);

            try {
                if (fieldType == Schema.DisplayType.DATE) {
                    // Expecting string like "2025-03-05"
                    String dateStr = (String)value;
                    if (dateStr.length() >= 10) {
                        Date d = Date.valueOf(dateStr.substring(0,10));
                        convertedFields.put(fName, d);
                        System.debug('Converted DATE: ' + d);
                    }
                }
                else if (fieldType == Schema.DisplayType.DATETIME) {
                    // Parse ISO string (e.g., "2025-03-05T10:30:00.000Z")
                    convertedFields.put(fName, DateTime.valueOf((String)value));
                }
                else if (fieldType == Schema.DisplayType.BOOLEAN) {
                    if (value instanceof Boolean) {
                        convertedFields.put(fName, value);
                    } else if (value instanceof String) {
                        convertedFields.put(fName, Boolean.valueOf((String)value));
                    }
                }
                else {
                    // Text, Picklist, etc. – keep as is
                    convertedFields.put(fName, value);
                }
            } catch (Exception ex) {
                System.debug('Error converting field ' + fName + ': ' + ex.getMessage());
                convertedFields.put(fName, null);
            }
        }

        Event evt;
        // Load existing or create new
        if (String.isNotBlank(eventIdStr)) {
            evt = [
                SELECT Id, OwnerId, WhoId, WhatId, StartDateTime, EndDateTime, IsAllDayEvent
                FROM Event
                WHERE Id = :eventIdStr
                LIMIT 1
            ];
            updateEventFields(evt, eventData);
            // ✅ Clear WhatId if UI cleared it
            if (eventData.containsKey('WhatId')) {
                String whatIdValue = (String) eventData.get('WhatId');
                if (String.isBlank(whatIdValue)) {
                    evt.WhatId = null;
                }
            }
            // ✅ Set converted dynamic fields on existing record
            for (String fName : convertedFields.keySet()) {
                evt.put(fName, convertedFields.get(fName));
                System.debug('Setting field ' + fName + ' = ' + convertedFields.get(fName));
            }
            update evt;
        } else {
            evt = new Event();
            updateEventFields(evt, eventData);
            // ✅ Set converted dynamic fields on new record
            for (String fName : convertedFields.keySet()) {
                evt.put(fName, convertedFields.get(fName));
            }
            insert evt;
        }

        // Sync Name field (WhoId + additional contacts/leads) – unchanged
        List<Map<String, Object>> selectedNames = new List<Map<String, Object>>();
        if (String.isNotBlank(nameRelationsJson)) {
            List<Object> rawList = (List<Object>) JSON.deserializeUntyped(nameRelationsJson);
            for (Object o : rawList) {
                if (o instanceof Map<String, Object>) selectedNames.add((Map<String, Object>) o);
            }
        }

        if (selectedNames == null || selectedNames.isEmpty()) {
            evt.WhoId = null;
        } else {
            Id firstId;
            Map<String, Object> first = selectedNames[0];
            if (first.containsKey('Id')) firstId = (Id)first.get('Id');
            else if (first.containsKey('id')) firstId = (Id)first.get('id');
            evt.WhoId = firstId;
        }
        update evt;

        syncNameRelations(evt.Id, evt.WhoId, selectedNames);

        // Update Attendees – unchanged
        if (String.isNotBlank(attendeeIdsJson)) {
            List<String> attendeeIds = (List<String>) JSON.deserialize(attendeeIdsJson, List<String>.class);
            updateAttendees(evt.Id, attendeeIds);
        }

        return getEventDetails(evt.Id);
    } catch (Exception e) {
        Database.rollback(sp);
        System.debug('Error saving event: ' + e.getMessage() + ' at line ' + e.getLineNumber());
        throw new AuraHandledException('Error saving event: ' + e.getMessage());
    }
}
    // --------------------- HELPER: UPDATE EVENT FIELDS ---------------------
    private static void updateEventFields(Event evt, Map<String, Object> eventData) {
        if (eventData.containsKey('Subject')) evt.Subject = (String) eventData.get('Subject');
        if (eventData.containsKey('Description')) evt.Description = (String) eventData.get('Description');
        if (eventData.containsKey('Location')) evt.Location = (String) eventData.get('Location');
        if (eventData.containsKey('StartDateTime')) evt.StartDateTime = parseDateTime((String) eventData.get('StartDateTime'));
        if (eventData.containsKey('EndDateTime')) evt.EndDateTime = parseDateTime((String) eventData.get('EndDateTime'));
        if (eventData.containsKey('IsAllDayEvent')) evt.IsAllDayEvent = (Boolean) eventData.get('IsAllDayEvent');
        if (eventData.containsKey('OwnerId')) evt.OwnerId = (String) eventData.get('OwnerId');
        if (eventData.containsKey('WhoId')) {
            String whoIdValue = (String) eventData.get('WhoId');
            if (!String.isBlank(whoIdValue)) evt.WhoId = whoIdValue;
        }
        if (eventData.containsKey('WhatId')) {
            String whatIdValue = (String) eventData.get('WhatId');
            evt.WhatId = String.isBlank(whatIdValue) ? null : whatIdValue;
        }
    }
    // --------------------- DATE PARSING ---------------------
    private static DateTime parseDateTime(String dateTimeStr) {
        if (String.isBlank(dateTimeStr)) return null;
        try {
            if (dateTimeStr.endsWith('Z')) {
                return DateTime.valueOfGmt(dateTimeStr.replace('T', ' ').replace('Z', ''));
            }
            dateTimeStr = dateTimeStr.trim().replace('T', ' ');
            if (dateTimeStr.contains('.')) dateTimeStr = dateTimeStr.substring(0, dateTimeStr.indexOf('.'));
            return DateTime.valueOf(dateTimeStr);
        } catch (Exception e) {
            throw new AuraHandledException('Invalid DateTime format: ' + dateTimeStr);
        }
    }
private static void syncNameRelations(
    Id eventId,
    Id whoId,
    List<Map<String, Object>> selectedNames
) {
    // 🔥 Get ALL relations (Name + Attendees)
    List<EventRelation> existing = [
        SELECT Id, RelationId, IsInvitee, IsParent
        FROM EventRelation
        WHERE EventId = :eventId
        AND Relation.Type IN ('Contact','Lead')
    ];
    Map<Id, EventRelation> relationMap = new Map<Id, EventRelation>();
    for (EventRelation er : existing) {
        relationMap.put(er.RelationId, er);
    }
    // IDs from UI
    Set<Id> uiIds = new Set<Id>();
    if (selectedNames != null) {
        for (Map<String, Object> m : selectedNames) {
            if (m.containsKey('Id')) uiIds.add((Id)m.get('Id'));
            else if (m.containsKey('id')) uiIds.add((Id)m.get('id'));
        }
    }
    List<EventRelation> toInsert = new List<EventRelation>();
    List<EventRelation> toUpdate = new List<EventRelation>();
    List<EventRelation> toDelete = new List<EventRelation>();
    // 🔥 Ensure WhoId exists as Name
    if (whoId != null) {
        if (relationMap.containsKey(whoId)) {
            EventRelation er = relationMap.get(whoId);
            er.IsInvitee = false;
            er.IsParent = true;
            toUpdate.add(er);
        } else {
            toInsert.add(new EventRelation(
                EventId = eventId,
                RelationId = whoId,
                IsInvitee = false,
                IsParent = true
            ));
        }
    }
    // 🔥 Handle extra Name records
    for (Id relId : uiIds) {
        if (relId == whoId) continue;
        if (relationMap.containsKey(relId)) {
            EventRelation er = relationMap.get(relId);
            er.IsParent = true;   // Name flag
// DO NOT force IsInvitee here
toUpdate.add(er);
        } else {
            toInsert.add(new EventRelation(
                EventId = eventId,
                RelationId = relId,
                IsInvitee = false,
                IsParent = true
            ));
        }
    }
    // 🔥 Remove Name relations removed from UI (but NEVER delete attendees)
    for (EventRelation er : existing) {
    if (
        er.IsParent == true &&
        er.RelationId != whoId &&
        !uiIds.contains(er.RelationId)
    ) {
        er.IsParent = false;
        // keep attendee if needed
        if (!er.IsInvitee) {
            toDelete.add(er);
        } else {
            toUpdate.add(er);
        }
    }
}

    if (!toInsert.isEmpty()) insert toInsert;
    if (!toUpdate.isEmpty()) update toUpdate;
    if (!toDelete.isEmpty()) delete toDelete;
}
    // --------------------- UPDATE ATTENDEES ---------------------
private static void updateAttendees(Id eventId, List<String> attendeeIds) {
    if (attendeeIds == null) return;
    Event evt = [SELECT Id, OwnerId FROM Event WHERE Id = :eventId LIMIT 1];
    List<EventRelation> allRelations = [
    SELECT Id, RelationId, IsInvitee, IsParent, Status
    FROM EventRelation
    WHERE EventId = :eventId
];

    Map<Id, EventRelation> relationMap = new Map<Id, EventRelation>();
    for (EventRelation er : allRelations) {
        relationMap.put(er.RelationId, er);
    }
    Set<Id> incomingIds = new Set<Id>();
    for (String s : attendeeIds) {
        Id rid = (Id)s;
        if (rid != evt.OwnerId) incomingIds.add(rid);
    }
    String defaultStatus =
        EventRelation.Status.getDescribe().getPicklistValues()[0].getValue();
    List<EventRelation> toInsert = new List<EventRelation>();
List<EventRelation> toUpdate = new List<EventRelation>();
List<EventRelation> toDelete = new List<EventRelation>();
    // 🔥 Add / Convert to Attendee
    for (Id relId : incomingIds) {
        if (relationMap.containsKey(relId)) {
            EventRelation er = relationMap.get(relId);
            if (!er.IsInvitee) {
                er.IsInvitee = true;
                er.Status = defaultStatus;
                toUpdate.add(er);
            }
        } else {
            toInsert.add(new EventRelation(
                EventId = eventId,
                RelationId = relId,
                IsInvitee = true,
                Status = defaultStatus
            ));
        }
    }
   // 🔥 REMOVE ATTENDEE CORRECTLY
for (EventRelation er : allRelations) {
    if (er.IsInvitee && !incomingIds.contains(er.RelationId)) {
        // Case 1️⃣: Still in Name → just remove attendee flag
        if (er.IsParent) {
            er.IsInvitee = false;
            er.Status = null;
            toUpdate.add(er);
        }
        // Case 2️⃣: Not in Name → must DELETE
        else {
            toDelete.add(er);
        }
    }
}
if (!toInsert.isEmpty()) insert toInsert;
if (!toUpdate.isEmpty()) update toUpdate;
if (!toDelete.isEmpty()) delete toDelete;
}
    // --------------------- GET PICKLIST VALUES ---------------------
    @AuraEnabled
    public static List<String> getPicklistValues(String fieldName) {
        try {
            List<String> picklistValues = new List<String>();
            if (fieldName == 'Subject') {
                Schema.DescribeFieldResult fieldResult = Event.Subject.getDescribe();
                for (Schema.PicklistEntry entry : fieldResult.getPicklistValues()) {
                    picklistValues.add(entry.getLabel());
                }
            }
            return picklistValues;
        } catch (Exception e) {
            throw new AuraHandledException('Error getting picklist values: ' + e.getMessage());
        }
    }
}