public with sharing class DynamicTaskLookup {
    
    @AuraEnabled
    public static List<Map<String, Object>> searchRecords(String objectName, String searchKey) {
        List<Map<String, Object>> results = new List<Map<String, Object>>();
        
        String key = '%' + searchKey + '%';
        String soql = 'SELECT Id, Name FROM ' + objectName + ' WHERE Name LIKE :key LIMIT 10';
        
        List<SObject> records = Database.query(soql);
        
        for (SObject rec : records) {
            results.add(new Map<String, Object>{
                'Id' => rec.get('Id'),
                'Name' => rec.get('Name'),
                'iconName' => getIconForObject(objectName)
            });
        }
        return results;
    }
    
    private static String getIconForObject(String objectName) {
        Map<String, String> iconMap = new Map<String, String>{
            'Account' => 'standard:account',
            'Contact' => 'standard:contact',
            'Opportunity' => 'standard:opportunity',
            'Lead' => 'standard:lead'
        };
        return iconMap.containsKey(objectName) ? iconMap.get(objectName) : 'standard:default';
    }
}