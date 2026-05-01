public with sharing class DynamicEventLookupController {
    
    @AuraEnabled
    public static List<Map<String, Object>> searchRecords(String objectName, String searchKey) {
        List<Map<String, Object>> results = new List<Map<String, Object>>();
        
        if (String.isBlank(objectName) || String.isBlank(searchKey)) {
            return results;
        }
        
        String key = '%' + String.escapeSingleQuotes(searchKey) + '%';
        String soql = 'SELECT Id, Name FROM ' + objectName + ' WHERE Name LIKE :key LIMIT 10';
        
        try {
            List<SObject> records = Database.query(soql);
            
            for (SObject rec : records) {
                results.add(new Map<String, Object>{
                    'Id' => rec.get('Id'),
                    'Name' => rec.get('Name'),
                    'iconName' => getIconForObject(objectName)
                });
            }
        } catch (Exception e) {
            System.debug('Error in searchRecords: ' + e.getMessage());
        }
        
        return results;
    }
    
    @AuraEnabled
    public static String getRecordName(String objectName, String recordId) {
        try {
            String soql = 'SELECT Name FROM ' + objectName + ' WHERE Id = :recordId LIMIT 1';
            SObject record = Database.query(soql);
            return (String)record.get('Name');
        } catch (Exception e) {
            System.debug('Error fetching record name: ' + e.getMessage());
            return '';
        }
    }
    
    private static String getIconForObject(String objectName) {
        Map<String, String> iconMap = new Map<String, String>{
            'Account' => 'standard:account',
            'Contact' => 'standard:contact',
            'Opportunity' => 'standard:opportunity',
            'Lead' => 'standard:lead',
            'User' => 'standard:user',
            'Case' => 'standard:case',
            'Campaign' => 'standard:campaign'
        };
        
        if (iconMap.containsKey(objectName)) {
            return iconMap.get(objectName);
        }
        return 'standard:default';
    }
}