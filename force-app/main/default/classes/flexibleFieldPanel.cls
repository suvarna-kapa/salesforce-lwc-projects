public with sharing class flexibleFieldPanel {
    
    // ========== WRAPPER CLASSES ==========
    
    public class TaskDetailsWrapper {
        @AuraEnabled public Task Task;
        @AuraEnabled public List<WhoRecord> WhoRecords;
        @AuraEnabled public Map<String, Object> DynamicFieldValues; 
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
    TaskDetailsWrapper wrapper = new TaskDetailsWrapper();
    try {
        // 1️⃣ Get active dynamic field API names
        List<String> dynamicFieldNames = new List<String>();
        List<Task_Dynamic_Field__c> dynFields = [
            SELECT Field_API_Name_del__c
            FROM Task_Dynamic_Field__c
            WHERE Is_Active__c = true
            ORDER BY Display_Order__c
        ];
        for (Task_Dynamic_Field__c df : dynFields) {
            if (String.isNotBlank(df.Field_API_Name_del__c)) {
                dynamicFieldNames.add(df.Field_API_Name_del__c);
            }
        }
        // 2️⃣ Build dynamic SOQL
        String soql = 'SELECT Id, Subject, Status, Priority, Description, ActivityDate, ' +
                      'OwnerId, Owner.Name, WhoId, Who.Name, WhatId, What.Name, ' +
                      'CreatedById, CreatedBy.Name, CreatedDate, ' +
                      'LastModifiedById, LastModifiedBy.Name, LastModifiedDate';
        for (String fName : dynamicFieldNames) {
            soql += ', ' + fName;
        }
        soql += ' FROM Task WHERE Id = :taskId LIMIT 1';
        // 3️⃣ Execute query
        SObject taskSobj = Database.query(soql);
        Task task = (Task)taskSobj;
        // 4️⃣ Build dynamic field values map
        Map<String, Object> dynamicValues = new Map<String, Object>();
        for (String fName : dynamicFieldNames) {
            dynamicValues.put(fName, taskSobj.get(fName));
        }
        wrapper.Task = task;
        wrapper.WhoRecords = getWhoRecords(task);
        wrapper.DynamicFieldValues = dynamicValues;
        return wrapper;
    } catch (Exception e) {
        System.debug('Error in getTaskDetails: ' + e.getMessage());
        // 🔁 Fallback: return standard fields only
        Task fallbackTask = [
            SELECT Id, Subject, Status, Priority, Description, ActivityDate,
                   OwnerId, Owner.Name, WhoId, Who.Name, WhatId, What.Name,
                   CreatedById, CreatedBy.Name, CreatedDate,
                   LastModifiedById, LastModifiedBy.Name, LastModifiedDate
            FROM Task
            WHERE Id = :taskId
            LIMIT 1
        ];
        wrapper.Task = fallbackTask;
        wrapper.WhoRecords = getWhoRecords(fallbackTask);
        wrapper.DynamicFieldValues = new Map<String, Object>();
        return wrapper;
    }
}
    
    @AuraEnabled
public static TaskDetailsWrapper saveTask(String taskIdStr, String taskJson, String additionalContactsJson, String dynamicFieldsJson) {
    try {
        System.debug('=== SAVE TASK START ===');
        System.debug('taskIdStr: ' + taskIdStr);
        System.debug('taskJson: ' + taskJson);
        System.debug('additionalContactsJson: ' + additionalContactsJson);
        System.debug('dynamicFieldsJson: ' + dynamicFieldsJson);
        
        Id taskId = (Id)taskIdStr;
        
        // Parse task data
        Map<String, Object> taskMap = (Map<String, Object>)JSON.deserializeUntyped(taskJson);
        
        // Parse dynamic fields
        Map<String, Object> dynamicFields = new Map<String, Object>();
        if (String.isNotBlank(dynamicFieldsJson)) {
            dynamicFields = (Map<String, Object>) JSON.deserializeUntyped(dynamicFieldsJson);
            System.debug('dynamicFields from JS: ' + dynamicFields);
        }
        System.debug('dynamicFields keys: ' + dynamicFields.keySet());
        
        // ✅ Convert values based on field metadata before setting
        Map<String, Schema.SObjectField> fieldMap = Schema.SObjectType.Task.fields.getMap();
        Map<String, Object> convertedFields = new Map<String, Object>();
        
        for (String fName : dynamicFields.keySet()) {
    Object value = dynamicFields.get(fName);
    
    // Treat empty string as null
    if (value == null || (value instanceof String && String.isBlank((String)value))) {
        convertedFields.put(fName, null);
        continue;
    }
    
    Schema.SObjectField field = fieldMap.get(fName);
    if (field == null) {
        System.debug('Field not found: ' + fName);
        continue;
    }
    
    Schema.DisplayType fieldType = field.getDescribe().getType();
    System.debug('Field: ' + fName + ', Type: ' + fieldType + ', Value: ' + value);
    
    try {
        if (fieldType == Schema.DisplayType.DATE) {
            String dateStr = (String)value;
            if (dateStr.length() >= 10) {
                Date d = Date.valueOf(dateStr.substring(0,10));
                convertedFields.put(fName, d);
                System.debug('Converted DATE: ' + d);
            }
        }
        else if (fieldType == Schema.DisplayType.DATETIME) {
            convertedFields.put(fName, DateTime.valueOf((String)value));
        }
        else if (fieldType == Schema.DisplayType.BOOLEAN) {
            if (value instanceof Boolean) {
                convertedFields.put(fName, value);
            } else if (value instanceof String) {
                convertedFields.put(fName, Boolean.valueOf((String)value));
            }
        }
        else {
            // Text, Picklist, etc. – keep as is
            convertedFields.put(fName, value);
        }
    } catch (Exception ex) {
        System.debug('Error converting field ' + fName + ': ' + ex.getMessage());
        // If conversion fails, set to null
        convertedFields.put(fName, null);
    }
}

 Task updatedTask = new Task();
        updatedTask.Id = taskId;
        
        // Set standard fields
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
            if (String.isNotBlank(activityDateStr)) {
                updatedTask.ActivityDate = Date.valueOf(activityDateStr);
            }
        }
        if (taskMap.containsKey('OwnerId')) {
            String ownerId = String.valueOf(taskMap.get('OwnerId'));
            if (String.isNotBlank(ownerId)) {
                updatedTask.OwnerId = ownerId;
            }
        }
        if (taskMap.containsKey('WhoId')) {
            String whoId = String.valueOf(taskMap.get('WhoId'));
            if (String.isNotBlank(whoId)) {
                updatedTask.WhoId = whoId;
            }
        }
        if (taskMap.containsKey('WhatId')) {
            String whatId = String.valueOf(taskMap.get('WhatId'));
            updatedTask.WhatId = String.isBlank(whatId) ? null : whatId;
        }
        
        // ✅ Set converted dynamic fields (these are already the correct type)
        for (String fName : convertedFields.keySet()) {
            updatedTask.put(fName, convertedFields.get(fName));
            System.debug('Setting field ' + fName + ' = ' + convertedFields.get(fName));
        }
        
        System.debug('Final updatedTask before update: ' + updatedTask);
        
        update updatedTask;
        
        // Handle additional contacts (unchanged – your existing code)
        List<String> additionalContactIds = new List<String>();
        if (String.isNotBlank(additionalContactsJson) && additionalContactsJson != 'null' && additionalContactsJson != '[]') {
            additionalContactIds = (List<String>)JSON.deserialize(additionalContactsJson, List<String>.class);
        }
        
        System.debug('Additional contacts: ' + additionalContactIds);

        
        // Manage TaskRelation records (unchanged)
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
        
        // Return updated task details (getTaskDetails already includes dynamic values)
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
    // Inner class for sorting
private class FieldDefWrapper implements Comparable {
    public Map<String, Object> fieldDef;
    public Integer order;
    
    public FieldDefWrapper(Map<String, Object> def, Integer ord) {
        this.fieldDef = def;
        this.order = ord;
    }
    
    public Integer compareTo(Object obj) {
        FieldDefWrapper other = (FieldDefWrapper) obj;
        return this.order - other.order;
    }
}
 @AuraEnabled
public static List<Map<String, Object>> getAllTaskFieldsWithConfig() {
    
    // Get all Task fields via schema
    Map<String, Schema.SObjectField> fieldMap = Schema.SObjectType.Task.fields.getMap();
    
    // Get all config records (active + inactive)
    Map<String, Task_Dynamic_Field__c> configMap = new Map<String, Task_Dynamic_Field__c>();
    
    for (Task_Dynamic_Field__c cfg : [
        SELECT Id, Field_API_Name_del__c, Is_Active__c, Display_Order__c,
               Field_Type__c, Lookup_Object__c, Picklist_Values__c
        FROM Task_Dynamic_Field__c
    ]) {
        if (String.isNotBlank(cfg.Field_API_Name_del__c)) {
            configMap.put(cfg.Field_API_Name_del__c, cfg);
        }
    }
    
    List<FieldDefWrapper> wrapperList = new List<FieldDefWrapper>();
    
    for (String fieldName : fieldMap.keySet()) {

    Schema.DescribeFieldResult fieldDesc = fieldMap.get(fieldName).getDescribe();

// Skip unsupported field types
Schema.DisplayType t = fieldDesc.getType();

if(
    t == Schema.DisplayType.BASE64 ||
    t == Schema.DisplayType.ADDRESS ||
    t == Schema.DisplayType.LOCATION
){
    continue;
}

    // ❗ Skip system fields
    if(!fieldDesc.isCreateable() || fieldDesc.isCalculated()){
        continue;
    }
        Task_Dynamic_Field__c cfg = configMap.get(fieldName);
        
        // Basic field info
        Map<String, Object> fieldDef = new Map<String, Object>();
        fieldDef.put('apiName', fieldName);
        fieldDef.put('label', fieldDesc.getLabel());
        
        // Visibility and display order
        Boolean isVisible = true;
        Integer displayOrder = 999;
        
        if (cfg != null) {
            isVisible = cfg.Is_Active__c;
            
            if (cfg.Display_Order__c != null) {
                displayOrder = Integer.valueOf(cfg.Display_Order__c);
            }
        }
        
        fieldDef.put('isVisible', isVisible);
        fieldDef.put('displayOrder', displayOrder);
        
        // Field type – use override if present
        String fieldType;
        
        if (cfg != null && String.isNotBlank(cfg.Field_Type__c)) {
            fieldType = cfg.Field_Type__c;
        } else {
            fieldType = fieldDesc.getType().name();
        }
        
        fieldDef.put('fieldType', fieldType);
        
        // Lookup fields
        if (fieldType == 'REFERENCE' || fieldType == 'Lookup') {
            
            String lookupObj = null;
            
            if (cfg != null && String.isNotBlank(cfg.Lookup_Object__c)) {
                lookupObj = cfg.Lookup_Object__c;
            } else {
                List<Schema.SObjectType> refTo = fieldDesc.getReferenceTo();
                
                if (!refTo.isEmpty()) {
                    lookupObj = refTo[0].getDescribe().getName();
                }
            }
            
            fieldDef.put('lookupObject', lookupObj);
        }
        
        // Picklist fields
        if (fieldType == 'PICKLIST' || fieldType == 'Picklist') {
            
            List<String> options = new List<String>();
            
            if (cfg != null && String.isNotBlank(cfg.Picklist_Values__c)) {
                
                for (String val : cfg.Picklist_Values__c.split(',')) {
                    options.add(val.trim());
                }
                
            } else {
                
                for (Schema.PicklistEntry pe : fieldDesc.getPicklistValues()) {
                    options.add(pe.getValue());
                }
            }
            
            fieldDef.put('picklistOptions', options);
        }
        
        wrapperList.add(new FieldDefWrapper(fieldDef, displayOrder));
    }
    
    // Sort by displayOrder
    wrapperList.sort();
    
    // Build final list
    List<Map<String, Object>> results = new List<Map<String, Object>>();
    
    for (FieldDefWrapper w : wrapperList) {
        results.add(w.fieldDef);
    }
    
    return results;
}  
}