public with sharing class TaskFieldConfigController {
    @AuraEnabled(cacheable=true)
    public static List<Task_Field_Config__c> getFieldConfig() {
        return [SELECT Id, Field_API_Name__c, Is_Visible__c, Label__c 
                FROM Task_Field_Config__c 
                ORDER BY Field_API_Name__c];
    }
    
    @AuraEnabled
    public static void saveFieldConfig(List<Map<String, Object>> records) {
        // Get existing config records
        Map<String, Task_Field_Config__c> existingMap = new Map<String, Task_Field_Config__c>();
        for (Task_Field_Config__c existing : [
            SELECT Id, Field_API_Name__c, Is_Visible__c, Label__c
            FROM Task_Field_Config__c
        ]) {
            existingMap.put(existing.Field_API_Name__c, existing);
        }

        List<Task_Field_Config__c> toInsert = new List<Task_Field_Config__c>();
        List<Task_Field_Config__c> toUpdate = new List<Task_Field_Config__c>();

        for (Map<String, Object> rec : records) {
            String apiName = (String) rec.get('Field_API_Name__c');
            Boolean isVisible = (Boolean) rec.get('Is_Visible__c');
            String label = (String) rec.get('Label__c');

            if (existingMap.containsKey(apiName)) {
                // ✅ Update existing record visibility
                Task_Field_Config__c existing = existingMap.get(apiName);
                existing.Is_Visible__c = isVisible;
                toUpdate.add(existing);
            } else if (isVisible) {
                // ✅ Auto-create new record only when admin checks it ON
                toInsert.add(new Task_Field_Config__c(
                    Field_API_Name__c = apiName,
                    Label__c = label,
                    Is_Visible__c = true
                ));
            }
            // ✅ If not existing AND unchecked → do nothing (no record needed)
        }

        if (!toUpdate.isEmpty()) update toUpdate;
        if (!toInsert.isEmpty()) insert toInsert;
    }
}