public with sharing class TaskDetailPanelController {
    
    // ========== WRAPPER CLASSES ==========
    
    public class TaskDetailsWrapper {
        @AuraEnabled public Task Task;
        @AuraEnabled public List<WhoRecord> WhoRecords;
    }
     @AuraEnabled(cacheable=true)
    public static User getUserPhoto(Id userId) {
        return [
            SELECT Id, Name, SmallPhotoUrl
            FROM User
            WHERE Id = :userId
            LIMIT 1
        ];
    }
    
    public class WhoRecord {
        @AuraEnabled public String Id;
        @AuraEnabled public String Name;
        @AuraEnabled public String ObjectType;
        @AuraEnabled public String IconName;
        
        public WhoRecord(String id, String name, String objectType, String iconName) {
            this.Id = id;
            this.Name = name;
            this.ObjectType = objectType;
            this.IconName = iconName;
        }
    }
    
    public class LookupResult {
        @AuraEnabled public String Id;
        @AuraEnabled public String Name;
        @AuraEnabled public String iconName;
        @AuraEnabled public String subtitle;
        
        public LookupResult(String Id, String Name, String iconName) {
            this.Id = Id;
            this.Name = Name;
            this.iconName = iconName;
            this.subtitle = '';
        }
        
        public LookupResult(String Id, String Name, String iconName, String subtitle) {
            this.Id = Id;
            this.Name = Name;
            this.iconName = iconName;
            this.subtitle = subtitle;
        }
    }
    
    public class ObjectInfoWrapper implements Comparable {
        @AuraEnabled public String label;
        @AuraEnabled public String apiName;
        @AuraEnabled public String icon;
        
        public ObjectInfoWrapper(String label, String apiName, String icon) {
            this.label = label;
            this.apiName = apiName;
            this.icon = icon;
        }
        
        public Integer compareTo(Object compareTo) {
            ObjectInfoWrapper other = (ObjectInfoWrapper) compareTo;
            return this.label.toLowerCase().compareTo(other.label.toLowerCase());
        }
    }
    
    // ========== TASK METHODS (from ActivityController) ==========
    
    @AuraEnabled(cacheable=true)
    public static TaskDetailsWrapper getTaskDetails(Id taskId) {
        try {
            TaskDetailsWrapper wrapper = new TaskDetailsWrapper();
            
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
            
            wrapper.Task = task;
            wrapper.WhoRecords = getWhoRecords(task);
            
            return wrapper;
            
        } catch (Exception e) {
            throw new AuraHandledException('Failed to load task: ' + e.getMessage());
        }
    }
    
    @AuraEnabled
    public static TaskDetailsWrapper saveTask(String taskIdStr, String taskJson, String additionalContactsJson) {
        try {
            System.debug('=== SAVE TASK START ===');
            System.debug('taskIdStr: ' + taskIdStr);
            System.debug('taskJson: ' + taskJson);
            System.debug('additionalContactsJson: ' + additionalContactsJson);
            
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
    if (String.isBlank(activityDateStr) || activityDateStr == 'null') {
        updatedTask.ActivityDate = null; // ✅ explicitly clear
    } else {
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
    // If empty or "null", explicitly set to null to clear the field
    updatedTask.WhatId = (String.isBlank(whatId) || whatId == 'null') ? null : whatId;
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
    
    private static List<WhoRecord> getWhoRecords(Task task) {
        List<WhoRecord> whoRecords = new List<WhoRecord>();
        
        // Add primary Who if exists
        if (task.WhoId != null) {
            String objectType = String.valueOf(task.WhoId).startsWith('003') ? 'Contact' : 'Lead';
            String iconName = objectType == 'Contact' ? 'standard:contact' : 'standard:lead';
            whoRecords.add(new WhoRecord(task.WhoId, task.Who.Name, objectType, iconName));
        }
        
        // Get Task Relations (for multiple contacts)
        List<TaskRelation> relations = [
            SELECT Id, RelationId, Relation.Name, Relation.Type
            FROM TaskRelation 
            WHERE TaskId = :task.Id 
            AND (Relation.Type = 'Contact' OR Relation.Type = 'Lead')
            ORDER BY Relation.Name
        ];
        
        // Add other relations
        for (TaskRelation rel : relations) {
            // Skip if already added as primary Who
            if (task.WhoId == null || rel.RelationId != task.WhoId) {
                String iconName = rel.Relation.Type == 'Contact' ? 'standard:contact' : 'standard:lead';
                whoRecords.add(new WhoRecord(rel.RelationId, rel.Relation.Name, rel.Relation.Type, iconName));
            }
        }
        
        return whoRecords;
    }
    
    // ========== ASSIGNED TO LOOKUP METHODS (from LookupController) ==========
    
    @AuraEnabled(cacheable=true)
    public static List<LookupResult> searchRecords(String objectName, String searchKey, Boolean idSearch) {
        List<LookupResult> results = new List<LookupResult>();
        if (String.isBlank(objectName)) return results;
        List<SObject> records;
        try {
            // Query by Id
            if (idSearch && !String.isBlank(searchKey)) {
                records = Database.query(
                    'SELECT Id, Name FROM ' + objectName + ' WHERE Id = :searchKey LIMIT 1'
                );
            } 
            // Query by Name (LIKE search)
            else if (!String.isBlank(searchKey)) {
                String escapedSearchKey = '%' + String.escapeSingleQuotes(searchKey) + '%';
                records = Database.query(
                    'SELECT Id, Name FROM ' + objectName + ' WHERE Name LIKE \'' + escapedSearchKey + '\' LIMIT 5'
                );
            } 
            // Query top 50 records if no searchKey
            else {
                records = Database.query(
                    'SELECT Id, Name FROM ' + objectName + ' LIMIT 5'
                );
            }
            // Map each record to LookupResult
            for (SObject rec : records) {
                String icon = getIconForObject(objectName);
                results.add(new LookupResult(
                    String.valueOf(rec.get('Id')),
                    String.valueOf(rec.get('Name')),
                    icon
                ));
            }
        } catch (Exception e) {
            System.debug('LookupController error: ' + e.getMessage());
        }
        return results;
    }
    
    private static String getIconForObject(String objectName) {
        Map<String, String> iconMap = new Map<String, String>{
            'User' => 'standard:user',
            'Contact' => 'standard:contact',
            'Account' => 'standard:account',
            'Lead' => 'standard:lead',
            'Group' => 'standard:queue',  // Correct icon for Queues
            'Case' => 'standard:case',
            'Opportunity' => 'standard:opportunity',
            'Campaign' => 'standard:campaign'
        };
        if (iconMap.containsKey(objectName)) {
            return iconMap.get(objectName);
        }
        return 'standard:default';
    }
    
    // ========== NAME LOOKUP METHODS (from NameLookupController) ==========
    
    @AuraEnabled(cacheable=true)
    public static List<LookupResult> searchNameLookup(String objectName, String searchKey, Boolean idSearch) {
        List<LookupResult> results = new List<LookupResult>();
        if (String.isBlank(objectName)) return results;
        
        // Fetch by ID for current value
        if (idSearch && !String.isBlank(searchKey)) {
            return searchById(objectName, searchKey);
        }
        // Fetch by name for normal search
        return searchByName(objectName, searchKey);
    }
    
    private static List<LookupResult> searchById(String objectName, String recordId) {
        List<LookupResult> results = new List<LookupResult>();
        if (objectName == 'Contact') {
            Contact c = [SELECT Id, Name, Email FROM Contact WHERE Id = :recordId LIMIT 1];
            results.add(new LookupResult(c.Id, c.Name, 'standard:contact', c.Email));
        } else if (objectName == 'Lead') {
            Lead l = [SELECT Id, Name, Company FROM Lead WHERE Id = :recordId LIMIT 1];
            results.add(new LookupResult(l.Id, l.Name, 'standard:lead', l.Company));
        }
        return results;
    }
    
    private static List<LookupResult> searchByName(String objectName, String searchKey) {
        List<LookupResult> results = new List<LookupResult>();
        String key = '%' + searchKey + '%';
        Integer limitSize = String.isBlank(searchKey) ? 5 : 5;
        
        if (objectName == 'Contact') {
            for (Contact c : [
                SELECT Id, Name, Email FROM Contact 
                WHERE Name LIKE :key
                LIMIT :limitSize
            ]) {
                results.add(new LookupResult(c.Id, c.Name, 'standard:contact', c.Email));
            }
        } else if (objectName == 'Lead') {
            for (Lead l : [
                SELECT Id, Name, Company FROM Lead 
                WHERE Name LIKE :key
                LIMIT :limitSize
            ]) {
                results.add(new LookupResult(l.Id, l.Name, 'standard:lead', l.Company));
            }
        }
        return results;
    }
    
    // ========== RELATED TO LOOKUP METHODS (from RelatedToLookupController) ==========
    
    @AuraEnabled(cacheable=true)
    public static List<ObjectInfoWrapper> getAllObjects() {
        List<ObjectInfoWrapper> listObjects = new List<ObjectInfoWrapper>();
        // Add all objects (standard & custom) with proper icons
        listObjects.add(new ObjectInfoWrapper('Accounts', 'Account', 'standard:account'));
        listObjects.add(new ObjectInfoWrapper('Appointment Categories', 'AppointmentCategory__c', 'standard:event'));
        listObjects.add(new ObjectInfoWrapper('Appointment Invitations', 'AppointmentInvitation__c', 'standard:event'));
        listObjects.add(new ObjectInfoWrapper('Asset Relationships', 'AssetRelationship__c', 'standard:relationship'));
        listObjects.add(new ObjectInfoWrapper('Assets', 'Asset', 'standard:asset'));
        listObjects.add(new ObjectInfoWrapper('Assigned Resources', 'AssignedResource__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Books', 'Book__c', 'standard:book'));
        listObjects.add(new ObjectInfoWrapper('Borrow', 'Borrow__c', 'standard:book'));
        listObjects.add(new ObjectInfoWrapper('Campaigns', 'Campaign', 'standard:campaign'));
        listObjects.add(new ObjectInfoWrapper('Cases', 'Case', 'standard:case'));
        listObjects.add(new ObjectInfoWrapper('Catalogs', 'Catalog__c', 'standard:catalog'));
        listObjects.add(new ObjectInfoWrapper('Change Requests', 'ChangeRequest__c', 'standard:case'));
        listObjects.add(new ObjectInfoWrapper('Clouds', 'Cloud__c', 'standard:cloud'));
        listObjects.add(new ObjectInfoWrapper('Clouds 41', 'Cloud41__c', 'standard:cloud'));
        listObjects.add(new ObjectInfoWrapper('Communication Subscription Consents', 'CommunicationSubscriptionConsent__c', 'standard:email'));
        listObjects.add(new ObjectInfoWrapper('Companies', 'Company__c', 'standard:company'));
        listObjects.add(new ObjectInfoWrapper('Company Name', 'CompanyName__c', 'standard:company'));
        listObjects.add(new ObjectInfoWrapper('Contact Requests', 'ContactRequest__c', 'standard:contact'));
        listObjects.add(new ObjectInfoWrapper('Contract Line Items', 'ContractLineItem', 'standard:contract'));
        listObjects.add(new ObjectInfoWrapper('Contracts', 'Contract', 'standard:contract'));
        listObjects.add(new ObjectInfoWrapper('Coupons', 'Coupon__c', 'standard:discount'));
        listObjects.add(new ObjectInfoWrapper('Course', 'Course__c', 'standard:course'));
        listObjects.add(new ObjectInfoWrapper('Credit Memos', 'CreditMemo__c', 'standard:credit_memo'));
        listObjects.add(new ObjectInfoWrapper('Delivery Estimation Setups', 'DeliveryEstimationSetup__c', 'standard:setup'));
        listObjects.add(new ObjectInfoWrapper('Employees', 'Employee__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Entitlements', 'Entitlement', 'standard:entitlement'));
        listObjects.add(new ObjectInfoWrapper('FoodItems', 'FoodItem__c', 'standard:food'));
        listObjects.add(new ObjectInfoWrapper('Fulfillment Orders', 'FulfillmentOrder', 'standard:order'));
        listObjects.add(new ObjectInfoWrapper('Images', 'Image__c', 'standard:image'));
        listObjects.add(new ObjectInfoWrapper('Incidents', 'Incident__c', 'standard:case'));
        listObjects.add(new ObjectInfoWrapper('Invoices', 'Invoice__c', 'standard:invoice'));
        listObjects.add(new ObjectInfoWrapper('Items List', 'ItemList__c', 'standard:product'));
        listObjects.add(new ObjectInfoWrapper('Legal Entities', 'LegalEntity__c', 'standard:company'));
        listObjects.add(new ObjectInfoWrapper('List Emails', 'ListEmail', 'standard:email'));
        listObjects.add(new ObjectInfoWrapper('Location Shipping Carrier Methods', 'LocationShippingCarrierMethod__c', 'standard:location'));
        listObjects.add(new ObjectInfoWrapper('Locations', 'Location__c', 'standard:location'));
        listObjects.add(new ObjectInfoWrapper('Member', 'Member__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Operating Hours Holidays', 'OperatingHoursHoliday__c', 'standard:calendar'));
        listObjects.add(new ObjectInfoWrapper('Opportunities', 'Opportunity', 'standard:opportunity'));
        listObjects.add(new ObjectInfoWrapper('Orders', 'Order', 'standard:order'));
        listObjects.add(new ObjectInfoWrapper('Party Consents', 'PartyConsent__c', 'standard:consent'));
        listObjects.add(new ObjectInfoWrapper('Privacy RTBF Request', 'PrivacyRTBFRequest__c', 'standard:privacy'));
        listObjects.add(new ObjectInfoWrapper('Problems', 'Problem__c', 'standard:case'));
        listObjects.add(new ObjectInfoWrapper('Process Exceptions', 'ProcessException__c', 'standard:process'));
        listObjects.add(new ObjectInfoWrapper('Products', 'Product2', 'standard:product'));
        listObjects.add(new ObjectInfoWrapper('Project Members', 'ProjectMember__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Projects', 'Project__c', 'standard:project'));
        listObjects.add(new ObjectInfoWrapper('Promotion Market Segments', 'PromotionMarketSegment__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Qualifiers', 'PromotionQualifier__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Segment Buyer Groups', 'PromotionSegmentBuyerGroup__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Segment Sales Stores', 'PromotionSegmentSalesStore__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Segments', 'PromotionSegment__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Targets', 'PromotionTarget__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Tiers', 'PromotionTier__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotions', 'Promotion__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Query Editor', 'QueryEditor__c', 'standard:query'));
        listObjects.add(new ObjectInfoWrapper('Resource Absences', 'ResourceAbsence__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Return Order Line Items', 'ReturnOrderLineItem__c', 'standard:order'));
        listObjects.add(new ObjectInfoWrapper('Return Orders', 'ReturnOrder__c', 'standard:order'));
        listObjects.add(new ObjectInfoWrapper('Service Appointments', 'ServiceAppointment__c', 'standard:service_appointment'));
        listObjects.add(new ObjectInfoWrapper('Service Contracts', 'ServiceContract__c', 'standard:contract'));
        listObjects.add(new ObjectInfoWrapper('Service Resources', 'ServiceResource__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Shifts', 'Shift__c', 'standard:shift'));
        listObjects.add(new ObjectInfoWrapper('Shipment Items', 'ShipmentItem__c', 'standard:shipment'));
        listObjects.add(new ObjectInfoWrapper('Shipments', 'Shipment__c', 'standard:shipment'));
        listObjects.add(new ObjectInfoWrapper('Shipping Carrier Methods', 'ShippingCarrierMethod__c', 'standard:shipping'));
        listObjects.add(new ObjectInfoWrapper('Shipping Carriers', 'ShippingCarrier__c', 'standard:shipping'));
        listObjects.add(new ObjectInfoWrapper('Solutions', 'Solution', 'standard:solution'));
        listObjects.add(new ObjectInfoWrapper('Student', 'Student__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Survey', 'Survey__c', 'standard:survey'));
        listObjects.add(new ObjectInfoWrapper('Team', 'Team__c', 'standard:team'));
        listObjects.add(new ObjectInfoWrapper('Team Member', 'TeamMember__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Textbook', 'Textbook__c', 'standard:book'));
        listObjects.add(new ObjectInfoWrapper('Waitlist Participants', 'WaitlistParticipant__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Waitlists', 'Waitlist__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Work Order Line Items', 'WorkOrderLineItem__c', 'standard:work_order'));
        listObjects.add(new ObjectInfoWrapper('Work Orders', 'WorkOrder__c', 'standard:work_order'));
        listObjects.add(new ObjectInfoWrapper('Work Plan Template Entries', 'WorkPlanTemplateEntry__c', 'standard:work_plan'));
        listObjects.add(new ObjectInfoWrapper('Work Plan Templates', 'WorkPlanTemplate__c', 'standard:work_plan'));
        listObjects.add(new ObjectInfoWrapper('Work Plans', 'WorkPlan__c', 'standard:work_plan'));
        listObjects.add(new ObjectInfoWrapper('Work Step Templates', 'WorkStepTemplate__c', 'standard:work_step'));
        listObjects.add(new ObjectInfoWrapper('Work Steps', 'WorkStep__c', 'standard:work_step'));
        // Sort alphabetically by label
        listObjects.sort();
        return listObjects;
    }
    
    @AuraEnabled(cacheable=true)
    public static List<LookupResult> searchRelated(String objectApiName, String searchKey) {
        if (String.isBlank(objectApiName)) return new List<LookupResult>();
        
        String key = '%' + searchKey + '%';
        String soql = 'SELECT Id, Name FROM ' + objectApiName + ' WHERE Name LIKE :key LIMIT 5';
        
        List<SObject> records = Database.query(soql);
        List<LookupResult> results = new List<LookupResult>();
        
        // Find icon for the object
        String icon = getIconForObject(objectApiName);
        
        for (SObject rec : records) {
            results.add(new LookupResult(
                String.valueOf(rec.get('Id')),
                String.valueOf(rec.get('Name')),
                icon
            ));
        }
        
        return results;
    }
    
}