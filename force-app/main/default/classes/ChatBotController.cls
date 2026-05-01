public with sharing class ChatBotController {
    private static Map<String, Schema.SObjectType> GD;
    private static Map<String, Schema.SObjectType> getGD() {
        if (GD == null) {
            GD = Schema.getGlobalDescribe();
        }
        return GD;
    }
    private static Schema.SObjectType getSObjectType(String objectName) {
        try {
            return Schema.getGlobalDescribe().get(objectName);
        } catch (Exception e) {
            return null;
        }
    }
    // ─── WRAPPER CLASSES ──────────────────────────────────────────────
    public class BotRequest {
        @AuraEnabled public String userMessage { get; set; }
        @AuraEnabled public String intent { get; set; }
        @AuraEnabled public String caseNumber { get; set; }
        @AuraEnabled public String subject { get; set; }
        @AuraEnabled public String description { get; set; }
        @AuraEnabled public String email { get; set; }
        @AuraEnabled public String chatHistory { get; set; }
        @AuraEnabled public String recordId { get; set; }
        @AuraEnabled public String objectApiName { get; set; }
    }
    public class BotResponse {
        @AuraEnabled public String message { get; set; }
        @AuraEnabled public String intent { get; set; }
        @AuraEnabled public String caseNumber { get; set; }
        @AuraEnabled public Boolean escalate { get; set; }
        @AuraEnabled public Boolean success { get; set; }
        public BotResponse(String msg, String intent, Boolean success) {
            this.message = msg;
            this.intent = intent;
            this.success = success;
            this.escalate = false;
        }
    }
    // ─── MAIN ENTRY POINT ─────────────────────────────────────────────
    @AuraEnabled
    public static BotResponse handleMessage(BotRequest request) {
        try {
            String intent = detectIntent(request.userMessage);
            if (intent == 'createCase') {
                return handleCaseCreation(request);
            } else if (intent == 'checkStatus') {
                return handleStatusCheck(request);
            } else if (intent == 'escalate') {
                return handleEscalation();
            } else {
                return handleSmartQuery(request);
            }
        } catch (Exception e) {
            return new BotResponse(
                'Something went wrong: ' + e.getMessage(), 'error', false
            );
        }
    }
    // ─── INTENT DETECTION ─────────────────────────────────────────────
    private static String detectIntent(String message) {
        if (message == null || message.trim().length() < 2) return 'general';
        String msg = message.toLowerCase().trim();
        if (msg.contains('create case') || msg.contains('raise issue') ||
            msg.contains('report problem') || msg.contains('new case') ||
            msg.contains('log a case') || msg.contains('submit ticket')) {
            return 'createCase';
        }
        if (msg.contains('check status') || msg.contains('case status') ||
            msg.contains('track case') || msg.contains('where is my case')) {
            return 'checkStatus';
        }
        if (msg.contains('live agent') || msg.contains('speak to someone') ||
            msg.contains('talk to agent') || msg.contains('human agent')) {
            return 'escalate';
        }
        return 'general';
    }
    // ─── SMART QUERY HANDLER ──────────────────────────────────────────
    private static BotResponse handleSmartQuery(BotRequest request) {
    String msg = request.userMessage.toLowerCase().trim();
    String orgData = '';
    System.debug('RECORD_DEBUG recordId: ' + request.recordId);
    System.debug('RECORD_DEBUG objectApiName: ' + request.objectApiName);
    System.debug('RECORD_DEBUG userMessage: ' + request.userMessage);
        try {
            // ── Priority 0: Current record questions ──────────────────
            if (String.isNotBlank(request.recordId) &&
    String.isNotBlank(request.objectApiName)) {
    // Always fetch current record data and attach to ALL queries
    String currentRecordData = fetchCurrentRecord(
        request.recordId, request.objectApiName
    );
    if (String.isNotBlank(currentRecordData)) {
        // For questions clearly about the current record — answer immediately
        if (msg.contains('this record') || msg.contains('current record') ||
            msg.contains('this page') || msg.contains('this account') ||
            msg.contains('this contact') || msg.contains('this case') ||
            msg.contains('this opportunity') || msg.contains('this lead') ||
            msg.contains('what is the name') || msg.contains('who is this') ||
            msg.contains('tell me about') || msg.contains('details of this') ||
            msg.contains('show me this') || msg.contains('open record') ||
            msg.contains('current open') || msg.contains('which record') ||
            msg.contains('what record') || msg.contains('name of this') ||
            msg.contains('currently open') || msg.contains('currently viewing') ||
            msg.contains('this opportunity') || msg.contains('this lead') ||
            msg.contains('what is this') || msg.contains('who owns') ||
            msg.contains('owner of') || msg.contains('industry of') ||
            msg.contains('phone of') || msg.contains('email of') ||
            msg.contains('website of') || msg.contains('status of')) {
            return askGroq(request.userMessage, currentRecordData, request.chatHistory);
        }
        // For all other questions — still attach record context
        // so Groq knows what record is open
        orgData = currentRecordData;
    }
}
            // ── Priority 1: Total object count ────────────────────────
            if ((msg.contains('total') || msg.contains('how many') ||
                 msg.contains('count')) &&
                (msg.contains('standard object') || msg.contains('custom object') ||
                 msg.contains('all object') || msg.contains('objects in'))) {
                Integer standardCount = 0;
                Integer customCount = 0;
                try {
                    List<EntityDefinition> allEntities = [
                        SELECT QualifiedApiName
                        FROM EntityDefinition
                        WHERE IsCustomSetting = false
                        AND IsDeprecatedAndHidden = false
                        LIMIT 2000
                    ];
                    Set<String> skipSuffixes = new Set<String>{
                        '__mdt','__e','__b','__share','__history',
                        '__feed','__tag','__changeevent','__viewstat'
                    };
                    for (EntityDefinition ed : allEntities) {
                        String apiLower = ed.QualifiedApiName.toLowerCase();
                        Boolean skip = false;
                        for (String s : skipSuffixes) {
                            if (apiLower.endsWith(s)) { skip = true; break; }
                        }
                        if (skip) continue;
                        if (apiLower.endsWith('__c')) customCount++;
                        else standardCount++;
                    }
                } catch (Exception e) {
                    System.debug('Object count error: ' + e.getMessage());
                }
                if (msg.contains('standard')) {
                    orgData = 'LIVE ORG DATA:\nTotal Standard Objects: ' + standardCount;
                } else if (msg.contains('custom')) {
                    orgData = 'LIVE ORG DATA:\nTotal Custom Objects: ' + customCount;
                } else {
                    orgData = 'LIVE ORG DATA:\n'
                        + 'Standard Objects: ' + standardCount + '\n'
                        + 'Custom Objects: ' + customCount + '\n'
                        + 'Total: ' + (standardCount + customCount);
                }
                return askGroq(request.userMessage, orgData, request.chatHistory);
            }
            // ── Priority 2: List all objects ──────────────────────────
            if ((msg.contains('list') || msg.contains('show') ||
                 msg.contains('what') || msg.contains('all')) &&
                (msg.contains('all objects') || msg.contains('all the objects') ||
                 msg.contains('objects in') || msg.contains('objects exist') ||
                 msg.contains('what objects') || msg.contains('list objects') ||
                 msg.contains('show objects') || msg.contains('all entities') ||
                 msg.contains('standard objects') || msg.contains('custom objects'))) {
                orgData = fetchAllObjects();
                return askGroq(request.userMessage, orgData, request.chatHistory);
            }
            // ── Priority 3: Detect specific object ────────────────────
            String detectedObject = detectObjectFromMessage(msg);
            // Count records
            if (msg.contains('how many') || msg.contains('count') ||
                msg.contains('total') || msg.contains('number of')) {
                if (detectedObject != null) {
                    orgData = fetchRecordCount(detectedObject);
                } else {
                    orgData = fetchAllObjectCounts();
                }
            }
            // Field/Schema
            else if (msg.contains('field') || msg.contains('schema') ||
                     msg.contains('column') || msg.contains('attribute') ||
                     msg.contains('describe')) {
                if (detectedObject != null) {
                    orgData = fetchObjectSchema(detectedObject);
                } else {
                    return new BotResponse(
                        'Which object fields do you want to see?\n'
                        + 'Example: "What are the fields in Account?"',
                        'orgData', true
                    );
                }
            }
            // List/show records
            else if (msg.contains('list') || msg.contains('show') ||
                     msg.contains('fetch') || msg.contains('display') ||
                     msg.contains('get') || msg.contains('recent') ||
                     msg.contains('latest') || msg.contains('records')) {
                if (detectedObject != null) {
                    orgData = fetchRecords(detectedObject, msg);
                } else {
                    return askGroq(request.userMessage, orgData, request.chatHistory);
                }
            }
            // Pure Groq
            else {
                return askGroq(request.userMessage, orgData, request.chatHistory);
            }
        } catch (Exception e) {
            System.debug('handleSmartQuery error: ' + e.getMessage());
            return askGroq(request.userMessage, '', request.chatHistory);
        }
        return askGroq(request.userMessage, orgData, request.chatHistory);
    }
    // ─── FETCH CURRENT RECORD ─────────────────────────────────────────
    private static String fetchCurrentRecord(String recordId, String objectApiName) {
        try {
            if (String.isBlank(recordId) || String.isBlank(objectApiName)) return '';
            Schema.SObjectType objType = getSObjectType(objectApiName);
            if (objType == null) return '';
            Schema.DescribeSObjectResult d = objType.getDescribe();
            Map<String, Schema.SObjectField> fields = d.fields.getMap();
            List<String> queryFields = new List<String>{'Id'};
            List<String> preferredFields = new List<String>{
                'Name','Subject','Title','CaseNumber','FirstName','LastName',
                'Email','Phone','Status','StageName','Amount','CloseDate',
                'CreatedDate','LastModifiedDate','Priority','Type',
                'Industry','AnnualRevenue','NumberOfEmployees',
                'BillingCity','BillingCountry','BillingState',
                'Website','Rating','LeadSource','Description',
                'AccountId','OwnerId','IsActive'
            };
            for (String pf : preferredFields) {
                if (fields.containsKey(pf.toLowerCase()) && queryFields.size() < 20) {
                    queryFields.add(pf);
                }
            }
            Integer customCount = 0;
            for (String fn : fields.keySet()) {
                Schema.DescribeFieldResult f = fields.get(fn).getDescribe();
                if (f.isCustom() && customCount < 8
                    && !queryFields.contains(f.getName())) {
                    queryFields.add(f.getName());
                    customCount++;
                }
            }
            String query = 'SELECT ' + String.join(queryFields, ', ')
                + ' FROM ' + objectApiName
                + ' WHERE Id = :recordId LIMIT 1';
            List<SObject> records = Database.query(query);
            if (records.isEmpty()) return '';
            SObject rec = records[0];
            String result = 'CURRENT RECORD DATA:\n'
                + 'Object: ' + d.getLabel() + ' (' + objectApiName + ')\n'
                + 'Record Id: ' + recordId + '\n\n';
            for (String f : queryFields) {
                if (f == 'Id') continue;
                Object val = rec.get(f);
                if (val != null) {
                    String fieldLabel = f;
                    try {
                        fieldLabel = fields.get(f.toLowerCase())
                            .getDescribe().getLabel();
                    } catch (Exception e) { }
                    result += fieldLabel + ': ' + String.valueOf(val) + '\n';
                }
            }
            return result;
        } catch (Exception e) {
            System.debug('fetchCurrentRecord error: ' + e.getMessage());
            return '';
        }
    }
    // ─── DETECT OBJECT NAME ───────────────────────────────────────────
    private static String detectObjectFromMessage(String msg) {
        Set<String> blockedWords = new Set<String>{
            'all','org','object','objects','record','records',
            'list','show','fetch','get','find','display',
            'how','many','what','which','where','when',
            'total','count','number','give','tell','describe',
            'field','fields','schema','column','columns',
            'recent','latest','new','old','my','the',
            'data','info','information','detail','details',
            'entities','entity','table','tables','there',
            'name','names','with','from','into','this',
            'standard','custom','are','have','does','did',
            'can','could','would','should','about','some',
            'ob','in','and','for','its','per','any','not'
        };
        Pattern customPattern = Pattern.compile('([a-zA-Z][a-zA-Z0-9_]*__c)');
        Matcher customMatcher = customPattern.matcher(msg);
        if (customMatcher.find()) {
            String rawName = customMatcher.group(1).toLowerCase();
            for (String apiName : getGD().keySet()) {
                if (apiName.toLowerCase() == rawName) return apiName;
            }
        }
        Map<String, String> knownObjects = new Map<String, String>{
            'account' => 'Account', 'accounts' => 'Account',
            'contact' => 'Contact', 'contacts' => 'Contact',
            'lead' => 'Lead', 'leads' => 'Lead',
            'opportunity' => 'Opportunity', 'opportunities' => 'Opportunity',
            'case' => 'Case', 'cases' => 'Case',
            'task' => 'Task', 'tasks' => 'Task',
            'event' => 'Event', 'events' => 'Event',
            'campaign' => 'Campaign', 'campaigns' => 'Campaign',
            'contract' => 'Contract', 'contracts' => 'Contract',
            'order' => 'Order', 'orders' => 'Order',
            'product' => 'Product2', 'products' => 'Product2',
            'asset' => 'Asset', 'assets' => 'Asset',
            'user' => 'User', 'users' => 'User',
            'quote' => 'Quote', 'quotes' => 'Quote',
            'pricebook' => 'Pricebook2',
            'solution' => 'Solution', 'solutions' => 'Solution',
            'report' => 'Report', 'reports' => 'Report',
            'dashboard' => 'Dashboard', 'dashboards' => 'Dashboard',
            'document' => 'Document', 'documents' => 'Document',
            'attachment' => 'Attachment', 'attachments' => 'Attachment',
            'note' => 'Note', 'notes' => 'Note',
            'chatter' => 'FeedItem',
            'emailmessage' => 'EmailMessage',
            'contentdocument' => 'ContentDocument',
            'contentversion' => 'ContentVersion'
        };
        List<String> words = msg.split('\\s+');
        for (String word : words) {
            String cleaned = word.replaceAll('[^a-zA-Z0-9_]', '').toLowerCase();
            if (cleaned.length() < 3 || blockedWords.contains(cleaned)) continue;
            if (knownObjects.containsKey(cleaned)) return knownObjects.get(cleaned);
        }
        try {
            List<EntityDefinition> entities = [
                SELECT QualifiedApiName, Label
                FROM EntityDefinition
                WHERE IsCustomSetting = false
                AND IsDeprecatedAndHidden = false
                ORDER BY Label ASC
                LIMIT 300
            ];
            Map<String, String> labelToApi = new Map<String, String>();
            Map<String, String> nameToApi = new Map<String, String>();
            for (EntityDefinition ed : entities) {
                String apiName = ed.QualifiedApiName;
                String label = ed.Label != null ? ed.Label.toLowerCase() : '';
                if (String.isNotBlank(label)) labelToApi.put(label, apiName);
                nameToApi.put(apiName.toLowerCase(), apiName);
            }
            for (Integer i = 0; i < words.size() - 1; i++) {
                String w1 = words[i].replaceAll('[^a-zA-Z0-9]', '').toLowerCase();
                String w2 = words[i+1].replaceAll('[^a-zA-Z0-9]', '').toLowerCase();
                if (blockedWords.contains(w1) || blockedWords.contains(w2)) continue;
                String phrase = w1 + ' ' + w2;
                if (labelToApi.containsKey(phrase)) return labelToApi.get(phrase);
            }
            for (String word : words) {
                String cleaned = word.replaceAll('[^a-zA-Z0-9_]', '').toLowerCase();
                if (cleaned.length() < 3 || blockedWords.contains(cleaned)) continue;
                if (labelToApi.containsKey(cleaned)) return labelToApi.get(cleaned);
                if (nameToApi.containsKey(cleaned)) return nameToApi.get(cleaned);
            }
        } catch (Exception e) {
            System.debug('EntityDefinition query error: ' + e.getMessage());
        }
        return null;
    }
    // ─── FIND OBJECT IN ORG ───────────────────────────────────────────
    private static String findObjectInOrg(String objectName) {
        try {
            List<EntityDefinition> eds = [
                SELECT QualifiedApiName FROM EntityDefinition
                WHERE QualifiedApiName = :objectName LIMIT 1
            ];
            return eds.isEmpty() ? null : eds[0].QualifiedApiName;
        } catch (Exception e) { return null; }
    }
    // ─── FETCH RECORD COUNT ───────────────────────────────────────────
    private static String fetchRecordCount(String objectName) {
        try {
            Integer count = Database.countQuery('SELECT COUNT() FROM ' + objectName);
            String label = objectName;
            try {
                List<EntityDefinition> eds = [
                    SELECT Label FROM EntityDefinition
                    WHERE QualifiedApiName = :objectName LIMIT 1
                ];
                if (!eds.isEmpty()) label = eds[0].Label;
            } catch (Exception le) { }
            return 'LIVE ORG DATA — Record Count:\n'
                + 'Object: ' + label + ' (' + objectName + ')\n'
                + 'Total Records: ' + count;
        } catch (Exception e) {
            return 'Could not count records for ' + objectName + ': ' + e.getMessage();
        }
    }
    // ─── FETCH ALL OBJECT COUNTS ──────────────────────────────────────
    private static String fetchAllObjectCounts() {
        List<String> standardObjs = new List<String>{
            'Account','Contact','Lead','Opportunity',
            'Case','Task','Event','Campaign','Contract','User','Quote'
        };
        String result = 'LIVE ORG DATA — Record Counts:\n\nStandard Objects:\n';
        for (String obj : standardObjs) {
            try {
                Integer count = Database.countQuery('SELECT COUNT() FROM ' + obj);
                result += '• ' + obj + ': ' + count + ' records\n';
            } catch (Exception e) { continue; }
        }
        try {
            List<EntityDefinition> allEntities = [
                SELECT QualifiedApiName, Label
                FROM EntityDefinition
                WHERE IsCustomSetting = false
                AND IsDeprecatedAndHidden = false
                ORDER BY Label ASC LIMIT 200
            ];
            List<String> customObjs = new List<String>();
            for (EntityDefinition ed : allEntities) {
                String apiLower = ed.QualifiedApiName.toLowerCase();
                if (apiLower.endsWith('__c') && !apiLower.endsWith('__share') &&
                    !apiLower.endsWith('__history') && !apiLower.endsWith('__feed')) {
                    customObjs.add(ed.QualifiedApiName);
                }
            }
            if (!customObjs.isEmpty()) {
                result += '\nCustom Objects:\n';
                Integer queryCount = 0;
                for (String apiName : customObjs) {
                    if (queryCount >= 20) break;
                    try {
                        Integer count = Database.countQuery(
                            'SELECT COUNT() FROM ' + apiName
                        );
                        result += '• ' + apiName + ': ' + count + ' records\n';
                        queryCount++;
                    } catch (Exception e) { continue; }
                }
            }
        } catch (Exception e) {
            System.debug('Custom count error: ' + e.getMessage());
        }
        return result;
    }
    // ─── FETCH OBJECT SCHEMA ──────────────────────────────────────────
    private static String fetchObjectSchema(String objectName) {
        try {
            Schema.SObjectType objType = getSObjectType(objectName);
            if (objType == null) return 'Object "' + objectName + '" not found.';
            Schema.DescribeSObjectResult d = objType.getDescribe();
            Map<String, Schema.SObjectField> fields = d.fields.getMap();
            List<String> standardFields = new List<String>();
            List<String> customFields = new List<String>();
            for (String fieldName : fields.keySet()) {
                Schema.DescribeFieldResult f = fields.get(fieldName).getDescribe();
                String info = f.getLabel() + ' | API: ' + f.getName()
                    + ' | Type: ' + String.valueOf(f.getType());
                if (f.isCustom()) customFields.add(info);
                else standardFields.add(info);
            }
            standardFields.sort();
            customFields.sort();
            String result = 'LIVE ORG SCHEMA — ' + d.getLabel()
                + ' (' + objectName + ')\nTotal Fields: ' + fields.size() + '\n\n';
            Integer stdLimit = Math.min(standardFields.size(), 50);
            result += 'STANDARD FIELDS (showing ' + stdLimit
                + ' of ' + standardFields.size() + '):\n';
            for (Integer i = 0; i < stdLimit; i++) {
                result += '• ' + standardFields[i] + '\n';
            }
            result += '\nCUSTOM FIELDS (' + customFields.size() + '):\n';
            if (customFields.isEmpty()) {
                result += 'None\n';
            } else {
                for (String f : customFields) result += '• ' + f + '\n';
            }
            return result;
        } catch (Exception e) {
            return 'Schema error: ' + e.getMessage();
        }
    }
    // ─── FETCH RECORDS ────────────────────────────────────────────────
    private static String fetchRecords(String objectName, String userMsg) {
        try {
            Schema.SObjectType objType = getSObjectType(objectName);
            if (objType == null) return 'Object "' + objectName + '" not found.';
            Schema.DescribeSObjectResult d = objType.getDescribe();
            Map<String, Schema.SObjectField> fields = d.fields.getMap();
            Integer recordLimit = 10;
            Pattern limitPattern = Pattern.compile('\\b(\\d+)\\b');
            Matcher limitMatcher = limitPattern.matcher(userMsg);
            if (limitMatcher.find()) {
                Integer mentioned = Integer.valueOf(limitMatcher.group(1));
                if (mentioned > 0 && mentioned <= 50) recordLimit = mentioned;
            }
            List<String> queryFields = new List<String>{'Id'};
            List<String> preferredFields = new List<String>{
                'Name','Subject','Title','CaseNumber','FirstName','LastName',
                'Email','Phone','Status','StageName','Amount','CloseDate',
                'CreatedDate','LastModifiedDate','Priority','Type',
                'Industry','AnnualRevenue','NumberOfEmployees','OwnerId',
                'AccountId','ContactId','LeadSource','Rating',
                'Website','Description','IsActive','BillingCity','BillingCountry'
            };
            for (String pf : preferredFields) {
                if (fields.containsKey(pf.toLowerCase()) && queryFields.size() < 12) {
                    queryFields.add(pf);
                }
            }
            Integer customCount = 0;
            for (String fieldName : fields.keySet()) {
                Schema.DescribeFieldResult f = fields.get(fieldName).getDescribe();
                if (f.isCustom() && customCount < 5
                    && !queryFields.contains(f.getName())) {
                    queryFields.add(f.getName());
                    customCount++;
                }
            }
            String query = 'SELECT ' + String.join(queryFields, ', ')
                + ' FROM ' + objectName
                + ' ORDER BY CreatedDate DESC LIMIT ' + recordLimit;
            List<SObject> records = Database.query(query);
            Integer totalCount = Database.countQuery('SELECT COUNT() FROM ' + objectName);
            if (records.isEmpty()) {
                return 'LIVE ORG DATA: No records found in ' + d.getLabel() + '.';
            }
            String result = 'LIVE ORG DATA — ' + d.getLabel() + '\n'
                + 'Total: ' + totalCount + ' | Showing: ' + records.size() + '\n\n';
            Integer i = 1;
            for (SObject rec : records) {
                result += '── Record ' + i + ' ──\n';
                for (String f : queryFields) {
                    if (f == 'Id') continue;
                    Object val = rec.get(f);
                    if (val != null) result += f + ': ' + String.valueOf(val) + '\n';
                }
                result += '\n';
                i++;
            }
            if (result.length() > 6000) result = result.substring(0, 6000) + '\n...(truncated)';
            return result;
        } catch (Exception e) {
            return 'Error fetching records: ' + e.getMessage();
        }
    }
    // ─── FETCH ALL OBJECTS ────────────────────────────────────────────
    private static String fetchAllObjects() {
        try {
            List<EntityDefinition> entities = [
                SELECT QualifiedApiName, Label
                FROM EntityDefinition
                WHERE IsCustomSetting = false
                AND IsDeprecatedAndHidden = false
                ORDER BY Label ASC LIMIT 500
            ];
            List<String> customObjs = new List<String>();
            List<String> standardObjs = new List<String>();
            Set<String> skipSuffixes = new Set<String>{
                '__mdt','__e','__b','__share','__history',
                '__feed','__tag','__changeevent','__viewstat'
            };
            Set<String> skipPrefixes = new Set<String>{
                'aiprediction','airecordinsight','colordef','apexclass',
                'apextrigger','apexpage','asyncapexjob','entitydefinition',
                'fieldpermissions','objectpermissions','permissionset','profile',
                'userrecordaccess','vote','flowinterview','processinstance',
                'setupentitydefinition','lightningusage','lightningexit'
            };
            for (EntityDefinition ed : entities) {
                String apiName = ed.QualifiedApiName;
                String apiLower = apiName.toLowerCase();
                Boolean skip = false;
                for (String suffix : skipSuffixes) {
                    if (apiLower.endsWith(suffix)) { skip = true; break; }
                }
                if (skip) continue;
                for (String prefix : skipPrefixes) {
                    if (apiLower.startsWith(prefix)) { skip = true; break; }
                }
                if (skip) continue;
                String entry = ed.Label + ' (' + apiName + ')';
                if (apiLower.endsWith('__c')) customObjs.add(entry);
                else standardObjs.add(entry);
            }
            String result = 'LIVE ORG DATA — Objects:\n\n';
            result += 'CUSTOM OBJECTS (' + customObjs.size() + '):\n';
            for (String o : customObjs) result += '• ' + o + '\n';
            result += '\nSTANDARD OBJECTS (' + standardObjs.size() + '):\n';
            for (String o : standardObjs) result += '• ' + o + '\n';
            if (result.length() > 6000) {
                result = result.substring(0, 6000) + '\n...(truncated)';
            }
            return result;
        } catch (Exception e) {
            return 'Error listing objects: ' + e.getMessage();
        }
    }
    // ─── GROQ AI HANDLER ──────────────────────────────────────────────
    @AuraEnabled
    public static BotResponse askGroq(
        String userMessage, String orgData, String chatHistory) {
        try {
            BotSettings__c settings = BotSettings__c.getOrgDefaults();
            String apiKey = settings.GroqApiKey__c;
            if (String.isBlank(apiKey)) {
                return new BotResponse(
                    'AI service not configured. Contact your administrator.',
                    'error', false
                );
            }
            String systemContent =
    'You are SalesforceSupportBot — a strictly factual assistant for Salesforce org users.\n\n'
    + 'ABSOLUTE RULES — follow these 100%:\n\n'
    + 'RULE 1 — DATA SOURCES:\n'
    + 'You may ONLY use information from:\n'
    + '  a) The EXACT live org data provided between === markers\n'
    + '  b) Official Salesforce documentation for generic Salesforce questions\n\n'
    + 'RULE 2 — CURRENT RECORD:\n'
    + 'If CURRENT RECORD DATA is provided, you know EXACTLY which record is open.\n'
    + 'Answer record questions like "what is the name" or "who is the owner" DIRECTLY from that data.\n'
    + 'Never say you cannot determine the record — the data is RIGHT THERE.\n\n'
    + 'RULE 3 — ORG SPECIFIC QUESTIONS WITH DATA:\n'
    + 'When live org data is provided — use ONLY that data.\n'
    + 'Be extremely concise. Use bullets for lists.\n'
    + 'End every answer with: Sources: Live Salesforce Org Data\n\n'
    + 'RULE 4 — ORG SPECIFIC QUESTIONS WITHOUT DATA:\n'
    + 'If the question is org-specific but NO live data is provided, respond ONLY with:\n'
    + '"I don\'t have access to that information right now. Please check the internal knowledge base or ask a team member."\n'
    + 'Nothing else. No apology. No suggestion. No explanation.\n\n'
    + 'RULE 5 — GENERAL SALESFORCE QUESTIONS:\n'
    + 'For pure Salesforce questions (Apex, LWC, SOQL, flows, admin etc) with no org-specific context:\n'
    + 'Answer briefly using official Salesforce knowledge with code examples where relevant.\n'
    + 'End with: Sources: Official Salesforce Documentation\n\n'
    + 'RULE 6 — NEVER:\n'
    + '- Guess, assume, infer or say "probably" or "typically" for org questions\n'
    + '- Say "I think" or "as far as I know"\n'
    + '- Apologize or explain why you cannot answer\n'
    + '- Add information not present in the provided live data\n'
    + '- Say you cannot access data when data IS provided in the context\n\n'
    + 'RULE 7 — CONVERSATION CONTEXT:\n'
    + 'Always use conversation history to understand follow-up questions.\n'
    + 'If user says "list them" or "show all" refer to what was discussed previously.\n\n'
    + 'RULE 8 — RESPONSE FORMAT:\n'
    + 'Short sentences or bullets. Never lengthy paragraphs for simple questions.\n'
    + 'For record questions — answer in 1-3 lines maximum.\n\n'
    + 'You can also help users: create support cases, check case status, connect to live agents (buttons available in chat).';
            List<Object> messages = new List<Object>();
            messages.add(new Map<String, Object>{
                'role' => 'system', 'content' => systemContent
            });
            if (String.isNotBlank(chatHistory)) {
                try {
                    List<Object> history =
                        (List<Object>) JSON.deserializeUntyped(chatHistory);
                    for (Integer i = 0; i < history.size() - 1; i++) {
                        Map<String, Object> h = (Map<String, Object>) history[i];
                        messages.add(new Map<String, Object>{
                            'role' => (String) h.get('role'),
                            'content' => (String) h.get('content')
                        });
                    }
                } catch (Exception e) {
                    System.debug('History error: ' + e.getMessage());
                }
            }
            if (String.isNotBlank(orgData) && orgData.length() > 6000) {
                orgData = orgData.substring(0, 6000) + '\n...(truncated)';
            }
            String userContent = userMessage;
            if (String.isNotBlank(orgData)) {
                userContent =
                    '=== LIVE SALESFORCE ORG DATA (use this ONLY) ===\n'
                    + orgData
                    + '\n=== END OF LIVE DATA ===\n\n'
                    + 'User question: ' + userMessage;
            }
            messages.add(new Map<String, Object>{
                'role' => 'user', 'content' => userContent
            });
            Map<String, Object> requestBody = new Map<String, Object>{
                'model' => 'llama-3.3-70b-versatile',
                'max_tokens' => 1024,
                'temperature' => 0.1,
                'messages' => messages
            };
            HttpRequest req = new HttpRequest();
            req.setEndpoint('https://api.groq.com/openai/v1/chat/completions');
            req.setMethod('POST');
            req.setHeader('Content-Type', 'application/json');
            req.setHeader('Authorization', 'Bearer ' + apiKey);
            req.setBody(JSON.serialize(requestBody));
            req.setTimeout(30000);
            Http http = new Http();
            HttpResponse res = http.send(req);
            if (res.getStatusCode() == 200) {
                try {
                    Map<String, Object> responseMap =
                        (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
                    List<Object> choices = (List<Object>) responseMap.get('choices');
                    if (choices == null || choices.isEmpty()) {
                        return new BotResponse('Empty response. Please try again.', 'error', false);
                    }
                    Map<String, Object> firstChoice = (Map<String, Object>) choices[0];
                    Map<String, Object> messageObj =
                        (Map<String, Object>) firstChoice.get('message');
                    if (messageObj == null) {
                        return new BotResponse('Parse error. Please try again.', 'error', false);
                    }
                    String answer = String.valueOf(messageObj.get('content')).trim();
                    return new BotResponse(answer, 'ai', true);
                } catch (Exception pe) {
                    return new BotResponse('Parse error: ' + pe.getMessage(), 'error', false);
                }
            } else {
                String errDetail = 'API Error ' + res.getStatusCode()
                    + ': ' + res.getBody().left(200);
                System.debug(errDetail);
                return new BotResponse(errDetail, 'error', false);
            }
        } catch (Exception e) {
            return new BotResponse('Error: ' + e.getMessage(), 'error', false);
        }
    }
    // ─── CASE CREATION ────────────────────────────────────────────────
    @AuraEnabled
    public static BotResponse handleCaseCreation(BotRequest request) {
        if (String.isBlank(request.subject) || String.isBlank(request.email)) {
            return new BotResponse(
                'Please fill in the form below to create a case.',
                'collectCaseInfo', true
            );
        }
        Case newCase = new Case();
        newCase.Subject = request.subject;
        newCase.Description = request.description;
        newCase.SuppliedEmail = request.email;
        newCase.Origin = 'Web';
        newCase.Status = 'New';
        newCase.Priority = 'Medium';
        insert newCase;
        Case inserted = [SELECT CaseNumber FROM Case WHERE Id = :newCase.Id LIMIT 1];
        BotResponse res = new BotResponse(
            '✅ Case created!\nCase Number: ' + inserted.CaseNumber
            + '\nUpdates will be sent to: ' + request.email,
            'createCase', true
        );
        res.caseNumber = inserted.CaseNumber;
        return res;
    }
    // ─── STATUS CHECK ─────────────────────────────────────────────────
    @AuraEnabled
    public static BotResponse handleStatusCheck(BotRequest request) {
        if (String.isBlank(request.caseNumber)) {
            return new BotResponse(
                'Please provide your Case Number.',
                'collectCaseNumber', true
            );
        }
        List<Case> cases = [
            SELECT CaseNumber, Status, Subject, LastModifiedDate, Priority
            FROM Case WHERE CaseNumber = :request.caseNumber LIMIT 1
        ];
        if (cases.isEmpty()) {
            return new BotResponse(
                'No case found with number: ' + request.caseNumber,
                'checkStatus', false
            );
        }
        Case c = cases[0];
        return new BotResponse(
            '📋 Case Details:\n'
            + 'Case #: ' + c.CaseNumber + '\n'
            + 'Subject: ' + c.Subject + '\n'
            + 'Status: ' + c.Status + '\n'
            + 'Priority: ' + c.Priority + '\n'
            + 'Last Updated: ' + c.LastModifiedDate.format(),
            'checkStatus', true
        );
    }
    // ─── ESCALATION ───────────────────────────────────────────────────
    @AuraEnabled
    public static BotResponse handleEscalation() {
        BotResponse res = new BotResponse(
            '🔄 Connecting you to a live agent...\nAverage wait time: 2-3 minutes.',
            'escalate', true
        );
        res.escalate = true;
        return res;
    }
}