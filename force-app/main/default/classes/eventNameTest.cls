@IsTest
public class eventNameTest {

    /* ------------------------------------------------------------
       TEST DATA SETUP
    ------------------------------------------------------------ */
    @testSetup
    static void setupData() {

        Account acc = new Account(Name = 'Test Account');
        insert acc;

        // Contact
        Contact con = new Contact(
            FirstName = 'John',
            LastName  = 'Doe',
            Email     = 'john@test.com',
            AccountId = acc.Id
        );
        insert con;

        // Lead
        Lead lead = new Lead(
            FirstName = 'Jane',
            LastName  = 'Smith',
            Company   = 'Test Company'
        );
        insert lead;
    }

    /* ------------------------------------------------------------
       TEST: SEARCH BY ID (CONTACT)
    ------------------------------------------------------------ */
    @IsTest
    static void testSearchById_Contact() {

        Contact con = [SELECT Id FROM Contact LIMIT 1];

        Test.startTest();
        List<eventName.LookupResult> results =
            eventName.search('Contact', con.Id, true);
        Test.stopTest();

        System.assertEquals(1, results.size());
        System.assertEquals(con.Id, results[0].id);
        System.assertEquals('standard:contact', results[0].iconName);
    }

    /* ------------------------------------------------------------
       TEST: SEARCH BY ID (LEAD)
    ------------------------------------------------------------ */
    @IsTest
    static void testSearchById_Lead() {

        Lead lead = [SELECT Id FROM Lead LIMIT 1];

        Test.startTest();
        List<eventName.LookupResult> results =
            eventName.search('Lead', lead.Id, true);
        Test.stopTest();

        System.assertEquals(1, results.size());
        System.assertEquals(lead.Id, results[0].id);
        System.assertEquals('standard:lead', results[0].iconName);
    }

    /* ------------------------------------------------------------
       TEST: SEARCH BY NAME (CONTACT)
    ------------------------------------------------------------ */
    @IsTest
    static void testSearchByName_Contact() {

        Test.startTest();
        List<eventName.LookupResult> results =
            eventName.search('Contact', 'John', false);
        Test.stopTest();

        System.assert(results.size() > 0);
        System.assertEquals('standard:contact', results[0].iconName);
    }

    /* ------------------------------------------------------------
       TEST: SEARCH BY NAME (LEAD)
    ------------------------------------------------------------ */
    @IsTest
    static void testSearchByName_Lead() {

        Test.startTest();
        List<eventName.LookupResult> results =
            eventName.search('Lead', 'Jane', false);
        Test.stopTest();

        System.assert(results.size() > 0);
        System.assertEquals('standard:lead', results[0].iconName);
    }

    /* ------------------------------------------------------------
       TEST: EMPTY OBJECT NAME (EDGE CASE)
    ------------------------------------------------------------ */
    @IsTest
    static void testSearch_EmptyObjectName() {

        Test.startTest();
        List<eventName.LookupResult> results =
            eventName.search('', 'Test', false);
        Test.stopTest();

        System.assertEquals(0, results.size());
    }
}