public with sharing class EventFieldConfigController {
    @AuraEnabled(cacheable=true)
    public static List<Event_Field_Config__c> getFieldConfig() {
        return [SELECT Id, Field_API_Name__c, Is_Visible__c, Label__c 
                FROM Event_Field_Config__c 
                ORDER BY Field_API_Name__c];
    }
    
    @AuraEnabled
    public static void saveFieldConfig(List<Event_Field_Config__c> records) {
        update records;
    }
}