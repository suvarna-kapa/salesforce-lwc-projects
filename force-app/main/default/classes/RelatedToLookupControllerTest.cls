@IsTest
public class RelatedToLookupControllerTest {

    /* =====================================================
       TEST: getAllObjects()
       - validates list is returned
       - validates sorting (Comparable)
       - validates sample values
    ===================================================== */
    @IsTest
    static void testGetAllObjects() {

        Test.startTest();
        List<RelatedToLookupController.ObjectInfoWrapper> results =
            RelatedToLookupController.getAllObjects();
        Test.stopTest();

        // Basic assertions
        System.assertNotEquals(null, results, 'Result list should not be null');
        System.assert(results.size() > 0, 'Object list should not be empty');

        // Verify sorting (alphabetical by label)
        for (Integer i = 1; i < results.size(); i++) {
            System.assert(
                results[i - 1].label.toLowerCase() <= results[i].label.toLowerCase(),
                'Objects should be sorted alphabetically'
            );
        }

        // Verify one known object exists
        Boolean foundAccount = false;
        for (RelatedToLookupController.ObjectInfoWrapper obj : results) {
            if (obj.apiName == 'Account') {
                foundAccount = true;
                System.assertEquals('standard:account', obj.icon);
            }
        }
        System.assert(foundAccount, 'Account object should be present');
    }

    /* =====================================================
       TEST: search() with valid object
    ===================================================== */
    @IsTest
    static void testSearch_Account() {

        // Create test Account
        Account acc = new Account(Name = 'Search Test Account');
        insert acc;

        Test.startTest();
        List<SObject> results =
            RelatedToLookupController.search('Account', 'Search');
        Test.stopTest();

        System.assertNotEquals(null, results);
        System.assert(results.size() > 0);
        System.assertEquals(acc.Id, results[0].get('Id'));
    }

    /* =====================================================
       TEST: search() with blank objectApiName
    ===================================================== */
    @IsTest
    static void testSearch_BlankObject() {

        Test.startTest();
        List<SObject> results =
            RelatedToLookupController.search(null, 'Test');
        Test.stopTest();

        System.assertEquals(0, results.size(),
            'Blank object name should return empty list');
    }

    /* =====================================================
       TEST: search() no matching records
    ===================================================== */
    @IsTest
    static void testSearch_NoResults() {

        Test.startTest();
        List<SObject> results =
            RelatedToLookupController.search('Account', 'NoSuchRecordXYZ');
        Test.stopTest();

        System.assertEquals(0, results.size(),
            'No matching records should return empty list');
    }
}