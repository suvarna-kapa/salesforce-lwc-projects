public with sharing class ClaudeAIController {

    // ─── Gemini AI Callout ───────────────────────────────────────────────────
    @AuraEnabled
    public static String callClaudeAI(String systemPrompt, String userMessage) {
        try {
            HttpRequest req = new HttpRequest();
            req.setEndpoint('callout:Gemini_AI/v1beta/models/gemini-2.0-flash:generateContent');
            req.setMethod('POST');
            req.setHeader('Content-Type', 'application/json');
            String combinedPrompt = systemPrompt + '\n\n' + userMessage;
            Map<String, Object> textPart = new Map<String, Object>{ 'text' => combinedPrompt };
            Map<String, Object> userContent = new Map<String, Object>{
                'role' => 'user', 'parts' => new List<Object>{ textPart }
            };
            req.setBody(JSON.serialize(new Map<String, Object>{ 'contents' => new List<Object>{ userContent } }));
            req.setTimeout(30000);
            Http http = new Http();
            HttpResponse res = http.send(req);
            if (res.getStatusCode() == 200) {
                Map<String, Object> parsed  = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
                List<Object> candidates     = (List<Object>) parsed.get('candidates');
                Map<String, Object> first   = (Map<String, Object>) candidates[0];
                Map<String, Object> content = (Map<String, Object>) first.get('content');
                List<Object> parts          = (List<Object>) content.get('parts');
                Map<String, Object> part    = (Map<String, Object>) parts[0];
                return (String) part.get('text');
            } else {
                throw new AuraHandledException('Gemini API error: ' + res.getStatus() + ' ' + res.getBody());
            }
        } catch (Exception e) {
            throw new AuraHandledException('callGeminiAI error: ' + e.getMessage());
        }
    }

    // ─── LEADS ───────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Lead> getLeads(String searchTerm) {
        if (String.isBlank(searchTerm)) {
            return [SELECT Id,FirstName,LastName,Title,Company,Industry,LeadSource,Status,Rating,Email,Phone,Description FROM Lead WHERE IsConverted=false ORDER BY CreatedDate DESC LIMIT 50];
        }
        String q = '%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,FirstName,LastName,Title,Company,Industry,LeadSource,Status,Rating,Email,Phone,Description FROM Lead WHERE IsConverted=false AND (FirstName LIKE:q OR LastName LIKE:q OR Company LIKE:q OR Industry LIKE:q) ORDER BY CreatedDate DESC LIMIT 20];
    }
    @AuraEnabled
    public static String createLead(String firstName,String lastName,String company,String industry,String leadSource,String status,String rating,String description) {
        try {
            String fn = String.isBlank(firstName) ? 'Unknown' : firstName;
            String ln = String.isBlank(lastName) ? fn : lastName;
            Lead l=new Lead(FirstName=fn,LastName=ln,Company=company,Industry=industry,LeadSource=leadSource,Status=status,Rating=rating,Description=description);
            insert l; return l.Id;
        }
        catch(Exception e) { throw new AuraHandledException('createLead: '+e.getMessage()); }
    }
    @AuraEnabled
    public static String updateLeadStatus(String leadName,String newStatus) {
        try {
            String q='%'+String.escapeSingleQuotes(leadName)+'%';
            List<Lead> leads=[SELECT Id,FirstName,LastName,Status FROM Lead WHERE (FirstName LIKE:q OR LastName LIKE:q) AND IsConverted=false LIMIT 1];
            if(leads.isEmpty()) return 'Lead not found: '+leadName;
            leads[0].Status=newStatus; update leads[0];
            return 'Lead '+leads[0].FirstName+' '+leads[0].LastName+' updated to: '+newStatus;
        } catch(Exception e) { throw new AuraHandledException('updateLead: '+e.getMessage()); }
    }

    // ─── CONTACTS ────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Contact> getContacts(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,FirstName,LastName,Title,Account.Name,Email,Phone,Department,LeadSource,Description FROM Contact ORDER BY CreatedDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,FirstName,LastName,Title,Account.Name,Email,Phone,Department,LeadSource,Description FROM Contact WHERE (FirstName LIKE:q OR LastName LIKE:q OR Account.Name LIKE:q) ORDER BY CreatedDate DESC LIMIT 20];
    }
    @AuraEnabled
    public static String createContact(String firstName,String lastName,String email,String phone,String title,String department,String accountName,String description) {
        try {
            Contact c=new Contact(FirstName=firstName,LastName=lastName,Email=email,Phone=phone,Title=title,Department=department,Description=description);
            if(!String.isBlank(accountName)) { List<Account> a=[SELECT Id FROM Account WHERE Name=:accountName LIMIT 1]; if(!a.isEmpty()) c.AccountId=a[0].Id; }
            insert c; return c.Id;
        } catch(Exception e) { throw new AuraHandledException('createContact: '+e.getMessage()); }
    }

    // ─── ACCOUNTS ────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Account> getAccounts(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Name,Industry,Type,Phone,Website,AnnualRevenue,NumberOfEmployees,BillingCity,Description FROM Account ORDER BY CreatedDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Name,Industry,Type,Phone,Website,AnnualRevenue,NumberOfEmployees,BillingCity,Description FROM Account WHERE (Name LIKE:q OR Industry LIKE:q OR BillingCity LIKE:q) ORDER BY CreatedDate DESC LIMIT 20];
    }
    @AuraEnabled
    public static String createAccount(String name,String industry,String type,String phone,String website,String description) {
        try { Account a=new Account(Name=name,Industry=industry,Type=type,Phone=phone,Website=website,Description=description); insert a; return a.Id; }
        catch(Exception e) { throw new AuraHandledException('createAccount: '+e.getMessage()); }
    }

    // ─── OPPORTUNITIES ───────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Opportunity> getOpportunities(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Name,Account.Name,StageName,Amount,CloseDate,Probability,LeadSource,Owner.Name FROM Opportunity ORDER BY CreatedDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Name,Account.Name,StageName,Amount,CloseDate,Probability,LeadSource,Owner.Name FROM Opportunity WHERE (Name LIKE:q OR Account.Name LIKE:q OR StageName LIKE:q) ORDER BY CreatedDate DESC LIMIT 20];
    }
    @AuraEnabled
    public static String createOpportunity(String name,String accountName,String stageName,String closeDate,Decimal amount,String description) {
        try {
            Opportunity o=new Opportunity(Name=name,StageName=stageName,CloseDate=Date.valueOf(closeDate),Amount=amount,Description=description);
            if(!String.isBlank(accountName)) { List<Account> a=[SELECT Id FROM Account WHERE Name=:accountName LIMIT 1]; if(!a.isEmpty()) o.AccountId=a[0].Id; }
            insert o; return o.Id;
        } catch(Exception e) { throw new AuraHandledException('createOpp: '+e.getMessage()); }
    }
    @AuraEnabled
    public static String updateOpportunityStage(String oppName,String newStage) {
        try {
            String q='%'+String.escapeSingleQuotes(oppName)+'%';
            List<Opportunity> opps=[SELECT Id,Name,StageName FROM Opportunity WHERE Name LIKE:q LIMIT 1];
            if(opps.isEmpty()) return 'Opportunity not found: '+oppName;
            opps[0].StageName=newStage; update opps[0];
            return 'Opportunity "'+opps[0].Name+'" updated to: '+newStage;
        } catch(Exception e) { throw new AuraHandledException('updateOpp: '+e.getMessage()); }
    }

    // ─── CASES ───────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Case> getCases(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,CaseNumber,Subject,Status,Priority,Origin,Account.Name,Contact.Name,Description FROM Case ORDER BY CreatedDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,CaseNumber,Subject,Status,Priority,Origin,Account.Name,Contact.Name,Description FROM Case WHERE (Subject LIKE:q OR Account.Name LIKE:q OR Status LIKE:q) ORDER BY CreatedDate DESC LIMIT 20];
    }
    @AuraEnabled
    public static String createCase(String subject,String status,String priority,String origin,String accountName,String description) {
        try {
            Case c=new Case(Subject=subject,Status=status,Priority=priority,Origin=origin,Description=description);
            if(!String.isBlank(accountName)) { List<Account> a=[SELECT Id FROM Account WHERE Name=:accountName LIMIT 1]; if(!a.isEmpty()) c.AccountId=a[0].Id; }
            insert c; return c.Id;
        } catch(Exception e) { throw new AuraHandledException('createCase: '+e.getMessage()); }
    }

    // ─── TASKS ───────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Task> getTasks(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Subject,Status,Priority,ActivityDate,Who.Name,What.Name,Description FROM Task ORDER BY CreatedDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Subject,Status,Priority,ActivityDate,Who.Name,What.Name,Description FROM Task WHERE (Subject LIKE:q OR Status LIKE:q) ORDER BY CreatedDate DESC LIMIT 20];
    }
    @AuraEnabled
    public static String createTask(String subject,String status,String priority,String dueDate,String description) {
        try {
            Task t=new Task(Subject=subject,Status=status,Priority=priority,Description=description);
            if(!String.isBlank(dueDate)) t.ActivityDate=Date.valueOf(dueDate);
            insert t; return t.Id;
        } catch(Exception e) { throw new AuraHandledException('createTask: '+e.getMessage()); }
    }

    // ─── EVENTS ──────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Event> getEvents(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Subject,StartDateTime,EndDateTime,Location,Who.Name,What.Name,Description FROM Event ORDER BY StartDateTime DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Subject,StartDateTime,EndDateTime,Location,Who.Name,What.Name,Description FROM Event WHERE (Subject LIKE:q OR Location LIKE:q) ORDER BY StartDateTime DESC LIMIT 20];
    }
    @AuraEnabled
    public static String createEvent(String subject,String startDateTime,String endDateTime,String location,String description) {
        try {
            Event e=new Event(Subject=subject,StartDateTime=DateTime.valueOf(startDateTime),EndDateTime=DateTime.valueOf(endDateTime),Location=location,Description=description);
            insert e; return e.Id;
        } catch(Exception e2) { throw new AuraHandledException('createEvent: '+e2.getMessage()); }
    }

    // ─── CAMPAIGNS ───────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Campaign> getCampaigns(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Name,Type,Status,StartDate,EndDate,BudgetedCost,ActualCost,NumberOfLeads,NumberOfContacts,Description FROM Campaign ORDER BY CreatedDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Name,Type,Status,StartDate,EndDate,BudgetedCost,ActualCost,NumberOfLeads,NumberOfContacts,Description FROM Campaign WHERE (Name LIKE:q OR Type LIKE:q OR Status LIKE:q) ORDER BY CreatedDate DESC LIMIT 20];
    }
    @AuraEnabled
    public static String createCampaign(String name,String type,String status,String startDate,String endDate,String description) {
        try {
            Campaign c=new Campaign(Name=name,Type=type,Status=status,Description=description);
            if(!String.isBlank(startDate)) c.StartDate=Date.valueOf(startDate);
            if(!String.isBlank(endDate)) c.EndDate=Date.valueOf(endDate);
            insert c; return c.Id;
        } catch(Exception e) { throw new AuraHandledException('createCampaign: '+e.getMessage()); }
    }

    // ─── ASSETS ──────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Asset> getAssets(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Name,Status,SerialNumber,Account.Name,Contact.Name,Product2.Name,PurchaseDate,UsageEndDate,Price,Description FROM Asset ORDER BY CreatedDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Name,Status,SerialNumber,Account.Name,Contact.Name,Product2.Name,PurchaseDate,UsageEndDate,Price,Description FROM Asset WHERE (Name LIKE:q OR Account.Name LIKE:q OR Status LIKE:q) ORDER BY CreatedDate DESC LIMIT 20];
    }
    @AuraEnabled
    public static String createAsset(String name,String status,String accountName,String serialNumber,String description) {
        try {
            Asset a=new Asset(Name=name,Status=status,SerialNumber=serialNumber,Description=description);
            if(!String.isBlank(accountName)) { List<Account> acc=[SELECT Id FROM Account WHERE Name=:accountName LIMIT 1]; if(!acc.isEmpty()) a.AccountId=acc[0].Id; }
            insert a; return a.Id;
        } catch(Exception e) { throw new AuraHandledException('createAsset: '+e.getMessage()); }
    }

    // ─── ORDERS ──────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Order> getOrders(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,OrderNumber,Name,Status,EffectiveDate,Account.Name,TotalAmount,Description FROM Order ORDER BY CreatedDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,OrderNumber,Name,Status,EffectiveDate,Account.Name,TotalAmount,Description FROM Order WHERE (Name LIKE:q OR Account.Name LIKE:q OR Status LIKE:q) ORDER BY CreatedDate DESC LIMIT 20];
    }

    // ─── USERS ───────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<User> getUsers(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Name,Email,Title,Department,IsActive,Profile.Name,UserRole.Name FROM User WHERE IsActive=true ORDER BY Name ASC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Name,Email,Title,Department,IsActive,Profile.Name,UserRole.Name FROM User WHERE IsActive=true AND (Name LIKE:q OR Email LIKE:q OR Department LIKE:q) ORDER BY Name ASC LIMIT 20];
    }

    // ─── GROUPS ──────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Group> getGroups(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Name,Type,Email,OwnerId FROM Group ORDER BY Name ASC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Name,Type,Email,OwnerId FROM Group WHERE (Name LIKE:q OR Type LIKE:q) ORDER BY Name ASC LIMIT 20];
    }

    // ─── PROFILES ────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Profile> getProfiles(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Name,Description FROM Profile ORDER BY Name ASC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Name,Description FROM Profile WHERE Name LIKE:q ORDER BY Name ASC LIMIT 20];
    }

    // ─── ROLES ───────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<UserRole> getRoles(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Name,DeveloperName,ParentRoleId FROM UserRole ORDER BY Name ASC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Name,DeveloperName,ParentRoleId FROM UserRole WHERE Name LIKE:q ORDER BY Name ASC LIMIT 20];
    }

    // ─── QUEUES ──────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Group> getQueues(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Name,Email,Type FROM Group WHERE Type='Queue' ORDER BY Name ASC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Name,Email,Type FROM Group WHERE Type='Queue' AND Name LIKE:q ORDER BY Name ASC LIMIT 20];
    }

    // ─── EMAIL MESSAGES ──────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<EmailMessage> getEmailMessages(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Subject,FromAddress,ToAddress,Status,MessageDate,TextBody FROM EmailMessage ORDER BY MessageDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Subject,FromAddress,ToAddress,Status,MessageDate,TextBody FROM EmailMessage WHERE (Subject LIKE:q OR FromAddress LIKE:q OR ToAddress LIKE:q) ORDER BY MessageDate DESC LIMIT 20];
    }

    // ─── CHATTER POSTS ───────────────────────────────────────────────────────
    @AuraEnabled(cacheable=false)
    public static List<FeedItem> getChatterPosts(String searchTerm) {
        List<FeedItem> allPosts = [SELECT Id,Body,Type,CreatedBy.Name,CreatedDate,CommentCount,LikeCount FROM FeedItem ORDER BY CreatedDate DESC LIMIT 100];
        if(String.isBlank(searchTerm)) { if(allPosts.size() > 50) { List<FeedItem> trimmed = new List<FeedItem>(); for(Integer i=0;i<50;i++) trimmed.add(allPosts[i]); return trimmed; } return allPosts; }
        String term = searchTerm.toLowerCase();
        List<FeedItem> filtered = new List<FeedItem>();
        for(FeedItem f : allPosts) {
            if(f.Body != null && f.Body.toLowerCase().contains(term)) filtered.add(f);
            if(filtered.size() >= 20) break;
        }
        return filtered;
    }
    @AuraEnabled
    public static String createChatterPost(String body, String parentId) {
        try {
            FeedItem post=new FeedItem(Body=body,ParentId=String.isBlank(parentId)?UserInfo.getUserId():parentId,Type='TextPost');
            insert post; return post.Id;
        } catch(Exception e) { throw new AuraHandledException('createChatter: '+e.getMessage()); }
    }

    // ─── REPORTS ─────────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Report> getReports(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Name,DeveloperName,FolderName,LastRunDate,Description FROM Report ORDER BY LastModifiedDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Name,DeveloperName,FolderName,LastRunDate,Description FROM Report WHERE (Name LIKE:q OR FolderName LIKE:q) ORDER BY LastModifiedDate DESC LIMIT 20];
    }

    // ─── DASHBOARDS ──────────────────────────────────────────────────────────
    @AuraEnabled(cacheable=true)
    public static List<Dashboard> getDashboards(String searchTerm) {
        if(String.isBlank(searchTerm)) return [SELECT Id,Title,DeveloperName,FolderName,LastModifiedDate,Description FROM Dashboard ORDER BY LastModifiedDate DESC LIMIT 50];
        String q='%'+String.escapeSingleQuotes(searchTerm)+'%';
        return [SELECT Id,Title,DeveloperName,FolderName,LastModifiedDate,Description FROM Dashboard WHERE (Title LIKE:q OR FolderName LIKE:q) ORDER BY LastModifiedDate DESC LIMIT 20];
    }

    // ─── SLACK ───────────────────────────────────────────────────────────────
    @AuraEnabled
    public static String sendSlackNotification(String message) {
        try {
            HttpRequest req=new HttpRequest();
            req.setEndpoint('callout:Slack_Webhook');
            req.setMethod('POST');
            req.setHeader('Content-Type','application/json');
            req.setBody('{"text":"'+String.escapeSingleQuotes(message)+'"}');
            req.setTimeout(10000);
            Http http=new Http();
            HttpResponse res=http.send(req);
            if(res.getStatusCode()==200) return 'Message delivered to Slack!';
            return 'Slack responded: '+res.getStatus();
        } catch(Exception e) { throw new AuraHandledException('sendSlack: '+e.getMessage()); }
    }
}