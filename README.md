# Salesforce LWC Projects

Custom Lightning Web Components built on Salesforce Platform by **Kapa Suvarna**

---

## 📅 Project 1: Full Calendar – POC

### About
A reusable Full Calendar LWC component that delivers a Salesforce-like scheduling experience across any page or record.

### Key Features
- ✅ Supports both **Tasks and Events** (unlike Salesforce standard calendar which supports Events only)
- ✅ **Timezone-based** event and task creation
- ✅ **Multi-user and multi-object** calendar visibility
- ✅ **Record-level integration** — displays related events and tasks directly on any record page
- ✅ Interactive scheduling with drag, create, and view capabilities

### Tech Stack
`LWC` `Apex` `SOQL` `FullCalendar.js v3` `Salesforce Static Resources`



---

## 🛠️ Project 2: Mass Data Tool – POC

### About
A custom bulk data management tool that combines Insert and Update functionalities in a single interactive interface — eliminating the need for external tools like spreadsheets or Data Loader for common operations.

### Key Features
- ✅ **Mass Insert** — Create multiple records directly in an interactive table with row duplication support
- ✅ **Mass Update** — Inline query and edit records with synchronous and asynchronous (batch) execution modes
- ✅ **Single unified interface** — Parent component controls Insert/Update flow via dropdown
- ✅ **Audit logging** — Tracks all update operations with execution details
- ✅ **Apex Batch support** — Handles large data volumes asynchronously

### Architecture
```
dataToolParent (Parent)
├── massInsert (Child) — handles bulk record creation
└── dataTool (Child) — handles bulk record updates
```

### Tech Stack
`LWC` `Apex` `Apex Batch` `SOQL` `Parent-Child Component Architecture`



---

## 📋 Project 3: Dynamic Task & Event Detail Pages

### About
Custom LWC replicas of Salesforce standard Task Detail and Event Detail pages with enhanced UI and additional functionality.

### Key Features
- ✅ Replicates Salesforce standard Task Detail page with custom enhancements
- ✅ Replicates Salesforce standard Event Detail page
- ✅ Parent-child LWC architecture with dynamic field rendering
- ✅ Lookup components for related records

### Tech Stack
`LWC` `Apex` `Dynamic Forms` `Parent-Child Components`

---

## 👨‍💻 About the Developer

**Kapa Suvarna** — Salesforce Developer  
📧 suvarnakapa17@gmail.com  
📍 Hyderabad, Telangana

All components are self-initiated and independently built on a Salesforce Developer Org.
