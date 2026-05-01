@IsTest
public class eventRelatedToTest {

    /* -------------------------------
       Test: getAllObjects()
       ------------------------------- */
    @IsTest
    static void testGetAllObjects() {

        Test.startTest();
        List<eventRelatedTo.ObjectInfoWrapper> results =
            eventRelatedTo.getAllObjects();
        Test.stopTest();

        // Basic assertions
        System.assertNotEquals(null, results, 'Result list should not be null');
        System.assert(results.size() > 0, 'Result list should not be empty');

        // Verify sorting (alphabetical by label)
        for (Integer i = 1; i < results.size(); i++) {
            System.assert(
                results[i - 1].label.toLowerCase()
                    <= results[i].label.toLowerCase(),
                'List should be sorted alphabetically by label'
            );
        }

        // Spot check one known value
        Boolean foundAccount = false;
        for (eventRelatedTo.ObjectInfoWrapper obj : results) {
            if (obj.apiName == 'Account') {
                foundAccount = true;
                System.assertEquals('Accounts', obj.label);
                System.assertEquals('standard:account', obj.icon);
            }
        }
        System.assert(foundAccount, 'Account object should exist in results');
    }

    /* -------------------------------
       Test: search() – VALID OBJECT
       ------------------------------- */
    @IsTest
    static void testSearchWithValidObject() {

        // Create test data
        Account acc = new Account(Name = 'Test Search Account');
        insert acc;

        Test.startTest();
        List<SObject> records =
            eventRelatedTo.search('Account', 'Test');
        Test.stopTest();

        System.assertNotEquals(null, records);
        System.assert(records.size() > 0, 'Should return matching records');
        System.assertEquals(
            'Test Search Account',
            (String)records[0].get('Name')
        );
    }

    /* -------------------------------
       Test: search() – BLANK OBJECT
       ------------------------------- */
    @IsTest
    static void testSearchWithBlankObject() {

        Test.startTest();
        List<SObject> records =
            eventRelatedTo.search('', 'Test');
        Test.stopTest();

        System.assertEquals(
            0,
            records.size(),
            'Blank object name should return empty list'
        );
    }

    /* -------------------------------
       Test: search() – NO MATCH
       ------------------------------- */
    @IsTest
    static void testSearchNoResults() {

        Account acc = new Account(Name = 'Random Account');
        insert acc;

        Test.startTest();
        List<SObject> records =
            eventRelatedTo.search('Account', 'XYZ123');
        Test.stopTest();

        System.assertEquals(
            0,
            records.size(),
            'No matching records should be returned'
        );
    }
}