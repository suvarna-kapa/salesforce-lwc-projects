public class InsertBatch implements Database.Batchable<Map<String, Object>> {
    String objectName;
    List<Map<String, Object>> records;
    public InsertBatch(String obj, List<Map<String, Object>> recs) {
        this.objectName = obj;
        this.records = recs;
    }
    public Iterable<Map<String, Object>> start(Database.BatchableContext bc) {
        return records;
    }
    public void execute(Database.BatchableContext bc, List<Map<String, Object>> scope) {
        Schema.SObjectType objType = Schema.getGlobalDescribe().get(objectName);
        List<SObject> sObjectList = new List<SObject>();
        for(Map<String, Object> recMap : scope){
            SObject sobj = objType.newSObject();
            for(String fieldName : recMap.keySet()){
                sobj.put(fieldName, recMap.get(fieldName));
            }
            sObjectList.add(sobj);
        }
        insert sObjectList;
    }
    public void finish(Database.BatchableContext bc) {
        System.debug('Batch Insert Completed');
    }
}