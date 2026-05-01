public with sharing class eventattendee {
    public class AttendeeWrapper {
        @AuraEnabled public String id;        // RelationId/UserId/ContactId/LeadId
        @AuraEnabled public String name;
        @AuraEnabled public String response;  // EventRelation.Status
        @AuraEnabled public String icon;
        public AttendeeWrapper() {}
        public AttendeeWrapper(String id, String name, String response, String icon) {
            this.id = id;
            this.name = name;
            this.response = response;
            this.icon = icon;
        }
    }
    // Search Users / Contacts / Leads
    @AuraEnabled(cacheable=true)
    public static List<AttendeeWrapper> searchPeople(String searchKey) {
        List<AttendeeWrapper> results = new List<AttendeeWrapper>();
        String searchTerm = '%' + searchKey + '%';
        // Users
        for (User u : [
            SELECT Id, Name FROM User
            WHERE IsActive = true AND Name LIKE :searchTerm
            LIMIT 50
        ]) {
            results.add(new AttendeeWrapper(String.valueOf(u.Id), u.Name, 'None', 'utility:user'));
        }
        // Contacts
        for (Contact c : [
            SELECT Id, Name FROM Contact
            WHERE Name LIKE :searchTerm
            LIMIT 50
        ]) {
            results.add(new AttendeeWrapper(String.valueOf(c.Id), c.Name, 'None', 'utility:contact'));
        }
        // Leads (not converted)
        for (Lead l : [
            SELECT Id, Name FROM Lead
            WHERE IsConverted = false AND Name LIKE :searchTerm
            LIMIT 50
        ]) {
            results.add(new AttendeeWrapper(String.valueOf(l.Id), l.Name, 'None', 'utility:lead'));
        }
        return results;
    }
    // Load existing attendees for event
    @AuraEnabled(cacheable=true)
    public static List<AttendeeWrapper> getAttendees(Id eventId) {
        List<AttendeeWrapper> result = new List<AttendeeWrapper>();
        for (EventRelation er : [
            SELECT RelationId, Relation.Name, Status
            FROM EventRelation
            WHERE EventId = :eventId AND IsInvitee = true
        ]) {
            String iconName = 'utility:user';
            Schema.SObjectType t = er.RelationId.getSObjectType();
            if (t == Contact.SObjectType) iconName = 'utility:contact';
            else if (t == Lead.SObjectType) iconName = 'utility:lead';
            result.add(new AttendeeWrapper(
                String.valueOf(er.RelationId),
                er.Relation.Name,
                er.Status == null ? 'None' : er.Status,
                iconName
            ));
        }
        return result;
    }
    // Save attendees (insert/update/delete to match incoming)
    @AuraEnabled
    public static void saveAttendees(Id eventId, List<AttendeeWrapper> attendees) {
        Map<Id, EventRelation> existing = new Map<Id, EventRelation>();
        for (EventRelation er : [
            SELECT Id, RelationId, Status
            FROM EventRelation
            WHERE EventId = :eventId AND IsInvitee = true
        ]) {
            existing.put(er.RelationId, er);
        }
        List<EventRelation> toInsert = new List<EventRelation>();
        List<EventRelation> toUpdate = new List<EventRelation>();
        List<EventRelation> toDelete = new List<EventRelation>();
        Set<Id> incomingIds = new Set<Id>();
        for (AttendeeWrapper w : attendees) {
            if (w == null || w.id == null) continue;
            Id relId = (Id) w.id;
            incomingIds.add(relId);
            if (existing.containsKey(relId)) {
                EventRelation er = existing.get(relId);
                er.Status = w.response;
                toUpdate.add(er);
            } else {
                EventRelation er = new EventRelation(
                    EventId = eventId,
                    RelationId = relId,
                    Status = w.response,
                    IsInvitee = true
                );
                toInsert.add(er);
            }
        }
        for (Id relId : existing.keySet()) {
            if (!incomingIds.contains(relId)) {
                toDelete.add(existing.get(relId));
            }
        }
        if (!toInsert.isEmpty()) insert toInsert;
        if (!toUpdate.isEmpty()) update toUpdate;
        if (!toDelete.isEmpty()) delete toDelete;
    }
}