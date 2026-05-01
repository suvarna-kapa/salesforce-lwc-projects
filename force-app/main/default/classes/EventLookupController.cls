public with sharing class EventLookupController {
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
    public static List<LookupResult> searchRecords(
        String objectName,
        String searchKey,
        Boolean idSearch
    ) {
        List<LookupResult> results = new List<LookupResult>();
        if (String.isBlank(objectName)) {
            return results;
        }
        List<SObject> records = new List<SObject>();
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
                    'SELECT Id, Name FROM ' + objectName +
                    ' WHERE Name LIKE \'' + escapedSearchKey + '\' LIMIT 5'
                );
            // -------------------------------
            // Query top records if no searchKey
            // -------------------------------
            } else {
                records = Database.query(
                    'SELECT Id, Name FROM ' + objectName + ' LIMIT 5'
                );
            }
            // -------------------------------
            // Map records to LookupResult
            // -------------------------------
            for (SObject rec : records) {
                results.add(
                    new LookupResult(
                        String.valueOf(rec.get('Id')),
                        String.valueOf(rec.get('Name')),
                        getIconForObject(objectName)
                    )
                );
            }
        } catch (Exception e) {
            System.debug('EventLookupController error: ' + e.getMessage());
        }
        return results;
    }
    // -------------------------------
    // Helper: map object API name to standard icon
    // -------------------------------
    private static String getIconForObject(String objectName) {
        Map<String, String> iconMap = new Map<String, String>{
            'User' => 'standard:user',
            'Group' => 'standard:queue',
            'Contact' => 'standard:contact',
            'Account' => 'standard:account',
            'Lead' => 'standard:lead',
            'Case' => 'standard:case',
            'Opportunity' => 'standard:opportunity',
            'Campaign' => 'standard:campaign'
        };
        return iconMap.containsKey(objectName)
            ? iconMap.get(objectName)
            : 'standard:default';
    }
}