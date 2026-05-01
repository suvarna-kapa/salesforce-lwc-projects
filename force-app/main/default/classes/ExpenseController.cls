public with sharing class ExpenseController {

    // GET all expenses for the current user
    @AuraEnabled(cacheable=true)
    public static List<Expense__c> getExpenses() {
        return [
            SELECT Id, Name, Amount__c, Category__c, 
                   Description__c, Expense_Date__c, 
                   Status__c, Submitted_By__c
            FROM Expense__c
            WHERE Submitted_By__c = :UserInfo.getUserId()
            ORDER BY CreatedDate DESC
        ];
    }
    @AuraEnabled(cacheable=true)
public static Map<String, Decimal> getExpenseSummaryByCategory() {
    Map<String, Decimal> summary = new Map<String, Decimal>();
    for (AggregateResult ar : [
        SELECT Category__c cat, SUM(Amount__c) total
        FROM Expense__c
        GROUP BY Category__c
    ]) {
        summary.put((String)ar.get('cat'), (Decimal)ar.get('total'));
    }
    return summary;
}

    // GET all expenses (for manager view)
    @AuraEnabled(cacheable=true)
    public static List<Expense__c> getAllExpenses() {
        return [
            SELECT Id, Name, Amount__c, Category__c, 
                   Description__c, Expense_Date__c, 
                   Status__c, Submitted_By__r.Name
            FROM Expense__c
            ORDER BY CreatedDate DESC
        ];
    }

    // CREATE a new expense
    @AuraEnabled
    public static Expense__c createExpense(Expense__c expense) {
        expense.Submitted_By__c = UserInfo.getUserId();
        expense.Status__c = 'Pending';
        insert expense;
        return expense;
    }

    // UPDATE status (Approve / Reject)
    @AuraEnabled
public static void updateExpenseStatus(Id expenseId, String status) {
    Expense__c exp = [SELECT Id, Status__c FROM Expense__c WHERE Id = :expenseId];
    exp.Status__c = status;
    Database.update(exp, false);
}

    // DELETE an expense
    @AuraEnabled
    public static void deleteExpense(Id expenseId) {
        Expense__c exp = [SELECT Id FROM Expense__c WHERE Id = :expenseId];
        delete exp;
    }
@AuraEnabled
public static void submitForApproval(Id expenseId) {
    Approval.ProcessSubmitRequest req = new Approval.ProcessSubmitRequest();
    req.setObjectId(expenseId);
    req.setSubmitterId(UserInfo.getUserId());
    req.setProcessDefinitionNameOrId('Expense_Approval_Process');
    Approval.process(req);
}

@AuraEnabled
public static void updateExpense(Expense__c expense) {
    update expense;
}

}