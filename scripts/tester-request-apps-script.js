// Paste into a private Google Apps Script project. Set HUB_TESTER_SECRET and HUB_TESTER_RECIPIENT in Script Properties.
// Deploy as a web app executing as you, accessible to anyone. Keep its URL and secret private.
function doPost(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return response_({ok:false,error:'busy'});
  try {
    var props = PropertiesService.getScriptProperties();
    var secret = props.getProperty('HUB_TESTER_SECRET');
    var data = JSON.parse(e.postData.contents || '{}');
    var recipient = props.getProperty('HUB_TESTER_RECIPIENT');
    if (!recipient || !/^[A-Za-z0-9.!#$%&\x27*+\/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(recipient)) return response_({ok:false,error:'failed'});
    if (!secret || typeof data.secret !== 'string' || data.secret !== secret) return response_({ok:false,error:'unauthorized'});
    var email = String(data.email || '').trim();
    if (email.length > 254 || !/^[A-Za-z0-9.!#$%&\x27*+\/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(email)) return response_({ok:false,error:'invalid'});
    var cache = CacheService.getScriptCache();
    var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, email.toLowerCase());
    var key = Utilities.base64EncodeWebSafe(digest).replace(/=+$/,'');
    if (cache.get('global-cooldown') || cache.get('email-'+key)) return response_({ok:false,error:'busy'});
    var date = Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyy-MM-dd');
    var count = Number(props.getProperty('count-'+date) || '0');
    if (count >= 30 || MailApp.getRemainingDailyQuota() < 1) return response_({ok:false,error:'busy'});
    MailApp.sendEmail({to:recipient, replyTo:email, subject:'Hub YouTube test access request', body:'A Hub visitor has requested YouTube test access and consented to be contacted.\n\nGoogle account email: '+email+'\n\nAfter adding the tester, reply to let them know when to try connecting again.'});
    props.setProperty('count-'+date,String(count+1));
    cache.put('global-cooldown','1',10);cache.put('email-'+key,'1',21600);
    return response_({ok:true});
  } catch (err) { return response_({ok:false,error:'failed'}); }
  finally { lock.releaseLock(); }
}
function response_(result){return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON)}
