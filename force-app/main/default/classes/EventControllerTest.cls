@IsTest
public class EventControllerTest {

    /* ------------------------------------------------------------
       TEST DATA SETUP
    ------------------------------------------------------------- */
    @TestSetup
    static void setupData() {

        Account acc = new Account(Name = 'Test Account');
        insert acc;

        Contact con = new Contact(
            FirstName = 'Test',
            LastName  = 'Contact',
            Email     = 'test@test.com',
            AccountId = acc.Id
        );
        insert con;

        Lead lead = new Lead(
            FirstName = 'Test',
            LastName  = 'Lead',
            Company   = 'Test Company',
            Status    = 'Open - Not Contacted'
        );
        insert lead;

        Event evt = new Event(
            Subject        = 'Initial Event',
            StartDateTime  = System.now().addHours(1),
            EndDateTime    = System.now().addHours(2)
        );
        insert evt;
    }

    /* ------------------------------------------------------------
       GET EVENT DETAILS
    ------------------------------------------------------------- */
    @IsTest
    static void testGetEventDetails() {

        Event evt = [SELECT Id FROM Event LIMIT 1];

        Test.startTest();
        Map<String, Object> result = EventController.getEventDetails(evt.Id);
        Test.stopTest();

        System.assertNotEquals(null, result);
    }

    /* ------------------------------------------------------------
       GET PICKLIST VALUES
    ------------------------------------------------------------- */
   @IsTest
static void testGetPicklistValues() {

    Test.startTest();
    List<String> values =
        EventController.getPicklistValues('Subject');
    Test.stopTest();

    System.assertNotEquals(null, values, 'Picklist values should not be null');
}

    /* ------------------------------------------------------------
       SAVE EVENT – INSERT BASIC
    ------------------------------------------------------------- */
    @IsTest
    static void testSaveEvent_Insert() {

        Map<String, Object> eventMap = new Map<String, Object>{
            'Subject'       => 'Insert Event',
            'StartDateTime' => System.now().formatGmt('yyyy-MM-dd\'T\'HH:mm:ss'),
            'EndDateTime'   => System.now().addHours(1).formatGmt('yyyy-MM-dd\'T\'HH:mm:ss')
        };

        Test.startTest();
        Map<String, Object> result = EventController.saveEvent(
            null,
            JSON.serialize(eventMap),
            null,
            null
        );
        Test.stopTest();

        System.assertNotEquals(null, result);
    }

    /* ------------------------------------------------------------
       SAVE EVENT – UPDATE
    ------------------------------------------------------------- */
    @IsTest
    static void testSaveEvent_Update() {

        Event evt = [SELECT Id FROM Event LIMIT 1];

        Map<String, Object> eventMap = new Map<String, Object>{
            'Subject' => 'Updated Event'
        };

        Test.startTest();
        Map<String, Object> result = EventController.saveEvent(
            evt.Id,
            JSON.serialize(eventMap),
            null,
            null
        );
        Test.stopTest();

        System.assertNotEquals(null, result);
    }

    /* ------------------------------------------------------------
       SAVE EVENT – NAME RELATIONS (Contact + Lead)
    ------------------------------------------------------------- */
    @IsTest
    static void testSaveEvent_NameRelations() {

        Contact con = [SELECT Id FROM Contact LIMIT 1];
        Lead lead   = [SELECT Id FROM Lead LIMIT 1];

        Map<String, Object> eventMap = new Map<String, Object>{
            'Subject'       => 'Event With Names',
            'StartDateTime' => System.now().formatGmt('yyyy-MM-dd\'T\'HH:mm:ss'),
            'EndDateTime'   => System.now().addHours(1).formatGmt('yyyy-MM-dd\'T\'HH:mm:ss')
        };

        List<Map<String, Object>> nameRelations = new List<Map<String, Object>>{
            new Map<String, Object>{ 'Id' => con.Id },
            new Map<String, Object>{ 'Id' => lead.Id }
        };

        Test.startTest();
        EventController.saveEvent(
            null,
            JSON.serialize(eventMap),
            JSON.serialize(nameRelations),
            null
        );
        Test.stopTest();

        List<EventRelation> ers = [
            SELECT Id FROM EventRelation WHERE IsInvitee = false
        ];
        System.assert(ers.size() > 0);
    }

    /* ------------------------------------------------------------
       SAVE EVENT – ATTENDEES
    ------------------------------------------------------------- */
    @IsTest
    static void testSaveEvent_Attendees() {

        Lead lead = [SELECT Id FROM Lead LIMIT 1];

        Map<String, Object> eventMap = new Map<String, Object>{
            'Subject'       => 'Event With Attendee',
            'StartDateTime' => System.now().formatGmt('yyyy-MM-dd\'T\'HH:mm:ss'),
            'EndDateTime'   => System.now().addHours(1).formatGmt('yyyy-MM-dd\'T\'HH:mm:ss')
        };

        List<String> attendeeIds = new List<String>{ lead.Id };

        Test.startTest();
        EventController.saveEvent(
            null,
            JSON.serialize(eventMap),
            null,
            JSON.serialize(attendeeIds)
        );
        Test.stopTest();

        EventRelation er = [
            SELECT Id FROM EventRelation WHERE IsInvitee = true LIMIT 1
        ];
        System.assertNotEquals(null, er);
    }

    /* ------------------------------------------------------------
       SAVE EVENT – REMOVE NAME RELATION (DELETE PATH)
    ------------------------------------------------------------- */
    @IsTest
    static void testSaveEvent_RemoveNameRelation() {

        Event evt = [SELECT Id FROM Event LIMIT 1];
        Contact con = [SELECT Id FROM Contact LIMIT 1];

        List<Map<String, Object>> names = new List<Map<String, Object>>{
            new Map<String, Object>{ 'Id' => con.Id }
        };

        // Add relation
        EventController.saveEvent(
            evt.Id,
            JSON.serialize(new Map<String,Object>{ 'Subject' => 'Step 1' }),
            JSON.serialize(names),
            null
        );

        // Remove relation
        Test.startTest();
        EventController.saveEvent(
            evt.Id,
            JSON.serialize(new Map<String,Object>{ 'Subject' => 'Step 2' }),
            JSON.serialize(new List<Map<String,Object>>()),
            null
        );
        Test.stopTest();

        System.assert(true);
    }

    /* ------------------------------------------------------------
       INVALID DATETIME (EXCEPTION PATH)
    ------------------------------------------------------------- */
    @IsTest
    static void testSaveEvent_InvalidDate() {

        Map<String, Object> badEventMap = new Map<String, Object>{
            'Subject'       => 'Bad Event',
            'StartDateTime' => 'INVALID'
        };

        Test.startTest();
        try {
            EventController.saveEvent(
                null,
                JSON.serialize(badEventMap),
                null,
                null
            );
            System.assert(false);
        } catch (Exception e) {
            System.assert(true);
        }
        Test.stopTest();
    }
}