@IsTest
public class EventLookupControllerTest {

    /* -------------------------------------------------
       Test setup data
       ------------------------------------------------- */
    @TestSetup
    static void setupData() {

        // Account
        Account acc = new Account(
            Name = 'Test Account'
        );
        insert acc;

        // Contact
        Contact con = new Contact(
            LastName = 'Test Contact',
            AccountId = acc.Id
        );
        insert con;

        // Lead
        Lead lead = new Lead(
            LastName = 'Test Lead',
            Company = 'Test Company'
        );
        insert lead;
    }

    /* -------------------------------------------------
       searchRecords – ID search
       ------------------------------------------------- */
    @IsTest
    static void testSearchRecords_ById() {

        Contact c = [SELECT Id, Name FROM Contact LIMIT 1];

        Test.startTest();
        List<EventLookupController.LookupResult> results =
            EventLookupController.searchRecords(
                'Contact',
                c.Id,
                true
            );
        Test.stopTest();

        System.assertEquals(1, results.size());
        System.assertEquals(c.Id, results[0].Id);
        System.assertEquals(c.Name, results[0].Name);
        System.assertEquals('standard:contact', results[0].iconName);
    }

    /* -------------------------------------------------
       searchRecords – Name LIKE search
       ------------------------------------------------- */
    @IsTest
    static void testSearchRecords_ByName() {

        Test.startTest();
        List<EventLookupController.LookupResult> results =
            EventLookupController.searchRecords(
                'Contact',
                'Test',
                false
            );
        Test.stopTest();

        System.assert(results.size() > 0);
        System.assertEquals('standard:contact', results[0].iconName);
    }

    /* -------------------------------------------------
       searchRecords – No search key (top records)
       ------------------------------------------------- */
    @IsTest
    static void testSearchRecords_NoSearchKey() {

        Test.startTest();
        List<EventLookupController.LookupResult> results =
            EventLookupController.searchRecords(
                'Account',
                '',
                false
            );
        Test.stopTest();

        System.assert(results.size() > 0);
        System.assertEquals('standard:account', results[0].iconName);
    }

    /* -------------------------------------------------
       searchRecords – Blank object name
       ------------------------------------------------- */
    @IsTest
    static void testSearchRecords_BlankObject() {

        Test.startTest();
        List<EventLookupController.LookupResult> results =
            EventLookupController.searchRecords(
                '',
                'Test',
                false
            );
        Test.stopTest();

        System.assertEquals(0, results.size());
    }

    /* -------------------------------------------------
       searchRecords – Invalid object (exception path)
       ------------------------------------------------- */
    @IsTest
    static void testSearchRecords_InvalidObject() {

        Test.startTest();
        List<EventLookupController.LookupResult> results =
            EventLookupController.searchRecords(
                'InvalidObject__c',
                'Test',
                false
            );
        Test.stopTest();

        // Should NOT throw exception, should return empty list
        System.assertNotEquals(null, results);
        System.assertEquals(0, results.size());
    }
}