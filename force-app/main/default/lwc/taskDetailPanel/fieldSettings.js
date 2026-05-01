export const FIELD_CONFIG = {
   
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

// ✅ Add this console log at the bottom
console.log('🔥 fieldConfig.js LOADED', FIELD_CONFIG.activeFields);