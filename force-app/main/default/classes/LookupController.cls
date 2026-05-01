public with sharing class LookupController {
    // -------------------------------
    // Serializable class for LWC lookup results
    // -------------------------------
    public class LookupResult {
        @AuraEnabled public String Id;
        @AuraEnabled public String Name;
        @AuraEnabled public String iconName;
        public LookupResult(String Id, String Name, String iconName) {
            this.Id = Id;
            this.Name = Name;
            this.iconName = iconName;
        }
    }
    // -------------------------------
    // Search records for lookup component
    // -------------------------------
    @AuraEnabled(cacheable=true)
    public static List<LookupResult> searchRecords(String objectName, String searchKey, Boolean idSearch) {
        List<LookupResult> results = new List<LookupResult>();
        if (String.isBlank(objectName)) return results;
        List<SObject> records;
        try {
            // -------------------------------
            // Query by Id
            // -------------------------------
            if (idSearch && !String.isBlank(searchKey)) {
                records = Database.query(
                    'SELECT Id, Name FROM ' + objectName + ' WHERE Id = :searchKey LIMIT 1'
                );
            // -------------------------------
            // Query by Name (LIKE search)
            // -------------------------------
            } else if (!String.isBlank(searchKey)) {
                String escapedSearchKey = '%' + String.escapeSingleQuotes(searchKey) + '%';
                records = Database.query(
                    'SELECT Id, Name FROM ' + objectName + ' WHERE Name LIKE \'' + escapedSearchKey + '\' LIMIT 5'
                );
            // -------------------------------
            // Query top 50 records if no searchKey
            // -------------------------------
            } else {
                records = Database.query(
                    'SELECT Id, Name FROM ' + objectName + ' LIMIT 5'
                );
            }
            // -------------------------------
            // Map each record to LookupResult
            // -------------------------------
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
    // -------------------------------
    // Helper: map object API name to standard icon
    // -------------------------------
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
            // Add more objects here as needed
        };
        if (iconMap.containsKey(objectName)) {
            return iconMap.get(objectName);
        }
        return 'standard:default'; // fallback icon
    }
}