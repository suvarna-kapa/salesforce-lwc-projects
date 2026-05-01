public with sharing class ResourceController {

    // Get resources already added to the event
    @AuraEnabled(cacheable=true)
    public static List<ResourceWrapper> getEventResources(Id eventId) {
        List<ResourceWrapper> resources = new List<ResourceWrapper>();
        for (EventRelation er : [
            SELECT RelationId, Relation.Name
            FROM EventRelation
            WHERE EventId = :eventId
            AND Relation.Type = 'Resource'
        ]) {
            resources.add(new ResourceWrapper(er.RelationId, er.Relation.Name));
        }
        return resources;
    }

    // Save selected resources
    @AuraEnabled
    public static void saveEventResources(Id eventId, List<Id> resourceIds) {

        // Remove existing resource relations
        delete [
            SELECT Id
            FROM EventRelation
            WHERE EventId = :eventId
            AND Relation.Type = 'Resource'
        ];

        // Insert new ones
        List<EventRelation> toInsert = new List<EventRelation>();
        for (Id resId : resourceIds) {
            toInsert.add(new EventRelation(
                EventId = eventId,
                RelationId = resId
            ));
        }

        if (!toInsert.isEmpty()) {
            insert toInsert;
        }
    }

    // Wrapper class for UI
    public class ResourceWrapper {
        @AuraEnabled public Id id;
        @AuraEnabled public String name;

        public ResourceWrapper(Id id, String name) {
            this.id = id;
            this.name = name;
        }
    }
}