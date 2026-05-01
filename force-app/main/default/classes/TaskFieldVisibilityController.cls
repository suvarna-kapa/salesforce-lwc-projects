public with sharing class TaskFieldVisibilityController {
    @AuraEnabled(cacheable=true)
    public static List<Task_Field_Visibility_del__c> getFieldVisibility() {
        return [SELECT Id, Field_Api_Name__c, Is_Visible__c, Label__c 
                FROM Task_Field_Visibility_del__c 
                ORDER BY Field_Api_Name__c];
    }
    
    @AuraEnabled
    public static void saveFieldVisibility(List<Task_Field_Visibility_del__c> records) {
        update records;
    }
}