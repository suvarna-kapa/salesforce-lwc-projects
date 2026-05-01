@IsTest
public class NameLookupControllerTest {

    /* =====================================================
       TEST DATA SETUP
       Shared test data for all methods
    ===================================================== */
    @testSetup
    static void setupData() {

        Account acc = new Account(Name = 'Test Account');
        insert acc;

        // Contact
        Contact con = new Contact(
            LastName = 'Lookup Contact',
            Email = 'contact@test.com',
            AccountId = acc.Id
        );
        insert con;

        // Lead
        Lead lead = new Lead(
            LastName = 'Lookup Lead',
            Company = 'Test Company'
        );
        insert lead;
    }

    /* =====================================================
       TEST: search by ID (Contact)
    ===================================================== */
    @IsTest
    static void testSearchById_Contact() {

        Contact con = [SELECT Id, Name, Email FROM Contact LIMIT 1];

        Test.startTest();
        List<NameLookupController.LookupResult> results =
            NameLookupController.search(
                'Contact',
                con.Id,
                true
            );
        Test.stopTest();

        System.assertEquals(1, results.size());
        System.assertEquals(con.Id, results[0].id);
        System.assertEquals('standard:contact', results[0].iconName);
        System.assertEquals(con.Email, results[0].subtitle);
    }

    /* =====================================================
       TEST: search by ID (Lead)
    ===================================================== */
    @IsTest
    static void testSearchById_Lead() {

        Lead lead = [SELECT Id, Name, Company FROM Lead LIMIT 1];

        Test.startTest();
        List<NameLookupController.LookupResult> results =
            NameLookupController.search(
                'Lead',
                lead.Id,
                true
            );
        Test.stopTest();

        System.assertEquals(1, results.size());
        System.assertEquals(lead.Id, results[0].id);
        System.assertEquals('standard:lead', results[0].iconName);
        System.assertEquals(lead.Company, results[0].subtitle);
    }

    /* =====================================================
       TEST: search by name (Contact)
    ===================================================== */
    @IsTest
    static void testSearchByName_Contact() {

        Test.startTest();
        List<NameLookupController.LookupResult> results =
            NameLookupController.search(
                'Contact',
                'Lookup',
                false
            );
        Test.stopTest();

        System.assert(results.size() > 0);
        System.assertEquals('standard:contact', results[0].iconName);
    }

    /* =====================================================
       TEST: search by name (Lead)
    ===================================================== */
    @IsTest
    static void testSearchByName_Lead() {

        Test.startTest();
        List<NameLookupController.LookupResult> results =
            NameLookupController.search(
                'Lead',
                'Lookup',
                false
            );
        Test.stopTest();

        System.assert(results.size() > 0);
        System.assertEquals('standard:lead', results[0].iconName);
    }

    /* =====================================================
       TEST: blank object name
    ===================================================== */
    @IsTest
    static void testSearch_BlankObjectName() {

        Test.startTest();
        List<NameLookupController.LookupResult> results =
            NameLookupController.search(
                null,
                'Test',
                false
            );
        Test.stopTest();

        System.assertEquals(0, results.size());
    }

    /* =====================================================
       TEST: unsupported object name
    ===================================================== */
    @IsTest
    static void testSearch_UnsupportedObject() {

        Test.startTest();
        List<NameLookupController.LookupResult> results =
            NameLookupController.search(
                'Account',
                'Test',
                false
            );
        Test.stopTest();

        // Account is not handled → empty result expected
        System.assertEquals(0, results.size());
    }
}