public with sharing class NameLookupController {
    @AuraEnabled(cacheable=true)
    public static List<LookupResult> search(String objectName, String searchKey, Boolean idSearch) {
        List<LookupResult> results = new List<LookupResult>();
        if (String.isBlank(objectName)) return results;
        // Fetch by ID for current value
        if (idSearch && !String.isBlank(searchKey)) {
            return searchById(objectName, searchKey);
        }
        // Fetch by name for normal search
        return searchByName(objectName, searchKey);
    }
    // --------------------------------------------
    // SEARCH BY ID
    // --------------------------------------------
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
    // --------------------------------------------
    // SEARCH BY NAME (with limit: 20 for empty, 5 for typed)
    // --------------------------------------------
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
    // --------------------------------------------
    // DTO
    // --------------------------------------------
    public class LookupResult {
        @AuraEnabled public Id id;
        @AuraEnabled public String name;
        @AuraEnabled public String iconName;
        @AuraEnabled public String subtitle;
        public LookupResult(Id id, String name, String iconName, String subtitle) {
            this.id = id;
            this.name = name;
            this.iconName = iconName;
            this.subtitle = subtitle;
        }
    }
}