public with sharing class DataToolCont {

    @AuraEnabled
    public static Map<String,Object> fetchRecords(String soqlQuery){

        validateQuery(soqlQuery);

        Map<String,Object> response = new Map<String,Object>();

        List<SObject> records = Database.query(soqlQuery);

        response.put('records', records);

        List<Map<String,String>> columns = new List<Map<String,String>>();

        String lowerQuery = soqlQuery.toLowerCase();
        Integer selectIndex = lowerQuery.indexOf('select') + 6;
        Integer fromIndex = lowerQuery.indexOf('from');

        String fieldsPart = soqlQuery.substring(selectIndex,fromIndex).trim();
        List<String> fields = fieldsPart.split(',');

        for(String field : fields){

            field = field.trim();

            Map<String,String> col = new Map<String,String>();

            col.put('label',field);
            col.put('fieldName',field);
            col.put('type','text');

            columns.add(col);
        }

        response.put('columns',columns);

        return response;
    }

   @AuraEnabled
public static List<Map<String,Object>> getObjectFields(String soqlQuery){

    String lowerQuery = soqlQuery.toLowerCase();
    Integer fromIndex = lowerQuery.indexOf('from') + 4;

    String objectName = soqlQuery.substring(fromIndex).trim().split(' ')[0];

    Map<String,Schema.SObjectType> gd = Schema.getGlobalDescribe();

    Schema.SObjectType objType;

    for(String key : gd.keySet()){
        if(key.equalsIgnoreCase(objectName)){
            objType = gd.get(key);
            break;
        }
    }

    Map<String,Schema.SObjectField> fields = objType.getDescribe().fields.getMap();

    List<Map<String,Object>> fieldList = new List<Map<String,Object>>();

    for(Schema.SObjectField f : fields.values()){

        Schema.DescribeFieldResult d = f.getDescribe();

        Map<String,Object> fieldInfo = new Map<String,Object>();

        fieldInfo.put('name', d.getName());
        fieldInfo.put('type', String.valueOf(d.getType()));

        if(d.getType() == Schema.DisplayType.Picklist){

            List<String> pickVals = new List<String>();

            for(Schema.PicklistEntry pe : d.getPicklistValues()){
                pickVals.add(pe.getValue());
            }

            fieldInfo.put('picklistValues', pickVals);
        }

        fieldList.add(fieldInfo);
    }

    return fieldList;
}

  @AuraEnabled
public static List<String> getFieldsForObject(String objectName){

    Map<String,Schema.SObjectType> gd = Schema.getGlobalDescribe();

    Schema.SObjectType objType;

    for(String key : gd.keySet()){
        if(key.equalsIgnoreCase(objectName)){
            objType = gd.get(key);
            break;
        }
    }

    if(objType == null){
        throw new AuraHandledException('Object not found: ' + objectName);
    }

    Map<String,Schema.SObjectField> fields = objType.getDescribe().fields.getMap();

    List<String> fieldNames = new List<String>();

    for(Schema.SObjectField f : fields.values()){
        fieldNames.add(f.getDescribe().getName());
    }

    fieldNames.sort();

    return fieldNames;
}

    @AuraEnabled
    public static String updateRecordsSync(
        String soqlQuery,
        Map<String,String> fieldValues
    ){

        validateQuery(soqlQuery);

        List<SObject> records = Database.query(soqlQuery);

        for(SObject sob : records){

            for(String field : fieldValues.keySet()){

                sob.put(field,fieldValues.get(field));

            }

        }

        update records;

        return records.size() + ' records updated successfully';
    }

    @AuraEnabled
    public static String updateRecordsAsync(
        String soqlQuery,
        Map<String,String> fieldValues
    ){

        validateQuery(soqlQuery);

        System.enqueueJob(
            new MassUpdateQueueable(
                soqlQuery,
                fieldValues
            )
        );

        return 'Async job submitted';
    }

    private static void validateQuery(String soqlQuery){

        if(String.isBlank(soqlQuery)){
            throw new AuraHandledException('SOQL Query required');
        }

        String lowerQuery = soqlQuery.toLowerCase();

        if(!lowerQuery.startsWith('select')){
            throw new AuraHandledException('Only SELECT queries allowed');
        }

    }

    public class MassUpdateQueueable implements Queueable{

        String soqlQuery;
        Map<String,String> fieldValues;

        public MassUpdateQueueable(
            String soqlQuery,
            Map<String,String> fieldValues
        ){

            this.soqlQuery = soqlQuery;
            this.fieldValues = fieldValues;

        }

        public void execute(QueueableContext qc){

            List<SObject> records = Database.query(soqlQuery);

            for(SObject sob : records){

                for(String field : fieldValues.keySet()){

                    sob.put(field,fieldValues.get(field));

                }

            }

            update records;
        }
    }
    @AuraEnabled
public static void logAction(
    String query,
    Map<String,String> fieldValues,
    Integer recordCount,
    String mode
){

    DataTool_Log__c log = new DataTool_Log__c();

    log.User__c = UserInfo.getUserId();
    log.Query__c = query;
    log.Fields_Updated__c = JSON.serialize(fieldValues);
    log.Records_Updated__c = recordCount;
    log.Execution_Mode__c = mode;
    log.Executed_On__c = System.now();

    insert log;

}
@AuraEnabled(cacheable=true)
public static List<DataTool_Log__c> getLogs(){

    return [
        SELECT Id,
               User__r.Name,
               Query__c,
               Fields_Updated__c,
               Records_Updated__c,
               Execution_Mode__c,
               Executed_On__c
        FROM DataTool_Log__c
        ORDER BY CreatedDate DESC
        LIMIT 20
    ];

}
@AuraEnabled
public static Id generateCSVFile(String soqlQuery){

    List<SObject> records = Database.query(soqlQuery);

    if(records.isEmpty()){
        return null;
    }

    String csv = '';

    List<String> headers = new List<String>(
        records[0].getPopulatedFieldsAsMap().keySet()
    );

    csv += String.join(headers, ',') + '\n';

    for(SObject rec : records){
        List<String> row = new List<String>();

        for(String h : headers){
            String val = String.valueOf(rec.get(h));
            row.add('"' + val + '"');
        }

        csv += String.join(row, ',') + '\n';
    }

    ContentVersion cv = new ContentVersion();
    cv.Title = 'DataTool Export';
    cv.PathOnClient = 'DataTool.csv';
    cv.VersionData = Blob.valueOf(csv);

    insert cv;

    return cv.Id;
}


}