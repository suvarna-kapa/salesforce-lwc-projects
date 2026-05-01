public with sharing class InsertDTController {

    // ── Inner wrapper for combobox options ─────────────────────────────────────
    public class ObjectOption implements Comparable {
        @AuraEnabled public String label;
        @AuraEnabled public String value;
        public ObjectOption(String lbl, String val) {
            this.label = lbl;
            this.value = val;
        }
        public Integer compareTo(Object other) {
            return this.label.compareTo(((ObjectOption) other).label);
        }
    }

    // ── Get All Objects ────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<ObjectOption> getObjects() {
        Map<String, Schema.SObjectType> gd = Schema.getGlobalDescribe();
        List<ObjectOption> result = new List<ObjectOption>();
        for (String key : gd.keySet()) {
            Schema.DescribeSObjectResult dsr = gd.get(key).getDescribe();
            if (dsr.isCreateable() && dsr.isQueryable()) {
                result.add(new ObjectOption(
                    dsr.getLabel() + ' (' + dsr.getName() + ')',
                    dsr.getName()
                ));
            }
        }
        result.sort();
        return result;
    }

    // ── Get Object Fields ──────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Map<String, Object>> getObjectFields(String objectName) {
        Map<String, Schema.SObjectType> gd = Schema.getGlobalDescribe();
        if (!gd.containsKey(objectName)) {
            throw new AuraHandledException('Unknown object: ' + objectName);
        }
        Map<String, Schema.SObjectField> fieldMap =
            gd.get(objectName).getDescribe().fields.getMap();

        List<Map<String, Object>> fields = new List<Map<String, Object>>();
        for (String fieldKey : fieldMap.keySet()) {
            Schema.DescribeFieldResult dfr = fieldMap.get(fieldKey).getDescribe();
            if (!dfr.isAccessible()) continue;
            Map<String, Object> f = new Map<String, Object>();
            f.put('label',      dfr.getLabel());
            f.put('value',      dfr.getName());
            f.put('type',       String.valueOf(dfr.getType()));
            f.put('isExternalId', dfr.isExternalId());
            f.put('isUnique',   dfr.isUnique());
            f.put('isCreateable', dfr.isCreateable());
            f.put('isUpdateable', dfr.isUpdateable());
            fields.add(f);
        }
        return fields;
    }

    // ── Insert Records ─────────────────────────────────────────────────────────
    @AuraEnabled
    public static List<Map<String, Object>> insertRecords(
            String objectName, String recordsJson) {
        return saveRecords(objectName, recordsJson, false, null);
    }

    // ── Update Records ─────────────────────────────────────────────────────────
    @AuraEnabled
    public static List<Map<String, Object>> updateRecords(
            String objectName, String recordsJson) {
        return saveRecords(objectName, recordsJson, true, null);
    }

    // ── Upsert Records ─────────────────────────────────────────────────────────
    @AuraEnabled
    public static List<Map<String, Object>> upsertRecords(
            String objectName, String externalIdField, String recordsJson) {

        Schema.SObjectType objType = Schema.getGlobalDescribe().get(objectName);
        if (objType == null) {
            throw new AuraHandledException('Unknown object: ' + objectName);
        }

        List<Object> rawList = (List<Object>) JSON.deserializeUntyped(recordsJson);
        Map<String, Schema.SObjectField> fieldMap =
            objType.getDescribe().fields.getMap();

        List<SObject> sObjectList = new List<SObject>();
        for (Object rawRec : rawList) {
            Map<String, Object> recMap = (Map<String, Object>) rawRec;
            SObject sobj = objType.newSObject();
            for (String fieldName : recMap.keySet()) {
                String fLow = fieldName.toLowerCase();
                if (!fieldMap.containsKey(fLow)) continue;
                Schema.DescribeFieldResult dfr = fieldMap.get(fLow).getDescribe();
                Object rawVal = recMap.get(fieldName);
                if (rawVal == null) continue;
                String strVal = String.valueOf(rawVal);
                try {
                    Schema.DisplayType dt = dfr.getType();
                    if      (dt == Schema.DisplayType.Boolean)  { sobj.put(dfr.getName(), Boolean.valueOf(strVal)); }
                    else if (dt == Schema.DisplayType.Integer)  { sobj.put(dfr.getName(), Integer.valueOf(strVal)); }
                    else if (dt == Schema.DisplayType.Double
                          || dt == Schema.DisplayType.Currency
                          || dt == Schema.DisplayType.Percent)  { sobj.put(dfr.getName(), Decimal.valueOf(strVal)); }
                    else if (dt == Schema.DisplayType.Date)     { sobj.put(dfr.getName(), Date.valueOf(strVal)); }
                    else if (dt == Schema.DisplayType.DateTime) { sobj.put(dfr.getName(), DateTime.valueOf(strVal)); }
                    else                                        { sobj.put(dfr.getName(), strVal); }
                } catch (Exception e) {
                    // skip bad value — partial success
                }
            }
            sObjectList.add(sobj);
        }

        List<Map<String, Object>> results = new List<Map<String, Object>>();

        if (String.isBlank(externalIdField) || externalIdField.equalsIgnoreCase('Id')) {
            // Upsert on standard Id
            Database.UpsertResult[] uResults = Database.upsert(sObjectList, false);
            for (Database.UpsertResult ur : uResults) {
                Map<String, Object> r = new Map<String, Object>();
                r.put('success',   ur.isSuccess());
                r.put('isCreated', ur.isSuccess() && ur.isCreated());
                r.put('isUpdated', ur.isSuccess() && !ur.isCreated());
                r.put('id',        ur.getId());
                r.put('error',     ur.isSuccess() ? null
                    : ur.getErrors()[0].getMessage());
                results.add(r);
            }
        } else {
            // Upsert on named External ID field
            Schema.SObjectField extIdSField =
                fieldMap.get(externalIdField.toLowerCase());
            if (extIdSField == null) {
                throw new AuraHandledException(
                    'External ID field not found: ' + externalIdField);
            }
            Database.UpsertResult[] uResults =
                Database.upsert(sObjectList, extIdSField, false);
            for (Database.UpsertResult ur : uResults) {
                Map<String, Object> r = new Map<String, Object>();
                r.put('success',   ur.isSuccess());
                r.put('isCreated', ur.isSuccess() && ur.isCreated());
                r.put('isUpdated', ur.isSuccess() && !ur.isCreated());
                r.put('id',        ur.getId());
                r.put('error',     ur.isSuccess() ? null
                    : ur.getErrors()[0].getMessage());
                results.add(r);
            }
        }
        return results;
    }

    // ── Private: shared insert/update logic ───────────────────────────────────
    private static List<Map<String, Object>> saveRecords(
            String objectName, String recordsJson,
            Boolean isUpdate, String matchField) {

        Schema.SObjectType objType = Schema.getGlobalDescribe().get(objectName);
        if (objType == null) {
            throw new AuraHandledException('Unknown object: ' + objectName);
        }

        List<Object> rawList = (List<Object>) JSON.deserializeUntyped(recordsJson);
        Map<String, Schema.SObjectField> fieldMap =
            objType.getDescribe().fields.getMap();

        List<SObject> sObjectList = new List<SObject>();
        for (Object rawRec : rawList) {
            Map<String, Object> recMap = (Map<String, Object>) rawRec;
            SObject sobj = objType.newSObject();
            for (String fieldName : recMap.keySet()) {
                String fLow = fieldName.toLowerCase();
                if (!fieldMap.containsKey(fLow)) continue;
                Schema.DescribeFieldResult dfr = fieldMap.get(fLow).getDescribe();
                Object rawVal = recMap.get(fieldName);
                if (rawVal == null) continue;
                String strVal = String.valueOf(rawVal);
                try {
                    Schema.DisplayType dt = dfr.getType();
                    if      (dt == Schema.DisplayType.Boolean)  { sobj.put(dfr.getName(), Boolean.valueOf(strVal)); }
                    else if (dt == Schema.DisplayType.Integer)  { sobj.put(dfr.getName(), Integer.valueOf(strVal)); }
                    else if (dt == Schema.DisplayType.Double
                          || dt == Schema.DisplayType.Currency
                          || dt == Schema.DisplayType.Percent)  { sobj.put(dfr.getName(), Decimal.valueOf(strVal)); }
                    else if (dt == Schema.DisplayType.Date)     { sobj.put(dfr.getName(), Date.valueOf(strVal)); }
                    else if (dt == Schema.DisplayType.DateTime) { sobj.put(dfr.getName(), DateTime.valueOf(strVal)); }
                    else                                        { sobj.put(dfr.getName(), strVal); }
                } catch (Exception e) {
                    // skip bad value
                }
            }
            sObjectList.add(sobj);
        }

        List<Map<String, Object>> results = new List<Map<String, Object>>();
        if (isUpdate) {
            Database.SaveResult[] sResults = Database.update(sObjectList, false);
            for (Database.SaveResult sr : sResults) {
                Map<String, Object> r = new Map<String, Object>();
                r.put('success', sr.isSuccess());
                r.put('id',      sr.getId());
                r.put('error',   sr.isSuccess() ? null : sr.getErrors()[0].getMessage());
                results.add(r);
            }
        } else {
            Database.SaveResult[] sResults = Database.insert(sObjectList, false);
            for (Database.SaveResult sr : sResults) {
                Map<String, Object> r = new Map<String, Object>();
                r.put('success', sr.isSuccess());
                r.put('id',      sr.getId());
                r.put('error',   sr.isSuccess() ? null : sr.getErrors()[0].getMessage());
                results.add(r);
            }
        }
        return results;
    }
}