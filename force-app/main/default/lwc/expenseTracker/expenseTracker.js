import { LightningElement, track, wire } from 'lwc';
import getExpenses from '@salesforce/apex/ExpenseController.getExpenses';
import getAllExpenses from '@salesforce/apex/ExpenseController.getAllExpenses';
import createExpense from '@salesforce/apex/ExpenseController.createExpense';
import deleteExpense from '@salesforce/apex/ExpenseController.deleteExpense';
import updateExpense from '@salesforce/apex/ExpenseController.updateExpense';
import updateExpenseStatus from '@salesforce/apex/ExpenseController.updateExpenseStatus';
import getExpenseSummaryByCategory from '@salesforce/apex/ExpenseController.getExpenseSummaryByCategory';
import submitForApproval from '@salesforce/apex/ExpenseController.submitForApproval';
import { ShowToastEvent } from 'lightning/platformShowToastEvent';
import { refreshApex } from '@salesforce/apex';

export default class ExpenseTracker extends LightningElement {

    @track newExpense = {};
    @track expenses = [];
    @track allExpenses = [];
    @track chartData = [];
    @track filteredExpenses = [];
    @track filterStatus = 'All';
    @track totalAmount = 0;
    @track expenseCount = 0;
    @track isEditMode = false;
    @track editExpenseId = null;
    @track searchKey = '';
    @track showDeleteConfirm = false;
    @track deleteExpenseId = null;

    wiredExpensesResult;
    wiredAllExpensesResult;
    wiredChartResult;

    get today() {
        return new Date().toISOString().split('T')[0];
    }

    get formTitle() {
        return this.isEditMode ? 'Edit Expense' : 'Submit New Expense';
    }

    get submitButtonLabel() {
        return this.isEditMode ? 'Update Expense' : 'Submit Expense';
    }

    categoryOptions = [
        { label: 'Travel', value: 'Travel' },
        { label: 'Food', value: 'Food' },
        { label: 'Software', value: 'Software' },
        { label: 'Office', value: 'Office' }
    ];

    get filterOptions() {
        return [
            { label: 'All', value: 'All' },
            { label: 'Pending', value: 'Pending' },
            { label: 'Approved', value: 'Approved' },
            { label: 'Rejected', value: 'Rejected' }
        ];
    }

    @wire(getExpenseSummaryByCategory)
    wiredChart(result) {
        this.wiredChartResult = result;
        if (result.data) {
            const values = Object.values(result.data);
            const max = Math.max(...values);
            this.chartData = Object.entries(result.data).map(([key, val]) => ({
                label: key,
                value: val,
                percentage: Math.round((val / max) * 100)
            }));
        }
    }

    @wire(getExpenses)
    wiredExpenses(result) {
        this.wiredExpensesResult = result;
        if (result.data) {
            this.expenses = result.data.map(exp => ({
                ...exp,
                isNotPending: exp.Status__c !== 'Pending'
            }));
            this.filteredExpenses = [...this.expenses];
            this.applyFilter();
        }
    }

    @wire(getAllExpenses)
    wiredAllExpenses(result) {
        this.wiredAllExpensesResult = result;
        if (result.data) {
            this.totalAmount = result.data.reduce((sum, exp) => sum + (exp.Amount__c || 0), 0);
            this.expenseCount = result.data.length;
            this.allExpenses = result.data.map(exp => ({
                ...exp,
                submittedByName: exp.Submitted_By__r ? exp.Submitted_By__r.Name : 'N/A'
            }));
        }
    }

    handleChange(event) {
        const field = event.target.dataset.field;
        this.newExpense = { ...this.newExpense, [field]: event.target.value };
    }

    handleSearchChange(event) {
        this.searchKey = event.target.value.toLowerCase();
        this.applyFilter();
    }

    handleFilterChange(event) {
        this.filterStatus = event.target.value;
        this.applyFilter();
    }

    applyFilter() {
        let result = [...this.expenses];
        if (this.filterStatus !== 'All') {
            result = result.filter(exp => exp.Status__c === this.filterStatus);
        }
        if (this.searchKey) {
            result = result.filter(exp =>
                exp.Name && exp.Name.toLowerCase().includes(this.searchKey)
            );
        }
        this.filteredExpenses = result;
    }

    handleSubmit() {
        if (!this.newExpense.Name || this.newExpense.Name.trim() === '') {
            this.showToast('Error', 'Expense Name is required!', 'error');
            return;
        }
        if (!this.newExpense.Amount__c || this.newExpense.Amount__c <= 0) {
            this.showToast('Error', 'Amount must be greater than 0!', 'error');
            return;
        }
        if (this.newExpense.Amount__c > 50000) {
            this.showToast('Error', 'Amount cannot exceed Rs 50,000!', 'error');
            return;
        }
        if (!this.newExpense.Category__c) {
            this.showToast('Error', 'Please select a Category!', 'error');
            return;
        }
        if (!this.newExpense.Expense_Date__c) {
            this.showToast('Error', 'Expense Date is required!', 'error');
            return;
        }
        if (this.newExpense.Expense_Date__c > this.today) {
            this.showToast('Error', 'Expense Date cannot be a future date!', 'error');
            return;
        }

        if (this.isEditMode) {
            updateExpense({ expense: { ...this.newExpense, Id: this.editExpenseId } })
                .then(() => {
                    this.showToast('Updated', 'Expense updated successfully!', 'success');
                    this.resetForm();
                    return Promise.all([
                        refreshApex(this.wiredExpensesResult),
                        refreshApex(this.wiredAllExpensesResult)
                    ]);
                })
                .catch(error => {
                    this.showToast('Error', error.body.message, 'error');
                });
        } else {
            createExpense({ expense: this.newExpense })
                .then(() => {
                    this.showToast('Success', 'Expense submitted!', 'success');
                    this.resetForm();
                    return Promise.all([
                        refreshApex(this.wiredExpensesResult),
                        refreshApex(this.wiredAllExpensesResult)
                    ]);
                })
                .catch(error => {
                    this.showToast('Error', error.body.message, 'error');
                });
        }
    }

    handleEdit(event) {
        const expenseId = event.target.dataset.id;
        const exp = this.expenses.find(e => e.Id === expenseId);
        if (exp) {
            this.newExpense = {
                Name: exp.Name,
                Amount__c: exp.Amount__c,
                Category__c: exp.Category__c,
                Expense_Date__c: exp.Expense_Date__c,
                Description__c: exp.Description__c
            };
            this.editExpenseId = expenseId;
            this.isEditMode = true;
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    }

    handleCancelEdit() {
        this.resetForm();
    }

    resetForm() {
        this.newExpense = {};
        this.isEditMode = false;
        this.editExpenseId = null;
    }

    handleDeleteClick(event) {
        this.deleteExpenseId = event.target.dataset.id;
        this.showDeleteConfirm = true;
    }

    handleDeleteConfirm() {
        this.showDeleteConfirm = false;
        deleteExpense({ expenseId: this.deleteExpenseId })
            .then(() => {
                this.showToast('Deleted', 'Expense deleted!', 'success');
                return Promise.all([
                    refreshApex(this.wiredExpensesResult),
                    refreshApex(this.wiredAllExpensesResult)
                ]);
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
            });
    }

    handleDeleteCancel() {
        this.showDeleteConfirm = false;
        this.deleteExpenseId = null;
    }

    handleDelete(event) {
        this.handleDeleteClick(event);
    }

    handleStatusUpdate(event) {
        const expenseId = event.target.dataset.id;
        const status = event.target.dataset.status;
        updateExpenseStatus({ expenseId, status })
            .then(() => {
                this.showToast('Updated', `Expense ${status}!`, 'success');
                return Promise.all([
                    refreshApex(this.wiredExpensesResult),
                    refreshApex(this.wiredAllExpensesResult),
                    refreshApex(this.wiredChartResult)
                ]);
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
            });
    }

    handleSubmitForApproval(event) {
        const expenseId = event.target.dataset.id;
        submitForApproval({ expenseId })
            .then(() => {
                this.showToast('Submitted', 'Expense submitted for approval!', 'success');
                return refreshApex(this.wiredExpensesResult);
            })
            .catch(error => {
                this.showToast('Error', error.body.message, 'error');
            });
    }

    handleClear() {
        this.resetForm();
    }

    showToast(title, message, variant) {
        this.dispatchEvent(new ShowToastEvent({ title, message, variant }));
    }
}