public with sharing class EventAttendeesController {
 
    // =========================
    // Wrapper
    // =========================
    public class AttendeeWrapper {
        @AuraEnabled public Id relationId;
        @AuraEnabled public String name;
    }
 
    // =========================
    // GET ATTENDEES (VIEW MODE)
    // =========================
   @AuraEnabled(cacheable=true)
public static List<AttendeeWrapper> getEventAttendees(Id eventId) {
 
    List<AttendeeWrapper> result = new List<AttendeeWrapper>();
    if (eventId == null) return result;
 
    Event ev = [
        SELECT Id, WhoId, OwnerId
        FROM Event
        WHERE Id = :eventId
        LIMIT 1
    ];
 
    List<EventRelation> rels = [
        SELECT RelationId, Relation.Name, IsParent
        FROM EventRelation
        WHERE EventId = :eventId
    ];
 
    for (EventRelation er : rels) {
 
        if (er.RelationId == null) continue;
 
        // ❌ Exclude Name (+1 / multi-name)
        if (er.IsParent) continue;
 
        // ❌ Exclude Name & Organizer safety
        if (er.RelationId == ev.WhoId) continue;
        if (er.RelationId == ev.OwnerId) continue;
 
        String prefix = String.valueOf(er.RelationId).substring(0, 3);
 
        // ✅ Only real People attendees
        if (prefix == '005' || prefix == '003' || prefix == '00Q') {
            AttendeeWrapper w = new AttendeeWrapper();
            w.relationId = er.RelationId;
            w.name = er.Relation != null ? er.Relation.Name : '';
            result.add(w);
        }
    }
 
    return result;
}
 
    // =========================
    // SAVE ATTENDEES (EDIT MODE)
    // =========================
    @AuraEnabled
public static void saveEventAttendees(Id eventId, List<Id> peopleIds) {
 
    if (eventId == null) return;
 
    Event ev = [
        SELECT Id, WhoId, OwnerId
        FROM Event
        WHERE Id = :eventId
        LIMIT 1
    ];
 
    List<EventRelation> allRelations = [
        SELECT Id, RelationId, IsParent
        FROM EventRelation
        WHERE EventId = :eventId
    ];
 
    List<EventRelation> toDelete = new List<EventRelation>();
 
    for (EventRelation er : allRelations) {
 
        if (er.RelationId == null) continue;
 
        // ❌ Never touch Name (+1)
        if (er.IsParent) continue;
 
        // ❌ Never touch Name / Organizer
        if (er.RelationId == ev.WhoId) continue;
        if (er.RelationId == ev.OwnerId) continue;
 
        String prefix = String.valueOf(er.RelationId).substring(0, 3);
 
        if (prefix == '005' || prefix == '003' || prefix == '00Q') {
            toDelete.add(er);
        }
    }
 
    if (!toDelete.isEmpty()) {
        delete toDelete;
    }
 
    List<EventRelation> toInsert = new List<EventRelation>();
 
    for (Id pid : peopleIds) {
 
        // ❌ Never insert Name or Organizer
        if (pid == ev.WhoId || pid == ev.OwnerId) continue;
 
        EventRelation er = new EventRelation();
        er.EventId = eventId;
        er.RelationId = pid;
        toInsert.add(er);
    }
 
    if (!toInsert.isEmpty()) {
        insert toInsert;
    }
}
@AuraEnabled(cacheable=true)
public static List<AttendeeWrapper> searchPeople(String searchKey) {
 
    List<AttendeeWrapper> results = new List<AttendeeWrapper>();
 
    if (String.isBlank(searchKey)) {
        return results;
    }
 
    // SOSL search term
    String term = searchKey + '*';
 
    List<List<SObject>> searchResults = Search.query(
        'FIND :term IN NAME FIELDS ' +
        'RETURNING ' +
        'User(Id, Name WHERE IsActive = true LIMIT 5), ' +
        'Contact(Id, Name LIMIT 5), ' +
        'Lead(Id, Name LIMIT 5)'
    );
 
    // ❌ "group" is reserved → use resultSet
    for (List<SObject> resultSet : searchResults) {
        for (SObject sob : resultSet) {
            AttendeeWrapper w = new AttendeeWrapper();
            w.relationId = (Id) sob.get('Id');
            w.name = (String) sob.get('Name');
            results.add(w);
        }
    }
 
    return results;
}
 
 
}