// fieldConfig.js - Idhi nuvvu future lo admin change cheyochu
export const FIELD_CONFIG = {
    // Ikkada nuvvu e fields active cheyalo decide cheyochu
    activeFields: [
        'assignedTo',
        'subject',
        'activityDate', 
        'priority',
        'createdBy',
        'comments',
        'status',
        'name',
        'relatedTo',
        'lastModifiedBy'
    ],
    
    // Field display names
    fieldLabels: {
        assignedTo: 'Assigned To',
        subject: 'Subject',
        activityDate: 'Due Date',
        priority: 'Priority',
        createdBy: 'Created By',
        comments: 'Comments',
        status: 'Status',
        name: 'Name',
        relatedTo: 'Related To',
        lastModifiedBy: 'Last Modified By'
    },
    
    // Required fields
    requiredFields: ['subject', 'priority', 'status', 'assignedTo']
};