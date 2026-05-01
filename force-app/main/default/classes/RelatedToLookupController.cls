public with sharing class RelatedToLookupController {
    // Wrapper class for object info
    public class ObjectInfoWrapper implements Comparable {
        @AuraEnabled public String label;
        @AuraEnabled public String apiName;
        @AuraEnabled public String icon;
        public ObjectInfoWrapper(String label, String apiName, String icon) {
            this.label = label;
            this.apiName = apiName;
            this.icon = icon;
        }
        // Implement Comparable to sort alphabetically by label
        public Integer compareTo(Object compareTo) {
            ObjectInfoWrapper other = (ObjectInfoWrapper) compareTo;
            return this.label.toLowerCase().compareTo(other.label.toLowerCase());
        }
    }
    // Return all objects with icons
    @AuraEnabled
    public static List<ObjectInfoWrapper> getAllObjects() {
        List<ObjectInfoWrapper> listObjects = new List<ObjectInfoWrapper>();
        // Add all objects (standard & custom) with proper icons
        listObjects.add(new ObjectInfoWrapper('Accounts', 'Account', 'standard:account'));
        listObjects.add(new ObjectInfoWrapper('Appointment Categories', 'AppointmentCategory__c', 'standard:event'));
        listObjects.add(new ObjectInfoWrapper('Appointment Invitations', 'AppointmentInvitation__c', 'standard:event'));
        listObjects.add(new ObjectInfoWrapper('Asset Relationships', 'AssetRelationship__c', 'standard:relationship'));
        listObjects.add(new ObjectInfoWrapper('Assets', 'Asset', 'standard:asset'));
        listObjects.add(new ObjectInfoWrapper('Assigned Resources', 'AssignedResource__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Books', 'Book__c', 'standard:book'));
        listObjects.add(new ObjectInfoWrapper('Borrow', 'Borrow__c', 'standard:book'));
        listObjects.add(new ObjectInfoWrapper('Campaigns', 'Campaign', 'standard:campaign'));
        listObjects.add(new ObjectInfoWrapper('Cases', 'Case', 'standard:case'));
        listObjects.add(new ObjectInfoWrapper('Catalogs', 'Catalog__c', 'standard:catalog'));
        listObjects.add(new ObjectInfoWrapper('Change Requests', 'ChangeRequest__c', 'standard:case'));
        listObjects.add(new ObjectInfoWrapper('Clouds', 'Cloud__c', 'standard:cloud'));
        listObjects.add(new ObjectInfoWrapper('Clouds 41', 'Cloud41__c', 'standard:cloud'));
        listObjects.add(new ObjectInfoWrapper('Communication Subscription Consents', 'CommunicationSubscriptionConsent__c', 'standard:email'));
        listObjects.add(new ObjectInfoWrapper('Companies', 'Company__c', 'standard:company'));
        listObjects.add(new ObjectInfoWrapper('Company Name', 'CompanyName__c', 'standard:company'));
        listObjects.add(new ObjectInfoWrapper('Contact Requests', 'ContactRequest__c', 'standard:contact'));
        listObjects.add(new ObjectInfoWrapper('Contract Line Items', 'ContractLineItem', 'standard:contract'));
        listObjects.add(new ObjectInfoWrapper('Contracts', 'Contract', 'standard:contract'));
        listObjects.add(new ObjectInfoWrapper('Coupons', 'Coupon__c', 'standard:discount'));
        listObjects.add(new ObjectInfoWrapper('Course', 'Course__c', 'standard:course'));
        listObjects.add(new ObjectInfoWrapper('Credit Memos', 'CreditMemo__c', 'standard:credit_memo'));
        listObjects.add(new ObjectInfoWrapper('Delivery Estimation Setups', 'DeliveryEstimationSetup__c', 'standard:setup'));
        listObjects.add(new ObjectInfoWrapper('Employees', 'Employee__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Entitlements', 'Entitlement', 'standard:entitlement'));
        listObjects.add(new ObjectInfoWrapper('FoodItems', 'FoodItem__c', 'standard:food'));
        listObjects.add(new ObjectInfoWrapper('Fulfillment Orders', 'FulfillmentOrder', 'standard:order'));
        listObjects.add(new ObjectInfoWrapper('Images', 'Image__c', 'standard:image'));
        listObjects.add(new ObjectInfoWrapper('Incidents', 'Incident__c', 'standard:case'));
        listObjects.add(new ObjectInfoWrapper('Invoices', 'Invoice__c', 'standard:invoice'));
        listObjects.add(new ObjectInfoWrapper('Items List', 'ItemList__c', 'standard:product'));
        listObjects.add(new ObjectInfoWrapper('Legal Entities', 'LegalEntity__c', 'standard:company'));
        listObjects.add(new ObjectInfoWrapper('List Emails', 'ListEmail', 'standard:email'));
        listObjects.add(new ObjectInfoWrapper('Location Shipping Carrier Methods', 'LocationShippingCarrierMethod__c', 'standard:location'));
        listObjects.add(new ObjectInfoWrapper('Locations', 'Location__c', 'standard:location'));
        listObjects.add(new ObjectInfoWrapper('Member', 'Member__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Operating Hours Holidays', 'OperatingHoursHoliday__c', 'standard:calendar'));
        listObjects.add(new ObjectInfoWrapper('Opportunities', 'Opportunity', 'standard:opportunity'));
        listObjects.add(new ObjectInfoWrapper('Orders', 'Order', 'standard:order'));
        listObjects.add(new ObjectInfoWrapper('Party Consents', 'PartyConsent__c', 'standard:consent'));
        listObjects.add(new ObjectInfoWrapper('Privacy RTBF Request', 'PrivacyRTBFRequest__c', 'standard:privacy'));
        listObjects.add(new ObjectInfoWrapper('Problems', 'Problem__c', 'standard:case'));
        listObjects.add(new ObjectInfoWrapper('Process Exceptions', 'ProcessException__c', 'standard:process'));
        listObjects.add(new ObjectInfoWrapper('Products', 'Product2', 'standard:product'));
        listObjects.add(new ObjectInfoWrapper('Project Members', 'ProjectMember__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Projects', 'Project__c', 'standard:project'));
        listObjects.add(new ObjectInfoWrapper('Promotion Market Segments', 'PromotionMarketSegment__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Qualifiers', 'PromotionQualifier__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Segment Buyer Groups', 'PromotionSegmentBuyerGroup__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Segment Sales Stores', 'PromotionSegmentSalesStore__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Segments', 'PromotionSegment__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Targets', 'PromotionTarget__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotion Tiers', 'PromotionTier__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Promotions', 'Promotion__c', 'standard:promotion'));
        listObjects.add(new ObjectInfoWrapper('Query Editor', 'QueryEditor__c', 'standard:query'));
        listObjects.add(new ObjectInfoWrapper('Resource Absences', 'ResourceAbsence__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Return Order Line Items', 'ReturnOrderLineItem__c', 'standard:order'));
        listObjects.add(new ObjectInfoWrapper('Return Orders', 'ReturnOrder__c', 'standard:order'));
        listObjects.add(new ObjectInfoWrapper('Service Appointments', 'ServiceAppointment__c', 'standard:service_appointment'));
        listObjects.add(new ObjectInfoWrapper('Service Contracts', 'ServiceContract__c', 'standard:contract'));
        listObjects.add(new ObjectInfoWrapper('Service Resources', 'ServiceResource__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Shifts', 'Shift__c', 'standard:shift'));
        listObjects.add(new ObjectInfoWrapper('Shipment Items', 'ShipmentItem__c', 'standard:shipment'));
        listObjects.add(new ObjectInfoWrapper('Shipments', 'Shipment__c', 'standard:shipment'));
        listObjects.add(new ObjectInfoWrapper('Shipping Carrier Methods', 'ShippingCarrierMethod__c', 'standard:shipping'));
        listObjects.add(new ObjectInfoWrapper('Shipping Carriers', 'ShippingCarrier__c', 'standard:shipping'));
        listObjects.add(new ObjectInfoWrapper('Solutions', 'Solution', 'standard:solution'));
        listObjects.add(new ObjectInfoWrapper('Student', 'Student__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Survey', 'Survey__c', 'standard:survey'));
        listObjects.add(new ObjectInfoWrapper('Team', 'Team__c', 'standard:team'));
        listObjects.add(new ObjectInfoWrapper('Team Member', 'TeamMember__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Textbook', 'Textbook__c', 'standard:book'));
        listObjects.add(new ObjectInfoWrapper('Waitlist Participants', 'WaitlistParticipant__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Waitlists', 'Waitlist__c', 'standard:user'));
        listObjects.add(new ObjectInfoWrapper('Work Order Line Items', 'WorkOrderLineItem__c', 'standard:work_order'));
        listObjects.add(new ObjectInfoWrapper('Work Orders', 'WorkOrder__c', 'standard:work_order'));
        listObjects.add(new ObjectInfoWrapper('Work Plan Template Entries', 'WorkPlanTemplateEntry__c', 'standard:work_plan'));
        listObjects.add(new ObjectInfoWrapper('Work Plan Templates', 'WorkPlanTemplate__c', 'standard:work_plan'));
        listObjects.add(new ObjectInfoWrapper('Work Plans', 'WorkPlan__c', 'standard:work_plan'));
        listObjects.add(new ObjectInfoWrapper('Work Step Templates', 'WorkStepTemplate__c', 'standard:work_step'));
        listObjects.add(new ObjectInfoWrapper('Work Steps', 'WorkStep__c', 'standard:work_step'));
        // Sort alphabetically by label
        listObjects.sort();
        return listObjects;
    }
    // Search records dynamically
    @AuraEnabled
    public static List<SObject> search(String objectApiName, String searchKey) {
        if (String.isBlank(objectApiName)) return new List<SObject>();
        String key = '%' + searchKey + '%';
        String soql = 'SELECT Id, Name FROM ' + objectApiName + ' WHERE Name LIKE :key LIMIT 5';
        return Database.query(soql);
    }
}