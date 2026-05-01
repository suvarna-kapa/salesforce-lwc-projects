@IsTest
public class eventattendeeTest {

    /* -------------------------------------------------
       Test Setup (shared test data)
       ------------------------------------------------- */
    @TestSetup
    static void setupData() {

        // Contact
        Contact c = new Contact(
            LastName = 'Attendee Contact'
        );
        insert c;

        // Lead (not converted)
        Lead l = new Lead(
            LastName = 'Attendee Lead',
            Company = 'Test Company'
        );
        insert l;

        // Event
        Event e = new Event(
            Subject = 'Test Event',
            StartDateTime = System.now(),
            EndDateTime = System.now().addHours(1)
        );
        insert e;

        // Existing attendee (Contact)
        EventRelation er = new EventRelation(
            EventId = e.Id,
            RelationId = c.Id,
            Status = 'Accepted',
            IsInvitee = true
        );
        insert er;
    }

    /* -------------------------------------------------
       searchPeople()
       ------------------------------------------------- */
    @IsTest
    static void testSearchPeople() {

        Test.startTest();
        List<eventattendee.AttendeeWrapper> results =
            eventattendee.searchPeople('Attendee');
        Test.stopTest();

        System.assertNotEquals(null, results);
        System.assert(results.size() > 0, 'Should return users/contacts/leads');

        Boolean foundContact = false;
        Boolean foundLead = false;

        for (eventattendee.AttendeeWrapper w : results) {
            if (w.icon == 'utility:contact') foundContact = true;
            if (w.icon == 'utility:lead') foundLead = true;
        }

        System.assert(foundContact, 'Contact should be returned');
        System.assert(foundLead, 'Lead should be returned');
    }

    /* -------------------------------------------------
       getAttendees()
       ------------------------------------------------- */
    @IsTest
    static void testGetAttendees() {

        Event e = [SELECT Id FROM Event LIMIT 1];

        Test.startTest();
        List<eventattendee.AttendeeWrapper> attendees =
            eventattendee.getAttendees(e.Id);
        Test.stopTest();

        System.assertEquals(1, attendees.size());
        System.assertEquals('Accepted', attendees[0].response);
        System.assertEquals('utility:contact', attendees[0].icon);
    }

    /* -------------------------------------------------
       saveAttendees() – INSERT + UPDATE
       ------------------------------------------------- */
    @IsTest
    static void testSaveAttendees_InsertAndUpdate() {

        Event e = [SELECT Id FROM Event LIMIT 1];
        Contact c = [SELECT Id FROM Contact LIMIT 1];
        Lead l = [SELECT Id FROM Lead LIMIT 1];

        List<eventattendee.AttendeeWrapper> input = new List<eventattendee.AttendeeWrapper>();

        // Existing contact → UPDATE
        input.add(new eventattendee.AttendeeWrapper(
            String.valueOf(c.Id),
            'Attendee Contact',
            'Declined',
            'utility:contact'
        ));

        // New lead → INSERT
        input.add(new eventattendee.AttendeeWrapper(
            String.valueOf(l.Id),
            'Attendee Lead',
            'Accepted',
            'utility:lead'
        ));

        Test.startTest();
        eventattendee.saveAttendees(e.Id, input);
        Test.stopTest();

        List<EventRelation> relations = [
            SELECT RelationId, Status
            FROM EventRelation
            WHERE EventId = :e.Id
        ];

        System.assertEquals(2, relations.size());

        Map<Id, String> statusMap = new Map<Id, String>();
        for (EventRelation er : relations) {
            statusMap.put(er.RelationId, er.Status);
        }

        System.assertEquals('Declined', statusMap.get(c.Id));
        System.assertEquals('Accepted', statusMap.get(l.Id));
    }

    /* -------------------------------------------------
       saveAttendees() – DELETE
       ------------------------------------------------- */
    @IsTest
    static void testSaveAttendees_Delete() {

        Event e = [SELECT Id FROM Event LIMIT 1];
        Contact c = [SELECT Id FROM Contact LIMIT 1];

        // Send EMPTY list → should delete existing attendees
        List<eventattendee.AttendeeWrapper> emptyList =
            new List<eventattendee.AttendeeWrapper>();

        Test.startTest();
        eventattendee.saveAttendees(e.Id, emptyList);
        Test.stopTest();

        Integer countRelations = [
            SELECT COUNT()
            FROM EventRelation
            WHERE EventId = :e.Id
        ];

        System.assertEquals(0, countRelations, 'All attendees should be deleted');
    }
}