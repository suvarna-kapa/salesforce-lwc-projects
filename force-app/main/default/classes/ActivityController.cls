public with sharing class ActivityController {
    // ---------------------------
    // Get Task Details - UPDATED for multiple contacts
    // ---------------------------
    @AuraEnabled(cacheable=true)
    public static Map<String, Object> getTaskDetails(Id taskId) {
        try {
            Map<String, Object> result = new Map<String, Object>();
            
            // Get the main Task details
            Task task = [
                SELECT Id, Subject, Status, Priority, Description, ActivityDate,
                       OwnerId, Owner.Name,
                       WhoId, Who.Name,
                       WhatId, What.Name,
                       CreatedById, CreatedBy.Name, CreatedDate,
                       LastModifiedById, LastModifiedBy.Name, LastModifiedDate
                FROM Task
                WHERE Id = :taskId
                LIMIT 1
            ];
            
            result.put('Task', task);
            
            // Get Task Relations (for multiple contacts)
            List<TaskRelation> relations = [
                SELECT Id, RelationId, Relation.Name, Relation.Type
                FROM TaskRelation 
                WHERE TaskId = :taskId 
                AND (Relation.Type = 'Contact' OR Relation.Type = 'Lead')
                ORDER BY Relation.Name
            ];
            
            // Create list of contact/lead records
            List<Map<String, Object>> whoRecords = new List<Map<String, Object>>();
            
            // Add primary Who if exists
            if (task.WhoId != null) {
                whoRecords.add(new Map<String, Object>{
                    'Id' => task.WhoId,
                    'Name' => task.Who.Name,
                    'ObjectType' => String.valueOf(task.WhoId).startsWith('003') ? 'Contact' : 'Lead'
                });
            }
            
            // Add other relations
            for (TaskRelation rel : relations) {
                // Skip if already added as primary Who
                if (task.WhoId == null || rel.RelationId != task.WhoId) {
                    whoRecords.add(new Map<String, Object>{
                        'Id' => rel.RelationId,
                        'Name' => rel.Relation.Name,
                        'ObjectType' => rel.Relation.Type
                    });
                }
            }
            
            result.put('WhoRecords', whoRecords);
            
            return result;
            
        } catch (Exception e) {
            throw new AuraHandledException('Failed to load task: ' + e.getMessage());
        }
    }
    
    // ---------------------------
    // Save Task - UPDATED for multiple contacts
    // ---------------------------
    @AuraEnabled
    public static Map<String, Object> saveTask(String taskIdStr, String taskJson, String additionalContactsJson) {
        try {
            System.debug('=== SAVE TASK START ===');
            System.debug('taskIdStr: ' + taskIdStr);
            System.debug('taskJson: ' + taskJson);
            System.debug('additionalContactsJson: ' + additionalContactsJson);
            
            // Parse parameters
            Id taskId = (Id)taskIdStr;
            
            // Parse task data
            Map<String, Object> taskMap = (Map<String, Object>)JSON.deserializeUntyped(taskJson);
            Task updatedTask = new Task();
            updatedTask.Id = taskId;
            
            // Set fields
            if (taskMap.containsKey('Subject')) {
                updatedTask.Subject = String.valueOf(taskMap.get('Subject'));
            }
            if (taskMap.containsKey('Priority')) {
                updatedTask.Priority = String.valueOf(taskMap.get('Priority'));
            }
            if (taskMap.containsKey('Status')) {
                updatedTask.Status = String.valueOf(taskMap.get('Status'));
            }
            if (taskMap.containsKey('Description')) {
                updatedTask.Description = String.valueOf(taskMap.get('Description'));
            }
            if (taskMap.containsKey('ActivityDate')) {
                String activityDateStr = String.valueOf(taskMap.get('ActivityDate'));
                if (activityDateStr != null && activityDateStr != 'null' && activityDateStr != '') {
                    updatedTask.ActivityDate = Date.valueOf(activityDateStr);
                }
            }
            if (taskMap.containsKey('OwnerId')) {
                String ownerId = String.valueOf(taskMap.get('OwnerId'));
                if (ownerId != null && ownerId != 'null' && ownerId != '') {
                    updatedTask.OwnerId = ownerId;
                }
            }
            if (taskMap.containsKey('WhoId')) {
                String whoId = String.valueOf(taskMap.get('WhoId'));
                if (whoId != null && whoId != 'null' && whoId != '') {
                    updatedTask.WhoId = whoId;
                }
            }
            if (taskMap.containsKey('WhatId')) {
                String whatId = String.valueOf(taskMap.get('WhatId'));
                if (whatId != null && whatId != 'null' && whatId != '') {
                    updatedTask.WhatId = whatId;
                }
            }
            
            System.debug('Task to update: ' + updatedTask);
            
            // Update task
            update updatedTask;
            
            // Handle additional contacts
            List<String> additionalContactIds = new List<String>();
            if (additionalContactsJson != null && additionalContactsJson != 'null' && additionalContactsJson != '[]') {
                additionalContactIds = (List<String>)JSON.deserialize(additionalContactsJson, List<String>.class);
            }
            
            System.debug('Additional contacts: ' + additionalContactIds);
            
            // Manage TaskRelation records
            if (!additionalContactIds.isEmpty()) {
                // Delete existing relations for this task
                List<TaskRelation> existingRelations = [
                    SELECT Id FROM TaskRelation 
                    WHERE TaskId = :taskId 
                    AND (Relation.Type = 'Contact' OR Relation.Type = 'Lead')
                ];
                
                if (!existingRelations.isEmpty()) {
                    delete existingRelations;
                }
                
                // Create new relations (including primary Who)
                List<TaskRelation> newRelations = new List<TaskRelation>();
                
                // Add primary Who if exists
                if (updatedTask.WhoId != null) {
                    TaskRelation primaryRel = new TaskRelation();
                    primaryRel.TaskId = taskId;
                    primaryRel.RelationId = updatedTask.WhoId;
                    primaryRel.IsWhat = false;
                    newRelations.add(primaryRel);
                }
                
                // Add additional contacts
                for (String contactId : additionalContactIds) {
                    // Skip if this is the primary WhoId
                    if (contactId != updatedTask.WhoId) {
                        TaskRelation rel = new TaskRelation();
                        rel.TaskId = taskId;
                        rel.RelationId = contactId;
                        rel.IsWhat = false;
                        newRelations.add(rel);
                    }
                }
                
                if (!newRelations.isEmpty()) {
                    insert newRelations;
                }
            } else {
                // If no additional contacts, ensure primary Who is in TaskRelation
                if (updatedTask.WhoId != null) {
                    // Check if relation already exists
                    List<TaskRelation> existingWhoRel = [
                        SELECT Id FROM TaskRelation 
                        WHERE TaskId = :taskId 
                        AND RelationId = :updatedTask.WhoId
                        LIMIT 1
                    ];
                    
                    if (existingWhoRel.isEmpty()) {
                        TaskRelation newRel = new TaskRelation();
                        newRel.TaskId = taskId;
                        newRel.RelationId = updatedTask.WhoId;
                        newRel.IsWhat = false;
                        insert newRel;
                    }
                }
                
                // Delete any other relations
                List<TaskRelation> otherRelations = [
                    SELECT Id FROM TaskRelation 
                    WHERE TaskId = :taskId 
                    AND (Relation.Type = 'Contact' OR Relation.Type = 'Lead')
                    AND RelationId != :updatedTask.WhoId
                ];
                
                if (!otherRelations.isEmpty()) {
                    delete otherRelations;
                }
            }
            
            // Return updated task details
            return getTaskDetails(taskId);
            
        } catch (Exception e) {
            System.debug('Error in saveTask: ' + e.getMessage() + ' | ' + e.getStackTraceString());
            throw new AuraHandledException('Save failed: ' + e.getMessage());
        }
    }
    
    // ---------------------------
    // Picklist Values
    // ---------------------------
    @AuraEnabled(cacheable=true)
    public static List<String> getPicklistValues(String objectName, String fieldName) {
        try {
            List<String> values = new List<String>();
            Schema.DescribeFieldResult f = Schema.getGlobalDescribe()
                .get(objectName)
                .getDescribe()
                .fields
                .getMap()
                .get(fieldName)
                .getDescribe();
            for (Schema.PicklistEntry p : f.getPicklistValues()) {
                values.add(p.getValue());
            }
            return values;
        } catch (Exception e) {
            throw new AuraHandledException('Failed to load picklist: ' + e.getMessage());
        }
    }
    
    // ---------------------------
    // Search Methods
    // ---------------------------
    @AuraEnabled(cacheable=true)
    public static List<LookupResult> searchUsers(String searchKey) {
        try {
            String key = '%' + searchKey + '%';
            List<User> users = [
                SELECT Id, Name
                FROM User
                WHERE IsActive = true AND Name LIKE :key
                ORDER BY Name
                LIMIT 5
            ];
            List<LookupResult> results = new List<LookupResult>();
            for (User u : users) {
                results.add(new LookupResult(u.Id, u.Name, 'standard:user'));
            }
            return results;
        } catch (Exception e) {
            throw new AuraHandledException('Search failed: ' + e.getMessage());
        }
    }
    
    @AuraEnabled(cacheable=true)
    public static List<LookupResult> searchContacts(String searchKey) {
        try {
            String key = '%' + searchKey + '%';
            List<Contact> cons = [
                SELECT Id, Name
                FROM Contact
                WHERE Name LIKE :key
                ORDER BY Name
                LIMIT 5
            ];
            List<LookupResult> results = new List<LookupResult>();
            for (Contact c : cons) {
                results.add(new LookupResult(c.Id, c.Name, 'standard:contact'));
            }
            return results;
        } catch (Exception e) {
            throw new AuraHandledException('Search failed: ' + e.getMessage());
        }
    }
    
    @AuraEnabled(cacheable=true)
    public static List<LookupResult> searchAccounts(String searchKey) {
        try {
            String key = '%' + searchKey + '%';
            List<Account> accs = [
                SELECT Id, Name
                FROM Account
                WHERE Name LIKE :key
                ORDER BY Name
                LIMIT 5
            ];
            List<LookupResult> results = new List<LookupResult>();
            for (Account a : accs) {
                results.add(new LookupResult(a.Id, a.Name, 'standard:account'));
            }
            return results;
        } catch (Exception e) {
            throw new AuraHandledException('Search failed: ' + e.getMessage());
        }
    }
    
    @AuraEnabled(cacheable=true)
    public static List<LookupResult> searchLeads(String searchKey) {
        try {
            String key = '%' + searchKey + '%';
            List<Lead> leads = [
                SELECT Id, Name
                FROM Lead
                WHERE Name LIKE :key
                AND IsConverted = false
                ORDER BY Name
                LIMIT 5
            ];
            List<LookupResult> results = new List<LookupResult>();
            for (Lead l : leads) {
                results.add(new LookupResult(l.Id, l.Name, 'standard:lead'));
            }
            return results;
        } catch (Exception e) {
            throw new AuraHandledException('Search failed: ' + e.getMessage());
        }
    }
    
    // ---------------------------
    // Helper DTO
    // ---------------------------
    public class LookupResult {
        @AuraEnabled public Id Id;
        @AuraEnabled public String Name;
        @AuraEnabled public String iconName;
        public LookupResult(Id id, String name, String iconName) {
            this.Id = id;
            this.Name = name;
            this.iconName = iconName;
        }
    }
}