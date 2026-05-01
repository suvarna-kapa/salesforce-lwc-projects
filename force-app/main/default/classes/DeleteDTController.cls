public with sharing class DeleteDTController {

    /**
     * Preview records before deletion — returns Id + Name (+ any other fields in the query)
     */
    @AuraEnabled
    public static List<SObject> previewRecords(String soqlQuery) {
        validateQuery(soqlQuery);
        return Database.query(soqlQuery);
    }

    /**
     * Inline update — saves edited field values for a single record back to Salesforce.
     * Accepts the sObject API name and a map of fieldName -> value (must include 'Id').
     */
    @AuraEnabled
    public static void updateRecord(String objectApiName, Map<String, Object> fieldValues) {
        if (String.isBlank(objectApiName)) {
            throw new AuraHandledException('Object API name is required');
        }
        if (fieldValues == null || !fieldValues.containsKey('Id')) {
            throw new AuraHandledException('Field values must include Id');
        }

        SObject record = Schema.getGlobalDescribe().get(objectApiName).newSObject();
        record.put('Id', (String) fieldValues.get('Id'));

        Map<String, Schema.SObjectField> fieldMap =
            Schema.getGlobalDescribe().get(objectApiName).getDescribe().fields.getMap();

        for (String field : fieldValues.keySet()) {
            if (field == 'Id') continue;
            if (!fieldMap.containsKey(field.toLowerCase())) continue;
            Schema.DescribeFieldResult dfr = fieldMap.get(field.toLowerCase()).getDescribe();
            if (!dfr.isUpdateable()) continue;

            Object rawValue = fieldValues.get(field);
            Schema.DisplayType fType = dfr.getType();

            if (rawValue == null || String.valueOf(rawValue).trim() == '') {
                record.put(field, null);
            } else if (fType == Schema.DisplayType.BOOLEAN) {
                record.put(field, Boolean.valueOf(String.valueOf(rawValue)));
            } else if (fType == Schema.DisplayType.INTEGER) {
                record.put(field, Integer.valueOf(String.valueOf(rawValue)));
            } else if (fType == Schema.DisplayType.DOUBLE   ||
                       fType == Schema.DisplayType.CURRENCY ||
                       fType == Schema.DisplayType.PERCENT) {
                record.put(field, Decimal.valueOf(String.valueOf(rawValue)));
            } else if (fType == Schema.DisplayType.DATE) {
                record.put(field, Date.valueOf(String.valueOf(rawValue)));
            } else if (fType == Schema.DisplayType.DATETIME) {
                record.put(field, Datetime.valueOf(String.valueOf(rawValue)));
            } else {
                record.put(field, String.valueOf(rawValue));
            }
        }

        try {
            update record;
        } catch (DmlException e) {
            throw new AuraHandledException(e.getDmlMessage(0));
        }
    }

    /**
     * Synchronous delete — supports both soft delete and hard delete.
     */
    @AuraEnabled
    public static List<Map<String, Object>> deleteRecords(String soqlQuery, Boolean hardDelete) {
        validateQuery(soqlQuery);
        List<SObject> records = Database.query(soqlQuery);
        List<Map<String, Object>> response = new List<Map<String, Object>>();
        if (records.isEmpty()) return response;

        if (hardDelete == true) {
            Database.DeleteResult[] results = Database.delete(records, false);
            Database.emptyRecycleBin(records);
            for (Database.DeleteResult dr : results) {
                Map<String, Object> res = new Map<String, Object>();
                res.put('success', dr.isSuccess());
                if (!dr.isSuccess()) res.put('errorMessage', dr.getErrors()[0].getMessage());
                response.add(res);
            }
        } else {
            Database.DeleteResult[] results = Database.delete(records, false);
            for (Database.DeleteResult dr : results) {
                Map<String, Object> res = new Map<String, Object>();
                res.put('success', dr.isSuccess());
                if (!dr.isSuccess()) res.put('errorMessage', dr.getErrors()[0].getMessage());
                response.add(res);
            }
        }
        return response;
    }

    /**
     * Asynchronous delete — queues a background job.
     */
    @AuraEnabled
    public static void deleteRecordsAsync(String soqlQuery, Boolean hardDelete) {
        validateQuery(soqlQuery);
        System.enqueueJob(new MassDeleteQueueable(soqlQuery, hardDelete));
    }

    // ── Validation ──
    private static void validateQuery(String soqlQuery) {
        if (String.isBlank(soqlQuery)) {
            throw new AuraHandledException('SOQL Query is required');
        }
        String lowerQuery = soqlQuery.toLowerCase().trim();
        if (!lowerQuery.startsWith('select')) {
            throw new AuraHandledException('Only SELECT queries are allowed');
        }
        List<String> forbidden = new List<String>{ 'insert', 'update', 'delete', 'upsert', 'merge', 'drop' };
        for (String kw : forbidden) {
            if (lowerQuery.contains(' ' + kw + ' ') || lowerQuery.endsWith(' ' + kw)) {
                throw new AuraHandledException('Invalid query — contains forbidden keyword: ' + kw);
            }
        }
    }

    // ── Queueable for async delete ──
    public class MassDeleteQueueable implements Queueable {
        String soqlQuery;
        Boolean hardDelete;

        public MassDeleteQueueable(String soqlQuery, Boolean hardDelete) {
            this.soqlQuery  = soqlQuery;
            this.hardDelete = hardDelete;
        }

        public void execute(QueueableContext qc) {
            List<SObject> records = Database.query(soqlQuery);
            if (records.isEmpty()) return;
            Database.delete(records, false);
            if (hardDelete == true) Database.emptyRecycleBin(records);
        }
    }
}