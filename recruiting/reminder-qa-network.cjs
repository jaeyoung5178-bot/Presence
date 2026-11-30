// Test harness only: actual Firebase, Functions, provider and other writes never leave the browser.
async function installNetworkGuard(context, base) {
  const blocked=[], origin=new URL(base).origin;
  await context.route('**/*',route=>{
    const request=route.request(), url=new URL(request.url());
    const staticRead=['GET','HEAD'].includes(request.method()) &&
      (url.origin===origin || ['fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname));
    if(staticRead)return route.continue();
    blocked.push({method:request.method(),endpoint:url.origin+url.pathname});
    return route.abort('blockedbyclient');
  });
  // Explicit page-level Firebase and fake API routes take priority and fulfill locally.
  return blocked;
}
module.exports={installNetworkGuard};
