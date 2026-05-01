@IsTest
public class TaskDetailPanelControllerTest {

    /* =========================================================
       TEST SETUP (SAFE — CONTACT ONLY)
    ========================================================= */
    @testSetup
    static void setupData() {

        Account acc = new Account(Name = 'Test Account');
        insert acc;

        Contact con1 = new Contact(
            LastName = 'Primary Contact',
            Email = 'p@test.com',
            AccountId = acc.Id
        );
        insert con1;

        Contact con2 = new Contact(
            LastName = 'Secondary Contact',
            Email = 's@test.com',
            AccountId = acc.Id
        );
        insert con2;

        Task t = new Task(
            Subject = 'Test Task',
            Status = 'Not Started',
            Priority = 'Normal',
            ActivityDate = Date.today(),
            WhoId = con1.Id
        );
        insert t;

        // ❗ SAFE: only CONTACT relations
        TaskRelation tr = new TaskRelation(
            TaskId = t.Id,
            RelationId = con2.Id,
            IsWhat = false
        );
        insert tr;
    }

    /* =========================================================
       getTaskDetails
    ========================================================= */
    @IsTest
    static void testGetTaskDetails() {
        Task t = [SELECT Id FROM Task LIMIT 1];

        Test.startTest();
        TaskDetailPanelController.TaskDetailsWrapper wrap =
            TaskDetailPanelController.getTaskDetails(t.Id);
        Test.stopTest();

        System.assertNotEquals(null, wrap);
        System.assertNotEquals(null, wrap.Task);
        System.assert(wrap.WhoRecords.size() >= 1);
    }

    /* =========================================================
       saveTask — WITH additional contacts
    ========================================================= */
    @IsTest
    static void testSaveTaskWithAdditionalContacts() {

        Task t = [SELECT Id, WhoId FROM Task LIMIT 1];
        Contact c2 = [SELECT Id FROM Contact WHERE LastName='Secondary Contact' LIMIT 1];

        Map<String, Object> taskMap = new Map<String, Object>{
            'Subject' => 'Updated Task',
            'Status' => 'Completed',
            'Priority' => 'High',
            'ActivityDate' => String.valueOf(Date.today()),
            'WhoId' => t.WhoId
        };

        List<String> extraContacts = new List<String>{ c2.Id };

        Test.startTest();
        TaskDetailPanelController.TaskDetailsWrapper result =
            TaskDetailPanelController.saveTask(
                String.valueOf(t.Id),
                JSON.serialize(taskMap),
                JSON.serialize(extraContacts)
            );
        Test.stopTest();

        System.assertEquals('Updated Task', result.Task.Subject);
        System.assert(result.WhoRecords.size() >= 1);
    }

    /* =========================================================
       saveTask — NO additional contacts
    ========================================================= */
    @IsTest
    static void testSaveTaskWithoutAdditionalContacts() {

        Task t = [SELECT Id FROM Task LIMIT 1];

        Map<String, Object> taskMap = new Map<String, Object>{
            'Subject' => 'No Extras',
            'Status' => 'In Progress'
        };

        Test.startTest();
        TaskDetailPanelController.saveTask(
            String.valueOf(t.Id),
            JSON.serialize(taskMap),
            null
        );
        Test.stopTest();

        Task updated = [SELECT Subject FROM Task WHERE Id = :t.Id];
        System.assertEquals('No Extras', updated.Subject);
    }

    /* =========================================================
       getPicklistValues
    ========================================================= */
    @IsTest
    static void testGetPicklistValues() {

        Test.startTest();
        List<String> values =
            TaskDetailPanelController.getPicklistValues('Task', 'Status');
        Test.stopTest();

        System.assert(values.size() > 0);
    }

    /* =========================================================
       searchRecords
    ========================================================= */
    @IsTest
    static void testSearchRecords() {

        User u = [SELECT Id, Name FROM User WHERE IsActive = true LIMIT 1];

        Test.startTest();
        List<TaskDetailPanelController.LookupResult> res =
            TaskDetailPanelController.searchRecords('User', u.Name, false);
        Test.stopTest();

        System.assert(res.size() > 0);
    }

    /* =========================================================
       searchNameLookup — Contact
    ========================================================= */
    @IsTest
    static void testSearchNameLookup() {

        Contact c = [SELECT Name FROM Contact LIMIT 1];

        Test.startTest();
        List<TaskDetailPanelController.LookupResult> res =
            TaskDetailPanelController.searchNameLookup('Contact', c.Name, false);
        Test.stopTest();

        System.assert(res.size() > 0);
    }

    /* =========================================================
       getAllObjects
    ========================================================= */
    @IsTest
    static void testGetAllObjects() {

        Test.startTest();
        List<TaskDetailPanelController.ObjectInfoWrapper> objs =
            TaskDetailPanelController.getAllObjects();
        Test.stopTest();

        System.assert(objs.size() > 10);
    }

    /* =========================================================
       searchRelated
    ========================================================= */
    @IsTest
    static void testSearchRelated() {

        Test.startTest();
        List<TaskDetailPanelController.LookupResult> res =
            TaskDetailPanelController.searchRelated('Account', 'Test');
        Test.stopTest();

        System.assertNotEquals(null, res);
    }

    /* =========================================================
       getUserPhoto
    ========================================================= */
    @IsTest
    static void testGetUserPhoto() {

        User u = [SELECT Id FROM User WHERE IsActive = true LIMIT 1];

        Test.startTest();
        User usr = TaskDetailPanelController.getUserPhoto(u.Id);
        Test.stopTest();

        System.assertEquals(u.Id, usr.Id);
    }
}