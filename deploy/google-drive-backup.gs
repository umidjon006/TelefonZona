/**
 * TelefonZona: receives the daily encrypted backup and keeps it in Google Drive.
 *
 * Paste this into a new project at https://script.google.com (signed in with the Google
 * account whose Drive should hold the backups), set the Script property TZ_TOKEN, and deploy
 * as a Web app. Step-by-step guide: docs/BACKUP-GOOGLE-DRIVE.md.
 *
 * The files are encrypted by the TelefonZona server; this script cannot read them and does not
 * need to. It only checks the token, saves the file and keeps the newest KEEP files.
 */
var KEEP = 30;
var NAME = /^telefonzona-\d{8}-\d{6}\.tzbackup$/;

function doPost(e) {
  var props = PropertiesService.getScriptProperties();
  var token = props.getProperty('TZ_TOKEN');
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return reply({ ok: false, error: 'bad request' }); }
  if (!token || token.length < 24 || !body || body.token !== token) return reply({ ok: false, error: 'unauthorized' });
  var name = String(body.filename || '');
  if (!NAME.test(name) || typeof body.content !== 'string' || body.content.length > 40000000) return reply({ ok: false, error: 'bad file' });
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var folder = getFolder(props);
    var file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(body.content), 'application/json', name));
    prune(folder);
    return reply({ ok: true, id: file.getId(), name: name });
  } finally {
    lock.releaseLock();
  }
}

// Opening the web app address in a browser only says that it is alive.
function doGet() { return reply({ ok: true, service: 'telefonzona-backup' }); }

function getFolder(props) {
  var id = props.getProperty('FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (err) {} }
  var folder = DriveApp.createFolder('TelefonZona zaxira');
  props.setProperty('FOLDER_ID', folder.getId());
  return folder;
}

function prune(folder) {
  var files = [], it = folder.getFiles();
  while (it.hasNext()) { var f = it.next(); if (NAME.test(f.getName())) files.push(f); }
  files.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  files.slice(KEEP).forEach(function (f) { f.setTrashed(true); });
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
