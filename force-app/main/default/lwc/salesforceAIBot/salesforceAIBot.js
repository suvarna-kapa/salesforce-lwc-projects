import { LightningElement, track } from 'lwc';
import callClaudeAI           from '@salesforce/apex/ClaudeAIController.callClaudeAI';
import getLeads               from '@salesforce/apex/ClaudeAIController.getLeads';
import createLead             from '@salesforce/apex/ClaudeAIController.createLead';
import updateLeadStatus       from '@salesforce/apex/ClaudeAIController.updateLeadStatus';
import getContacts            from '@salesforce/apex/ClaudeAIController.getContacts';
import createContact          from '@salesforce/apex/ClaudeAIController.createContact';
import getAccounts            from '@salesforce/apex/ClaudeAIController.getAccounts';
import createAccount          from '@salesforce/apex/ClaudeAIController.createAccount';
import getOpportunities       from '@salesforce/apex/ClaudeAIController.getOpportunities';
import createOpportunity      from '@salesforce/apex/ClaudeAIController.createOpportunity';
import updateOpportunityStage from '@salesforce/apex/ClaudeAIController.updateOpportunityStage';
import getCases               from '@salesforce/apex/ClaudeAIController.getCases';
import createCase             from '@salesforce/apex/ClaudeAIController.createCase';
import getTasks               from '@salesforce/apex/ClaudeAIController.getTasks';
import createTask             from '@salesforce/apex/ClaudeAIController.createTask';
import getEvents              from '@salesforce/apex/ClaudeAIController.getEvents';
import createEvent            from '@salesforce/apex/ClaudeAIController.createEvent';
import getCampaigns           from '@salesforce/apex/ClaudeAIController.getCampaigns';
import createCampaign         from '@salesforce/apex/ClaudeAIController.createCampaign';
import getAssets              from '@salesforce/apex/ClaudeAIController.getAssets';
import createAsset            from '@salesforce/apex/ClaudeAIController.createAsset';
import getOrders              from '@salesforce/apex/ClaudeAIController.getOrders';
import getUsers               from '@salesforce/apex/ClaudeAIController.getUsers';
import getGroups              from '@salesforce/apex/ClaudeAIController.getGroups';
import getProfiles            from '@salesforce/apex/ClaudeAIController.getProfiles';
import getRoles               from '@salesforce/apex/ClaudeAIController.getRoles';
import getQueues              from '@salesforce/apex/ClaudeAIController.getQueues';
import getEmailMessages       from '@salesforce/apex/ClaudeAIController.getEmailMessages';
import getChatterPosts        from '@salesforce/apex/ClaudeAIController.getChatterPosts';
import createChatterPost      from '@salesforce/apex/ClaudeAIController.createChatterPost';
import getReports             from '@salesforce/apex/ClaudeAIController.getReports';
import getDashboards          from '@salesforce/apex/ClaudeAIController.getDashboards';
import sendSlackNotification  from '@salesforce/apex/ClaudeAIController.sendSlackNotification';

export default class SalesforceAIBot extends LightningElement {
    @track messages = [];
    @track inputText = '';
    @track isTyping = false;
    msgCounter = 0;

    connectedCallback() {
        this.addBotMessage('Hey! I support Salesforce objects: Leads, Contacts, Accounts, Opportunities, Cases, Tasks, Events, Campaigns, Assets, Orders, Users, Groups, Profiles, Roles, Queues, Email Messages, Chatter, Reports and Dashboards. Use quick buttons or type a command!');
    }

    // ─── Quick Buttons ───────────────────────────────────────────────────────
    showLeads()       { this.processCommand('show all leads'); }
    showContacts()    { this.processCommand('show all contacts'); }
    showAccounts()    { this.processCommand('show all accounts'); }
    showOpportunities(){ this.processCommand('show all opportunities'); }
    showCases()       { this.processCommand('show all cases'); }
    showTasks()       { this.processCommand('show all tasks'); }
    showEvents()      { this.processCommand('show all events'); }
    showCampaigns()   { this.processCommand('show all campaigns'); }
    showAssets()      { this.processCommand('show all assets'); }
    showOrders()      { this.processCommand('show all orders'); }
    showUsers()       { this.processCommand('show all users'); }
    showGroups()      { this.processCommand('show all groups'); }
    showProfiles()    { this.processCommand('show all profiles'); }
    showRoles()       { this.processCommand('show all roles'); }
    showQueues()      { this.processCommand('show all queues'); }
    showEmails()      { this.processCommand('show all emails'); }
    showChatter()     { this.processCommand('show all chatter'); }
    showReports()     { this.processCommand('show all reports'); }
    showDashboards()  { this.processCommand('show all dashboards'); }

    setInput(val) {
        this.inputText = val;
        this.template.querySelector('.msg-input').value = val;
        this.template.querySelector('.msg-input').focus();
    }
    handleInputChange(e) { this.inputText = e.target.value; }
    handleKeyDown(e) { if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); this.handleSend(); } }
    handleSend() {
        const text = this.inputText.trim();
        if(!text || this.isTyping) return;
        this.inputText = '';
        this.template.querySelector('.msg-input').value = '';
        this.addUserMessage(text);
        this.processCommand(text);
    }

    // ─── Command Router ──────────────────────────────────────────────────────
    async processCommand(text) {
        const l = text.toLowerCase();
        this.isTyping = true;
        try {
            const has = (w) => l.includes(w);
            const r = this.parseFields(text);

            if (has('lead')) {
                if (has('show') || has('list')) { const d=await getLeads({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} lead(s):`, this.fmt(d,'lead')); }
                else if (has('search') || has('find')) { const t=text.replace(/(?:search|find) lead[:\s]*/i,'').trim(); const d=await getLeads({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} lead(s) for "${t}":`,this.fmt(d,'lead')); }
                else if (has('create')) { const nameParts=r.name?r.name.trim().split(' '):[]; const res=await createLead({firstName:nameParts[0]||'Unknown',lastName:nameParts.length>1?nameParts.slice(1).join(' '):nameParts[0]||'Unknown',company:r.company||'Unknown',industry:r.industry||'Technology',leadSource:r.source||'Web',status:r.status||'New',rating:r.rating||'Warm',description:r.notes||''}); this.addBotMessage('Lead created! ID: '+res); }
                else if (has('update')) { const nm=text.match(/update lead[:\s]+([^,]+?)(?:\s+status)/i); const st=text.match(/status\s+to\s+(\w+)/i); const res=await updateLeadStatus({leadName:nm?nm[1].trim():'',newStatus:st?st[1]:'Working'}); this.addBotMessage(res); }
                else if (has('summar')||has('analyz')||has('suggest')) { const nm=text.match(/lead[:\s]+(.+)/i); const d=await getLeads({searchTerm:nm?nm[1].trim():''}); const ai=await callClaudeAI({systemPrompt:'You are a Salesforce AI. Summarize the lead, give score /10, and 3 next actions. Be concise.',userMessage:'Analyze: '+JSON.stringify(d[0]||{})}); this.addBotMessage(ai); }
            }
            else if (has('contact')) {
                if (has('show')||has('list')) { const d=await getContacts({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} contact(s):`,this.fmt(d,'contact')); }
                else if (has('search')||has('find')) { const t=text.replace(/(?:search|find) contact[:\s]*/i,'').trim(); const d=await getContacts({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} contact(s):`,this.fmt(d,'contact')); }
                else if (has('create')) { const cnameParts=r.name?r.name.trim().split(' '):[]; const res=await createContact({firstName:cnameParts[0]||'Unknown',lastName:cnameParts.length>1?cnameParts.slice(1).join(' '):cnameParts[0]||'Unknown',email:r.email||'',phone:r.phone||'',title:r.title||'',department:r.department||'',accountName:r.account||'',description:r.notes||''}); this.addBotMessage('Contact created! ID: '+res); }
            }
            else if (has('account')) {
                if (has('show')||has('list')) { const d=await getAccounts({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} account(s):`,this.fmt(d,'account')); }
                else if (has('search')||has('find')) { const t=text.replace(/(?:search|find) account[:\s]*/i,'').trim(); const d=await getAccounts({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} account(s):`,this.fmt(d,'account')); }
                else if (has('create')) { const res=await createAccount({name:r.name||'Unknown',industry:r.industry||'',type:r.type||'',phone:r.phone||'',website:r.website||'',description:r.notes||''}); this.addBotMessage('Account created! ID: '+res); }
            }
            else if (has('opportunit')||has('deal')) {
                if (has('show')||has('list')) { const d=await getOpportunities({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} opportunity(s):`,this.fmt(d,'opportunity')); }
                else if (has('search')||has('find')) { const t=text.replace(/(?:search|find) (?:opportunity|deal)[:\s]*/i,'').trim(); const d=await getOpportunities({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} opportunity(s):`,this.fmt(d,'opportunity')); }
                else if (has('create')) { const res=await createOpportunity({name:r.name||'New Opp',accountName:r.account||'',stageName:r.stage||'Prospecting',closeDate:r.closedate||r.date||new Date(Date.now()+30*24*60*60*1000).toISOString().split('T')[0],amount:r.amount?parseFloat(r.amount):0,description:r.notes||''}); this.addBotMessage('Opportunity created! ID: '+res); }
                else if (has('update')) { const nm=text.match(/update (?:opportunity|deal)[:\s]+([^,]+?)(?:\s+stage)/i); const st=text.match(/stage\s+to\s+(.+)/i); const res=await updateOpportunityStage({oppName:nm?nm[1].trim():'',newStage:st?st[1].trim():'Qualification'}); this.addBotMessage(res); }
            }
            else if (has('case')) {
                if (has('show')||has('list')) { const d=await getCases({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} case(s):`,this.fmt(d,'case')); }
                else if (has('search')||has('find')) { const t=text.replace(/(?:search|find) case[:\s]*/i,'').trim(); const d=await getCases({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} case(s):`,this.fmt(d,'case')); }
                else if (has('create')) { const res=await createCase({subject:r.subject||r.name||'New Case',status:r.status||'New',priority:r.priority||'Medium',origin:r.origin||'Web',accountName:r.account||'',description:r.notes||''}); this.addBotMessage('Case created! ID: '+res); }
            }
            else if (has('task')) {
                if (has('show')||has('list')) { const d=await getTasks({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} task(s):`,this.fmt(d,'task')); }
                else if (has('create')) { const res=await createTask({subject:r.subject||r.name||'New Task',status:r.status||'Not Started',priority:r.priority||'Normal',dueDate:r.duedate||r.date||'',description:r.notes||''}); this.addBotMessage('Task created! ID: '+res); }
            }
            else if (has('event')) {
                if (has('show')||has('list')) { const d=await getEvents({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} event(s):`,this.fmt(d,'event')); }
                else if (has('search')||has('find')) { const t=text.replace(/(?:search|find) event[:\s]*/i,'').trim(); const d=await getEvents({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} event(s):`,this.fmt(d,'event')); }
                else if (has('create')) { const res=await createEvent({subject:r.subject||r.name||'New Event',startDateTime:r.start||r.startdate||new Date().toISOString().replace('T',' ').split('.')[0],endDateTime:r.end||r.enddate||new Date(Date.now()+3600000).toISOString().replace('T',' ').split('.')[0],location:r.location||'',description:r.notes||''}); this.addBotMessage('Event created! ID: '+res); }
            }
            else if (has('campaign')) {
                if (has('show')||has('list')) { const d=await getCampaigns({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} campaign(s):`,this.fmt(d,'campaign')); }
                else if (has('search')||has('find')) { const t=text.replace(/(?:search|find) campaign[:\s]*/i,'').trim(); const d=await getCampaigns({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} campaign(s):`,this.fmt(d,'campaign')); }
                else if (has('create')) { const res=await createCampaign({name:r.name||'New Campaign',type:r.type||'Email',status:r.status||'Planning',startDate:r.startdate||r.start||'',endDate:r.enddate||r.end||'',description:r.notes||''}); this.addBotMessage('Campaign created! ID: '+res); }
            }
            else if (has('asset')) {
                if (has('show')||has('list')) { const d=await getAssets({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} asset(s):`,this.fmt(d,'asset')); }
                else if (has('search')||has('find')) { const t=text.replace(/(?:search|find) asset[:\s]*/i,'').trim(); const d=await getAssets({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} asset(s):`,this.fmt(d,'asset')); }
                else if (has('create')) { const res=await createAsset({name:r.name||'New Asset',status:r.status||'Installed',accountName:r.account||'',serialNumber:r.serial||r.serialnumber||'',description:r.notes||''}); this.addBotMessage('Asset created! ID: '+res); }
            }
            else if (has('order')) {
                const d=await getOrders({searchTerm:has('search')||has('find')?text.replace(/(?:search|find) order[:\s]*/i,'').trim():''}); this.addBotMessageWithRecords(`${d.length} order(s):`,this.fmt(d,'order'));
            }
            else if (has('user')) {
                const t=has('search')||has('find')?text.replace(/(?:search|find) user[:\s]*/i,'').trim():''; const d=await getUsers({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} user(s):`,this.fmt(d,'user'));
            }
            else if (has('queue')) {
                const d=await getQueues({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} queue(s):`,this.fmt(d,'queue'));
            }
            else if (has('group')&&!has('queue')) {
                const d=await getGroups({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} group(s):`,this.fmt(d,'group'));
            }
            else if (has('profile')) {
                const d=await getProfiles({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} profile(s):`,this.fmt(d,'profile'));
            }
            else if (has('role')) {
                const d=await getRoles({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} role(s):`,this.fmt(d,'role'));
            }
            else if (has('email')) {
                const t=has('search')?text.replace(/search email[:\s]*/i,'').trim():''; const d=await getEmailMessages({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} email(s):`,this.fmt(d,'email'));
            }
            else if (has('chatter')) {
                if (has('post')||has('create')) { const body=text.replace(/(?:create|post) chatter[:\s]*/i,'').replace(/body[:\s]*/i,'').trim(); const res=await createChatterPost({body:r.body||body,parentId:''}); this.addBotMessage('Chatter post created! ID: '+res); }
                else { const d=await getChatterPosts({searchTerm:''}); this.addBotMessageWithRecords(`${d.length} chatter post(s):`,this.fmt(d,'chatter')); }
            }
            else if (has('report')) {
                const t=has('search')?text.replace(/search report[:\s]*/i,'').trim():''; const d=await getReports({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} report(s):`,this.fmt(d,'report'));
            }
            else if (has('dashboard')) {
                const t=has('search')?text.replace(/search dashboard[:\s]*/i,'').trim():''; const d=await getDashboards({searchTerm:t}); this.addBotMessageWithRecords(`${d.length} dashboard(s):`,this.fmt(d,'dashboard'));
            }
            else if (has('slack')) {
                const m=text.match(/(?:notification|slack)[:\s]+(.+)/i); const res=await sendSlackNotification({message:m?m[1].trim():text}); this.addBotMessage('Slack sent! '+res);
            }
            else {
                const ai=await callClaudeAI({systemPrompt:'You are a Salesforce CRM assistant supporting Leads, Contacts, Accounts, Opportunities, Cases, Tasks, Events, Campaigns, Assets, Orders, Users, Groups, Profiles, Roles, Queues, Email Messages, Chatter, Reports, Dashboards. Answer concisely.',userMessage:text}); this.addBotMessage(ai);
            }
        } catch(e) {
            this.addBotMessage('Error: '+(e.body?.message||e.message||'Something went wrong.'));
        } finally {
            this.isTyping = false;
            this.scrollToBottom();
        }
    }

    parseFields(text) {
        const res = {};
        // Remove command prefix e.g. "create lead:"
        const cleaned = text.replace(/^.*?(?:lead|contact|account|opportunity|case|task|event|campaign|asset)[:\s]*/i, '').trim();
        // Match all key: value pairs — value ends at next "Word:" pattern or end of string
        const regex = /(\w+)\s*:\s*(.*?)(?=\s*,?\s*\w+\s*:|$)/gi;
        let match;
        while ((match = regex.exec(cleaned)) !== null) {
            const key = match[1].trim().toLowerCase();
            const val = match[2].trim().replace(/,+$/, '');
            if (key && val) res[key] = val;
        }
        return res;
    }

    // ─── Universal Formatter ─────────────────────────────────────────────────
    fmt(records, type) {
        return records.map(r => {
            let name='', sub='', badge='', badgeClass='badge badge-blue', initials='??', fields=[];
            switch(type) {
                case 'lead':
                    name=(r.FirstName||'')+' '+(r.LastName||''); initials=((r.FirstName||'?')[0]+(r.LastName||'?')[0]).toUpperCase();
                    sub=(r.Title||'')+(r.Company?' - '+r.Company:''); badge=r.Rating; badgeClass='badge badge-'+(r.Rating||'warm').toLowerCase();
                    fields=[{label:'Status',value:r.Status||'N/A'},{label:'Industry',value:r.Industry||'N/A'},{label:'Source',value:r.LeadSource||'N/A'},{label:'Email',value:r.Email||'N/A'}]; break;
                case 'contact':
                    name=(r.FirstName||'')+' '+(r.LastName||''); initials=((r.FirstName||'?')[0]+(r.LastName||'?')[0]).toUpperCase();
                    sub=(r.Title||'')+(r.Account?.Name?' - '+r.Account.Name:''); badge=r.Department; badgeClass='badge badge-blue';
                    fields=[{label:'Account',value:r.Account?.Name||'N/A'},{label:'Email',value:r.Email||'N/A'},{label:'Phone',value:r.Phone||'N/A'},{label:'Dept',value:r.Department||'N/A'}]; break;
                case 'account':
                    name=r.Name||'Unknown'; initials=(r.Name||'AC').substring(0,2).toUpperCase(); sub=(r.Industry||'')+(r.Type?' - '+r.Type:''); badge=r.Type; badgeClass='badge badge-purple';
                    fields=[{label:'Industry',value:r.Industry||'N/A'},{label:'Phone',value:r.Phone||'N/A'},{label:'City',value:r.BillingCity||'N/A'},{label:'Employees',value:r.NumberOfEmployees||'N/A'}]; break;
                case 'opportunity':
                    name=r.Name||'Unknown'; initials=(r.Name||'OP').substring(0,2).toUpperCase(); sub=r.Account?.Name||'No Account'; badge=r.StageName; badgeClass='badge badge-green';
                    fields=[{label:'Stage',value:r.StageName||'N/A'},{label:'Amount',value:r.Amount?'$'+Number(r.Amount).toLocaleString():'N/A'},{label:'Close',value:r.CloseDate||'N/A'},{label:'Owner',value:r.Owner?.Name||'N/A'}]; break;
                case 'case':
                    name=r.Subject||'No Subject'; initials='CS'; sub='#'+(r.CaseNumber||'')+(r.Account?.Name?' - '+r.Account.Name:''); badge=r.Priority; badgeClass='badge badge-'+(r.Priority||'medium').toLowerCase();
                    fields=[{label:'Status',value:r.Status||'N/A'},{label:'Priority',value:r.Priority||'N/A'},{label:'Origin',value:r.Origin||'N/A'},{label:'Contact',value:r.Contact?.Name||'N/A'}]; break;
                case 'task':
                    name=r.Subject||'No Subject'; initials='TK'; sub=r.Who?.Name?'For: '+r.Who.Name:''; badge=r.Priority; badgeClass='badge badge-amber';
                    fields=[{label:'Status',value:r.Status||'N/A'},{label:'Due',value:r.ActivityDate||'N/A'},{label:'Related',value:r.What?.Name||'N/A'}]; break;
                case 'event':
                    name=r.Subject||'No Subject'; initials='EV'; sub=r.Location||'No Location'; badge='Event'; badgeClass='badge badge-blue';
                    fields=[{label:'Start',value:r.StartDateTime||'N/A'},{label:'End',value:r.EndDateTime||'N/A'},{label:'Who',value:r.Who?.Name||'N/A'},{label:'Related',value:r.What?.Name||'N/A'}]; break;
                case 'campaign':
                    name=r.Name||'Unknown'; initials='CM'; sub=(r.Type||'')+(r.Status?' - '+r.Status:''); badge=r.Status; badgeClass='badge badge-purple';
                    fields=[{label:'Type',value:r.Type||'N/A'},{label:'Start',value:r.StartDate||'N/A'},{label:'End',value:r.EndDate||'N/A'},{label:'Leads',value:r.NumberOfLeads||'0'}]; break;
                case 'asset':
                    name=r.Name||'Unknown'; initials='AS'; sub=r.Account?.Name||'No Account'; badge=r.Status; badgeClass='badge badge-green';
                    fields=[{label:'Status',value:r.Status||'N/A'},{label:'Serial',value:r.SerialNumber||'N/A'},{label:'Product',value:r.Product2?.Name||'N/A'},{label:'Price',value:r.Price?'$'+r.Price:'N/A'}]; break;
                case 'order':
                    name=r.Name||r.OrderNumber||'Unknown'; initials='OR'; sub=r.Account?.Name||'No Account'; badge=r.Status; badgeClass='badge badge-amber';
                    fields=[{label:'Order #',value:r.OrderNumber||'N/A'},{label:'Status',value:r.Status||'N/A'},{label:'Date',value:r.EffectiveDate||'N/A'},{label:'Total',value:r.TotalAmount?'$'+r.TotalAmount:'N/A'}]; break;
                case 'user':
                    name=r.Name||'Unknown'; initials=(r.Name||'US').substring(0,2).toUpperCase(); sub=(r.Title||'')+(r.Department?' - '+r.Department:''); badge=r.IsActive?'Active':'Inactive'; badgeClass=r.IsActive?'badge badge-green':'badge badge-red';
                    fields=[{label:'Email',value:r.Email||'N/A'},{label:'Profile',value:r.Profile?.Name||'N/A'},{label:'Role',value:r.UserRole?.Name||'N/A'},{label:'Dept',value:r.Department||'N/A'}]; break;
                case 'group':
                    name=r.Name||'Unknown'; initials='GR'; sub=r.Type||'Group'; badge=r.Type; badgeClass='badge badge-purple';
                    fields=[{label:'Type',value:r.Type||'N/A'},{label:'Email',value:r.Email||'N/A'}]; break;
                case 'profile':
                    name=r.Name||'Unknown'; initials='PR'; sub='Profile'; badge='Profile'; badgeClass='badge badge-blue';
                    fields=[{label:'Description',value:r.Description||'N/A'}]; break;
                case 'role':
                    name=r.Name||'Unknown'; initials='RL'; sub=r.DeveloperName||''; badge='Role'; badgeClass='badge badge-amber';
                    fields=[{label:'Developer Name',value:r.DeveloperName||'N/A'}]; break;
                case 'queue':
                    name=r.Name||'Unknown'; initials='QU'; sub='Queue'; badge='Queue'; badgeClass='badge badge-purple';
                    fields=[{label:'Email',value:r.Email||'N/A'}]; break;
                case 'email':
                    name=r.Subject||'No Subject'; initials='EM'; sub='From: '+(r.FromAddress||'N/A'); badge=r.Status; badgeClass='badge badge-blue';
                    fields=[{label:'To',value:r.ToAddress||'N/A'},{label:'Date',value:r.MessageDate||'N/A'},{label:'Body',value:(r.TextBody||'').substring(0,80)+'...'}]; break;
                case 'chatter':
                    name=(r.Body||'No Content').substring(0,50); initials='CH'; sub='By: '+(r.CreatedBy?.Name||'Unknown'); badge='Post'; badgeClass='badge badge-blue';
                    fields=[{label:'Likes',value:r.LikeCount||'0'},{label:'Comments',value:r.CommentCount||'0'},{label:'Date',value:r.CreatedDate||'N/A'}]; break;
                case 'report':
                    name=r.Name||'Unknown'; initials='RP'; sub=r.FolderName||''; badge='Report'; badgeClass='badge badge-green';
                    fields=[{label:'Folder',value:r.FolderName||'N/A'},{label:'Last Run',value:r.LastRunDate||'Never'},{label:'Dev Name',value:r.DeveloperName||'N/A'}]; break;
                case 'dashboard':
                    name=r.Title||'Unknown'; initials='DB'; sub=r.FolderName||''; badge='Dashboard'; badgeClass='badge badge-purple';
                    fields=[{label:'Folder',value:r.FolderName||'N/A'},{label:'Modified',value:r.LastModifiedDate||'N/A'},{label:'Dev Name',value:r.DeveloperName||'N/A'}]; break;
            }
            return { id:r.Id, name, sub, badge, badgeClass, initials, fields };
        });
    }

    addUserMessage(text) {
        this.messages=[...this.messages,{id:++this.msgCounter,text,time:this.getTime(),containerClass:'msg-wrapper user',bubbleClass:'bubble user',records:null}];
        this.scrollToBottom();
    }
    addBotMessage(text) {
        this.messages=[...this.messages,{id:++this.msgCounter,text,time:this.getTime(),containerClass:'msg-wrapper bot',bubbleClass:'bubble bot',records:null}];
        this.scrollToBottom();
    }
    addBotMessageWithRecords(text,records) {
        this.messages=[...this.messages,{id:++this.msgCounter,text,time:this.getTime(),containerClass:'msg-wrapper bot',bubbleClass:'bubble bot',records}];
        this.scrollToBottom();
    }
    getTime() { return new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}); }
    scrollToBottom() { setTimeout(()=>{ const a=this.template.querySelector('.messages-area'); if(a) a.scrollTop=a.scrollHeight; },50); }
}