public with sharing class TaskDetailController {

    @AuraEnabled(cacheable=true)
    public static Task getTask(Id taskId) {
        return [
            SELECT Id, Subject, Status, Priority, ActivityDate,
                   OwnerId, Owner.Name,
                   WhoId, Who.Name,
                   WhatId, What.Name,
                   Description, IsClosed
            FROM Task WHERE Id = :taskId
        ];
    }

    @AuraEnabled
    public static Task saveTask(Task t) {
        upsert t;
        return getTask(t.Id);
    }

    @AuraEnabled(cacheable=true)
    public static Map<String, List<String>> getPicklists() {
        Map<String, List<String>> picklists = new Map<String, List<String>>();
        Schema.DescribeFieldResult statusField = Task.Status.getDescribe();
        List<String> statusValues = new List<String>();
        for(Schema.PicklistEntry pe : statusField.getPicklistValues()) statusValues.add(pe.getLabel());
        picklists.put('Status', statusValues);

        Schema.DescribeFieldResult priorityField = Task.Priority.getDescribe();
        List<String> priorityValues = new List<String>();
        for(Schema.PicklistEntry pe : priorityField.getPicklistValues()) priorityValues.add(pe.getLabel());
        picklists.put('Priority', priorityValues);

        return picklists;
    }

    @AuraEnabled(cacheable=true)
    public static List<sObject> searchUsers(String searchTerm) {
        return [SELECT Id, Name FROM User WHERE Name LIKE :('%' + searchTerm + '%') AND IsActive = true LIMIT 5];
    }

    @AuraEnabled(cacheable=true)
    public static List<sObject> searchWho(String searchTerm) {
        searchTerm = '%' + searchTerm + '%';
        List<sObject> results = new List<sObject>();
        results.addAll([SELECT Id, Name FROM Contact WHERE Name LIKE :searchTerm LIMIT 5]);
        results.addAll([SELECT Id, Name FROM Lead WHERE Name LIKE :searchTerm LIMIT 5]);
        return results;
    }

    @AuraEnabled(cacheable=true)
    public static List<sObject> searchWhat(String searchTerm) {
        searchTerm = '%' + searchTerm + '%';
        List<sObject> results = new List<sObject>();
        results.addAll([SELECT Id, Name FROM Account WHERE Name LIKE :searchTerm LIMIT 5]);
        results.addAll([SELECT Id, Name FROM Opportunity WHERE Name LIKE :searchTerm LIMIT 5]);
        results.addAll([SELECT Id, CaseNumber FROM Case WHERE CaseNumber LIKE :searchTerm LIMIT 5]);
        return results;
    }
}