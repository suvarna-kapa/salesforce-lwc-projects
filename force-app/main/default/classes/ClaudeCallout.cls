public class ClaudeCallout {
    
    @AuraEnabled
    public static String sendMessage(String userMessage) {
        try {
            String apiKey = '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';
            
            HttpRequest req = new HttpRequest();
            req.setEndpoint('https://api.groq.com/openai/v1/chat/completions');
            req.setMethod('POST');
            req.setHeader('Content-Type', 'application/json');
            req.setHeader('Authorization', 'Bearer ' + apiKey);
            req.setTimeout(30000);
            
            String body = JSON.serialize(new Map<String, Object>{
                'model' => 'llama-3.3-70b-versatile',
                'messages' => new List<Map<String, String>>{
                    new Map<String, String>{
                        'role' => 'system',
                        'content' => 'You are a helpful Salesforce assistant.'
                    },
                    new Map<String, String>{
                        'role' => 'user',
                        'content' => userMessage
                    }
                },
                'max_tokens' => 1024
            });
            
            req.setBody(body);
            
            Http http = new Http();
            HttpResponse res = http.send(req);
            
            if (res.getStatusCode() == 200) {
                Map<String, Object> result = (Map<String, Object>) JSON.deserializeUntyped(res.getBody());
                List<Object> choices = (List<Object>) result.get('choices');
                Map<String, Object> firstChoice = (Map<String, Object>) choices[0];
                Map<String, Object> message = (Map<String, Object>) firstChoice.get('message');
                return (String) message.get('content');
            } else {
                return 'Error: ' + res.getBody();
            }
        } catch (Exception e) {
            return 'Error: ' + e.getMessage();
        }
    }
}