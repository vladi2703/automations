// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-purple; icon-glyph: magic;
// ==========================================
// CONFIGURATION
// ==========================================
// Your specific Google Web App URL is already set here:
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyHVE3cQnVgVyPqM7Ki5YzL6eNC1bHx3RaTihJU0Dx6QdG1Zp7oS-5IOm6hqYWLDLl_UA/exec";

// The exact name of the Reminders list you want to sync:
const TARGET_LIST_NAME = "Reminders";

// How far back (in days) to check for completed items to sync:
const LOOKBACK_DAYS = 7;
// ==========================================

async function syncReminders() {
  console.log("--- Starting Sync ---");
  let cal = await Calendar.forRemindersByTitle(TARGET_LIST_NAME);

  // --- PHASE 1: Handle NEW (Incomplete) Items ---
  console.log("Fetching incomplete reminders...");
  // We get all incomplete reminders from the list
  let activeReminders = await Reminder.allIncomplete([cal]);
  console.log(`Found ${activeReminders.length} incomplete reminders.`);

  for (let item of activeReminders) {
    // Check if we already synced this by looking for the hidden ID in notes
    if (item.notes && item.notes.includes("GTask:")) {
      continue; // Skip, already synced
    }

    console.log(`Creating: ${item.title}`);

    // Format Date for Google (Google requires specific ISO format)
    let dateStr = null;
    if (item.dueDate) {
      // Create a new Date object that adjusts for the local timezone offset.
      // This prevents an all-day task (midnight local time) from shifting to the previous day when converted to UTC.
      const adjustedDate = new Date(item.dueDate.getTime() - (item.dueDate.getTimezoneOffset() * 60000));
      dateStr = adjustedDate.toISOString();
      console.log(`  > Has Due Date: ${item.dueDate} -> ISO: ${dateStr}`);
    } else {
      console.log(`  > No Due Date`);
    }

    let payload = {
      "title": item.title,
      "notes": item.notes || "",
      "dueDate": dateStr
    };

    console.log(`  > Sending Payload: ${JSON.stringify(payload)}`);
    let response = await sendToGoogle(payload);
    console.log(`  > Response: ${JSON.stringify(response)}`);

    if (response && response.status === "success") {
      // SAVE THE ID HIDDEN IN NOTES
      // We append it so we can find it later to mark it complete
      let newNote = (item.notes || "") + "\n\n[GTask:" + response.id + "]";
      item.notes = newNote.trim();
      item.save();
      console.log(" -> Linked with Google ID");
    }
  }

  // --- PHASE 2: Handle COMPLETED Items ---
  console.log("Checking for completed items...");
  // We look back X days to find items you recently checked off
  let now = new Date();
  let past = new Date();
  past.setDate(now.getDate() - LOOKBACK_DAYS);

  let completedReminders = await Reminder.completedBetween(past, now, [cal]);
  console.log(`Found ${completedReminders.length} completed reminders in the last ${LOOKBACK_DAYS} days.`);

  for (let item of completedReminders) {
    // We only care if it has a Google ID linked in the notes
    let match = item.notes ? item.notes.match(/\[GTask:(.*?)\]/) : null;

    if (match) {
      let googleId = match[1]; // Extract the ID

      // We use a custom flag in notes to know we already sent the "Complete" command
      if (item.notes.includes("[SyncedStatus]")) {
        continue;
      }

      console.log(`Completing: ${item.title} (ID: ${googleId})`);

      let payload = {
        "title": item.title,
        "googleId": googleId,
        "status": "completed"
      };

      console.log(`  > Sending Complete Payload: ${JSON.stringify(payload)}`);
      let response = await sendToGoogle(payload);
      console.log(`  > Response: ${JSON.stringify(response)}`);

      if (response && response.status === "success") {
        // Mark that we have successfully synced the completion
        item.notes = item.notes + " [SyncedStatus]";
        item.save();
        console.log(" -> Marked Done on Google");
      }
    }
  }
  console.log("--- Sync Finished ---");
}

// Helper function to send data
async function sendToGoogle(payload) {
  let req = new Request(GOOGLE_SCRIPT_URL);
  req.method = "POST";
  req.headers = { "Content-Type": "application/json" };
  req.body = JSON.stringify(payload);

  try {
    return await req.loadJSON();
  } catch (e) {
    console.error("Network Error: " + e.message);
    return null;
  }
}

await syncReminders();
Script.complete();