@IsTest
public class LookupControllerTest {

    /* =========================================================
       TEST SETUP
       Creates reusable data for all tests
    ========================================================= */
    @testSetup
    static void setupData() {

        // Account
        Account acc = new Account(Name = 'Test Account Lookup');
        insert acc;

        // Contact
        Contact con = new Contact(
            LastName = 'Test Contact Lookup',
            AccountId = acc.Id
        );
        insert con;

        // Lead
        Lead lead = new Lead(
            LastName = 'Test Lead Lookup',
            Company = 'Test Company'
        );
        insert lead;

        // Opportunity
        Opportunity opp = new Opportunity(
            Name = 'Test Opportunity Lookup',
            StageName = 'Prospecting',
            CloseDate = Date.today().addDays(30)
        );
        insert opp;

        // Case
        Case cs = new Case(
            Subject = 'Test Case Lookup',
            Status = 'New',
            Origin = 'Phone'
        );
        insert cs;
    }

    /* =========================================================
       TEST: Name-based search (LIKE query)
    ========================================================= */
    @IsTest
    static void testSearchRecords_ByName() {

        Test.startTest();
        List<LookupController.LookupResult> results =
            LookupController.searchRecords(
                'Account',
                'Test',
                false
            );
        Test.stopTest();

        System.assertNotEquals(null, results);
        System.assert(results.size() > 0);
        System.assertEquals('standard:account', results[0].iconName);
    }

    /* =========================================================
       TEST: ID-based search
    ========================================================= */
    @IsTest
    static void testSearchRecords_ById() {

        Contact con = [SELECT Id FROM Contact LIMIT 1];

        Test.startTest();
        List<LookupController.LookupResult> results =
            LookupController.searchRecords(
                'Contact',
                con.Id,
                true
            );
        Test.stopTest();

        System.assertEquals(1, results.size());
        System.assertEquals(con.Id, results[0].Id);
        System.assertEquals('standard:contact', results[0].iconName);
    }

    /* =========================================================
       TEST: No searchKey (top records query)
    ========================================================= */
    @IsTest
    static void testSearchRecords_NoSearchKey() {

        Test.startTest();
        List<LookupController.LookupResult> results =
            LookupController.searchRecords(
                'Lead',
                null,
                false
            );
        Test.stopTest();

        System.assert(results.size() > 0);
        System.assertEquals('standard:lead', results[0].iconName);
    }

    /* =========================================================
       TEST: User lookup (icon mapping)
    ========================================================= */
    @IsTest
    static void testSearchRecords_User() {

        User u = [SELECT Id, Name FROM User WHERE IsActive = true LIMIT 1];

        Test.startTest();
        List<LookupController.LookupResult> results =
            LookupController.searchRecords(
                'User',
                u.Name,
                false
            );
        Test.stopTest();

        System.assert(results.size() > 0);
        System.assertEquals('standard:user', results[0].iconName);
    }

    /* =========================================================
       TEST: Invalid object name (exception-safe)
    ========================================================= */
    @IsTest
    static void testSearchRecords_InvalidObject() {

        Test.startTest();
        List<LookupController.LookupResult> results =
            LookupController.searchRecords(
                'InvalidObject__c',
                'Test',
                false
            );
        Test.stopTest();

        // Should fail silently and return empty list
        System.assertEquals(0, results.size());
    }

    /* =========================================================
       TEST: Blank objectName
    ========================================================= */
    @IsTest
    static void testSearchRecords_BlankObjectName() {

        Test.startTest();
        List<LookupController.LookupResult> results =
            LookupController.searchRecords(
                null,
                'Test',
                false
            );
        Test.stopTest();

        System.assertEquals(0, results.size());
    }
}