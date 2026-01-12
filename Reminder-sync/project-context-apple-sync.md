# Project Context: Apple Reminders to Google Tasks Sync

## 1. Project Overview
This project performs a one-way sync from iOS Apple Reminders to Google Tasks using a custom bridge architecture.
- **Frontend:** iOS 'Scriptable' app (JavaScript).
- **Backend:** Google Apps Script (hosted as a Web App).
- **Trigger:** iOS Automation runs the Scriptable script when the Reminders app is closed.

## 2. Architecture & Data Flow
1.  **Extraction:** Scriptable scans Apple Reminders list (defined in `TARGET_LIST_NAME`).
2.  **Filtering:** Ignores items already containing a `[GTask:ID]` tag in the notes.
3.  **Transmission:** POSTs JSON data (`title`, `notes`, `dueDate`, `status`) to the Google Web App URL.
4.  **Processing (Google):** - If `googleId` is present: Updates the existing task (PATCH).
    - If no `googleId`: Creates a new task (INSERT).
5.  **Linking:** Google returns the new Task ID. Scriptable appends `[GTask:ID]` to the Apple Reminder notes.

## 3. Codebase Reference

### A. Backend: Google Apps Script (`google-app.js`)
*Use this code when debugging server-side errors or data formatting issues.*

```javascript
function doPost(e) {
  var output = {};
  if (!e) return ContentService.createTextOutput(JSON.stringify({"status":"error"}));

  try {
    var data = JSON.parse(e.postData.contents);
    var taskListId = '@default';
    var taskResource = { title: data.title, notes: data.notes };

    // RFC 3339 Date Requirement
    if (data.dueDate) taskResource.due = data.dueDate; 

    // Handle Completion
    if (data.status === 'completed') {
      taskResource.status = 'completed';
      taskResource.completed = new Date().toISOString(); 
    }

    var resultTask;
    if (data.googleId) {
      // UPDATE (PATCH)
      resultTask = Tasks.Tasks.patch(taskResource, taskListId, data.googleId);
      output = { "status": "success", "action": "updated", "id": resultTask.id };
    } else {
      // CREATE (INSERT)
      resultTask = Tasks.Tasks.insert(taskResource, taskListId);
      output = { "status": "success", "action": "created", "id": resultTask.id };
    }
  } catch (err) {
    output = { "status": "error", "message": err.toString() };
  }
  return ContentService.createTextOutput(JSON.stringify(output)).setMimeType(ContentService.MimeType.JSON);
}