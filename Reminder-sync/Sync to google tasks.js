// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: deep-purple; icon-glyph: magic;
// ==========================================
// CONFIGURATION
// ==========================================
// Your specific Google Web App URL is already set here:
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxX0lrSxQwEtSg3agLiW1-v6dtuJvRED8JbPMKXix2VV7onVDpqkZwtX00kBXyF7NbfnQ/exec";

// The exact name of the Reminders list you want to sync:
const TARGET_LIST_NAME = "Reminders"; 

// How far back (in days) to check for completed items to sync:
const LOOKBACK_DAYS = 7; 
// ==========================================

async function syncReminders() {
  let cal = await Calendar.forRemindersByTitle(TARGET_LIST_NAME);
  
  // --- PHASE 1: Handle NEW (Incomplete) Items ---
  // We get all incomplete reminders from the list
  let activeReminders = await Reminder.allIncomplete([cal]);
  
  for (let item of activeReminders) {
    // Check if we already synced this by looking for the hidden ID in notes
    if (item.notes && item.notes.includes("GTask:")) {
      continue; // Skip, already synced
    }

    console.log(`Creating: ${item.title}`);
    
    // Format Date for Google (Google requires specific ISO format)
    let dateStr = null;
    if (item.dueDate) {
      dateStr = item.dueDate.toISOString(); 
    }

    let payload = {
      "title": item.title,
      "notes": item.notes || "",
      "dueDate": dateStr
    };

    let response = await sendToGoogle(payload);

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
  // We look back X days to find items you recently checked off
  let now = new Date();
  let past = new Date();
  past.setDate(now.getDate() - LOOKBACK_DAYS);
  
  let completedReminders = await Reminder.completedBetween(past, now, [cal]);

  for (let item of completedReminders) {
    // We only care if it has a Google ID linked in the notes
    let match = item.notes ? item.notes.match(/\\\[GTask:(.*?)Honestly\\]/) : null;
    
    if (match) {
      let googleId = match[1]; // Extract the ID
      
      // We use a custom flag in notes to know we already sent the "Complete" command
      if (item.notes.includes("[SyncedStatus]")) {
        continue; 
      }

      console.log(`Completing: ${item.title}`);

      let payload = {
        "title": item.title, 
        "googleId": googleId,
        "status": "completed"
      };

      let response = await sendToGoogle(payload);
      
      if (response && response.status === "success") {
        // Mark that we have successfully synced the completion
        item.notes = item.notes + " [SyncedStatus]";
        item.save();
        console.log(" -> Marked Done on Google");
      }
    }
  }
}

// Helper function to send data
async function sendToGoogle(payload) {
  let req = new Request(GOOGLE_SCRIPT_URL);
  req.method = "POST";
  req.headers = {"Content-Type": "application/json"};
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
