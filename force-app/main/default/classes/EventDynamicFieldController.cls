public with sharing class EventDynamicFieldController {
    @AuraEnabled(cacheable=true)
    public static List<Event_Dynamic_Field__c> getActiveFields() {
        return [SELECT Id, Field_API_Name__c, Field_Label__c, Field_Type__c,
                       Lookup_Object__c, Picklist_Values__c, Display_Order__c
                FROM Event_Dynamic_Field__c
                WHERE Is_Active__c = true
                ORDER BY Display_Order__c];
    }
}