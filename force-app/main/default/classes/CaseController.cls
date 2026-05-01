public with sharing class CaseController {
    
    @AuraEnabled(cacheable=true)
    public static List<Support_Case__c> getCases() {
        return [
            SELECT Id, Name, Status__c, 
                   Priority__c, Category__c, 
                   SLA_Due_Date__c,
                   Assigned_Agent__c
            FROM Support_Case__c
            ORDER BY CreatedDate DESC
            LIMIT 50
        ];
    }
}