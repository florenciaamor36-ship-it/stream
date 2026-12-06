const base = process.env.STREAM_API_URL || 'http://127.0.0.1:8787';
const origin = 'https://ui-preview.stream-flow-ui-preview-20261120.pages.dev';
const adminEmail = 'stream-smoke-admin@example.test';
const userEmail = `stream-smoke-${Date.now()}@example.test`;
const password = 'Synthetic-Only-Password-2026!';
const bootstrapSecret = 'ci-only-synthetic-bootstrap-secret';
const fail = (message) => { throw new Error(message); };
async function call(path, { method = 'GET', token, body, expect = 200, requestOrigin = origin } = {}) {
  const headers = { Origin: requestOrigin };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const response = await fetch(`${base}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  let data = {};
  if (response.status !== 204) { const text = await response.text(); try { data = text ? JSON.parse(text) : {}; } catch { fail(`Non-JSON response for ${method} ${path} (${response.status}): ${text.slice(0,300)}`); } }
  if (response.status !== expect) fail(`Unexpected status for ${method} ${path}: ${response.status}`);
  return { response, data };
}
const assert = (condition, message) => { if (!condition) fail(message); };
const authUser = (data) => {
  assert(data?.success && data.user?.id && data.user?.sessionToken, 'Auth response missing session');
  const result = { user: data.user, token: data.user.sessionToken };
  assert(!('password' in data.user) && !('password_hash' in data.user), 'Password material leaked');
  return result;
};

// API health, origin policy and preflight.
let { data } = await call('/health');
assert(data.ok === true, 'health endpoint failed');
const freeDomainOrigin = 'https://stream-flow-pro.pages.dev';
const customOriginHealth = await call('/health', { requestOrigin: freeDomainOrigin });
assert(customOriginHealth.response.headers.get('access-control-allow-origin') === freeDomainOrigin, 'free production domain origin was not permitted by CORS');
const customPreflight = await fetch(`${base}/api/data`, { method: 'OPTIONS', headers: { Origin: freeDomainOrigin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' } });
assert(customPreflight.status === 204 && customPreflight.headers.get('access-control-allow-origin') === freeDomainOrigin, 'free production domain preflight failed');
let blocked = await call('/health', { requestOrigin: 'https://example.org', expect: 403 });
assert(blocked.data.error, 'untrusted browser origin accepted');
let preflight = await fetch(`${base}/api/data`, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' } });
assert(preflight.status === 204 && preflight.headers.get('access-control-allow-origin') === origin, 'CORS preflight failed');

// Bootstrap an isolated synthetic admin; no production admin data is used.
// The reserved admin email must not be claimable by ordinary registration.
await call('/api/auth/register', { method: 'POST', body: { email: adminEmail, password, name: 'Synthetic attacker' }, expect: 403 });
const admin = authUser((await call('/api/auth/bootstrap', { method: 'POST', body: { email: adminEmail, password, name: 'Synthetic admin', secret: bootstrapSecret }, expect: 201 })).data);
const secondBootstrap = await call('/api/auth/bootstrap', { method: 'POST', body: { email: adminEmail, password, secret: bootstrapSecret }, expect: 409 });
assert(secondBootstrap.data.error, 'bootstrap was not one-time');
const createdTokens = await call('/api/tokens/generate', { method: 'POST', token: admin.token, body: { count: 1, days: 30 } });
const redeemCode = createdTokens.data.tokens?.[0]?.code;
assert(typeof redeemCode === 'string' && redeemCode.length > 15, 'server did not issue a token');
const issuedToken = createdTokens.data.tokens[0];
const adminAgent = await call('/api/admin/agent-keys', { method:'POST', token:admin.token, body:{targetEmail:adminEmail,label:'Synthetic admin agent'}, expect:201 });
const adminAgentKey=adminAgent.data.key;
assert(adminAgent.data.agent.expiresAt===admin.user.subscriptionUntil,'admin agent key must inherit the admin subscription expiry');
const selfKeys=await call('/api/agent/v1/agent-keys',{token:adminAgentKey});
assert(selfKeys.data.keys.some(k=>k.id===adminAgent.data.agent.id)&&!JSON.stringify(selfKeys.data).includes(adminAgentKey),'agent key listing leaked secret or omitted own key');
const secondaryKey=await call('/api/agent/v1/agent-keys',{method:'POST',token:adminAgentKey,body:{targetEmail:adminEmail,label:'Synthetic secondary admin agent'},expect:201});
assert(typeof secondaryKey.data.key==='string','admin agent could not issue a key under its own admin scope');
await call('/api/agent/v1/agent-keys/'+secondaryKey.data.agent.id,{method:'DELETE',token:adminAgentKey});
await call('/api/agent/v1/data',{token:secondaryKey.data.key,expect:401});
const adminTokenList=await call('/api/agent/v1/tokens',{token:adminAgentKey});
assert(adminTokenList.data.tokens.some(t=>t.id===issuedToken.id&&!('code' in t)),'admin agent token list leaked or omitted token metadata');
const agentGenerated=await call('/api/agent/v1/tokens/generate',{method:'POST',token:adminAgentKey,body:{count:1,days:15},expect:201});
assert(typeof agentGenerated.data.tokens?.[0]?.code==='string','admin agent could not generate subscription token');
const settingsRead=await call('/api/agent/v1/settings',{token:adminAgentKey});
const settingsWrite=await call('/api/agent/v1/settings',{method:'PUT',token:adminAgentKey,body:{currency:'ARS',currencySymbol:'$',theme:'theme-dark-red'}});
assert(settingsWrite.data.settings?.userId===admin.user.id,'agent settings write was not bound to the authenticated account');
const agentExpirySummary=await call('/api/agent/v1/notifications/expirations',{token:adminAgentKey});
assert(typeof agentExpirySummary.data.count==='number','agent expiry notification endpoint missing');
const internetService=await call('/api/agent/v1/custom-services',{method:'POST',token:adminAgentKey,body:{name:'Internet',category:'internet',color:'#22c55e',defaultProfiles:1},expect:201});
assert(internetService.data.name==='Internet'&&internetService.data.category==='internet','agent could not add the Internet service to its own catalog');
const internetAccount=await call('/api/agent/v1/accounts',{method:'POST',token:adminAgentKey,body:{platform:'Internet',accountEmail:'synthetic-ssh-user',accountPassword:'SyntheticSSHPass!',renewalDate:'2027-01-05T00:00:00.000Z',isFullAccount:true,totalProfiles:1,cost:0,notes:'Synthetic only',internetDetails:{customerName:'Synthetic Internet Customer',username:'synthetic-ssh-user',whatsapp:'5490000000000',expiresAt:'2027-01-05T00:00:00.000Z',subscriptionDays:30,appName:'HTTP Custom',serverType:'SSH',planType:'prepago',company:'Personal',paymentStatus:'partial'}}},expect:201);
assert(internetAccount.data.internetDetails?.customerName==='Synthetic Internet Customer'&&internetAccount.data.internetDetails?.paymentStatus==='partial','Internet record did not preserve its customer/payment fields');
const internetRoundTrip=(await call('/api/agent/v1/data',{token:adminAgentKey})).data.accounts.find(a=>a.id===internetAccount.data.id);
assert(internetRoundTrip?.internetDetails?.username==='synthetic-ssh-user'&&internetRoundTrip?.internetDetails?.appName==='HTTP Custom'&&internetRoundTrip?.internetDetails?.expiresAt==='2027-01-05T00:00:00.000Z','Internet API round trip omitted SSH subscription fields');
await call('/api/agent/v1/accounts/'+internetAccount.data.id,{method:'DELETE',token:adminAgentKey});

const issuedState = (await call('/api/data', { token: admin.token })).data;
assert(issuedState.tokens.some((t) => t.id === issuedToken.id && !t.code), 'issued token id must match history without exposing its code');

// Registration, password login, wrong-password rejection, bearer protection and terms.
const registered = authUser((await call('/api/auth/register', { method: 'POST', body: { email: userEmail, password, name: 'Synthetic User' }, expect: 201 })).data);
await call('/api/auth/login', { method: 'POST', body: { email: userEmail, password: 'Wrong-Synthetic-Password!' }, expect: 401 });
const loggedIn = authUser((await call('/api/auth/login', { method: 'POST', body: { email: userEmail, password } })).data);
// Admin agent keys are bound to one existing customer and never expose the client's app password.
await call('/api/tokens/generate', { method:'POST', token:loggedIn.token, body:{count:1,days:30}, expect:403 });
await call('/api/admin/agent-keys', { method:'POST', token:loggedIn.token, body:{targetEmail:userEmail,label:'Forbidden agent'}, expect:403 });
await call('/api/admin/agent-keys',{token:loggedIn.token,expect:403});
await call('/api/admin/agent-audit',{token:loggedIn.token,expect:403});
const issuedAgent = await call('/api/admin/agent-keys', { method:'POST', token:admin.token, body:{targetEmail:userEmail,label:'Synthetic sales agent',expiresInDays:365}, expect:201 });
const agentKey=issuedAgent.data.key;
assert(typeof agentKey==='string' && agentKey.startsWith('sf_agent_') && issuedAgent.data.agent.scopes.includes('data:write'), 'admin failed to issue scoped agent key');
assert(issuedAgent.data.agent.expiresAt===loggedIn.user.subscriptionUntil,"agent API did not inherit the customer subscription expiry");
const listedAgentKeys=await call('/api/admin/agent-keys',{token:admin.token});
assert(listedAgentKeys.data.keys.some(k=>k.targetEmail===userEmail&&k.active) && !JSON.stringify(listedAgentKeys.data).includes(agentKey), 'admin key listing exposed secret or omitted issued key');
const issuedAudit=await call('/api/admin/agent-audit',{token:admin.token});
assert(issuedAudit.data.events.some(e=>e.path==='KEY_CREATED'&&e.targetEmail===userEmail),'agent key creation is missing from audit');
await call('/api/agent/v1/data',{token:admin.token,expect:401});
await call('/api/agent/v1/tokens',{token:agentKey,expect:403});
await call('/api/admin/agent-keys/'+adminAgent.data.agent.id,{method:'DELETE',token:admin.token});
await call('/api/agent/v1/tokens',{token:adminAgentKey,expect:401});
const agentCreate=await call('/api/agent/v1/accounts',{method:'POST',token:agentKey,body:{platform:'Agent Synthetic Service',accountEmail:'streaming@example.test',accountPassword:'SyntheticServicePass!',userId:'forged-user',profiles:[{id:'agent-profile',profileName:'Agent profile',status:'available'}]},expect:201});
assert(agentCreate.data.userId===loggedIn.user.id && agentCreate.data.accountPassword==='SyntheticServicePass!', 'agent could not create/read target-owned service credential or forged userId was accepted');
const agentData=(await call('/api/agent/v1/data',{token:agentKey})).data;
assert(agentData.accounts.some(a=>a.id===agentCreate.data.id&&a.accountPassword==='SyntheticServicePass!')&&!('tokens' in agentData)&&agentData.agentContext.userId===loggedIn.user.id,'agent data scope or credential access wrong');
const stranger=authUser((await call('/api/auth/register',{method:'POST',body:{email:`stream-stranger-${Date.now()}@example.test`,password,name:'Synthetic stranger'},expect:201})).data);
const strangerAgent=await call('/api/admin/agent-keys',{method:'POST',token:admin.token,body:{targetEmail:stranger.user.email,label:'Other synthetic agent'},expect:201});
const strangerData=await call('/api/agent/v1/data',{token:strangerAgent.data.key});
assert(strangerData.data.agentContext.userId===stranger.user.id&&!strangerData.data.accounts.some(a=>a.id===agentCreate.data.id),'API key leaked inventory across customers');
await call('/api/agent/v1/accounts/'+agentCreate.data.id,{method:'DELETE',token:strangerAgent.data.key,expect:404});
await call('/api/data',{token:agentKey,expect:401});
await call('/api/agent/v1/accounts/'+agentCreate.data.id,{method:'DELETE',token:agentKey});
const keyId=issuedAgent.data.agent.id;
await call('/api/admin/agent-keys/'+keyId,{method:'DELETE',token:admin.token});
await call('/api/agent/v1/data',{token:agentKey,expect:401});
await call('/api/admin/agent-keys/'+strangerAgent.data.agent.id,{method:'DELETE',token:admin.token});
const usageAudit=await call('/api/admin/agent-audit',{token:admin.token});
assert(usageAudit.data.events.some(e=>e.path==='/api/agent/v1/data'&&e.targetEmail===userEmail)&&usageAudit.data.events.some(e=>e.path==='KEY_REVOKED'),'agent operations/revocation are missing from audit');
// Push subscriptions are user-owned and only accept Web Push endpoints and valid browser keys.
const pushConfig = (await call('/api/push/public-key')).data;
assert(pushConfig.enabled === true && pushConfig.publicKey, 'configured VAPID public key was not exposed');
await call('/api/push/subscriptions', { method: 'POST', body: { endpoint: 'https://fcm.googleapis.com/fcm/send/synthetic', keys: { p256dh: 'invalid', auth: 'invalid' } }, expect: 401 });
const pushEndpoint = `https://fcm.googleapis.com/fcm/send/synthetic-${Date.now()}`;
const pushSub = await call('/api/push/subscriptions', { method: 'POST', token: loggedIn.token, body: { endpoint: pushEndpoint, keys: { p256dh: 'BPZaBnCPaI0TG4-5P5zIWxabVXepZBkbrCXybixFbiZ-CsWoL86bxndCcXGqjhG67NS-DqFSISFRCdqLQQaQ0sc', auth: 'Y2ktb25seS1hdXRoLWtleQ' } } });
assert(pushSub.data.success === true, 'valid push subscription was not stored');
const ownPushStatus = await call('/api/push/subscriptions/status', { method: 'POST', token: loggedIn.token, body: { endpoint: pushEndpoint } });
assert(ownPushStatus.data.subscribed === true, 'push subscription is not recognized for its owner');
const otherPushStatus = await call('/api/push/subscriptions/status', { method: 'POST', token: admin.token, body: { endpoint: pushEndpoint } });
assert(otherPushStatus.data.subscribed === false, 'push subscription leaked across user accounts');
await call('/api/push/subscriptions', { method: 'POST', token: loggedIn.token, body: { endpoint: 'http://127.0.0.1/private', keys: { p256dh: 'BPZaBnCPaI0TG4-5P5zIWxabVXepZBkbrCXybixFbiZ-CsWoL86bxndCcXGqjhG67NS-DqFSISFRCdqLQQaQ0sc', auth: 'Y2ktb25seS1hdXRoLWtleQ' } }, expect: 400 });
await call('/api/push/subscriptions', { method: 'DELETE', token: loggedIn.token, body: { endpoint: pushEndpoint } });
const removedPushStatus = await call('/api/push/subscriptions/status', { method: 'POST', token: loggedIn.token, body: { endpoint: pushEndpoint } });
assert(removedPushStatus.data.subscribed === false, 'deleted push subscription still appears enabled');
const unauthCron = await call('/__internal/push-daily', { method: 'POST', expect: 404 });
assert(unauthCron.data.error, 'internal push cron endpoint is publicly reachable');
const restoredSession = await call('/api/auth/me', { token: loggedIn.token });
assert(restoredSession.data.success && restoredSession.data.user.email === userEmail && !('sessionToken' in restoredSession.data.user), 'persistent session restore endpoint failed or leaked token');
const other = authUser((await call('/api/auth/register', { method: 'POST', body: { email: `stream-isolation-${Date.now()}@example.test`, password, name: 'Isolated User' }, expect: 201 })).data);
// Credential change requires current password, updates the profile, revokes other sessions and protects the reserved admin address.
const otherSecond = authUser((await call('/api/auth/login', { method: 'POST', body: { email: other.user.email, password } })).data);
await call('/api/auth/update-credentials', { method:'POST', token: other.token, body:{newPassword:'New-Synthetic-Password-2026!'}, expect:403 });
await call('/api/auth/update-credentials', { method:'POST', token: other.token, body:{currentPassword:'incorrect',newPassword:'New-Synthetic-Password-2026!'}, expect:403 });
await call('/api/auth/update-credentials', { method:'POST', token: other.token, body:{currentPassword:password,newEmail:adminEmail}, expect:403 });
const changed = await call('/api/auth/update-credentials', { method:'POST', token: other.token, body:{currentPassword:password,newPassword:'New-Synthetic-Password-2026!',newName:'Updated Synthetic'} });
assert(changed.data.user.name==='Updated Synthetic', 'credential update did not return updated user');
await call('/api/data', { token:otherSecond.token, expect:401 });
await call('/api/auth/login', { method:'POST', body:{email:other.user.email,password}, expect:401 });
await call('/api/auth/login', { method:'POST', body:{email:other.user.email,password:'New-Synthetic-Password-2026!'} });
await call('/api/data', { expect: 401 });
await call('/api/auth/accept-terms', { method: 'POST', token: loggedIn.token, body: { userId: 'untrusted-id' } });

// Every collection route persists and remains tenant-scoped across independent requests.
for (const [kind, idPrefix, payload] of [
  ['providers', 'prov_', { name: 'Synthetic Provider', email: 'fake@example.test' }],
  ['accounts', 'acco_', { service: 'Synthetic Service', email: 'fake@example.test' }],
  ['customers', 'cust_', { name: 'Synthetic Customer', phone: '0000000000' }],
  ['templates', 'temp_', { name: 'Synthetic Template', body: 'synthetic only' }],
]) {
  const created = await call(`/api/${kind}`, { method: 'POST', token: loggedIn.token, body: payload, expect: 201 });
  const item = created.data;
  assert(item.id && item.userId === loggedIn.user.id, `${kind} owner/id invalid`);
  let current = item;
  if (kind === 'sales') {
    const renewed = await call(`/api/sales/${item.id}/renew`, { method: 'POST', token: loggedIn.token, body: { days: 7, paymentMethod: 'Synthetic' } });
    current = renewed.data.sale;
    assert(current.status === 'active' && current.paymentStatus === 'paid', 'sale renewal failed');
  } else {
    current = (await call(`/api/${kind}/${item.id}`, { method: 'PUT', token: loggedIn.token, body: { ...item, name: 'Updated synthetic item' } })).data;
  }
  const dataAfter = (await call('/api/data', { token: loggedIn.token })).data;
  assert(Array.isArray(dataAfter[kind]) && dataAfter[kind].some((x) => x.id === item.id), `${kind} did not persist across requests`);
  const otherData = (await call('/api/data', { token: other.token })).data;
  assert(!Array.isArray(otherData[kind]) || !otherData[kind].some((x) => x.id === item.id), `${kind} tenant isolation failed`);
  if (kind !== 'sales') await call(`/api/${kind}/${item.id}`, { method: 'DELETE', token: loggedIn.token });
  else await call(`/api/sales/${item.id}`, { method: 'DELETE', token: loggedIn.token });
}
// Sales reserve stock atomically, reject duplicate allocation, create/link customers, and release stock on deletion.
const stock = (await call('/api/accounts', { method: 'POST', token: loggedIn.token, body: { platform: 'Synthetic', accountEmail: 'stock@example.test', accountPassword: 'synthetic', isFullAccount: false, isFullAccountSold: false, profiles: [{ id: 'profile-1', profileName: 'Profile 1', status: 'available' }, { id: 'profile-2', profileName: 'Profile 2', status: 'available' }] }, expect: 201 })).data;
const makeSale = (name, phone) => ({ accountId: stock.id, type: 'profile', profileId: 'profile-1', profileName: 'Profile 1', customerName: name, customerPhone: phone, salePrice: 5, costPrice: 2, endDate: new Date(Date.now() + 2 * 86400000).toISOString() });
const firstSale = await call('/api/sales', { method: 'POST', token: loggedIn.token, body: makeSale('Synthetic buyer', '5550001'), expect: 201 });
assert(firstSale.data.customerId && firstSale.data.userId === loggedIn.user.id, 'sale customer was not linked/owned');
const expirySummary = await call('/api/notifications/expirations', { token: loggedIn.token });
assert(expirySummary.data.count === 1 && expirySummary.data.earliestDays === 2, 'expiry summary did not identify the synthetic sale without returning customer details');
assert(!('sales' in expirySummary.data) && !('customers' in expirySummary.data), 'expiry summary exposed private sale/customer records');
const renewal = await call(`/api/sales/${firstSale.data.id}/renew`, { method:'POST', token:loggedIn.token, body:{days:7,paymentMethod:'Synthetic test'} });
assert(renewal.data.sale.status==='active' && renewal.data.sale.paymentStatus==='paid' && renewal.data.sale.lastRenewalDate && Date.parse(renewal.data.sale.endDate)>Date.now(), 'sale renewal did not extend the subscription');
firstSale.data = renewal.data.sale;
// Item details are returned through /api/data.
let inventoryState = (await call('/api/data', { token: loggedIn.token })).data;
assert(inventoryState.accounts.find((x) => x.id === stock.id).profiles[0].status === 'sold', 'profile not marked occupied after sale');
await call('/api/sales', { method: 'POST', token: loggedIn.token, body: makeSale('Another buyer', '5550002'), expect: 409 });
const secondSale = await call('/api/sales', { method: 'POST', token: loggedIn.token, body: { ...makeSale('Second profile buyer', '5550005'), profileId: 'profile-2', profileName: 'Profile 2' }, expect: 201 });
await call(`/api/sales/${firstSale.data.id}`, { method: 'PUT', token: loggedIn.token, body: { ...firstSale.data, profileId: 'profile-2', profileName: 'Profile 2' }, expect: 409 });
let rollbackState = (await call('/api/data', { token: loggedIn.token })).data;
assert(rollbackState.accounts.find((x) => x.id === stock.id).profiles[0].currentSaleId === firstSale.data.id && rollbackState.accounts.find((x) => x.id === stock.id).profiles[1].currentSaleId === secondSale.data.id, 'failed reassignment did not roll back cleanly');
await call(`/api/sales/${secondSale.data.id}`, { method: 'DELETE', token: loggedIn.token });
await call(`/api/sales/${firstSale.data.id}`, { method: 'PUT', token: loggedIn.token, body: { ...firstSale.data, profileId: 'profile-2', profileName: 'Profile 2' } });
inventoryState = (await call('/api/data', { token: loggedIn.token })).data;
assert(inventoryState.accounts.find((x) => x.id === stock.id).profiles[0].status === 'available' && inventoryState.accounts.find((x) => x.id === stock.id).profiles[1].currentSaleId === firstSale.data.id, 'sale reassignment did not transfer reservation');
await call(`/api/sales/${firstSale.data.id}`, { method: 'PUT', token: loggedIn.token, body: { ...firstSale.data, profileId: 'profile-1', profileName: 'Profile 1' } });
inventoryState = (await call('/api/data', { token: loggedIn.token })).data;
assert(inventoryState.accounts.find((x) => x.id === stock.id).profiles[0].currentSaleId === firstSale.data.id && inventoryState.accounts.find((x) => x.id === stock.id).profiles[1].status === 'available', 'sale reverse reassignment failed');
const stock2 = (await call('/api/accounts', { method:'POST', token:loggedIn.token, body:{platform:'Synthetic 2',accountEmail:'stock2@example.test',profiles:[{id:'profile-3',profileName:'Profile 3',status:'available'}]}, expect:201 })).data;
const reassigned = await call(`/api/sales/${firstSale.data.id}`, { method:'PUT', token:loggedIn.token, body:{...firstSale.data,accountId:stock2.id,profileId:'profile-3',profileName:'Profile 3',salePrice:9} });
assert(reassigned.data.accountId===stock2.id && Number(reassigned.data.salePrice)===9, 'sale edit/reassignment did not persist new fields');
inventoryState=(await call('/api/data',{token:loggedIn.token})).data;
assert(inventoryState.accounts.find((x)=>x.id===stock.id).profiles[0].status==='available' && inventoryState.accounts.find((x)=>x.id===stock2.id).profiles[0].currentSaleId===firstSale.data.id, 'cross-account reassignment did not transfer reservation');
await call(`/api/sales/${firstSale.data.id}`, { method: 'DELETE', token: loggedIn.token });
inventoryState=(await call('/api/data',{token:loggedIn.token})).data;
assert(inventoryState.accounts.find((x)=>x.id===stock2.id).profiles[0].status==='available', 'reassigned profile was not released on deletion');
inventoryState = (await call('/api/data', { token: loggedIn.token })).data;
assert(inventoryState.accounts.find((x) => x.id === stock.id).profiles[0].status === 'available', 'profile not released on sale deletion');
const attemptConcurrentSale = async (payload) => {
  const response = await fetch(`${base}/api/sales`, { method: 'POST', headers: { Origin: origin, Authorization: `Bearer ${loggedIn.token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
  return { response, data: await response.json() };
};
const contenders = await Promise.all([
  attemptConcurrentSale(makeSale('Buyer A', '5550003')),
  attemptConcurrentSale(makeSale('Buyer B', '5550004')),
]);
assert(contenders.filter((x) => x.response.status === 201).length === 1 && contenders.filter((x) => x.response.status === 409).length === 1, 'concurrent sales allowed double allocation');
const createdCustomer = (await call('/api/data', { token: loggedIn.token })).data.customers.find((x) => x.phone === '5550003' || x.phone === '5550004');
assert(createdCustomer, 'sale did not auto-create customer');

const custom = await call('/api/custom-services', { method: 'POST', token: loggedIn.token, body: { name: 'Synthetic Custom', category: 'tv_digital', defaultProfiles: 12, userId: 'forged-owner' }, expect: 201 });
assert(custom.data.userId === loggedIn.user.id && custom.data.category === 'tv_digital' && custom.data.defaultProfiles === 12, 'custom service category/profile count or owner not persisted');
const customAccount = await call('/api/accounts', { method: 'POST', token: loggedIn.token, body: { platform: custom.data.name, customPlatformName: custom.data.name, accountEmail: 'synthetic-tv@example.test', accountPassword: 'synthetic', providerId: '', providerName: 'Sin proveedor asignado', isFullAccount: false, totalProfiles: 12, profiles: Array.from({length:12}, (_,i) => ({id:`screen-${i+1}`, profileName:`Pantalla ${i+1}`, status:'available'})) }, expect: 201 });
const customState = (await call('/api/data', { token: loggedIn.token })).data;
assert(customState.accounts.some((a) => a.id === customAccount.data.id && a.profiles.length === 12 && a.providerId === ''), 'standalone account with 12 loose profiles did not persist');
await call(`/api/accounts/${customAccount.data.id}`, { method: 'DELETE', token: loggedIn.token });
await call('/api/custom-services', { method: 'DELETE', token: loggedIn.token, expect: 400 });
await call(`/api/custom-services/${custom.data.id}`, { method: 'DELETE', token: loggedIn.token });
await call('/api/settings', { method: 'POST', token: loggedIn.token, body: { userId: 'forged-owner', currency: 'ARS', currencySymbol: '$', theme: 'theme-light' } });
let state = (await call('/api/data', { token: loggedIn.token })).data;
assert(state.settings.userId === loggedIn.user.id && state.settings.currency === 'ARS', 'settings owner/persistence failed');
assert(!state.providers.some((x) => x.id.startsWith('prov_') && x.userId !== loggedIn.user.id), 'tenant data leaked');

// Backup is authenticated, user-scoped, and contains no token codes.
await call('/api/providers', { method:'POST', token:loggedIn.token, body:{name:'Synthetic Backup Marker'}, expect:201 });
let backup = (await call('/api/backup/export', { token: loggedIn.token })).data;
assert(Array.isArray(backup.providers) && !('tokens' in backup), 'backup contract invalid or token codes leaked');
await call('/api/backup/restore', { method:'POST', token:loggedIn.token, body:{backup:{...backup,accounts:'malformed'}}, expect:400 });
let afterRejectedRestore = (await call('/api/data',{token:loggedIn.token})).data;
assert(afterRejectedRestore.providers.some((x)=>x.name==='Synthetic Backup Marker'), 'rejected restore changed existing user data');
assert(afterRejectedRestore.settings.currency==='ARS', 'rejected restore changed existing settings');
await call('/api/backup/restore', { method: 'POST', token: loggedIn.token, body: { backup } });
let afterRestore = (await call('/api/data',{token:loggedIn.token})).data;
assert(afterRestore.providers.some((x)=>x.name==='Synthetic Backup Marker') && afterRestore.settings.currency==='ARS', 'valid restore did not persist backup contents');

// Subscription renewal also updates agent API expiry to the new entitlement date.
const renewalAgent=(await call('/api/admin/agent-keys',{method:'POST',token:admin.token,body:{targetEmail:userEmail,label:'Renewal synchronization test'},expect:201})).data;
const renewalToken=(await call('/api/tokens/generate',{method:'POST',token:admin.token,body:{count:1,days:30}})).data.tokens[0].code;
const expiryBeforeRenewal=(await call('/api/admin/agent-keys',{token:admin.token})).data.keys.find(k=>k.id===renewalAgent.agent.id).expiresAt;
const agentRenewal=await call('/api/auth/redeem-token',{method:'POST',token:loggedIn.token,body:{tokenCode:renewalToken}});
assert(agentRenewal.data.success,'synthetic subscription renewal failed');
const keysAfterRenewal=(await call('/api/admin/agent-keys',{token:admin.token})).data.keys;
assert(keysAfterRenewal.find(k=>k.id===renewalAgent.agent.id).expiresAt===agentRenewal.data.user.subscriptionUntil && Date.parse(agentRenewal.data.user.subscriptionUntil)>Date.parse(expiryBeforeRenewal),'agent API expiry did not extend with subscription token');
await call('/api/agent/v1/data',{token:renewalAgent.key});
await call('/api/admin/agent-keys/'+renewalAgent.agent.id,{method:'DELETE',token:admin.token});
// Subscription tokens are one-time and entitlement state is server supplied.
const redemption = await call('/api/auth/redeem-token', { method: 'POST', token: loggedIn.token, body: { userId: 'forged-owner', tokenCode: redeemCode } });
assert(redemption.data.success && redemption.data.user.tokensRedeemed === 2, 'token redemption did not update entitlement');
await call('/api/auth/redeem-token', { method: 'POST', token: registered.token, body: { tokenCode: redeemCode }, expect: 400 });
const logs = (await call('/api/tokens/audit-logs', { token: admin.token })).data.logs;
assert(Array.isArray(logs) && logs.some((x) => x.status === 'SUCCESS'), 'token audit missing');

// Logging out also detaches all push subscriptions from that account. A later login
// on the same browser/device must explicitly opt in again under its own account.
const logoutPushEndpoint = `https://fcm.googleapis.com/fcm/send/logout-${Date.now()}`;
await call('/api/push/subscriptions', { method: 'POST', token: loggedIn.token, body: { endpoint: logoutPushEndpoint, keys: { p256dh: 'BPZaBnCPaI0TG4-5P5zIWxabVXepZBkbrCXybixFbiZ-CsWoL86bxndCcXGqjhG67NS-DqFSISFRCdqLQQaQ0sc', auth: 'Y2ktb25seS1hdXRoLWtleQ' } } });
const beforeLogoutStatus = await call('/api/push/subscriptions/status', { method: 'POST', token: loggedIn.token, body: { endpoint: logoutPushEndpoint } });
assert(beforeLogoutStatus.data.subscribed === true, 'logout test subscription was not active before logout');
await call('/api/auth/logout', { method: 'POST', token: loggedIn.token, body: { endpoint: logoutPushEndpoint } });
await call('/api/data', { token: loggedIn.token, expect: 401 });
await call('/api/auth/me', { token: loggedIn.token, expect: 401 });
const relogin = authUser((await call('/api/auth/login', { method: 'POST', body: { email: userEmail, password } })).data);
const afterLogoutStatus = await call('/api/push/subscriptions/status', { method: 'POST', token: relogin.token, body: { endpoint: logoutPushEndpoint } });
assert(afterLogoutStatus.data.subscribed === false, 'logout kept push subscription linked to prior account');
console.log('Stream Flow synthetic Worker smoke passed: auth, token, owner isolation, transactional sales, backup, CORS, logout and persistence.');

