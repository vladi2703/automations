function doPost(e) {
    var output = {};

    try {
        var data = JSON.parse(e.postData.contents);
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
            taskResource.due = data.dueDate;
        }

        // FIX 2: HANDLE COMPLETION
        if (data.status === 'completed') {
            taskResource.status = 'completed';
            // It is good practice to set the 'completed' timestamp too
            taskResource.completed = new Date().toISOString();
        }

        // --- EXECUTE: UPDATE OR CREATE? ---
        var resultTask;

        if (data.googleId) {
            // CASE A: UPDATE EXISTING (PATCH)
            // We rely on the googleId sent from iPhone
            resultTask = Tasks.Tasks.patch(taskResource, taskListId, data.googleId);
            output = { "status": "success", "action": "updated", "id": resultTask.id };

        } else {
            // CASE B: CREATE NEW (INSERT)
            resultTask = Tasks.Tasks.insert(taskResource, taskListId);
            output = { "status": "success", "action": "created", "id": resultTask.id };
        }

    } catch (err) {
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