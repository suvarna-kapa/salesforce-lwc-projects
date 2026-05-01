public class FutureExample {
    @Future
    public static void updateRating(String city,String rating){
        List<Account> accList=[select Id,Rating from Account where BillingCity=:City];
        for(Account acc:accList){
            acc.Rating=rating;
        }
        update accList;
    }
}