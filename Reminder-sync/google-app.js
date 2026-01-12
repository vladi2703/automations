const LOG_SHEET_ID = "16yFz-nClujsbrDy4T9DNi_okWJZfz8CN28o5iiOcKEo";
function logToSheet(data) {
    try {
        var sheet = SpreadsheetApp.openById(LOG_SHEET_ID).getSheets()[0];
        var timestamp = new Date().toLocaleString();

        // Check if 'data' is an object/JSON and stringify it, otherwise keep as text
        var message = (typeof data === 'object') ? JSON.stringify(data) : data;

        // Append a new row: [Timestamp, Message]
        sheet.appendRow([timestamp, message]);
    } catch (e) {
        // If this fails, we can't do much, but it rarely fails.
    }
}

function doPost(e) {
    var output = {};

    try {
        logToSheet("--- New Request ---", new Date().toLocaleString());
        var data = JSON.parse(e.postData.contents);
        logToSheet("Received Payload:", JSON.stringify(data));

        var taskListId = '@default'; // Or your specific list ID

        // --- PREPARE THE TASK OBJECT ---
        var taskResource = {
            title: data.title,
            notes: data.notes
        };

        // FIX 1: STRICT DATE FORMATTING
        // Google Tasks requires "YYYY-MM-DDTHH:mm:ss.000Z"
        // Note: Google Tasks only accepts the DATE part (Time is discarded by Google)
        if (data.dueDate) {
            logToSheet("Setting Due Date:", data.dueDate);
            taskResource.due = data.dueDate;
        }

        // FIX 2: HANDLE COMPLETION
        if (data.status === 'completed') {
            logToSheet("Setting Status: completed");
            taskResource.status = 'completed';
            // It is good practice to set the 'completed' timestamp too
            taskResource.completed = new Date().toISOString();
        }

        logToSheet("Final Task Resource:", JSON.stringify(taskResource));

        // --- EXECUTE: UPDATE OR CREATE? ---
        var resultTask;

        if (data.googleId) {
            // CASE A: UPDATE EXISTING (PATCH)
            logToSheet("Action: PATCH", data.googleId);
            // We rely on the googleId sent from iPhone
            resultTask = Tasks.Tasks.patch(taskResource, taskListId, data.googleId);
            output = {
                "status": "success",
                "action": "updated",
                "id": resultTask.id,
                "debug_received": data
            };

        } else {
            // CASE B: CREATE NEW (INSERT)
            logToSheet("Action: INSERT");
            resultTask = Tasks.Tasks.insert(taskResource, taskListId);
            output = {
                "status": "success",
                "action": "created",
                "id": resultTask.id,
                "debug_received": data
            };
        }

    } catch (err) {
        logToSheet("Error processing request:", err);
        // Return detailed error so you see it in Scriptable logs
        output = { "status": "error", "message": err.toString() };
    }

    return ContentService.createTextOutput(JSON.stringify(output))
        .setMimeType(ContentService.MimeType.JSON);
}

// TEST 1: Create a task with a DUE DATE
function testCreateWithDate() {
    var tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Format to ISO String (Required by API)
    var isoDate = tomorrow.toISOString();

    var task = {
        title: "Test Due Date Task",
        notes: "This should have a date set for tomorrow.",
        due: isoDate
    };

    try {
        var result = Tasks.Tasks.insert(task, '@default');
        Logger.log("✅ Task Created!");
        Logger.log("ID: " + result.id);
        Logger.log("Due Date: " + result.due);
        Logger.log(">>> COPY THIS ID FOR THE NEXT TEST <<<");
    } catch (e) {
        Logger.log("❌ Error: " + e.message);
    }
}

// TEST 2: Mark that specific task as COMPLETED
function testMarkAsDone() {
    // PASTE THE ID FROM THE PREVIOUS TEST HERE:
    var existingTaskId = "ZE5weGNTOWtUNzJUVHRnVg";

    var patchBody = {
        status: 'completed',
        completed: new Date().toISOString() // Optional but recommended
    };

    try {
        var result = Tasks.Tasks.patch(patchBody, '@default', existingTaskId);
        Logger.log("✅ Task Updated!");
        Logger.log("New Status: " + result.status); // Should say 'completed'
    } catch (e) {
        Logger.log("❌ Error: " + e.message);
    }
}